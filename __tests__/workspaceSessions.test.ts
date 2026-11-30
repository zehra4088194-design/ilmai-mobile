import { ApiError } from '@/services/api/errors';
import { AgentSession, EditorSession, TerminalSession, WorkspaceSession } from '@/features/workspace/sessions';
import type { MessageRow } from '@/types/api';
import type { AgentEvent, ExecEvent, FileContent, Workspace, WorkspaceStatus } from '@/types/workspace';

const CID = 'conv-1';
const mkWs = (status: WorkspaceStatus, extra: Partial<Workspace> = {}): Workspace => ({ id: 'ws-1', conversationId: CID, status, createdAt: '', lastActivityAt: '', pausedAt: null, expiresAt: null, lastCheckpointAt: null, error: null, usage: { computeSeconds: 0, storageBytes: 0, limitStorageBytes: 1, creditsUsed: 0 }, ...extra });
const flush = () => new Promise<void>((r) => setImmediate(r));

describe('WorkspaceSession (lifecycle)', () => {
  const api = () => ({ lookup: jest.fn(), ensure: jest.fn(), get: jest.fn(), checkpoint: jest.fn() });

  it('opens by READ-ONLY lookup and does not create anything for a running workspace', async () => {
    const a = api(); a.lookup.mockResolvedValue(mkWs('running'));
    const s = new WorkspaceSession(CID, a);
    await s.open();
    expect(a.lookup).toHaveBeenCalledWith(CID);
    expect(a.ensure).not.toHaveBeenCalled();
    expect(s.getState()).toMatchObject({ phase: 'ready', workspace: { id: 'ws-1', status: 'running' } });
  });
  it('maps one conversation to its workspace: re-opening returns the same id and never POSTs', async () => {
    const a = api(); a.lookup.mockResolvedValue(mkWs('running'));
    const first = new WorkspaceSession(CID, a); await first.open();
    const second = new WorkspaceSession(CID, a); await second.open();
    expect(first.getState().workspace?.id).toBe(second.getState().workspace?.id);
    expect(a.lookup.mock.calls.every((c) => c[0] === CID)).toBe(true);
    expect(a.ensure).not.toHaveBeenCalled();
  });
  it('shows "none" (null) without creating a sandbox until the user explicitly starts one', async () => {
    const a = api(); a.lookup.mockResolvedValue(null);
    const s = new WorkspaceSession(CID, a); await s.open();
    expect(s.getState()).toMatchObject({ phase: 'ready', workspace: null });
    expect(a.ensure).not.toHaveBeenCalled();
    a.ensure.mockResolvedValue(mkWs('creating'));
    await s.ensure();
    expect(a.ensure).toHaveBeenCalledTimes(1);
    expect(s.getState().workspace?.status).toBe('creating');
    s.dispose();
  });
  it('paused and expired workspaces are resumed/restored through the idempotent POST automatically', async () => {
    for (const st of ['paused', 'expired'] as const) {
      const a = api(); a.lookup.mockResolvedValue(mkWs(st)); a.ensure.mockResolvedValue(mkWs('running'));
      const s = new WorkspaceSession(CID, a); await s.open();
      expect(a.ensure).toHaveBeenCalledTimes(1);
      expect(s.getState().workspace?.status).toBe('running');
    }
  });
  it('error / deleted workspaces wait for an explicit tap (no automatic retry loop)', async () => {
    for (const st of ['error', 'deleted'] as const) {
      const a = api(); a.lookup.mockResolvedValue(mkWs(st, { error: 'E2B failed' }));
      const s = new WorkspaceSession(CID, a); await s.open();
      expect(a.ensure).not.toHaveBeenCalled();
      expect(s.getState().workspace?.error).toBe('E2B failed');
    }
  });
  it('concurrent ensure() calls share ONE request (no duplicate sandbox from this client)', async () => {
    const a = api(); a.lookup.mockResolvedValue(null);
    let resolve!: (w: Workspace) => void;
    a.ensure.mockReturnValue(new Promise<Workspace>((r) => { resolve = r; }));
    const s = new WorkspaceSession(CID, a); await s.open();
    const p1 = s.ensure(); const p2 = s.ensure(); const p3 = s.ensure();
    expect(p1).toBe(p2); expect(p2).toBe(p3);
    resolve(mkWs('running')); await Promise.all([p1, p2, p3]);
    expect(a.ensure).toHaveBeenCalledTimes(1);
    expect(s.getState().ensuring).toBe(false);
  });
  it('polls GET /workspaces/:id while creating/resuming/restoring and stops once running', async () => {
    jest.useFakeTimers();
    try {
      const a = api(); a.lookup.mockResolvedValue(mkWs('creating'));
      a.get.mockResolvedValueOnce(mkWs('restoring')).mockResolvedValueOnce(mkWs('running'));
      const s = new WorkspaceSession(CID, a, 1000); await s.open();
      await jest.advanceTimersByTimeAsync(1000); expect(s.getState().workspace?.status).toBe('restoring');
      await jest.advanceTimersByTimeAsync(1000); expect(s.getState().workspace?.status).toBe('running');
      await jest.advanceTimersByTimeAsync(5000);
      expect(a.get).toHaveBeenCalledTimes(2);
      expect(a.get).toHaveBeenCalledWith('ws-1');
      s.dispose();
    } finally { jest.useRealTimers(); }
  });
  it('lookup failure becomes an error state with the backend message (e.g. flag disabled) and can be retried', async () => {
    const a = api(); a.lookup.mockRejectedValueOnce(new ApiError(403, 'AI Workspace is not available right now', 'feature_disabled')).mockResolvedValueOnce(mkWs('running'));
    const s = new WorkspaceSession(CID, a); await s.open();
    expect(s.getState()).toMatchObject({ phase: 'error', error: 'AI Workspace is not available right now' });
    await s.open();
    expect(s.getState()).toMatchObject({ phase: 'ready', error: null });
  });
  it('a failed ensure re-reads the real status instead of assuming failure', async () => {
    const a = api(); a.lookup.mockResolvedValue(null);
    a.ensure.mockRejectedValue(new ApiError(0, 'The request timed out. Please try again.', 'timeout'));
    a.lookup.mockResolvedValueOnce(null).mockResolvedValueOnce(mkWs('creating'));
    const s = new WorkspaceSession(CID, a); await s.open();
    await s.ensure();
    expect(s.getState().error).toMatch(/timed out/);
    expect(s.getState().workspace?.status).toBe('creating'); // the sandbox may well be coming up server-side
    s.dispose();
  });
  it('checkpoint: only while running; updates the latest checkpoint timestamp from the backend', async () => {
    const a = api(); a.lookup.mockResolvedValue(mkWs('running'));
    a.checkpoint.mockResolvedValue(mkWs('running', { lastCheckpointAt: '2026-11-29T12:00:00Z' }));
    const s = new WorkspaceSession(CID, a); await s.open();
    await expect(s.checkpoint()).resolves.toBe(true);
    expect(a.checkpoint).toHaveBeenCalledWith('ws-1');
    expect(s.getState()).toMatchObject({ notice: 'Checkpoint saved', savingCheckpoint: false, workspace: { lastCheckpointAt: '2026-11-29T12:00:00Z' } });
    const paused = api(); paused.lookup.mockResolvedValue(mkWs('error'));
    const s2 = new WorkspaceSession(CID, paused); await s2.open();
    await expect(s2.checkpoint()).resolves.toBe(false);
    expect(paused.checkpoint).not.toHaveBeenCalled();
  });
  it('a failed checkpoint is reported honestly (no "saved" notice)', async () => {
    const a = api(); a.lookup.mockResolvedValue(mkWs('running')); a.checkpoint.mockRejectedValue(new ApiError(413, 'Workspace is over its storage limit'));
    const s = new WorkspaceSession(CID, a); await s.open();
    await expect(s.checkpoint()).resolves.toBe(false);
    expect(s.getState()).toMatchObject({ error: 'Workspace is over its storage limit', notice: null });
  });
});

