import { fetch as streamFetch } from 'expo/fetch';
import { ApiError, parseErrorBody } from './errors';

export type TokenProvider = () => Promise<string | null>;
export type ApiClientOptions = {
  baseUrl: string;
  getToken: TokenProvider;
  /** Called once after a 401; return true if a fresh token is now available (the request is retried once). */
  onUnauthorized?: () => Promise<boolean>;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  streamFetchImpl?: typeof streamFetch;
};
export type RequestOptions = { query?: Record<string, string | number | boolean | undefined>; body?: unknown; signal?: AbortSignal; timeoutMs?: number; retries?: number };

const RETRYABLE = new Set([502, 503, 504]);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Combines an optional caller signal with a timeout. */
function withTimeout(signal: AbortSignal | undefined, ms: number): { signal: AbortSignal; done: () => void; timedOut: () => boolean } {
  const ctrl = new AbortController();
  let fired = false;
  const timer = setTimeout(() => { fired = true; ctrl.abort(); }, ms);
  const onAbort = () => ctrl.abort();
  if (signal) { if (signal.aborted) ctrl.abort(); else signal.addEventListener('abort', onAbort, { once: true }); }
  return { signal: ctrl.signal, timedOut: () => fired, done: () => { clearTimeout(timer); signal?.removeEventListener('abort', onAbort); } };
}

export class ApiClient {
  private readonly o: Required<Pick<ApiClientOptions, 'timeoutMs'>> & ApiClientOptions;
  constructor(options: ApiClientOptions) { this.o = { timeoutMs: 20000, ...options }; }

  url(path: string, query?: RequestOptions['query']): string {
    const qs = query ? Object.entries(query).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&') : '';
    return `${this.o.baseUrl}${path}${qs ? `?${qs}` : ''}`;
  }

  private async headers(extra?: Record<string, string>): Promise<Record<string, string>> {
    const token = await this.o.getToken();
    return { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
  }

  async request<T>(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', path: string, opts: RequestOptions = {}): Promise<T> {
    const retries = opts.retries ?? (method === 'GET' ? 2 : 0);
    let refreshed = false;
    for (let attempt = 0; ; attempt += 1) {
      const t = withTimeout(opts.signal, opts.timeoutMs ?? this.o.timeoutMs);
      try {
        const res = await (this.o.fetchImpl ?? fetch)(this.url(path, opts.query), {
          method, signal: t.signal,
          headers: await this.headers(opts.body !== undefined ? { 'Content-Type': 'application/json' } : undefined),
          body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        });
        if (res.status === 401 && !refreshed && this.o.onUnauthorized) {
          refreshed = true;
          if (await this.o.onUnauthorized()) continue;
        }
        if (!res.ok) {
          const err = parseErrorBody(res.status, await res.text().catch(() => ''));
          if (RETRYABLE.has(res.status) && attempt < retries) { await sleep(400 * 2 ** attempt); continue; }
          throw err;
        }
        const text = await res.text();
        return (text ? JSON.parse(text) : {}) as T;
      } catch (e) {
        if (e instanceof ApiError) throw e;
        if (opts.signal?.aborted) throw new ApiError(0, 'Cancelled', 'aborted');
        if (attempt < retries) { await sleep(400 * 2 ** attempt); continue; }
        throw new ApiError(0, t.timedOut() ? 'The request timed out. Please try again.' : 'Network problem. Check your connection and try again.', t.timedOut() ? 'timeout' : 'network');
      } finally { t.done(); }
    }
  }

  get<T>(path: string, opts?: RequestOptions) { return this.request<T>('GET', path, opts); }
  post<T>(path: string, body?: unknown, opts?: RequestOptions) { return this.request<T>('POST', path, { ...opts, body: body ?? {} }); }
  patch<T>(path: string, body: unknown, opts?: RequestOptions) { return this.request<T>('PATCH', path, { ...opts, body }); }
  delete<T>(path: string, opts?: RequestOptions) { return this.request<T>('DELETE', path, opts); }

  /**
   * POST that streams a plain-text response (the web `/api/chat` contract). `onText` receives decoded chunks.
   * Resolves with the response headers when the stream ends.
   */
  async stream(path: string, body: unknown, handlers: { onText: (chunk: string) => void; onHeaders?: (h: Headers) => void; signal?: AbortSignal; idleTimeoutMs?: number; timeoutMs?: number }): Promise<Headers> {
    let refreshed = false;
    for (;;) {
      const t = withTimeout(handlers.signal, handlers.timeoutMs ?? 5 * 60 * 1000);
      try {
        const res = await (this.o.streamFetchImpl ?? streamFetch)(this.url(path), {
          method: 'POST', signal: t.signal,
          headers: await this.headers({ 'Content-Type': 'application/json', Accept: 'text/plain' }),
          body: JSON.stringify(body),
        });
        if (res.status === 401 && !refreshed && this.o.onUnauthorized) {
          refreshed = true;
          if (await this.o.onUnauthorized()) continue;
        }
        if (!res.ok) throw parseErrorBody(res.status, await res.text().catch(() => ''));
        handlers.onHeaders?.(res.headers as unknown as Headers);
        if (!res.body) { const all = await res.text(); if (all) handlers.onText(all); return res.headers as unknown as Headers; }
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = dec.decode(value, { stream: true });
          if (chunk) handlers.onText(chunk);
        }
        const tail = dec.decode();
        if (tail) handlers.onText(tail);
        return res.headers as unknown as Headers;
      } catch (e) {
        if (e instanceof ApiError) throw e;
        if (handlers.signal?.aborted) throw new ApiError(0, 'Cancelled', 'aborted');
        throw new ApiError(0, t.timedOut() ? 'The response took too long.' : 'Connection lost while streaming. Please try again.', t.timedOut() ? 'timeout' : 'network');
      } finally { t.done(); }
    }
  }

