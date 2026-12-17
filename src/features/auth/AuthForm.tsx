import { useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Button, Logo, Screen, Text } from '@/components';
import { ErrorBanner } from '@/components/ErrorBanner';

/** Shared chrome for sign-in / sign-up / forgot-password screens. */
export function AuthShell({ title, subtitle, children, error, info, footer }: { title: string; subtitle?: string; children: ReactNode; error?: string | null; info?: string | null; footer?: ReactNode }) {
  return (
    <Screen keyboard>
      <ScrollView contentContainerStyle={{ padding: 24, gap: 18, flexGrow: 1, justifyContent: 'center' }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: 8 }}><Logo size={64} /><Text variant="title">{title}</Text>{subtitle ? <Text muted style={{ textAlign: 'center' }}>{subtitle}</Text> : null}</View>
        {error ? <ErrorBanner message={error} /> : null}
        {info ? <Text style={{ textAlign: 'center' }}>{info}</Text> : null}
        {children}
        {footer}
      </ScrollView>
    </Screen>
  );
}

/** Runs an async submit with busy/error state. */
export function useSubmit() {
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (fn: () => Promise<void>) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true); setError(null);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); } finally { pending.current = false; setBusy(false); }
  };
  return { busy, error, run, setError };
}
export { Button };