describe('AgentSession (AI tab)', () => {
  const user = (id: string, content: string, request: string): MessageRow => ({ id, role: 'user', content, model: null, attachments: null, prompt_tokens: null, completion_tokens: null, cost_usd: null, meta: { kind: 'workspace_agent', request }, created_at: '2026-11-29T10:00:00Z' });
  const asst = (id: string, content: string, request: string, turn: string): MessageRow => ({ ...user(id, content, request), role: 'assistant', meta: { kind: 'workspace_agent', request, turn } });

  it('streams events live, then reloads the persisted rows without duplicating the turn', async () => {
    const persisted = [user('u1', 'make a page', 'req-A'), asst('a1', 'Created index.html', 'req-A', 'u1')];
    const loadRows = jest.fn().mockResolvedValue(persisted);
    const agent = jest.fn(async (_id: string, body: { prompt: string; model: string; requestId: string }, h: { onEvent: (e: AgentEvent) => void }) => {
      h.onEvent({ type: 'tool_call', id: 'c1', name: 'files_write', args: { path: 'index.html', content: '<h1>' } });
      h.onEvent({ type: 'tool_result', id: 'c1', name: 'files_write', result: { ok: true } });
      h.onEvent({ type: 'assistant', text: 'Created index.html' });
      h.onEvent({ type: 'done', iterations: 2, hitLimit: false });
      expect(body).toEqual({ prompt: 'make a page', model: 'auto', requestId: 'req-A' });
    });
    const s = new AgentSession('ws-1', CID, { api: { agent }, loadRows, makeId: () => 'req-A' });
    await s.run('make a page', 'auto');
    const turns = s.getState().turns;
    expect(turns).toHaveLength(1);
    expect(turns[0]).toMatchObject({ requestId: 'req-A', prompt: 'make a page', final: 'Created index.html', status: 'done' });
    expect(turns[0].steps[0].result?.ok).toBe(true); // live tool log kept
    expect(loadRows).toHaveBeenCalledWith(CID);
    expect(s.getState().running).toBe(false);
  });
  it('restores the transcript from the backend after the screen is closed and reopened (new instance)', async () => {
    const rows = [user('u1', 'first', 'r1'), asst('a1', 'answer 1', 'r1', 'u1'), user('u2', 'second', 'r2'), asst('a2', 'answer 2', 'r2', 'u2')];
    const deps = { api: { agent: jest.fn() }, loadRows: jest.fn().mockResolvedValue(rows), makeId: () => 'x' };
    const reopened = new AgentSession('ws-1', CID, deps);
    await reopened.loadHistory();
    expect(reopened.getState().turns.map((t) => [t.prompt, t.final])).toEqual([['first', 'answer 1'], ['second', 'answer 2']]);
    expect(deps.api.agent).not.toHaveBeenCalled();
  });
  it('cancelling aborts the request and marks the turn "cancelled" (never "done")', async () => {
    let seen!: AbortSignal;
    const agent = jest.fn((_id: string, _b: unknown, h: { signal?: AbortSignal }) => new Promise<void>((_r, rej) => { seen = h.signal!; h.signal!.addEventListener('abort', () => rej(new ApiError(0, 'Cancelled', 'aborted'))); }));
    const s = new AgentSession('ws-1', CID, { api: { agent }, loadRows: jest.fn().mockResolvedValue([user('u', 'long job', 'req-C')]), makeId: () => 'req-C' });
    const run = s.run('long job', 'anthropic/claude-sonnet'); await flush();
    expect(s.getState().running).toBe(true);
    s.cancel(); await run;
    expect(seen.aborted).toBe(true);
    expect(s.getState().turns[0].status).toBe('cancelled');
    expect(s.getState().running).toBe(false);
  });
  it('a stream that ends without done/error is "unconfirmed", and API errors are shown, not hidden', async () => {
    const empty = new AgentSession('ws-1', CID, { api: { agent: jest.fn().mockResolvedValue(undefined) }, loadRows: jest.fn().mockResolvedValue([]), makeId: () => 'r1' });
    await empty.run('x', 'auto');
    expect(empty.getState().turns[0].status).toBe('unconfirmed');
    const poor = new AgentSession('ws-1', CID, { api: { agent: jest.fn().mockRejectedValue(new ApiError(402, 'You are out of credits', 'out_of_credits')) }, loadRows: jest.fn().mockResolvedValue([]), makeId: () => 'r2' });
    await poor.run('x', 'auto');
    expect(poor.getState().turns[0]).toMatchObject({ status: 'error', error: 'You are out of credits' });
  });
  it('ignores empty prompts and does not start a second run while one is active', async () => {
    const agent = jest.fn(() => new Promise<void>(() => undefined));
    const s = new AgentSession('ws-1', CID, { api: { agent }, loadRows: jest.fn().mockResolvedValue([]), makeId: () => `r${agent.mock.calls.length}` });
    await s.run('   ', 'auto'); expect(agent).not.toHaveBeenCalled();
    void s.run('a', 'auto'); await flush(); void s.run('b', 'auto'); await flush();
    expect(agent).toHaveBeenCalledTimes(1);
  });
});

