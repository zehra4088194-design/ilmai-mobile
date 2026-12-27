import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import * as Speech from 'expo-speech';
import { Button, Card, Chip, ErrorBanner, ListRow, Screen, Text, TextField } from '@/components';
import { env } from '@/config/env';
import { onlinePlayTransactionBusy } from '@/services/onlinePlayBilling';
import { router } from 'expo-router';
import { AdsPrivacyOptions } from '@/features/ads/AdvertisementBanner';
import { useAuth } from '@/features/auth/AuthProvider';
import { loadVoicePrefs, saveVoicePrefs } from '@/features/voice/voicePrefs';
import { profileApi } from '@/services/profile';
import { toMessage, usageApi } from '@/services/api';
import { useAsync } from '@/hooks/useAsync';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { fmtDate, fmtNum } from '@/utils/format';
import { ACCENTS, DEFAULT_APPEARANCE, HEADING_COLORS, isHexColor, LOADERS, THEME_FAMILIES, type Appearance } from '@/theme/appearance';
import { useTheme } from '@/theme/ThemeProvider';
import { DEFAULT_VOICE_PREFS, listVoiceOptions, voiceGender, type DeviceVoice, type VoicePrefs } from '@/utils/voice';

const LEGAL = [['Privacy policy', '/privacy'], ['Terms of service', '/terms'], ['Refund policy', '/refunds'], ['Cookie policy', '/cookies'], ['Acceptable use', '/acceptable-use'], ['Contact support', '/contact']] as const;

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return <View style={{ gap: 8 }}><View><Text variant="heading">{title}</Text>{hint ? <Text variant="caption" muted>{hint}</Text> : null}</View>{children}</View>;
}
const Row = ({ children }: { children: React.ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
function Dot({ color, selected, onPress, label }: { color: string; selected: boolean; onPress: () => void; label: string }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected }} onPress={onPress} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: color, borderWidth: selected ? 3 : 1, borderColor: selected ? colors.primary : colors.border }} />;
}
function Stepper({ label, value, step, min, max, onChange }: { label: string; value: number; step: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ flex: 1 }}>{label}: {value.toFixed(1)}×</Text>
      <Button title="−" variant="outline" style={{ minHeight: 38, minWidth: 44 }} onPress={() => onChange(Math.max(min, +(value - step).toFixed(1)))} />
      <Button title="+" variant="outline" style={{ minHeight: 38, minWidth: 44 }} onPress={() => onChange(Math.min(max, +(value + step).toFixed(1)))} />
    </View>
  );
}

function CustomColor({ label, current, onApply }: { label: string; current: string; onApply: (color: string) => void }) {
  const [draft, setDraft] = useState('');
  const valid = isHexColor(draft.trim());
  return <View style={{ gap: 6 }}>
    <TextField label={label} value={draft} onChangeText={setDraft} autoCapitalize="none" autoCorrect={false} maxLength={7}
      placeholder={isHexColor(current) ? current : '#171717'} error={draft.length === 7 && !valid ? 'Use a six-digit hex colour, e.g. #22c55e.' : null} />
    <Button title="Apply custom colour" variant="outline" disabled={!valid} onPress={() => { onApply(draft.trim().toLowerCase()); setDraft(''); }} />
  </View>;
}

