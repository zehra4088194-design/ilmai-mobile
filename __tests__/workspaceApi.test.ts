const mockGetSession = jest.fn();
const mockRefreshSession = jest.fn();
jest.mock('@/services/supabase', () => ({ supabase: { auth: { getSession: (...a: unknown[]) => mockGetSession(...a), refreshSession: (...a: unknown[]) => mockRefreshSession(...a) } } }));
const mockStreamFetch = jest.fn();
jest.mock('expo/fetch', () => ({ fetch: (...a: unknown[]) => mockStreamFetch(...a) }));
jest.mock('expo-file-system', () => ({ File: class {}, Paths: {} }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid' }));

import { workspaceApi } from '@/services/api';
import type { AgentEvent, ExecEvent } from '@/types/workspace';

const CID = '11111111-1111-4111-8111-111111111111';
const WID = '22222222-2222-4222-8222-222222222222';
const json = (status: number, body: unknown) => ({ status, ok: status < 400, text: async () => JSON.stringify(body), headers: new Headers() }) as unknown as Response;
const WS = { id: WID, conversationId: CID, status: 'running', createdAt: '', lastActivityAt: '', pausedAt: null, expiresAt: null, lastCheckpointAt: null, error: null, usage: { computeSeconds: 0, storageBytes: 0, limitStorageBytes: 1, creditsUsed: 0 } };
const enc = new TextEncoder();
/** A streaming Response whose body yields the given string chunks. */
const streamRes = (chunks: string[], status = 200, headers = new Headers()) => {
  let i = 0;
  return { status, ok: status < 400, headers, text: async () => chunks.join(''), body: { getReader: () => ({ read: async () => (i < chunks.length ? { done: false, value: enc.encode(chunks[i++]) } : { done: true, value: undefined }) }) } };
};

let fetchMock: jest.Mock;
beforeEach(() => {
  mockGetSession.mockReset().mockResolvedValue({ data: { session: { access_token: 'tok-1' } } });
  mockRefreshSession.mockReset();
  mockStreamFetch.mockReset();
  fetchMock = jest.fn();
  (global as unknown as { fetch: unknown }).fetch = fetchMock;
});

describe('workspaceApi — authentication', () => {
  it('sends the Supabase access token as a Bearer header on every request', async () => {
    fetchMock.mockResolvedValue(json(200, { workspace: null }));
    await workspaceApi.lookup(CID);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer tok-1');
  });
  it('refreshes the session once on 401 and retries with the new token', async () => {
    fetchMock.mockResolvedValueOnce(json(401, { error: 'x' })).mockResolvedValueOnce(json(200, { workspace: WS }));
    mockRefreshSession.mockResolvedValue({ data: { session: { access_token: 'tok-2' } }, error: null });
    mockGetSession.mockResolvedValueOnce({ data: { session: { access_token: 'tok-1' } } }).mockResolvedValue({ data: { session: { access_token: 'tok-2' } } });
    await expect(workspaceApi.get(WID)).resolves.toMatchObject({ id: WID });
    expect(mockRefreshSession).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer tok-2');
  });
  it('streaming calls also carry the Bearer token', async () => {
    mockStreamFetch.mockResolvedValue(streamRes(['']));
    await workspaceApi.agent(WID, { prompt: 'hi', model: 'auto', requestId: 'r' }, { onEvent: () => undefined });
    expect(mockStreamFetch.mock.calls[0][1].headers.Authorization).toBe('Bearer tok-1');
  });
});

describe('workspaceApi — lookup / create / mapping', () => {
  it('lookup is a read-only GET for exactly the conversation id and returns null when none exists', async () => {
    fetchMock.mockResolvedValue(json(200, { workspace: null }));
    await expect(workspaceApi.lookup(CID)).resolves.toBeNull();
    expect(fetchMock.mock.calls[0][0]).toBe(`https://ilmai.online/api/workspaces/by-conversation/${CID}`);
    expect(fetchMock.mock.calls[0][1].method).toBe('GET');
  });
  it('ensure is the idempotent POST on the same by-conversation route and is never auto-retried', async () => {
    fetchMock.mockResolvedValue(json(503, { error: 'busy' }));
    await expect(workspaceApi.ensure(CID)).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(1); // a POST that may have created a sandbox is not blindly retried
    expect(fetchMock.mock.calls[0][0]).toBe(`https://ilmai.online/api/workspaces/by-conversation/${CID}`);
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
  });
  it('returns the backend workspace object unchanged', async () => {
    fetchMock.mockResolvedValue(json(200, { workspace: WS }));
    await expect(workspaceApi.ensure(CID)).resolves.toEqual(WS);
  });
});

describe('workspaceApi — checkpoints, files, preview', () => {
  it('checkpoint uses POST /checkpoint and returns the updated workspace', async () => {
    fetchMock.mockResolvedValue(json(200, { workspace: { ...WS, lastCheckpointAt: '2026-11-29T10:00:00Z' } }));
    const w = await workspaceApi.checkpoint(WID);
    expect(fetchMock.mock.calls[0][0]).toBe(`https://ilmai.online/api/workspaces/${WID}/checkpoint`);
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(w.lastCheckpointAt).toBe('2026-11-29T10:00:00Z');
  });
  it('lists a folder with the path query and parses entries', async () => {
    fetchMock.mockResolvedValue(json(200, { entries: [{ name: 'src', path: 'src', kind: 'dir' }] }));
    await expect(workspaceApi.list(WID, 'src/lib')).resolves.toEqual([{ name: 'src', path: 'src', kind: 'dir' }]);
    expect(fetchMock.mock.calls[0][0]).toBe(`https://ilmai.online/api/workspaces/${WID}/files?path=src%2Flib`);
  });
  it('saves with path, content and the optimistic-concurrency version; omits version when overwriting', async () => {
    fetchMock.mockResolvedValue(json(200, { ok: true, version: 'v2' }));
    await workspaceApi.write(WID, 'a.ts', 'x', 'v1');
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ path: 'a.ts', content: 'x', version: 'v1' });
    await workspaceApi.write(WID, 'a.ts', 'x');
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ path: 'a.ts', content: 'x' });
    expect(fetchMock.mock.calls[0][0]).toBe(`https://ilmai.online/api/workspaces/${WID}/files/write`);
  });
  it('maps mkdir/delete/move/search to the real routes and bodies', async () => {
    fetchMock.mockResolvedValue(json(200, { ok: true, hits: [] }));
    await workspaceApi.mkdir(WID, 'd'); await workspaceApi.remove(WID, 'd'); await workspaceApi.move(WID, 'a', 'b/c'); await workspaceApi.search(WID, 'foo bar');
    const calls = fetchMock.mock.calls.map((c) => [c[0].replace(`https://ilmai.online/api/workspaces/${WID}`, ''), c[1].body && JSON.parse(c[1].body)]);
    expect(calls).toEqual([['/files/mkdir', { path: 'd' }], ['/files/delete', { path: 'd' }], ['/files/move', { from: 'a', to: 'b/c' }], ['/files/search?q=foo%20bar', undefined]]);
  });
  it('preview posts the port and surfaces the backend refusal when nothing is listening', async () => {
    fetchMock.mockResolvedValueOnce(json(409, { error: 'Nothing is listening on port 3000. Start the server first (bind to 0.0.0.0).', code: 'port_not_listening' }));
    await expect(workspaceApi.preview(WID, 3000)).rejects.toMatchObject({ status: 409, code: 'port_not_listening' });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ port: 3000 });
    fetchMock.mockResolvedValueOnce(json(200, { port: 3000, url: 'https://3000-abc.e2b.app', expiresAt: null }));
    await expect(workspaceApi.preview(WID, 3000)).resolves.toMatchObject({ url: 'https://3000-abc.e2b.app' });
  });
  it('surfaces feature-flag / plan errors from the backend untouched', async () => {
    fetchMock.mockResolvedValue(json(403, { error: 'AI Workspace is not available right now', code: 'feature_disabled' }));
    await expect(workspaceApi.lookup(CID)).rejects.toMatchObject({ status: 403, code: 'feature_disabled', message: 'AI Workspace is not available right now' });
  });
});

