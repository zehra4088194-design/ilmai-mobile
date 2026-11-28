import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Chip, EmptyState, ErrorBanner, Screen, Text, TextField } from '@/components';
import { useModels } from '@/hooks/useModels';
import { newRequestId, toMessage, websiteApi } from '@/services/api';
import type { WebsiteResponse } from '@/types/api';
import { shareBytes } from '@/utils/files';
import { createZip } from '@/utils/zip';
import { useTheme } from '@/theme/ThemeProvider';

const CODE_FAMILIES = /deepseek|qwen|yi-|glm|zhipu|kimi|moonshot|minimax|stepfun|internlm|baichuan|doubao|hunyuan/i;
const PAGE_OPTIONS = ['Home','About','Services','Products','Pricing','Portfolio','Gallery','Blog','FAQ','Contact'];
const FEATURE_OPTIONS = ['Contact form','WhatsApp call-to-action','Product search','Shopping cart UI','Testimonials','FAQ accordion','Newsletter signup','Dashboard UI','Booking form','Search and filters'];
const STYLE_OPTIONS = ['Modern and minimal','Premium editorial','Playful and colourful','Corporate professional','Elegant and luxurious','Bold and futuristic'];

export function WebsiteBuilderScreen() {
  const { colors } = useTheme();
  const catalog = useModels();
  const codeModels = useMemo(() => catalog.models.filter((model) => !model.locked && CODE_FAMILIES.test(\`\${model.id} \${model.name}\`) && (model.outputModalities ?? ['text']).includes('text')), [catalog.models]);
  const [websiteName, setWebsiteName] = useState('');
  const [idea, setIdea] = useState('');
  const [industry, setIndustry] = useState('');
  const [audience, setAudience] = useState('');
  const [goal, setGoal] = useState('');
  const [pages, setPages] = useState<string[]>(['Home','About','Services','Contact']);
  const [style, setStyle] = useState(STYLE_OPTIONS[0]);
  const [language, setLanguage] = useState('English');
  const [tone, setTone] = useState('Professional and friendly');
  const [features, setFeatures] = useState(['Contact form','WhatsApp call-to-action','Testimonials','FAQ accordion']);
  const [contentDetails, setContentDetails] = useState('');
  const [referenceSite, setReferenceSite] = useState('');
  const [contactDetails, setContactDetails] = useState('');
  const [modelId, setModelId] = useState('');
  const [result, setResult] = useState<WebsiteResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedModel = modelId || codeModels[0]?.id || '';
  const toggle = (items: string[], value: string, set: (value: string[]) => void) => set(items.includes(value) ? items.filter((x) => x !== value) : [...items, value]);

  async function generate() {
    if (busy || !websiteName.trim() || idea.trim().length < 20 || !industry.trim() || !audience.trim() || !goal.trim() || !pages.length || !selectedModel) {
      setError('Complete the required brief fields, choose at least one page, and select an available code model.'); return;
    }
    setBusy(true); setError(null); setResult(null);
    const requestId = newRequestId();
    try {
      const response = await websiteApi.generate({
        requestId, model: selectedModel, websiteName: websiteName.trim(), idea: idea.trim(), industry: industry.trim(), audience: audience.trim(), goal: goal.trim(),
        pages, style, primaryColor: '#111827', accentColor: '#22c55e', language, tone, features, contentDetails, referenceSite, contactDetails,
      });
      setResult(response);
      setVerifying(true);
      void websiteApi.verify(requestId, response.project)
        .then((verification) => setResult((current) => current ? { ...current, buildCheck: verification.buildCheck } : current))
        .catch((e) => setResult((current) => current ? { ...current, buildCheck: { status: 'unavailable', phase: 'sandbox', durationMs: 0, summary: 'Source files are ready, but production build verification could not complete.', details: toMessage(e) } } : current))
        .finally(() => setVerifying(false));
    } catch (e) { setError(toMessage(e)); }
    finally { setBusy(false); }
  }

  async function downloadZip() {
    if (!result || sharing) return;
    setSharing(true); setError(null);
    try {
      const bytes = createZip(result.project.files);
      await shareBytes(bytes, \`\${result.project.projectName || 'ilmai-website'}.zip\`, 'application/zip');
    } catch (e) { setError(toMessage(e)); }
    finally { setSharing(false); }
  }

  return (
    <Screen edges={[]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 4 }}><Text variant="title">Website Builder</Text><Text muted>Describe your website, generate the full source and share its project ZIP.</Text></View>
        {error ? <ErrorBanner message={error} /> : null}
        {!result ? <>
          <Card style={{ gap: 12 }}>
            <Text variant="heading">1. Website brief</Text>
            <TextField label="Website or brand name" value={websiteName} onChangeText={setWebsiteName} placeholder="e.g. Ilm AI Academy" />
            <TextField label="What should the website do? (20+ characters)" value={idea} onChangeText={setIdea} multiline numberOfLines={4} placeholder="Explain the purpose, key sections, content and interactions…" />
            <TextField label="Industry" value={industry} onChangeText={setIndustry} placeholder="Education, retail, healthcare…" />
            <TextField label="Target audience" value={audience} onChangeText={setAudience} placeholder="Students, parents, business owners…" />
            <TextField label="Main goal" value={goal} onChangeText={setGoal} placeholder="Get leads, sell products, share information…" />
          </Card>
          <Card style={{ gap: 10 }}>
            <Text variant="heading">2. Pages</Text>
            <Text variant="caption" muted>Select the pages you want included.</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PAGE_OPTIONS.map((page) => <Chip key={page} label={page} selected={pages.includes(page)} onPress={() => toggle(pages, page, setPages)} />)}</View>
            <TextField label="Additional page names (comma separated)" value={pages.filter((p) => !PAGE_OPTIONS.includes(p)).join(', ')} onChangeText={(value) => setPages([...PAGE_OPTIONS.filter((p) => pages.includes(p)), ...value.split(',').map((p) => p.trim()).filter(Boolean).slice(0, 12 - pages.filter((p) => PAGE_OPTIONS.includes(p)).length)])} placeholder="Courses, Student portal…" />
          </Card>
          <Card style={{ gap: 10 }}>
            <Text variant="heading">3. Design and features</Text>
            <Text variant="label">Visual style</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{STYLE_OPTIONS.map((item) => <Chip key={item} label={item} selected={style === item} onPress={() => setStyle(item)} />)}</View>
            <Text variant="label">Language</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{['English','Urdu','Roman Urdu'].map((item) => <Chip key={item} label={item} selected={language === item} onPress={() => setLanguage(item)} />)}</View>
            <TextField label="Writing tone" value={tone} onChangeText={setTone} />
            <Text variant="label">Site features</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{FEATURE_OPTIONS.map((item) => <Chip key={item} label={item} selected={features.includes(item)} onPress={() => toggle(features, item, setFeatures)} />)}</View>
            <TextField label="Content and brand details" value={contentDetails} onChangeText={setContentDetails} multiline numberOfLines={3} />
            <TextField label="Reference website (optional)" value={referenceSite} onChangeText={setReferenceSite} autoCapitalize="none" keyboardType="url" placeholder="https://example.com" />
            <TextField label="Contact details (optional)" value={contactDetails} onChangeText={setContactDetails} multiline />
          </Card>
          <Card style={{ gap: 10 }}>
            <Text variant="heading">4. Code model</Text>
            <Text variant="caption" muted>Only enabled text/code models supported by the backend are shown.</Text>
            {catalog.loading ? <ActivityIndicator color={colors.primary} /> : null}
            <View style={{ gap: 8 }}>{codeModels.map((model) => <Chip key={model.id} label={model.name} selected={selectedModel === model.id} onPress={() => setModelId(model.id)} />)}</View>
            {!codeModels.length && !catalog.loading ? <EmptyState icon="code-slash-outline" title="No code model available" message="Enable a supported DeepSeek, Qwen or other code model for this account in Ilm AI first." /> : null}
            <Button title={busy ? 'Generating website files…' : 'Generate complete website'} loading={busy} fullWidth disabled={busy || !codeModels.length} onPress={() => void generate()} />
            {busy ? <View style={{ alignItems: 'center', gap: 6 }}><ActivityIndicator color={colors.primary} /><Text variant="caption" muted>The backend is generating the complete source files. Keep the app open until they arrive.</Text></View> : null}
          </Card>
        </> : <>
          <Card style={{ gap: 10 }}>
            <Text variant="heading">{result.project.projectName}</Text>
            <Text>{result.project.summary}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Chip label={\`\${result.project.files.length} files\`} /><Chip label={\`\${result.creditsCharged} credits\`} /><Chip label={result.model} /></View>
            <Button title={sharing ? 'Preparing ZIP…' : 'Share website project ZIP'} fullWidth loading={sharing} onPress={() => void downloadZip()} />
          </Card>
          <Card style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Ionicons name={result.buildCheck.status === 'passed' ? 'checkmark-circle' : 'construct-outline'} size={22} color={result.buildCheck.status === 'passed' ? colors.success : colors.primary} /><Text variant="heading">Build verification</Text></View>
            <Text>{verifying ? 'The website project ZIP is ready. The backend is checking dependencies and production build in a separate sandbox…' : result.buildCheck.summary}</Text>
            <Chip label={verifying ? 'Checking' : result.buildCheck.status.toUpperCase()} selected={result.buildCheck.status === 'passed'} />
            {result.buildCheck.details ? <Text variant="caption" color={colors.warning}>{result.buildCheck.details}</Text> : null}
          </Card>
          <Card style={{ gap: 8 }}>
            <Text variant="heading">Included source files</Text>
            {result.project.files.map((file) => <View key={file.path} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Ionicons name="document-text-outline" size={16} color={colors.primary} /><Text variant="caption" style={{ flex: 1 }}>{file.path}</Text><Text variant="caption" muted>{file.content.length.toLocaleString()} chars</Text></View>)}
          </Card>
          {result.project.nextSteps.length ? <Card style={{ gap: 8 }}><Text variant="heading">Next steps</Text>{result.project.nextSteps.map((step, i) => <Text key={i}>• {step}</Text>)}</Card> : null}
          <Button title="Build another website" variant="outline" fullWidth onPress={() => setResult(null)} />
        </>}
      </ScrollView>
    </Screen>
  );
}
