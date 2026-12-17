import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { Button, Screen, Text, TextField, Logo } from '@/components';
import { ErrorBanner } from '@/components/ErrorBanner';
import { useTheme } from '@/theme/ThemeProvider';
import { completeAuthRedirect } from '@/features/auth/authRedirect';
import { supabase } from '@/services/supabase';

export default function ResetPassword() {
  const params = useLocalSearchParams<{ code?: string | string[]; error?: string | string[]; error_description?: string | string[] }>();
  const router = useRouter();
  const { colors } = useTheme();
  const [ready, setReady] = useState(false);
  const [working, setWorking] = useState(true);
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const code = Array.isArray(params.code) ? params.code[0] : params.code;
  const providerError = Array.isArray(params.error_description) ? params.error_description[0] : params.error_description
    ?? (Array.isArray(params.error) ? params.error[0] : params.error);

  useEffect(() => {
    let alive = true;
    const prepare = async () => {
      try {
        if (providerError) throw new Error(providerError);
        const url = Linking.getLinkingURL() ?? await Linking.getInitialURL();
        const session = code
          ? await completeAuthRedirect(`ilmai://auth/reset-password?code=${encodeURIComponent(code)}`)
          : url ? await completeAuthRedirect(url) : null;
        if (!session) throw new Error('The reset link is incomplete or expired. Request a new password reset email.');
        if (alive) setReady(true);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Could not verify the reset link.');
      } finally { if (alive) setWorking(false); }
    };
    void prepare();
    return () => { alive = false; };
  }, [code, providerError]);

  const submit = async () => {
    if (saving) return;
    setError(null);
    if (password.length < 8) { setError('Use at least 8 characters for your new password.'); return; }
    if (password !== confirm) { setError('The passwords do not match.'); return; }
    setSaving(true);
    try {
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw updateError;
      router.replace('/(app)/(tabs)');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not update your password. Please try again.');
    } finally { setSaving(false); }
  };

  return (
    <Screen keyboard style={{ justifyContent: 'center', padding: 24 }}>
      <View style={{ alignItems: 'center', gap: 12 }}>
        <Logo size={64} />
        <Text variant="title">Choose a new password</Text>
        <Text muted style={{ textAlign: 'center' }}>Your password will be updated for your Ilm AI account.</Text>
      </View>
      {working ? <ActivityIndicator color={colors.primary} style={{ marginTop: 28 }} /> : ready ? <View style={{ gap: 14, marginTop: 28 }}>
        {error ? <ErrorBanner message={error} /> : null}
        <TextField label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
        <TextField label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" onSubmitEditing={submit} />
        <Button title="Update password" onPress={submit} loading={saving} fullWidth />
      </View> : <View style={{ gap: 14, marginTop: 28 }}>
        {error ? <ErrorBanner message={error} /> : null}
        <Button title="Back to sign in" variant="outline" onPress={() => router.replace('/(auth)/sign-in')} fullWidth />
      </View>}
    </Screen>
  );
}
