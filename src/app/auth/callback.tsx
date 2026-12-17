import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { Button, Screen, Text, Logo } from '@/components';
import { useTheme } from '@/theme/ThemeProvider';
import { useAuth } from '@/features/auth/AuthProvider';
import { completeAuthRedirect } from '@/features/auth/authRedirect';

export default function AuthCallback() {
  const params = useLocalSearchParams<{ code?: string | string[]; error?: string | string[]; error_description?: string | string[] }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { session } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(true);
  const code = Array.isArray(params.code) ? params.code[0] : params.code;
  const providerError = Array.isArray(params.error_description) ? params.error_description[0] : params.error_description
    ?? (Array.isArray(params.error) ? params.error[0] : params.error);

  useEffect(() => {
    let alive = true;
    const finish = async () => {
      try {
        if (providerError) throw new Error(providerError);
        const url = Linking.getLinkingURL() ?? await Linking.getInitialURL();
        const session = code
          ? await completeAuthRedirect(`ilmai://auth/callback?code=${encodeURIComponent(code)}`)
          : url ? await completeAuthRedirect(url) : null;
        if (!session) throw new Error('The confirmation link is incomplete or expired. Open the newest email and try again.');
        // Wait for the AuthProvider and protected navigator to observe this session.
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Could not complete sign-in. Please try again.');
      } finally {
        if (alive) setWorking(false);
      }
    };
    void finish();
    return () => { alive = false; };
  }, [code, providerError]);

  useEffect(() => {
    if (!working && !error && session) router.replace('/(app)/(tabs)');
  }, [error, router, session, working]);

  return (
    <Screen style={{ alignItems: 'center', justifyContent: 'center', padding: 28 }}>
      <Logo size={64} />
      {working ? <><ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} /><Text muted style={{ marginTop: 12 }}>Confirming your Ilm AI account…</Text></> : error ? <>
        <Text variant="title" style={{ marginTop: 20 }}>Confirmation failed</Text>
        <Text muted style={{ textAlign: 'center', marginTop: 8 }}>{error}</Text>
        <Button title="Back to sign in" onPress={() => router.replace(session ? '/(app)/(tabs)' : '/(auth)/sign-in')} style={{ marginTop: 20 }} />
      </> : <Text style={{ marginTop: 20 }}>You are signed in. Opening Ilm AI…</Text>}
    </Screen>
  );
}
