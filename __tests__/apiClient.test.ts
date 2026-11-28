import { ApiClient } from '@/services/api/client';
import { ApiError } from '@/services/api/errors';

jest.mock('expo/fetch', () => ({ fetch: jest.fn() }));

const res = (status: number, body: unknown, ok = status < 400) => ({ status, ok, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)), headers: new Headers() }) as unknown as Response;
const make = (fetchImpl: jest.Mock, extra: Partial<ConstructorParameters<typeof ApiClient>[0]> = {}) =>
  new ApiClient({ baseUrl: 'https://api.test', getToken: async () => 'tok', fetchImpl: fetchImpl as unknown as typeof fetch, ...extra });

describe('ApiClient', () => {
  it('sends the bearer token and parses JSON', async () => {
    const f = jest.fn().mockResolvedValue(res(200, { ok: true }));
    await expect(make(f).get('/api/me', { query: { a: 1, b: undefined } })).resolves.toEqual({ ok: true });
    expect(f.mock.calls[0][0]).toBe('https://api.test/api/me?a=1');
    expect(f.mock.calls[0][1].headers.Authorization).toBe('Bearer tok');
  });
  it('parses {error, code} into ApiError', async () => {
    const f = jest.fn().mockResolvedValue(res(402, { error: 'No credits', code: 'out_of_credits' }));
    const e = await make(f).post('/api/chat', {}).catch((x) => x);
    expect(e).toBeInstanceOf(ApiError);
    expect(e).toMatchObject({ status: 402, code: 'out_of_credits', message: 'No credits' });
    expect((e as ApiError).isOutOfCredits).toBe(true);
  });
  it('retries idempotent GETs on 503 but never POSTs', async () => {
    const get = jest.fn().mockResolvedValueOnce(res(503, {})).mockResolvedValueOnce(res(200, { n: 1 }));
    await expect(make(get).get('/x')).resolves.toEqual({ n: 1 });
    const post = jest.fn().mockResolvedValue(res(503, {}));
    await expect(make(post).post('/x', {})).rejects.toMatchObject({ status: 503 });
    expect(post).toHaveBeenCalledTimes(1);
  });
  it('refreshes once on 401 then retries', async () => {
    const f = jest.fn().mockResolvedValueOnce(res(401, { error: 'x' })).mockResolvedValueOnce(res(200, { fine: 1 }));
    const onUnauthorized = jest.fn().mockResolvedValue(true);
    await expect(make(f, { onUnauthorized }).get('/x')).resolves.toEqual({ fine: 1 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
  it('maps network failures to status 0', async () => {
    const f = jest.fn().mockRejectedValue(new TypeError('Network request failed'));
    const e = await make(f).post('/x', {}).catch((x) => x);
    expect(e).toMatchObject({ status: 0, code: 'network' });
  });
  it('streams plain-text chunks', async () => {
    const enc = new TextEncoder();
    const chunks = [enc.encode('Hel'), enc.encode('lo')];
    const body = { getReader: () => ({ read: async () => (chunks.length ? { done: false, value: chunks.shift() } : { done: true, value: undefined }) }) };
    const sf = jest.fn().mockResolvedValue({ status: 200, ok: true, headers: new Headers({ 'x-ilm-model': 'openai/gpt' }), body });
    const out: string[] = [];
    const h = await new ApiClient({ baseUrl: 'https://api.test', getToken: async () => 't', streamFetchImpl: sf as never }).stream('/api/chat', {}, { onText: (c) => out.push(c) });
    expect(out.join('')).toBe('Hello');
    expect(h.get('x-ilm-model')).toBe('openai/gpt');
  });
  it('sends a JSON body with DELETE (project asset removal contract)', async () => {
    const f = jest.fn().mockResolvedValue(res(200, { ok: true }));
    await make(f).request('DELETE', '/api/projects/p1/assets', { body: { assetId: 'a1' } });
    expect(f.mock.calls[0][1]).toMatchObject({ method: 'DELETE', body: JSON.stringify({ assetId: 'a1' }) });
    expect(f.mock.calls[0][1].headers['Content-Type']).toBe('application/json');
  });
  it('does not retry a timed-out POST (image generation must stay idempotent via requestId)', async () => {
    const f = jest.fn().mockRejectedValue(new TypeError('boom'));
    await expect(make(f).post('/api/generate/image', {}, { retries: 0 })).rejects.toMatchObject({ status: 0 });
    expect(f).toHaveBeenCalledTimes(1);
  });
});
