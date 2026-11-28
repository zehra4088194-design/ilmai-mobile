import { useState } from 'react';
import { Link } from 'expo-router';
import { Button, TextField, Text } from '@/components';
import { AuthShell, useSubmit } from '@/features/auth/AuthForm';
import { useAuth } from '@/features/auth/AuthProvider';

export default function SignIn() {
  const { signIn, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { busy, error, run, setError } = useSubmit();
  const submit = () => run(async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address.'); return; }
    if (!password) { setError('Enter your password.'); return; }
    await signIn(email, password);
  });
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue with Ilm AI" error={error}
      footer={<Text muted style={{ textAlign: 'center' }}>New here? <Link href="/sign-up" style={{ color: '#16a34a' }}>Create an account</Link></Text>}>
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" />
      <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={submit} />
      <Button title="Sign in" onPress={submit} loading={busy} fullWidth />
      <Button title="Continue with Google" variant="outline" onPress={() => run(signInWithGoogle)} loading={busy} fullWidth />
      <Link href="/forgot-password" style={{ textAlign: 'center', color: '#16a34a' }}>Forgot password?</Link>
    </AuthShell>
  );
}