describe('TerminalSession', () => {
  type Handlers = { onEvent: (e: ExecEvent) => void; signal?: AbortSignal };
  const mk = (exec: (id: string, body: Record<string, unknown>, h: Handlers) => Promise<void>) => {
    const api = { exec: jest.fn(exec), sendInput: jest.fn().mockResolvedValue({ ok: true }), interrupt: jest.fn().mockResolvedValue({ ok: true }), kill: jest.fn().mockResolvedValue({ ok: true }) };
    return { api, term: new TerminalSession('ws-1', api as never) };
  };
  const text = (t: TerminalSession) => t.getState().buffer.lines.map((l) => `${l.kind}:${l.text}`);

  it('streams stdout and stderr and shows the REAL exit code', async () => {
    const { term, api } = mk(async (_i, _b, h) => { h.onEvent({ type: 'start', processId: '9' }); h.onEvent({ type: 'stdout', data: 'v20\n' }); h.onEvent({ type: 'stderr', data: 'warn\n' }); h.onEvent({ type: 'exit', code: 127, durationMs: 1500 }); });
    await term.run('node -v');
    expect(api.exec).toHaveBeenCalledWith('ws-1', { command: 'node -v', background: false }, expect.anything());
    expect(text(term)).toEqual(['in:$ node -v', 'out:v20', 'err:warn', 'sys:[exit 127 · 1.5s]']);
    expect(term.getState().running).toBe(false);
  });
  it('sends the chosen working folder', async () => {
    const { term, api } = mk(async () => undefined);
    term.setCwd('app'); await term.run('ls');
    expect(api.exec.mock.calls[0][1]).toEqual({ command: 'ls', background: false, cwd: 'app' });
  });
  it('background runs track the pid and can be interrupted / killed afterwards', async () => {
    const { term, api } = mk(async (_i, _b, h) => { h.onEvent({ type: 'start', processId: '555' }); });
    await term.run('npm run dev', true);
    expect(term.getState().background).toEqual([{ pid: '555', command: 'npm run dev' }]);
    await term.interrupt('555'); await term.kill('555');
    expect(api.interrupt).toHaveBeenCalledWith('ws-1', '555');
    expect(api.kill).toHaveBeenCalledWith('ws-1', '555');
    expect(term.getState().background).toEqual([]);
  });
  it('sends stdin to the running process, and Ctrl+C targets its pid', async () => {
    let finish!: () => void;
    const { term, api } = mk((_i, _b, h) => new Promise<void>((r) => { h.onEvent({ type: 'start', processId: '31' }); finish = r; }));
    const run = term.run('python ask.py'); await flush();
    expect(term.getState()).toMatchObject({ running: true, processId: '31' });
    await term.sendInput('yes');
    expect(api.sendInput).toHaveBeenCalledWith('ws-1', '31', 'yes\n');
    await term.interrupt();
    expect(api.interrupt).toHaveBeenCalledWith('ws-1', '31');
    finish(); await run;
  });
  it('cancel aborts the stream and records "[cancelled]"', async () => {
    const { term } = mk((_i, _b, h) => new Promise<void>((_r, rej) => { h.signal!.addEventListener('abort', () => rej(new ApiError(0, 'Cancelled', 'aborted'))); }));
    const run = term.run('sleep 100'); await flush();
    term.cancel(); await run;
    expect(text(term).pop()).toBe('sys:[cancelled]');
    expect(term.getState().running).toBe(false);
  });
  it('a stream that ends without an exit event is flagged as unconfirmed; exec errors are surfaced', async () => {
    const { term } = mk(async (_i, _b, h) => { h.onEvent({ type: 'stdout', data: 'partial' }); });
    await term.run('x');
    expect(text(term).pop()).toMatch(/unconfirmed/);
    const bad = mk(async (_i, _b, h) => { h.onEvent({ type: 'error', message: 'The command could not be run.' }); });
    await bad.term.run('y');
    expect(bad.term.getState().error).toBe('The command could not be run.');
  });
  it('control failures (process gone) show the backend error', async () => {
    const { term, api } = mk(async () => undefined);
    api.interrupt.mockRejectedValue(new ApiError(404, 'That process is not running', 'process_not_found'));
    await term.interrupt('1234');
    expect(term.getState().error).toBe('That process is not running');
  });
  it('very long output stays bounded', async () => {
    const { term } = mk(async (_i, _b, h) => { for (let i = 0; i < 6000; i++) h.onEvent({ type: 'stdout', data: `row ${i}\n` }); h.onEvent({ type: 'exit', code: 0, durationMs: 1 }); });
    await term.run('yes');
    expect(term.getState().buffer.lines.length).toBeLessThanOrEqual(3000);
  });
});