/** Website Settings parity: profile name, appearance (synced with the account), voice, account and legal links. */
export default function Settings() {
  const { appearance: a, setAppearance } = useTheme();
  const { me, signOut, refreshMe, requestPasswordChange } = useAuth();
  const [edited, setName] = useState<string | null>(null);
  const name = edited ?? me?.name ?? '';
  const [saving, setSaving] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordStatus, setPasswordStatus] = useState<'sent' | 'failed' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [voice, setVoice] = useState<VoicePrefs>(DEFAULT_VOICE_PREFS);
  const [voices, setVoices] = useState<DeviceVoice[]>([]);
  const usage = useAsync(() => usageApi.get(30, 12));
  useRefreshOnFocus(usage.reload);

  useEffect(() => {
    void loadVoicePrefs().then(setVoice);
    Speech.getAvailableVoicesAsync().then((v) => setVoices(listVoiceOptions(v as DeviceVoice[]))).catch(() => undefined);
  }, []);

  const set = (patch: Partial<Appearance>) => setAppearance(patch);
  const updateVoice = (patch: Partial<VoicePrefs>) => setVoice((p) => { const next = { ...p, ...patch }; void saveVoicePrefs(next); return next; });

  const saveName = async () => {
    setSaving(true); setNote(null);
    try { await profileApi.updateName(name); await refreshMe(); setNote('Name saved.'); } catch (e) { setNote(toMessage(e)); } finally { setSaving(false); }
  };

  const sendPasswordChange = async () => {
    if (passwordBusy || passwordStatus === 'sent' || !me?.email) return;
    setPasswordBusy(true); setPasswordStatus(null);
    try { await requestPasswordChange(); setPasswordStatus('sent'); }
    catch { setPasswordStatus('failed'); }
    finally { setPasswordBusy(false); }
  };

  return (
    <Screen edges={[]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 22 }} keyboardShouldPersistTaps="handled">
        <Section title="Credit balances">
          {usage.data ? <Card style={{ gap: 8 }}>
            <Text variant="label" muted>Available shared plan credits</Text>
            <Text variant="heading">{fmtNum(usage.data.balances.plan)}</Text>
            {usage.data.balances.periodEnd ? <Text variant="caption" muted>Expires {fmtDate(usage.data.balances.periodEnd)}</Text> : null}
            <Text variant="label" muted>Available wallet credits</Text>
            <Text variant="heading">{fmtNum(usage.data.balances.wallet)}</Text>
            <Text variant="caption" muted>Purchased and top-up credits remain separate from monthly plan credits.</Text>
          </Card> : null}
          {usage.loading ? <Text muted>Loading balances…</Text> : null}
          {usage.error ? <ErrorBanner message={usage.error} onRetry={usage.reload} /> : null}
        </Section>
        <Button title="Plans & credits" variant="outline" onPress={() => router.push('/plans')} />
        <Section title="Profile" hint="The name shown across Ilm AI.">
          <TextField value={name} onChangeText={setName} placeholder="Display name" maxLength={80} />
          <Button title={saving ? 'Saving…' : 'Save name'} disabled={saving || !name.trim() || name.trim() === (me?.name ?? '')} onPress={() => void saveName()} />
          {note ? <Text variant="caption" muted>{note}</Text> : null}
        </Section>

        <Section title="Appearance" hint="Saved to your account, so the website shows the same theme.">
          <Text variant="label" muted>Theme mode</Text>
          <Row>{(['system', 'light', 'dark'] as const).map((m) => <Chip key={m} label={m[0].toUpperCase() + m.slice(1)} selected={a.mode === m} onPress={() => set({ mode: m })} />)}</Row>
          <Text variant="label" muted>Theme collection</Text>
          <Row>{THEME_FAMILIES.map((f) => <Chip key={f.id} label={f.label} selected={a.family === f.id} onPress={() => set({ family: f.id, accent: f.id === 'classic' ? 'neutral' : f.swatches[1], monochrome: false })} />)}</Row>
          <Text variant="label" muted>Accent colour</Text>
          <Row>{ACCENTS.map((c) => <Dot key={c.id} color={c.swatch} label={c.label} selected={a.accent === c.id && !(a.monochrome && c.id !== '#a1a1aa')} onPress={() => set({ accent: c.id, monochrome: c.id === '#a1a1aa' })} />)}</Row>
          <CustomColor label="Custom accent colour" current={a.accent} onApply={(accent) => set({ accent, monochrome: false })} />
          <Chip label={a.monochrome ? 'Monochrome enabled' : 'Use black, white & grey only'} selected={a.monochrome} onPress={() => set({ monochrome: !a.monochrome })} />
          <Text variant="label" muted>Heading colour</Text>
          <Row>{HEADING_COLORS.map((c) => <Chip key={c.value} label={c.label} selected={a.headingColor === c.value} onPress={() => set({ headingColor: c.value })} />)}</Row>
          <CustomColor label="Custom heading colour" current={a.headingColor} onApply={(headingColor) => set({ headingColor })} />
          <Text variant="label" muted>Heading style</Text>
          <Row>{(['auto', 'serif', 'handwritten', 'minimal'] as const).map((s) => <Chip key={s} label={s[0].toUpperCase() + s.slice(1)} selected={a.headingStyle === s} onPress={() => set({ headingStyle: s })} />)}</Row>
          <Text variant="label" muted>Answer font</Text>
          <Row>{([['sans', 'Clean sans'], ['serif', 'Elegant serif'], ['mono', 'Mono']] as const).map(([v, l]) => <Chip key={v} label={l} selected={a.font === v} onPress={() => set({ font: v })} />)}</Row>
          <Text variant="label" muted>Code font size</Text>
          <Row>{([['small', 'Small'], ['medium', 'Normal'], ['large', 'Large']] as const).map(([v, l]) => <Chip key={v} label={l} selected={a.codeFontSize === v} onPress={() => set({ codeFontSize: v })} />)}</Row>
          <Text variant="label" muted>Loading animation</Text>
          <Row>{LOADERS.map((l) => <Chip key={l.id} label={l.label} selected={a.loader === l.id} onPress={() => set({ loader: l.id })} />)}</Row>
          <Card style={{ gap: 8 }}>
            <Text variant="heading">Live preview</Text>
            <Text variant="heading" color={a.headingColor === 'auto' ? undefined : a.headingColor}>Beautiful headings for your answers</Text>
            <Text muted>Paragraph text · links · accent buttons</Text>
            <Button title="Reset defaults" variant="outline" onPress={() => set(DEFAULT_APPEARANCE)} />
          </Card>
        </Section>

        <Section title="Voice" hint="How Ilm AI reads answers aloud. Saved on this device.">
          <Row>{(['female', 'male', 'any'] as const).map((g) => <Chip key={g} label={g[0].toUpperCase() + g.slice(1)} selected={voice.gender === g} onPress={() => updateVoice({ gender: g, voiceId: '' })} />)}</Row>
          <Stepper label="Speed" value={voice.rate} step={0.1} min={0.6} max={1.4} onChange={(rate) => updateVoice({ rate })} />
          <Stepper label="Pitch" value={voice.pitch} step={0.1} min={0.7} max={1.3} onChange={(pitch) => updateVoice({ pitch })} />
          {voices.length ? (
            <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled>
              <ListRow title="Automatic" subtitle="Best voice for the language" selected={!voice.voiceId} onPress={() => updateVoice({ voiceId: '' })} />
              {voices.slice(0, 40).map((v) => <ListRow key={v.identifier} title={v.name} subtitle={`${v.language}${voiceGender(v) !== 'unknown' ? ` · ${voiceGender(v)}` : ''}`} selected={voice.voiceId === v.identifier} onPress={() => updateVoice({ voiceId: v.identifier })} />)}
            </ScrollView>
          ) : null}
          <Button title="Test voice" variant="outline" onPress={() => { void Speech.stop(); Speech.speak('Hello! I am Ilm AI, your study buddy.', { voice: voice.voiceId || undefined, rate: voice.rate, pitch: voice.pitch }); }} />
        </Section>

        <Section title="Account">
          <Card><Text>{me?.email ?? '—'}</Text><Text variant="caption" muted>Plan: {me?.plan ?? '—'}</Text></Card>
          <Card style={{ gap: 8 }}>
            <Text variant="label">Change password</Text>
            <Text muted>Verify your email first. Your password applies to both Ilm AI Online and Study.</Text>
            {passwordStatus === 'sent' ? <Text>Check your inbox and spam folder. Open the email on this device to continue.</Text> : <Button title="Send password change email" variant="outline" loading={passwordBusy} disabled={passwordBusy || !me?.email} onPress={() => Alert.alert('Change password?', `Send a secure password change link to ${me?.email}?`, [{text:'Cancel',style:'cancel'},{text:'Send email',onPress:()=>void sendPasswordChange()}])} />}
            {passwordStatus === 'failed' ? <>
              <Text muted>Could not send the link. If browser verification is required, use the secure website reset page.</Text>
              <Button title="Open secure password reset" variant="outline" onPress={() => void Linking.openURL(`${env.siteUrl}/forgot-password`).catch(() => Alert.alert('Unable to open password reset','Visit ilmai.online/forgot-password.'))} />
            </> : null}
          </Card>
          <ListRow title="Delete account" subtitle="Request permanent deletion of your Ilm AI account and data" onPress={() => { if (onlinePlayTransactionBusy()) { Alert.alert('Membership in progress','Finish or cancel the Google Play transaction first.'); return; } void Linking.openURL(`${env.siteUrl}/delete-account`).catch(() => Alert.alert('Unable to open deletion page', 'Visit https://ilmai.online/delete-account in your browser.')); }} />
          <Button title="Sign out" variant="outline" onPress={() => Alert.alert('Sign out?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => void signOut() }])} />
        </Section>

        {usage.data ? <Section title="Recent activity">
          {usage.data.rows.length ? usage.data.rows.map((row) => <ListRow key={row.id} title={row.model || row.kind} subtitle={`${row.kind} · −${fmtNum(row.credits)} credits · ${fmtDate(row.createdAt)}`} />) : <Text muted>Nothing yet.</Text>}
        </Section> : null}
        <Section title="Legal & support">
          <AdsPrivacyOptions />
          <View>{LEGAL.map(([title, path]) => <ListRow key={path} title={title} onPress={() => void Linking.openURL(`${env.siteUrl}${path}`)} />)}</View>
        </Section>
      </ScrollView>
    </Screen>
  );
}
