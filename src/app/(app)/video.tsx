import { FeatureGate } from '@/features/FeatureGate';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, Share, Switch, View } from 'react-native';
import { Button, Card, Chip, EmptyState, ErrorBanner, ListRow, OptionRow, Screen, Sheet, Text, TextField } from '@/components';
import { useVideoJob } from '@/features/studio/useVideoJob';
import { pickImage } from '@/features/chat/pickFile';
import { CreativeTemplates } from '@/features/studio/CreativeTemplates';
import { applyStudioTemplate } from '@/utils/creativeTemplates';
import { useAsync } from '@/hooks/useAsync';
import { mediaApi, newRequestId, toMessage, videoApi } from '@/services/api';
import { VIDEO_TERMINAL, type VideoJob } from '@/types/api';
import { useTheme } from '@/theme/ThemeProvider';

const LABEL: Record<string, string> = { queued: 'Queued', submitted: 'Submitted', processing: 'Generating…', downloading: 'Finishing…', storing: 'Saving…', ready: 'Ready', failed: 'Failed', cancelled: 'Cancelled', expired: 'Expired' };

function JobCard({ initial }: { initial: VideoJob }) {
  const { colors } = useTheme();
  const { job, error } = useVideoJob(VIDEO_TERMINAL.includes(initial.status) ? null : initial);
  const j = job ?? initial;
  const running = !VIDEO_TERMINAL.includes(j.status);
  return (
    <Card style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {running ? <ActivityIndicator size="small" color={colors.primary} /> : null}
        <Text variant="label" color={j.status === 'failed' ? colors.danger : undefined}>{LABEL[j.status] ?? j.status}</Text>
      </View>
      <Text variant="caption" muted numberOfLines={2}>{j.prompt}</Text>
      {j.error ? <Text variant="caption" color={colors.danger}>{j.error}</Text> : null}
      {error && running ? <Text variant="caption" muted>Cannot refresh status right now; retrying…</Text> : null}
      {j.downloadUrl ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button title="Watch / download" onPress={() => void Linking.openURL(j.downloadUrl!)} style={{ flex: 1, minHeight: 40 }} />
          <Button title="Share" variant="outline" onPress={() => void Share.share({ message: j.downloadUrl! })} style={{ flex: 1, minHeight: 40 }} />
        </View>
      ) : null}
    </Card>
  );
}

/** Native Video Studio: submit a job, then poll until it finishes (the real async API; nothing is simulated). */
function VideoStudio() {
  const { colors } = useTheme();
  const models = useAsync(() => videoApi.models());
  const jobs = useAsync(() => videoApi.list());
  const [modelId, setModelId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [duration, setDuration] = useState<number>();
  const [aspect, setAspect] = useState<string>();
  const [resolution, setResolution] = useState<string>();
  const [audio, setAudio] = useState(false);
  const [frame, setFrame] = useState<{ id: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState(() => newRequestId());
  const [fresh, setFresh] = useState<VideoJob[]>([]);

  const list = useMemo(() => models.data?.models ?? [], [models.data]);
  const active = useMemo(() => list.find((m) => m.id === (modelId ?? models.data?.defaultModel ?? list[0]?.id)) ?? null, [list, modelId, models.data]);
  const selectModel = (id: string) => { setModelId(id); setDuration(undefined); setAspect(undefined); setResolution(undefined); setAudio(false); setFrame(null); setPickerOpen(false); };

  const effectiveDuration = duration ?? active?.supportedDurations[0];
  const estimate = effectiveDuration && models.data?.creditsPerSecond ? effectiveDuration * models.data.creditsPerSecond : null;

  const submit = async () => {
    if (!active || busy) return;
    setBusy(true); setError(null);
    try {
      const job = await videoApi.create({ requestId, prompt: prompt.trim(), model: active.id, duration: effectiveDuration, aspectRatio: aspect, resolution, generateAudio: active.generateAudio ? audio : undefined, firstFrameAssetId: frame?.id });
      setFresh((f) => [job, ...f]); setRequestId(newRequestId()); setPrompt('');
    } catch (e) { setError(toMessage(e)); } finally { setBusy(false); }
  };
  const addFrame = async () => {
    try { const f = await pickImage(); if (!f) return; setFrame({ id: await mediaApi.upload(f), name: f.name }); } catch (e) { setError(toMessage(e)); }
  };

  if (models.loading && !models.data) return <Screen edges={[]}><ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /></Screen>;
  if (models.error) return <Screen edges={[]}><View style={{ padding: 16 }}><ErrorBanner message={models.error} onRetry={models.reload} /></View></Screen>;
  if (!active) return <Screen edges={[]}><EmptyState icon="videocam-outline" title="No video models available" message="The administrator has not enabled any video model yet." /></Screen>;

  const pastJobs = (jobs.data ?? []).filter((j) => !fresh.some((f) => f.id === j.id));
  return (
    <Screen edges={[]} keyboard>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        <Card><Text variant="label" muted>Model</Text><ListRow title={active.name} subtitle={active.description} onPress={() => setPickerOpen(true)} /></Card>
        <CreativeTemplates kind="video_template" disabled={busy} onSelect={(template) => {
          const next = applyStudioTemplate('video_template', prompt, template);
          if (next === null) { setError('This template would exceed the 6,000 character prompt limit. Shorten the prompt first.'); return; }
          setPrompt(next); setError(null);
        }} />
        <TextField label="Describe your video" value={prompt} onChangeText={setPrompt} multiline numberOfLines={4} maxLength={6000} style={{ minHeight: 100, textAlignVertical: 'top' }} />
        <OptionRow label="Duration (seconds)" options={active.supportedDurations} value={effectiveDuration} onChange={setDuration} />
        <OptionRow label="Aspect ratio" options={active.supportedAspectRatios} value={aspect} onChange={setAspect} />
        <OptionRow label="Resolution" options={active.supportedResolutions} value={resolution} onChange={setResolution} />
        {active.generateAudio ? <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={{ flex: 1 }}>Generate audio</Text><Switch value={audio} onValueChange={setAudio} trackColor={{ true: colors.primary }} /></View> : null}
        {active.supportedFrameImages.length ? (
          <View style={{ gap: 6 }}><Text variant="label" muted>First frame (optional)</Text>
            {frame ? <Chip label={`${frame.name} ✕`} selected onPress={() => setFrame(null)} /> : <Chip label="+ Add image" onPress={() => void addFrame()} />}</View>
        ) : null}
        {estimate ? <Text variant="caption" muted>Estimated cost: about {estimate} credits (final charge is decided by the server).</Text> : null}
        {error ? <ErrorBanner message={error} /> : null}
        <Button title="Generate video" onPress={() => void submit()} loading={busy} disabled={prompt.trim().length < 3} fullWidth />
        {[...fresh, ...pastJobs].length ? <Text variant="heading" style={{ marginTop: 8 }}>Your videos</Text> : null}
        {[...fresh, ...pastJobs].map((j) => <JobCard key={j.id} initial={j} />)}
      </ScrollView>
      <Sheet visible={pickerOpen} onClose={() => setPickerOpen(false)} title="Video model">
        <ScrollView>{list.map((m) => <ListRow key={m.id} title={m.name} subtitle={m.description} selected={m.id === active.id} onPress={() => selectModel(m.id)} />)}</ScrollView>
      </Sheet>
    </Screen>
  );
}

export default function ProtectedTool() {return <FeatureGate featureKey="video_generation"><VideoStudio /></FeatureGate>;}