  /** Authenticated POST that returns a binary response (PPTX/PDF exports). */
  async postRaw(path: string, body: unknown, opts: { signal?: AbortSignal; timeoutMs?: number } = {}): Promise<{ bytes: Uint8Array; headers: Headers }> {
    let refreshed = false;
    for (;;) {
      const t = withTimeout(opts.signal, opts.timeoutMs ?? 120000);
      try {
        const res = await (this.o.streamFetchImpl ?? streamFetch)(this.url(path), {
          method: 'POST', signal: t.signal,
          headers: await this.headers({ 'Content-Type': 'application/json', Accept: '*/*' }),
          body: JSON.stringify(body),
        });
        if (res.status === 401 && !refreshed && this.o.onUnauthorized) {
          refreshed = true;
          if (await this.o.onUnauthorized()) continue;
        }
        if (!res.ok) throw parseErrorBody(res.status, await res.text().catch(() => ''));
        return { bytes: new Uint8Array(await res.arrayBuffer()), headers: res.headers as unknown as Headers };
      } catch (e) {
        if (e instanceof ApiError) throw e;
        if (opts.signal?.aborted) throw new ApiError(0, 'Cancelled', 'aborted');
        throw new ApiError(0, t.timedOut() ? 'The file export timed out.' : 'Could not download the exported file.', t.timedOut() ? 'timeout' : 'network');
      } finally { t.done(); }
    }
  }

  /** Raw-bytes POST (used by the media upload proxy, which requires exact Content-Length and a matching Content-Type). */
  async postBytes<T>(path: string, bytes: Uint8Array, contentType: string, opts: { signal?: AbortSignal; timeoutMs?: number } = {}): Promise<T> {
    const t = withTimeout(opts.signal, opts.timeoutMs ?? 120000);
    try {
      const res = await (this.o.streamFetchImpl ?? streamFetch)(this.url(path), {
        method: 'POST', signal: t.signal,
        headers: await this.headers({ 'Content-Type': contentType }),
        body: bytes as unknown as BodyInit,
      });
      if (!res.ok) throw parseErrorBody(res.status, await res.text().catch(() => ''));
      return JSON.parse((await res.text()) || '{}') as T;
    } catch (e) {
      if (e instanceof ApiError) throw e;
      throw new ApiError(0, t.timedOut() ? 'The upload timed out.' : 'Upload failed. Check your connection.', 'network');
    } finally { t.done(); }
  }
}
