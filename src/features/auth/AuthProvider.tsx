import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/services/supabase';
import { meApi } from '@/services/api';
import type { Me } from '@/types/api';
import { completeAuthRedirect } from './authRedirect';

// Completes any in-flight browser auth session when the app is opened by a deep link.
WebBrowser.maybeCompleteAuthSession();

type AuthValue = {
  session: Session | null; me: Me | null; loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<{ needsConfirmation: boolean }>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<void>;
};
const Ctx = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const userId = session?.user.id;
  const requestVersion = useRef(0);
  const pending = useRef<{ id: string; promise: Promise<void> } | null>(null);
  const refreshMe = useCallback(async () => {
    if (!userId) return;
    if (pending.current?.id === userId) return pending.current.promise;
    const version = ++requestVersion.current;
    const promise = (async () => {
      try {
        const profile = await meApi.get();
        if (version === requestVersion.current && profile.id === userId) setMe(profile);
      } catch {
        // Keep the last verified account snapshot during transient failures.
        // Server still authorizes every usage and payment action independently.
      }
    })();
    pending.current = { id: userId, promise };
    try { await promise; }
    finally { if (pending.current?.promise === promise) pending.current = null; }
  }, [userId]);

  // Restore the encrypted Supabase session and keep refresh-token rotation tied to app state.
  useEffect(() => {
    let alive = true;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (alive) setSession(nextSession);
    });
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      setSession(error ? null : data.session);
      setLoading(false);
    }).catch(() => {
      if (alive) { setSession(null); setLoading(false); }
    });

    const syncRefresh = (state: string | null | undefined) => {
      if (state === 'active') supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    };
    syncRefresh(AppState.currentState);
    const app = AppState.addEventListener('change', syncRefresh);
    return () => { alive = false; sub.subscription.unsubscribe(); app.remove(); supabase.auth.stopAutoRefresh(); };
  }, []);

  useEffect(() => {
    if (!userId) return undefined;
    // Foreground refresh only, with coalesced requests. Do not change balances on the client.
    let timer: ReturnType<typeof setInterval> | undefined;
    const stop = () => { if (timer !== undefined) clearInterval(timer); timer = undefined; };
    const start = () => {
      stop();
      void refreshMe();
      timer = setInterval(() => { void refreshMe(); }, 5000);
    };
    if (AppState.currentState === 'active') start();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') start(); else stop();
    });
    return () => { requestVersion.current += 1; pending.current = null; stop(); listener.remove(); };
  }, [userId, refreshMe]);

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw error;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const redirectTo = Linking.createURL('auth/callback') || 'ilmai://auth/callback';
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
    });
    if (error) throw error;
    if (!data.url) throw new Error('Google sign-in is not available right now.');

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    if (result.type === 'cancel' || result.type === 'dismiss') return;
    if (result.type !== 'success' || !result.url) throw new Error('Google sign-in did not return to Ilm AI. Please try again.');
    const nextSession = await completeAuthRedirect(result.url);
    if (!nextSession) throw new Error('Google sign-in finished without a session. Please try again.');
  }, []);

  const signUp = useCallback(async (name: string, email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(), password,
      options: {
        data: { full_name: name.trim() },
        emailRedirectTo: Linking.createURL('auth/callback'),
      },
    });
    if (error) throw error;
    return { needsConfirmation: !data.session };
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: Linking.createURL('auth/reset-password'),
    });
    if (error) throw error;
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    requestVersion.current += 1;
    setMe(null);
  }, []);

  const value = useMemo<AuthValue>(() => ({
    session, me: me && session?.user.id === me.id ? me : null, loading, refreshMe,
    signIn, signInWithGoogle, signUp, resetPassword, signOut,
  }), [session, me, loading, refreshMe, signIn, signInWithGoogle, signUp, resetPassword, signOut]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside <AuthProvider>');
  return v;
}
