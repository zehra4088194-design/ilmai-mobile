import { useState } from 'react';
import { Link } from 'expo-router';
import { Button, TextField, Text } from '@/components';
import { AuthShell, useSubmit } from '@/features/auth/AuthForm';
import { useAuth } from '@/features/auth/AuthProvider';

export default function SignUp() {
  const { signUp, signInWithGoogle } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [info, setInfo] = useState<string | null>(null);
  const { busy, error, run, setError } = useSubmit();
  const submit = () => run(async () => {
    if (!name.trim()) { setError('Enter your name.'); return; }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Enter a valid email address.'); return; }
    if (password.length < 8) { setError('Use at least 8 characters for your password.'); return; }
    const r = await signUp(name, email, password);
    if (r.needsConfirmation) { setPassword(''); setInfo('Check your email and open the confirmation link on this device. Ilm AI will finish signing you in.'); }
  });
  return (
    <AuthShell title="Create your account" error={error} info={info}
      footer={<Text muted style={{ textAlign: 'center' }}>Have an account? <Link href="/sign-in" style={{ color: '#16a34a' }}>Sign in</Link></Text>}>
      <TextField label="Name" value={name} onChangeText={setName} autoComplete="name" />
      <TextField label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
      <TextField label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" onSubmitEditing={submit} />
      <Button title="Create account" onPress={submit} loading={busy} fullWidth />
      <Button title="Continue with Google" variant="outline" onPress={() => run(() => signInWithGoogle('signup'))} loading={busy} fullWidth />
    </AuthShell>
  );
}
