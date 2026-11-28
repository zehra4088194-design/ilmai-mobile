/** Normalised API failure. `code` mirrors the web API's `{ error, code }` body. */
export class ApiError extends Error {
  constructor(public readonly status: number, message: string, public readonly code?: string, public readonly issues?: string[]) {
    super(message);
    this.name = 'ApiError';
  }
  get isAuth() { return this.status === 401; }
  get isOutOfCredits() { return this.status === 402 || this.code === 'out_of_credits'; }
  get isPlanLocked() { return this.status === 403 && this.code === 'plan_required'; }
  get isNetwork() { return this.status === 0; }
}

type ErrorBody = { error?: unknown; code?: unknown; issues?: unknown };

export function parseErrorBody(status: number, text: string): ApiError {
  let body: ErrorBody = {};
  try { body = JSON.parse(text) as ErrorBody; } catch { /* non-JSON body */ }
  const message = typeof body.error === 'string' && body.error ? body.error : defaultMessage(status);
  const issues = Array.isArray(body.issues) ? body.issues.filter((i): i is string => typeof i === 'string') : undefined;
  return new ApiError(status, message, typeof body.code === 'string' ? body.code : undefined, issues);
}

export function defaultMessage(status: number): string {
  if (status === 0) return 'Network problem. Check your connection and try again.';
  if (status === 401) return 'Please sign in again.';
  if (status === 402) return 'You are out of credits.';
  if (status === 403) return 'This is not available on your plan.';
  if (status === 404) return 'Not found.';
  if (status === 413) return 'That file is too large.';
  if (status === 429) return 'Too many requests. Please wait a moment.';
  if (status >= 500) return 'Ilm AI is having trouble right now. Please try again.';
  return `Request failed (${status}).`;
}

export const toMessage = (e: unknown): string => (e instanceof Error ? e.message : 'Something went wrong.');
