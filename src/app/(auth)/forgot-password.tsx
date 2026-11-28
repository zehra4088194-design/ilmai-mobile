import { useState } from 'react';
import { Link } from 'expo-router';
import { Button, TextField } from '@/components';
import { AuthShell, useSubmit } from '@/features/auth/AuthForm';
import { useAuth } from '@/features/auth/AuthProvider';

export default function ForgotPassword() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const { busy, error, run, setError } = useSubmit();
  const submit = () => run(async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address.'); return; }
    await resetPassword(email);
    setInfo('If that email has an account, a reset link is on its way. Open it on this device to choose a new password in Ilm AI.');
  });
  return (
    <AuthShell title="Reset password" subtitle="We'll email you a reset link" error={error} info={info}
      footer={<Link href="/sign-in" style={{ textAlign: 'center', color: '#16a34a' }}>Back to sign in</Link>}>
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <Button title="Send reset link" onPress={submit} loading={busy} fullWidth />
    </AuthShell>
  );
}
