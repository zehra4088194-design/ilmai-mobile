import type { MessageRow } from '@/types/api';
import { groupMessages } from '@/utils/history';
import {
  appendTerminal, applyAgentEvent, bufferText, emptyBuffer, finishStream, flushPartial, joinPath, mergeTranscript, newTurn, parentPath, summarizeResult, validEntryName, validPortInput,
  workspaceEntryMode, AUTO_ENSURE_STATUSES, BUSY_STATUSES, MANUAL_START_STATUSES, MAX_TERM_LINES, STATUS_LABEL,
} from '@/features/workspace/workspaceLogic';
import type { WorkspaceStatus } from '@/types/workspace';

const row = (p: Partial<MessageRow> & Pick<MessageRow, 'id' | 'role' | 'content'>): MessageRow => ({ model: null, attachments: null, prompt_tokens: null, completion_tokens: null, cost_usd: null, meta: null, created_at: '2026-11-29T10:00:00Z', ...p });

describe('feature flag visibility', () => {
  it('only the backend `active` state opens the Workspace; hidden/absent shows nothing', () => {
    expect(workspaceEntryMode('active')).toBe('open');
    expect(workspaceEntryMode('locked_plan')).toBe('plan_locked');
    expect(workspaceEntryMode('coming_soon')).toBe('coming_soon');
    expect(workspaceEntryMode(undefined)).toBe('hidden');
    expect(workspaceEntryMode('hidden')).toBe('hidden');
  });
});

describe('workspace statuses', () => {
  const all: WorkspaceStatus[] = ['none', 'creating', 'running', 'paused', 'resuming', 'restoring', 'expired', 'error', 'deleted'];
  it('has a label for every backend status and a single behaviour class for each', () => {
    for (const s of all) expect(STATUS_LABEL[s]).toBeTruthy();
    expect([...AUTO_ENSURE_STATUSES].sort()).toEqual(['expired', 'paused']);
    expect([...BUSY_STATUSES].sort()).toEqual(['creating', 'restoring', 'resuming']);
    expect([...MANUAL_START_STATUSES].sort()).toEqual(['deleted', 'error', 'none']);
  });
});

describe('agent event reducer', () => {
  it('records tool calls and honest results', () => {
    let t = newTurn('r1', 'build it');
    t = applyAgentEvent(t, { type: 'assistant', text: 'Installing' });
    t = applyAgentEvent(t, { type: 'tool_call', id: 'c1', name: 'terminal_execute', args: { command: 'npm i' } });
    t = applyAgentEvent(t, { type: 'tool_result', id: 'c1', name: 'terminal_execute', result: { ok: false, exit_code: 1, stdout: '', stderr: 'ERR!' } });
    expect(t.steps[0]).toMatchObject({ name: 'terminal_execute', summary: 'npm i', result: { ok: false } });
    expect(t.steps[0].result?.text).toContain('exit 1');
    t = applyAgentEvent(t, { type: 'done', iterations: 2, hitLimit: false });
    expect(t.status).toBe('done');
    expect(t.final).toBe('Installing');
  });
  it('a command is ok only with ok:true AND exit_code 0', () => {
    expect(summarizeResult({ ok: true, exit_code: 0, stdout: 'x', stderr: '' }).ok).toBe(true);
    expect(summarizeResult({ ok: true, exit_code: 2 }).ok).toBe(false);
    expect(summarizeResult({ ok: false, error: 'Nothing is listening on port 3000' })).toEqual({ ok: false, text: 'Nothing is listening on port 3000' });
    expect(summarizeResult({ ok: true, started: true, pid: 42 }).text).toMatch(/not confirmed/);
  });
  it('step-limit and error terminate honestly; a later done does not hide an error', () => {
    expect(applyAgentEvent(newTurn('r', 'p'), { type: 'done', iterations: 12, hitLimit: true }).status).toBe('limit');
    const failed = applyAgentEvent(newTurn('r', 'p'), { type: 'error', message: 'boom' });
    expect(failed).toMatchObject({ status: 'error', error: 'boom' });
    expect(applyAgentEvent(failed, { type: 'done', iterations: 1, hitLimit: false }).status).toBe('error');
  });
  it('a stream that ends with no done/error is "unconfirmed" (or "cancelled" when aborted), never success', () => {
    expect(finishStream(newTurn('r', 'p'), false).status).toBe('unconfirmed');
    expect(finishStream(newTurn('r', 'p'), true).status).toBe('cancelled');
    expect(finishStream({ ...newTurn('r', 'p'), status: 'done' }, false).status).toBe('done');
  });
});