describe('workspaceApi — NDJSON streaming', () => {
  it('agent: posts {prompt, model, requestId} and parses events split across chunks', async () => {
    mockStreamFetch.mockResolvedValue(streamRes([
      '{"type":"assistant","text":"Lo', 'oking"}\n{"type":"tool_call","id":"c1","name":"files_list","args":{"path":"."}}\n{"type":"tool_res',
      'ult","id":"c1","name":"files_list","result":{"ok":true,"entries":[]}}\n{"type":"done","iterations":1,"hitLimit":false}',
    ]));
    const events: AgentEvent[] = [];
    await workspaceApi.agent(WID, { prompt: 'inspect', model: 'auto', requestId: 'req-9' }, { onEvent: (e) => events.push(e) });
    expect(mockStreamFetch.mock.calls[0][0]).toBe(`https://ilmai.online/api/workspaces/${WID}/agent`);
    expect(JSON.parse(mockStreamFetch.mock.calls[0][1].body)).toEqual({ prompt: 'inspect', model: 'auto', requestId: 'req-9' });
    expect(events.map((e) => e.type)).toEqual(['assistant', 'tool_call', 'tool_result', 'done']);
  });
  it('exec: streams stdout/stderr/exit with the real exit code', async () => {
    mockStreamFetch.mockResolvedValue(streamRes(['{"type":"start","processId":"123"}\n{"type":"stdout","data":"hi\\n"}\n', '{"type":"stderr","data":"warn\\n"}\n{"type":"exit","code":3,"durationMs":40}\n']));
    const events: ExecEvent[] = [];
    await workspaceApi.exec(WID, { command: 'node x.js', background: false }, { onEvent: (e) => events.push(e) });
    expect(events).toEqual([{ type: 'start', processId: '123' }, { type: 'stdout', data: 'hi\n' }, { type: 'stderr', data: 'warn\n' }, { type: 'exit', code: 3, durationMs: 40 }]);
    expect(JSON.parse(mockStreamFetch.mock.calls[0][1].body)).toEqual({ command: 'node x.js', background: false });
  });
  it('turns a non-OK streaming response (e.g. out of credits) into an ApiError before any event', async () => {
    mockStreamFetch.mockResolvedValue({ status: 402, ok: false, headers: new Headers(), text: async () => JSON.stringify({ error: 'You are out of credits', code: 'out_of_credits' }) });
    const onEvent = jest.fn();
    await expect(workspaceApi.agent(WID, { prompt: 'x', model: 'auto', requestId: 'r' }, { onEvent })).rejects.toMatchObject({ status: 402, code: 'out_of_credits' });
    expect(onEvent).not.toHaveBeenCalled();
  });
  it('cancelling the AbortSignal rejects with code "aborted" (maps to cancellation in the UI)', async () => {
    const ac = new AbortController();
    mockStreamFetch.mockImplementation(async (_u: string, init: { signal: AbortSignal }) => ({
      status: 200, ok: true, headers: new Headers(), text: async () => '',
      body: { getReader: () => ({ read: () => new Promise((_r, rej) => init.signal.addEventListener('abort', () => rej(new Error('aborted')))) }) },
    }));
    const p = workspaceApi.exec(WID, { command: 'sleep 99' }, { onEvent: () => undefined, signal: ac.signal });
    setTimeout(() => ac.abort(), 5);
    await expect(p).rejects.toMatchObject({ code: 'aborted' });
  });
  it('terminal control routes use the processId contract', async () => {
    fetchMock.mockResolvedValue(json(200, { ok: true }));
    await workspaceApi.sendInput(WID, '77', 'yes\n'); await workspaceApi.interrupt(WID, '77'); await workspaceApi.kill(WID, '77');
    expect(fetchMock.mock.calls.map((c) => [c[0].split('/terminal/')[1], JSON.parse(c[1].body)])).toEqual([['input', { processId: '77', data: 'yes\n' }], ['interrupt', { processId: '77' }], ['kill', { processId: '77' }]]);
  });
});
