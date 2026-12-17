import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';

// Browser completion and the Router callback may both see the same redirect.
// Share only pending exchanges, without persisting credentials in a second store.
const pending = new Map<string, Promise<Session | null>>();

function singleFlight(key: string, operation: () => Promise<Session | null>) {
  const existing = pending.get(key);
  if (existing) return existing;
  const request = operation().finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}

/**
 * Completes a Supabase PKCE or implicit callback URL returned by Google OAuth, email
 * confirmation, or password recovery. OAuth codes are exchanged by Supabase Auth;
 * access tokens are never decoded or trusted locally.
 */
export async function completeAuthRedirect(url: string) {
  let parsed: URL;
  try { parsed = new URL(url); }
  catch { throw new Error('The sign-in link is invalid. Open the latest email and try again.'); }

  const query = new URLSearchParams(parsed.search);
  const fragment = new URLSearchParams(parsed.hash.replace(/^#/, ''));
  const value = (key: string) => query.get(key) ?? fragment.get(key);
  const authError = value('error_description') ?? value('error');
  if (authError) throw new Error(authError.replace(/\+/g, ' '));

  const code = value('code');
  if (code) return singleFlight('code:' + code, async () => {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return data.session;
  });

  const accessToken = value('access_token');
  const refreshToken = value('refresh_token');
  if (accessToken && refreshToken) return singleFlight('token:' + accessToken + ':' + refreshToken, async () => {
    const { data, error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    if (error) throw error;
    return data.session;
  });

  return null;
}