describe('transcript restoration from persisted messages', () => {
  const rows = [
    row({ id: 'm0', role: 'user', content: 'normal chat question' }),
    row({ id: 'm1', role: 'assistant', content: 'normal answer', meta: { turn: 'm0' } }),
    row({ id: 'w1', role: 'user', content: 'create a login page', meta: { kind: 'workspace_agent', request: 'req-1' } }),
    row({ id: 'w2', role: 'assistant', content: 'Done: login.tsx created', model: 'x/y', meta: { kind: 'workspace_agent', turn: 'w1', request: 'req-1' } }),
    row({ id: 'w3', role: 'user', content: 'now add tests', meta: { kind: 'workspace_agent', request: 'req-2' } }),
  ];
  it('rebuilds turns from backend rows and ignores ordinary chat messages', () => {
    const t = mergeTranscript(rows, []);
    expect(t.map((x) => [x.requestId, x.prompt, x.final])).toEqual([['req-1', 'create a login page', 'Done: login.tsx created'], ['req-2', 'now add tests', undefined]]);
    expect(t.every((x) => x.status === 'restored')).toBe(true);
  });
  it('a live turn replaces its persisted twin (no duplicates) and keeps its tool steps', () => {
    let live = newTurn('req-2', 'now add tests');
    live = applyAgentEvent(live, { type: 'tool_call', id: 'c', name: 'files_write', args: { path: 'a.test.ts', content: 'x' } });
    const t = mergeTranscript(rows, [live]);
    expect(t).toHaveLength(2);
    expect(t[1].steps).toHaveLength(1);
    expect(t[1].status).toBe('running');
  });
  it('a live turn not yet persisted is appended once', () => {
    const t = mergeTranscript(rows, [newTurn('req-3', 'fresh')]);
    expect(t.map((x) => x.requestId)).toEqual(['req-1', 'req-2', 'req-3']);
  });
  it('the normal chat timeline never shows workspace agent messages', () => {
    const groups = groupMessages(rows);
    expect(groups.map((g) => g.key)).toEqual(['m0']);
    expect(groups[0].answers.map((a) => a.id)).toEqual(['m1']);
  });
});

describe('terminal buffer', () => {
  it('splits streamed text into lines and keeps a partial line until it completes', () => {
    let b = appendTerminal(emptyBuffer(), 'out', 'hel');
    b = appendTerminal(b, 'out', 'lo\nwor');
    expect(b.lines.map((l) => l.text)).toEqual(['hello']);
    expect(b.partial?.text).toBe('wor');
    b = flushPartial(b);
    expect(bufferText(b)).toBe('hello\nwor');
  });
  it('is bounded so huge output cannot exhaust memory or freeze the UI', () => {
    let b = emptyBuffer();
    for (let i = 0; i < 5000; i++) b = appendTerminal(b, 'out', `line ${i}\n`);
    expect(b.lines.length).toBe(MAX_TERM_LINES);
    expect(b.lines[b.lines.length - 1].text).toBe('line 4999');
    const long = appendTerminal(emptyBuffer(), 'out', `${'x'.repeat(20000)}\n`);
    expect(long.lines[0].text.length).toBeLessThan(4100);
  });
  it('separates stdout and stderr lines', () => {
    let b = appendTerminal(emptyBuffer(), 'out', 'a\n');
    b = appendTerminal(b, 'err', 'oops\n');
    expect(b.lines.map((l) => l.kind)).toEqual(['out', 'err']);
  });
});

describe('path and input helpers', () => {
  it('joins and splits workspace-relative paths', () => {
    expect(joinPath('.', 'a.txt')).toBe('a.txt');
    expect(joinPath('src/lib', 'a.txt')).toBe('src/lib/a.txt');
    expect(parentPath('src/lib/a.txt')).toBe('src/lib');
    expect(parentPath('a.txt')).toBe('.');
  });
  it('mirrors backend port and name rules as hints', () => {
    expect(validPortInput('3000')).toBe(3000);
    expect(validPortInput('80')).toBeNull();
    expect(validPortInput('49983')).toBeNull();
    expect(validPortInput('abc')).toBeNull();
    expect(validEntryName('a.txt')).toBe(true);
    expect(validEntryName('a/b')).toBe(false);
    expect(validEntryName('..')).toBe(false);
  });
});
