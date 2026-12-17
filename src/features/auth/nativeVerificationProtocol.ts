export type VerificationAction = 'login' | 'signup' | 'password_reset';
export type VerificationFlow = 'email' | 'google';
export type VerificationRequest = { action: VerificationAction; flow: VerificationFlow; nonce: string; url: string };

export function makeVerificationRequest(site: string, action: VerificationAction, flow: VerificationFlow, nonce: string): VerificationRequest {
  const url = new URL('/auth/native-verification', site);
  if (url.protocol !== 'https:') throw new Error('Security verification requires a secure Ilm AI website.');
  url.searchParams.set('action', action);
  url.searchParams.set('flow', flow);
  url.searchParams.set('nonce', nonce);
  return { action, flow, nonce, url: url.toString() };
}

export function matchesVerificationPage(request: VerificationRequest, currentUrl: string): boolean {
  try {
    const expected = new URL(request.url);
    const current = new URL(currentUrl);
    return expected.origin === current.origin && expected.pathname === current.pathname &&
      current.searchParams.get('nonce') === request.nonce &&
      current.searchParams.get('action') === request.action &&
      current.searchParams.get('flow') === request.flow;
  } catch { return false; }
}

type Result = { ok: true; token?: string } | { ok: false; error: string };

export function parseVerificationMessage(request: VerificationRequest, currentUrl: string, raw: string): Result | null {
  if (!matchesVerificationPage(request, currentUrl) || raw.length > 4096) return null;
  try {
    const msg = JSON.parse(raw) as { type?: unknown; nonce?: unknown; action?: unknown; flow?: unknown; status?: unknown; token?: unknown };
    if (msg.type !== 'ilmai-native-verification' || msg.nonce !== request.nonce || msg.action !== request.action || msg.flow !== request.flow) return null;
    if (msg.status === 'error') return { ok: false, error: 'Security verification is unavailable or new sign-ups are closed.' };
    if (msg.status === 'disabled') return { ok: true };
    if (request.flow === 'google') return msg.status === 'verified' ? { ok: true } : null;
    if (msg.status === 'token' && typeof msg.token === 'string' && msg.token.length > 0 && msg.token.length <= 2048) return { ok: true, token: msg.token };
    return null;
  } catch { return null; }
}
