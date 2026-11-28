import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Chip, ErrorBanner, Screen, Text, TextField } from '@/components';
import { newRequestId, presentationApi, toMessage } from '@/services/api';
import type { GammaResult, GammaStatus, PresentationDeck, PresentationSlide, StudioLanguage } from '@/types/api';
import { shareBytes } from '@/utils/files';
import { useModels } from '@/hooks/useModels';
import { useTheme } from '@/theme/ThemeProvider';

const LANGUAGES: StudioLanguage[] = ['English', 'Urdu', 'Roman Urdu'];
const DEFAULT_THEME = 'emerald' as const;
const cleanLines = (value: string) => value.split('\n').map((line) => line.trim()).filter(Boolean);

export function PresentationScreen() {
  const { colors } = useTheme();
  const models = useModels();
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(8);
  const [language, setLanguage] = useState<StudioLanguage>('English');
  const [selectedModel, setSelectedModel] = useState('auto');
  const [engine, setEngine] = useState<'ilm'|'gamma'>('ilm');
  const [gammaStatus, setGammaStatus] = useState<GammaStatus | null>(null);
  const [gammaId, setGammaId] = useState<string | null>(null);
  const [gammaResult, setGammaResult] = useState<GammaResult | null>(null);
  const [deck, setDeck] = useState<PresentationDeck | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const claudeModels = useMemo(() => models.models.filter((item) => !item.locked && /claude|anthropic/i.test(item.id + ' ' + item.name)), [models.models]);

  useEffect(() => {
    let active = true;
    presentationApi.gammaStatus().then((status) => { if (active) setGammaStatus(status); })
      .catch(() => { if (active) setGammaStatus({ configured: false, themes: [] }); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!gammaId) return undefined;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      try {
        const result = await presentationApi.gammaProgress(gammaId);
        if (!active) return;
        if (result.status === 'completed' && result.gammaUrl) {
          setGammaResult(result as GammaResult); setGammaId(null); setBusy(false); return;
        }
        if (result.status === 'failed') {
          setError(result.error || 'Gamma presentation generation failed.'); setGammaId(null); setBusy(false); return;
        }
      } catch (e) {
        if (active) setError(toMessage(e));
      }
      if (active) timer = setTimeout(poll, 5000);
    };
    void poll();
    return () => { active = false; if (timer) clearTimeout(timer); };
  }, [gammaId]);

  async function generate() {
    if (topic.trim().length < 3 || busy) return;
    setError(null); setBusy(true); setDeck(null); setGammaResult(null);
    try {
      if (engine === 'gamma') {
        const result = await presentationApi.startGamma({ requestId: newRequestId(), topic: topic.trim(), slides: count, language, exportAs: 'pptx', imageStyle: 'illustration', textAmount: 'detailed' });
        if (result.status === 'completed' && result.gammaUrl) {
          setGammaResult(result as GammaResult);
          setBusy(false);
        } else if (result.generationRequestId) {
          setGammaId(result.generationRequestId);
        } else {
          throw new Error('Gamma did not return a generation request.');
        }
      } else {
        const modelId = selectedModel === 'auto' ? undefined : selectedModel;
        const result = await presentationApi.generate({ requestId: newRequestId(), topic: topic.trim(), slides: count, language, ...(modelId ? { model: modelId } : {}) });
        setDeck(result.deck);
      }
    } catch (e) { setError(toMessage(e)); setBusy(false); }
    if (engine === 'ilm') setBusy(false);
  }

  function updateSlide(index: number, patch: Partial<PresentationSlide>) {
    setDeck((current) => current ? { ...current, slides: current.slides.map((slide, i) => i === index ? { ...slide, ...patch } : slide) } : current);
  }

  async function exportDeck(format: 'pptx'|'pdf') {
    if (!deck || exporting) return;
    setExporting(true); setError(null);
    try {
      const { bytes, headers } = await presentationApi.export({ format, language, theme: DEFAULT_THEME, deck });
      if (!bytes.length) throw new Error('The exported presentation file is empty.');
      const disposition = headers.get('content-disposition') || '';
      const match = /filename="?([^";]+)"?/i.exec(disposition);
      const filename = match?.[1] || `Ilm-AI-Presentation.${format}`;
      const mime = format === 'pptx' ? 'application/vnd.openxmlformats-officedocument.presentationml.presentation' : 'application/pdf';
      await shareBytes(bytes, filename, mime);
    } catch (e) { setError(toMessage(e)); }
    finally { setExporting(false); }
  }

  return (
    <Screen edges={[]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 4 }}>
          <Text variant="title">Presentation Studio</Text>
          <Text muted>Create, edit and export classroom-ready slide decks.</Text>
        </View>
        {error ? <ErrorBanner message={error} /> : null}
        {!deck && !gammaResult ? (
          <Card style={{ gap: 14 }}>
            <Text variant="heading">What should the presentation teach?</Text>
            <TextField label="Topic or brief" value={topic} onChangeText={setTopic} multiline numberOfLines={4} placeholder="e.g. Photosynthesis for Class 9 with diagrams and examples" />
            <View style={{ gap: 8 }}>
              <Text variant="label">Slide count</Text>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{[5, 8, 10, 12, 15, 20].map((n) => <Chip key={n} label={`${n}`} selected={count === n} onPress={() => setCount(n)} />)}</View>
            </View>
            <View style={{ gap: 8 }}>
              <Text variant="label">Language</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{LANGUAGES.map((lang) => <Chip key={lang} label={lang} selected={language === lang} onPress={() => setLanguage(lang)} />)}</View>
            </View>
            <View style={{ gap: 8 }}>
              <Text variant="label">Generation engine</Text>
              <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                <Chip label="Ilm AI Auto" selected={engine === 'ilm'} onPress={() => setEngine('ilm')} />
                <Chip label={gammaStatus?.configured ? 'Gamma' : 'Gamma (not connected)'} selected={engine === 'gamma'} onPress={() => gammaStatus?.configured && setEngine('gamma')} />
              </View>
              {engine === 'ilm' ? <>
                <Text variant="caption" muted>Choose Ilm AI Auto or an available Claude model.</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  <Chip label="Ilm AI Auto" selected={selectedModel === 'auto'} onPress={() => setSelectedModel('auto')} />
                  {claudeModels.map((item) => <Chip key={item.id} label={item.name} selected={selectedModel === item.id} onPress={() => setSelectedModel(item.id)} />)}
                </ScrollView>
                {!claudeModels.length ? <Text variant="caption" muted>Claude models are not currently enabled for this account. Ilm AI Auto remains available.</Text> : null}
              </> : <Text variant="caption" muted>Gamma uses the configured Gamma API key on the backend; its own plan/credits may also apply.</Text>}
            </View>
            <Button title={busy ? 'Generating…' : engine === 'gamma' ? 'Create with Gamma' : 'Generate presentation'} loading={busy} disabled={topic.trim().length < 3 || (engine === 'gamma' && gammaStatus?.configured !== true) || models.loading} fullWidth onPress={() => void generate()} />
            {busy ? <View style={{ alignItems: 'center', gap: 8 }}><ActivityIndicator color={colors.primary} /><Text muted variant="caption">{gammaId ? 'Gamma is designing your slides…' : 'Creating the complete slide deck…'}</Text></View> : null}
          </Card>
        ) : null}
        {deck ? <>
          <Card style={{ gap: 10 }}>
            <Text variant="heading">Edit your deck</Text>
            <TextField label="Presentation title" value={deck.title} onChangeText={(title) => setDeck((current) => current ? { ...current, title } : current)} />
            <Text variant="caption" muted>{deck.slides.length} slides · Model-generated content · Edits stay local until export</Text>
          </Card>
          {deck.slides.map((slide, index) => (
            <Card key={`${index}-${slide.type}`} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text variant="label" color={colors.primary}>{`SLIDE ${index + 1} · ${slide.type.replace('_', ' ').toUpperCase()}`}</Text>
                {index > 0 && index < deck.slides.length - 1 ? <Pressable onPress={() => setDeck((current) => current ? { ...current, slides: current.slides.filter((_, i) => i !== index) } : current)}><Ionicons name="trash-outline" size={19} color={colors.danger} /></Pressable> : null}
              </View>
              <TextField label="Slide heading" value={slide.title} onChangeText={(title) => updateSlide(index, { title })} />
              {slide.type === 'bullets' ? <TextField label="Bullet points (one per line)" value={slide.bullets.join('\n')} onChangeText={(value) => updateSlide(index, { bullets: cleanLines(value) })} multiline numberOfLines={5} /> : null}
              {slide.type === 'two_column' ? <>
                <TextField label="Left column" value={slide.left.join('\n')} onChangeText={(value) => updateSlide(index, { left: cleanLines(value) })} multiline numberOfLines={4} />
                <TextField label="Right column" value={slide.right.join('\n')} onChangeText={(value) => updateSlide(index, { right: cleanLines(value) })} multiline numberOfLines={4} />
              </> : null}
              {slide.type === 'quote' ? <TextField label="Quote" value={slide.quote} onChangeText={(quote) => updateSlide(index, { quote })} multiline /> : null}
              <TextField label="Presenter notes" value={slide.notes} onChangeText={(notes) => updateSlide(index, { notes })} multiline numberOfLines={3} />
            </Card>
          ))}
          <Button title="+ Add bullet slide" variant="outline" fullWidth onPress={() => setDeck((current) => current ? { ...current, slides: [...current.slides.slice(0, -1), { type: 'bullets', title: 'New slide', bullets: ['Add a point'], left: [], right: [], quote: '', notes: '' }, current.slides[current.slides.length - 1]] } : current)} />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Button title="Export PPTX" fullWidth loading={exporting} disabled={exporting} onPress={() => void exportDeck('pptx')} /></View>
            <View style={{ flex: 1 }}><Button title="Export PDF" variant="outline" fullWidth loading={exporting} disabled={exporting} onPress={() => void exportDeck('pdf')} /></View>
          </View>
          <Button title="Start another presentation" variant="ghost" fullWidth onPress={() => { setDeck(null); setTopic(''); }} />
        </> : null}
        {gammaResult ? <Card style={{ gap: 12 }}>
          <Text variant="heading">Your Gamma presentation is ready</Text>
          <Text muted>{gammaResult.slideCount ?? count} slides · {gammaResult.creditsCharged} Ilm AI credits</Text>
          <Button title="Open in Gamma" fullWidth onPress={() => void Linking.openURL(gammaResult.gammaUrl)} />
          {gammaResult.exportUrl ? <Button title={`Open ${gammaResult.exportAs?.toUpperCase() || 'export'}`} variant="outline" fullWidth onPress={() => void Linking.openURL(gammaResult.exportUrl!)} /> : null}
          <Button title="Create another" variant="ghost" fullWidth onPress={() => { setGammaResult(null); setTopic(''); }} />
        </Card> : null}
      </ScrollView>
    </Screen>
  );
}
