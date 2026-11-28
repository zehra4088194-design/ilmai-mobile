import { supabase } from '@/services/supabase';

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
  if (code) {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) throw error;
    return data.session;
  }

  const accessToken = value('access_token');
  const refreshToken = value('refresh_token');
  if (accessToken && refreshToken) {
    const { data, error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
    if (error) throw error;
    return data.session;
  }

  return null;
}
