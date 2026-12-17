import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, Share, View } from 'react-native';
import { Image } from 'expo-image';
import { Button, Card, Chip, EmptyState, ErrorBanner, ListRow, OptionRow, Screen, Sheet, Text, TextField } from '@/components';
import { CreativeTemplates } from '@/features/studio/CreativeTemplates';
import { applyStudioTemplate } from '@/utils/creativeTemplates';
import { useAsync } from '@/hooks/useAsync';
import { ApiError, imageApi, mediaApi, newRequestId, toMessage } from '@/services/api';
import { pickImage } from '@/features/chat/pickFile';
import type { GeneratedAsset } from '@/types/api';
import { useTheme } from '@/theme/ThemeProvider';

/** Native Photo Studio. Options shown are exactly what the selected model reports as supported. */
export default function PhotoStudio() {
  const { colors } = useTheme();
  const models = useAsync(() => imageApi.models());
  const [modelId, setModelId] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [negative, setNegative] = useState('');
  const [aspect, setAspect] = useState<string>();
  const [resolution, setResolution] = useState<string>();
  const [quality, setQuality] = useState<string>();
  const [format, setFormat] = useState<string>();
  const [count, setCount] = useState<string>();
  const [refs, setRefs] = useState<{ id: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<GeneratedAsset[]>([]);
  // Same id on retry => the server de-duplicates instead of charging twice.
  const [requestId, setRequestId] = useState(() => newRequestId());

  const list = useMemo(() => models.data?.models ?? [], [models.data]);
  const active = useMemo(() => list.find((m) => m.id === (modelId ?? models.data?.defaultModel ?? list[0]?.id)) ?? null, [list, modelId, models.data]);
  const has = (p: string) => !!active?.parameters.includes(p);
  const opt = active?.parameterOptions;
  const selectModel = (id: string) => { setModelId(id); setAspect(undefined); setResolution(undefined); setQuality(undefined); setFormat(undefined); setCount(undefined); setRefs([]); setPickerOpen(false); };

  const generate = async () => {
    if (!active || busy) return;
    setBusy(true); setError(null);
    try {
      const r = await imageApi.generate({
        requestId, prompt: prompt.trim(), model: active.id,
        negativePrompt: has('negative_prompt') && negative.trim() ? negative.trim() : undefined,
        aspectRatio: aspect, resolution, quality,
        outputFormat: format as 'png' | 'jpeg' | 'webp' | 'avif' | undefined,
        count: count ? Number(count) : 1,
        referenceAssetIds: refs.length ? refs.map((x) => x.id) : undefined,
      });
      setResults(r.assets); setRequestId(newRequestId());
    } catch (e) {
      // 409 = the previous identical request is still running; keep the id so a retry is safe.
      setError(e instanceof ApiError && e.status === 409 ? 'Your previous request is still being processed. Wait a minute, then tap Generate again.' : toMessage(e));
    } finally { setBusy(false); }
  };

  const addRef = async () => {
    try {
      const f = await pickImage();
      if (!f) return;
      const id = await mediaApi.upload(f);
      setRefs((r) => [...r, { id, name: f.name }].slice(0, 4));
    } catch (e) { setError(toMessage(e)); }
  };

  if (models.loading && !models.data) return <Screen edges={[]}><ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /></Screen>;
  if (models.error) return <Screen edges={[]}><View style={{ padding: 16 }}><ErrorBanner message={models.error} onRetry={models.reload} /></View></Screen>;
  if (!active) return <Screen edges={[]}><EmptyState icon="image-outline" title="No image models available" message="The administrator has not enabled any image model yet." /></Screen>;

  return (
    <Screen edges={[]} keyboard>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 4 }}>
          <Text variant="label" muted>Model</Text>
          <ListRow title={active.name} subtitle={active.description} onPress={() => setPickerOpen(true)} />
        </Card>
        <CreativeTemplates kind="image_template" disabled={busy} onSelect={(template) => {
          const next = applyStudioTemplate('image_template', prompt, template);
          if (next === null) { setError('This template would exceed the 6,000 character prompt limit. Shorten the prompt first.'); return; }
          setPrompt(next); setError(null);
        }} />
        <TextField label="Describe your image" value={prompt} onChangeText={setPrompt} multiline numberOfLines={4} maxLength={6000} placeholder="A watercolor of Badshahi Mosque at sunrise…" style={{ minHeight: 100, textAlignVertical: 'top' }} />
        {has('negative_prompt') ? <TextField label="Negative prompt (optional)" value={negative} onChangeText={setNegative} maxLength={1200} /> : null}
        {has('aspect_ratio') ? <OptionRow label="Aspect ratio" options={opt?.aspect_ratio ?? []} value={aspect} onChange={setAspect} /> : null}
        {has('resolution') ? <OptionRow label="Resolution" options={opt?.resolution ?? []} value={resolution} onChange={setResolution} /> : null}
        {has('quality') ? <OptionRow label="Quality" options={opt?.quality ?? []} value={quality} onChange={setQuality} /> : null}
        {has('output_format') ? <OptionRow label="Format" options={opt?.output_format ?? []} value={format} onChange={setFormat} /> : null}
        {has('n') ? <OptionRow label="Images" options={opt?.n ?? []} value={count} onChange={setCount} /> : null}
        {has('image_urls') ? (
          <View style={{ gap: 8 }}>
            <Text variant="label" muted>Reference images (up to 4)</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {refs.map((r) => <Chip key={r.id} label={`${r.name} ✕`} selected onPress={() => setRefs((x) => x.filter((y) => y.id !== r.id))} />)}
              {refs.length < 4 ? <Chip label="+ Add image" onPress={() => void addRef()} /> : null}
            </View>
          </View>
        ) : null}
        {error ? <ErrorBanner message={error} /> : null}
        <Button title={busy ? 'Generating… this can take a few minutes' : 'Generate'} onPress={() => void generate()} loading={busy} disabled={prompt.trim().length < 3} fullWidth />
        {results.length ? (
          <View style={{ gap: 12 }}>
            {results.map((a) => (
              <Card key={a.id} style={{ padding: 8, gap: 8 }}>
                <Image source={{ uri: a.url }} style={{ width: '100%', aspectRatio: 1, borderRadius: 14 }} contentFit="contain" />
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button title="Open" variant="outline" onPress={() => void Linking.openURL(a.url)} style={{ flex: 1, minHeight: 40 }} />
                  <Button title="Share" variant="outline" onPress={() => void Share.share({ message: a.url })} style={{ flex: 1, minHeight: 40 }} />
                </View>
              </Card>
            ))}
            <Text variant="caption" muted style={{ textAlign: 'center' }}>Saved to your Library. Links expire after a few minutes; reopen from Library later.</Text>
          </View>
        ) : null}
      </ScrollView>
      <Sheet visible={pickerOpen} onClose={() => setPickerOpen(false)} title="Image model">
        <ScrollView>{list.map((m) => <ListRow key={m.id} title={m.name} subtitle={m.description} selected={m.id === active.id} onPress={() => selectModel(m.id)} />)}</ScrollView>
      </Sheet>
    </Screen>
  );
}