describe('EditorSession (file open / save)', () => {
  const file = (content: string, version = 'v1', extra: Partial<FileContent> = {}): FileContent => ({ path: 'src/a.ts', content, size: content.length, truncated: false, binary: false, version, ...extra });

  it('opens a file, tracks dirty state and saves to the workspace with the version', async () => {
    const api = { read: jest.fn().mockResolvedValue(file('let a = 1;')), write: jest.fn().mockResolvedValue({ ok: true, version: 'v2' }) };
    const e = new EditorSession('ws-1', api);
    await e.open('src/a.ts');
    expect(api.read).toHaveBeenCalledWith('ws-1', 'src/a.ts');
    expect(e.dirty).toBe(false);
    e.edit('let a = 2;\nlet b = 3;');
    expect(e.dirty).toBe(true);
    await expect(e.save()).resolves.toBe(true);
    expect(api.write).toHaveBeenCalledWith('ws-1', 'src/a.ts', 'let a = 2;\nlet b = 3;', 'v1');
    expect(e.dirty).toBe(false);
    expect(e.getState()).toMatchObject({ saving: false, error: null });
    expect(e.getState().file?.version).toBe('v2');
    expect(e.getState().savedAt).not.toBeNull();
  });
  it('warns instead of switching files when there are unsaved changes; force discards', async () => {
    const api = { read: jest.fn().mockResolvedValueOnce(file('one')).mockResolvedValueOnce(file('two', 'v9', { path: 'b.ts' })), write: jest.fn() };
    const e = new EditorSession('ws-1', api);
    await e.open('src/a.ts'); e.edit('one edited');
    await expect(e.open('b.ts')).resolves.toBe(false);
    expect(e.getState().text).toBe('one edited'); // untouched
    expect(api.read).toHaveBeenCalledTimes(1);
    await expect(e.open('b.ts', true)).resolves.toBe(true);
    expect(e.getState().text).toBe('two');
  });
  it('shows save errors; a 409 version_conflict offers reload/overwrite and overwrite omits the version', async () => {
    const api = { read: jest.fn().mockResolvedValue(file('a')), write: jest.fn().mockRejectedValueOnce(new ApiError(409, 'The file changed since you opened it. Reload and try again.', 'version_conflict')).mockResolvedValueOnce({ ok: true, version: 'v3' }) };
    const e = new EditorSession('ws-1', api);
    await e.open('src/a.ts'); e.edit('mine');
    await expect(e.save()).resolves.toBe(false);
    expect(e.getState()).toMatchObject({ conflict: true, error: expect.stringContaining('changed') });
    expect(e.dirty).toBe(true); // my edits are not lost
    await expect(e.save(true)).resolves.toBe(true);
    expect(api.write).toHaveBeenLastCalledWith('ws-1', 'src/a.ts', 'mine', undefined);
    expect(e.getState().conflict).toBe(false);
  });
  it('binary and truncated files are read-only and cannot be saved', async () => {
    for (const extra of [{ binary: true }, { truncated: true }]) {
      const api = { read: jest.fn().mockResolvedValue(file('abc', 'v1', extra)), write: jest.fn() };
      const e = new EditorSession('ws-1', api); await e.open('big.bin');
      expect(e.readOnly).toBe(true);
      e.edit('changed'); expect(e.dirty).toBe(false);
      await expect(e.save()).resolves.toBe(false);
      expect(api.write).not.toHaveBeenCalled();
    }
  });
  it('open failure shows the backend error and keeps no stale file', async () => {
    const api = { read: jest.fn().mockRejectedValue(new ApiError(400, 'Path escapes the workspace', 'path_escape')), write: jest.fn() };
    const e = new EditorSession('ws-1', api); await e.open('../x');
    expect(e.getState()).toMatchObject({ error: 'Path escapes the workspace', file: null, loading: false });
  });
});
