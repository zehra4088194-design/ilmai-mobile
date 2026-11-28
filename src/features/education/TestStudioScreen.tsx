import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Button, Card, Chip, EmptyState, ErrorBanner, ListRow, Screen, Text, TextField } from '@/components';
import { mediaApi, newRequestId, testStudioApi, toMessage } from '@/services/api';
import type { QuestionKind, StudioLanguage, TestAnswer, TestConfig, TestExport, TestPaper, TestPolicy, TestHistoryItem, TestQuestion } from '@/types/api';
import { pickDocument } from '@/features/chat/pickFile';
import { shareRemoteFile } from '@/utils/files';
import { useTheme } from '@/theme/ThemeProvider';

const initialConfig: TestConfig = {
  topic: '', prompt: '', sourceIds: [], title: '', subject: '', grade: '', language: 'English', difficulty: 'medium',
  mcq: 10, short: 5, long: 2, duration: 60, marks: { mcq: 1, short: 3, long: 10 }, negativeMarking: 0,
  instructions: '', supplementSources: false, includeAnswerKey: true, includeExplanations: true,
  includeMarking: true, questionOrder: 'grouped',
};
const kinds: QuestionKind[] = ['mcq', 'short', 'long'];
const langs: StudioLanguage[] = ['English', 'Urdu', 'Roman Urdu'];

function answerFor(question: TestQuestion): TestAnswer {
  return { questionId: question.id, revision: question.revision, correctOption: null, modelAnswer: '', explanation: '', markingScheme: [], sourceConfidence: 'supported' };
}

export function TestStudioScreen() {
  const { colors } = useTheme();
  const [history, setHistory] = useState<TestHistoryItem[]>([]);
  const [policy, setPolicy] = useState<TestPolicy | null>(null);
  const [config, setConfig] = useState<TestConfig>(initialConfig);
  const [paper, setPaper] = useState<TestPaper | null>(null);
  const [answers, setAnswers] = useState<TestAnswer[]>([]);
  const [exports, setExports] = useState<TestExport[]>([]);
  const [answerOpen, setAnswerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sourceBusy, setSourceBusy] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const result = await testStudioApi.list();
    setHistory(result.papers); setPolicy(result.policy);
  }, []);
  useFocusEffect(useCallback(() => {
    let active = true;
    setLoading(true);
    refresh().catch((e) => { if (active) setError(toMessage(e)); }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]));

  const loadPaper = async (id: string) => {
    setBusy(true); setError(null); setWarning([]);
    try {
      const [loaded, key, exp] = await Promise.all([
        testStudioApi.get(id), testStudioApi.answers(id), testStudioApi.exports(id),
      ]);
      setPaper(loaded.paper); setConfig(loaded.paper.config); setAnswers(key.answers); setExports(exp.exports); setAnswerOpen(false);
      if (key.validationError) setError(key.validationError);
    } catch (e) { setError(toMessage(e)); }
    finally { setBusy(false); }
  };

  const createSource = async () => {
    if (sourceBusy) return;
    try {
      const file = await pickDocument();
      if (!file) return;
      setSourceBusy(true); setError(null);
      const id = await mediaApi.upload(file);
      setConfig((current) => ({ ...current, sourceIds: [...current.sourceIds, id] }));
    } catch (e) { setError(toMessage(e)); }
    finally { setSourceBusy(false); }
  };

  const generate = async () => {
    if (busy || (!config.topic.trim() && !config.prompt.trim() && !config.sourceIds.length)) return;
    setBusy(true); setError(null); setWarning([]);
    try {
      const result = await testStudioApi.generate({ ...config, requestId: newRequestId() });
      setWarning(result.warnings ?? []);
      await loadPaper(result.paper.id);
      await refresh();
    } catch (e) { setError(toMessage(e)); }
    finally { setBusy(false); }
  };

  const updateQuestion = (id: string, patch: Partial<TestQuestion>) => {
    setPaper((current) => current ? { ...current, questions: current.questions.map((q) => q.id === id ? { ...q, ...patch } : q) } : current);
  };
  const updateAnswer = (id: string, patch: Partial<TestAnswer>) => {
    setAnswers((current) => {
      const found = current.find((a) => a.questionId === id);
      const question = paper?.questions.find((q) => q.id === id);
      if (!question) return current;
      return found ? current.map((a) => a.questionId === id ? { ...a, ...patch } : a) : [...current, { ...answerFor(question), ...patch }];
    });
  };

  const save = async () => {
    if (!paper || busy) return;
    setBusy(true); setError(null);
    try {
      const replacements = answers.map(({ revision: _revision, ...answer }) => answer);
      await testStudioApi.save(paper.id, { expectedVersion: paper.version, config, questions: paper.questions, replacements });
      await loadPaper(paper.id); await refresh();
    } catch (e) { setError(toMessage(e)); }
    finally { setBusy(false); }
  };

  const regenerate = async (scope: 'full'|'category'|'question', category?: QuestionKind, questionId?: string) => {
    if (!paper || busy) return;
    setBusy(true); setError(null);
    try {
      await testStudioApi.regenerate(paper.id, { requestId: newRequestId(), expectedVersion: paper.version, scope, ...(category ? { category } : {}), ...(questionId ? { questionId } : {}) });
      await loadPaper(paper.id); await refresh();
    } catch (e) { setError(toMessage(e)); }
    finally { setBusy(false); }
  };

  const exportPaper = async (documentType: TestExport['documentType']) => {
    if (!paper || exportBusy) return;
    setExportBusy(true); setError(null);
    try {
      const result = await testStudioApi.createExport(paper.id, documentType);
      await shareRemoteFile(result.downloadUrl, `${paper.title}-${documentType}.pdf`, 'application/pdf');
      const next = await testStudioApi.exports(paper.id); setExports(next.exports);
    } catch (e) { setError(toMessage(e)); }
    finally { setExportBusy(false); }
  };

  const deletePaper = () => {
    if (!paper) return;
    Alert.alert('Delete this test?', 'The saved paper and its answer key will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => {
        void testStudioApi.remove(paper.id).then(() => { setPaper(null); setAnswers([]); setConfig(initialConfig); return refresh(); }).catch((e) => setError(toMessage(e)));
      } },
    ]);
  };

  const setNumber = (key: 'mcq'|'short'|'long'|'duration', value: string) => setConfig((current) => ({ ...current, [key]: Math.max(0, Math.min(key === 'duration' ? 600 : 100, Number.parseInt(value, 10) || 0)) }));

  return (
    <Screen edges={[]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 4 }}>
          <Text variant="title">Test Studio</Text>
          <Text muted>Build examination papers, review answer keys and export teacher/student PDFs.</Text>
        </View>
        {error ? <ErrorBanner message={error} /> : null}
        {warning.map((w, i) => <Text key={i} variant="caption" color={colors.warning}>{w}</Text>)}
        {paper ? <>
          <Card style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <View style={{ flex: 1, gap: 3 }}><Text variant="heading">Edit examination paper</Text><Text muted variant="caption">Version {paper.version} · {paper.questions.length} questions · {paper.totalMarks} total marks</Text></View>
              <Ionicons name="document-text-outline" size={25} color={colors.primary} />
            </View>
            <TextField label="Paper title" value={config.title || paper.title} onChangeText={(title) => { setConfig((c) => ({ ...c, title })); setPaper((p) => p ? { ...p, title } : p); }} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {kinds.map((k) => <Chip key={k} label={`${k.toUpperCase()} ${paper.counts[k]}`} />)}
              <Chip label={`${paper.totalMarks} marks`} />
            </View>
            {paper.warnings?.length ? paper.warnings.map((w, i) => <Text key={i} variant="caption" color={colors.warning}>{w}</Text>) : null}
          </Card>
          {paper.questions.map((q, i) => {
            const answer = answers.find((a) => a.questionId === q.id) ?? answerFor(q);
            return <Card key={q.id} style={{ gap: 9 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flex: 1 }}>
                  <Text variant="label" color={colors.primary}>{`${i + 1}. ${q.type.toUpperCase()} · ${q.marks} marks`}</Text>
                  <Text variant="caption" color={colors.primary} onPress={() => Alert.alert('Regenerate this question?', 'Only this question and its answer will be replaced.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Regenerate', onPress: () => void regenerate('question', undefined, q.id) }])}>Regenerate question</Text>
                </View>
              </View>
              <TextField label="Question" value={q.question} onChangeText={(question) => updateQuestion(q.id, { question })} multiline />
              {q.type === 'mcq' ? <TextField label="Options (one per line)" value={q.options.join('\n')} onChangeText={(value) => updateQuestion(q.id, { options: value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 4) })} multiline numberOfLines={4} /> : null}
              {answerOpen ? <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10, gap: 8 }}>
                <Text variant="label">Answer key</Text>
                {q.type === 'mcq' ? <>
                  <Text variant="caption" muted>Select the correct option</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{q.options.map((option, index) => <Chip key={index} label={`${String.fromCharCode(65 + index)} · ${option}`} selected={answer.correctOption === index} onPress={() => updateAnswer(q.id, { correctOption: index })} />)}</View>
                </> : <TextField label="Model answer" value={answer.modelAnswer} onChangeText={(modelAnswer) => updateAnswer(q.id, { modelAnswer })} multiline />}
                <TextField label="Explanation" value={answer.explanation} onChangeText={(explanation) => updateAnswer(q.id, { explanation })} multiline />
                <Text variant="caption" muted>Source confidence: {answer.sourceConfidence}</Text>
              </View> : null}
            </Card>;
          })}
          <Button title={answerOpen ? 'Hide answer key' : 'Review / edit answer key'} variant="outline" fullWidth onPress={() => setAnswerOpen((v) => !v)} />
          <Button title={busy ? 'Saving…' : 'Save paper and answer changes'} loading={busy} fullWidth disabled={busy} onPress={() => void save()} />
          <Card style={{ gap: 10 }}>
            <Text variant="heading">Regenerate questions</Text>
            <Button title="Regenerate complete paper" variant="outline" fullWidth disabled={busy} onPress={() => Alert.alert('Regenerate complete paper?', 'This replaces the generated questions while keeping the test record.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Regenerate', onPress: () => void regenerate('full') }])} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{kinds.map((kind) => <Chip key={kind} label={`Regenerate ${kind.toUpperCase()}`} onPress={() => void regenerate('category', kind)} />)}</View>
          </Card>
          <Card style={{ gap: 10 }}>
            <Text variant="heading">Export PDF</Text>
            {(['question_paper', 'answer_key', 'teacher_copy'] as const).map((type) => <Button key={type} title={type.replace('_', ' ').replace(/\b\w/g, (x) => x.toUpperCase())} variant="outline" fullWidth loading={exportBusy} disabled={exportBusy || !policy?.pdf_export} onPress={() => void exportPaper(type)} />)}
            {!policy?.pdf_export ? <Text variant="caption" muted>PDF export is disabled in the administrator&apos;s Test Studio settings.</Text> : null}
            {exports.slice(0, 3).map((item) => <Text key={item.id} variant="caption" muted>{item.documentType.replace('_', ' ')} · {item.status} · {new Date(item.createdAt).toLocaleDateString()}</Text>)}
          </Card>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Button title="Back to history" variant="ghost" fullWidth onPress={() => { setPaper(null); setError(null); }} /></View>
            <View style={{ flex: 1 }}><Button title="Delete test" variant="danger" fullWidth onPress={deletePaper} /></View>
          </View>
        </> : <>
          <Card style={{ gap: 12 }}>
            <Text variant="heading">Create an examination paper</Text>
            <TextField label="Topic" value={config.topic} onChangeText={(topic) => setConfig((c) => ({ ...c, topic }))} placeholder="e.g. Biology — Cell Structure" />
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><TextField label="Subject" value={config.subject} onChangeText={(subject) => setConfig((c) => ({ ...c, subject }))} /></View>
              <View style={{ flex: 1 }}><TextField label="Class / grade" value={config.grade} onChangeText={(grade) => setConfig((c) => ({ ...c, grade }))} /></View>
            </View>
            <TextField label="Extra instructions (optional)" value={config.prompt} onChangeText={(prompt) => setConfig((c) => ({ ...c, prompt }))} multiline numberOfLines={3} placeholder="Chapters, learning outcomes, question emphasis…" />
            <View style={{ gap: 8 }}>
              <Text variant="label">Question count</Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {kinds.map((kind) => <View key={kind} style={{ flex: 1 }}><TextField label={kind.toUpperCase()} value={String(config[kind])} onChangeText={(v) => setNumber(kind, v)} keyboardType="number-pad" /></View>)}
              </View>
              <Text variant="caption" muted>{config.mcq + config.short + config.long} total questions · Admin limit {policy?.max_questions ?? 50}</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1 }}><TextField label="Duration (minutes)" value={String(config.duration)} onChangeText={(v) => setNumber('duration', v)} keyboardType="number-pad" /></View>
              <View style={{ flex: 1 }}><TextField label="Paper title (optional)" value={config.title} onChangeText={(title) => setConfig((c) => ({ ...c, title }))} /></View>
            </View>
            <View style={{ gap: 8 }}><Text variant="label">Difficulty</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{['easy','medium','hard','mixed'].map((d) => <Chip key={d} label={d} selected={config.difficulty === d} onPress={() => setConfig((c) => ({ ...c, difficulty: d as TestConfig['difficulty'] }))} />)}</View></View>
            <View style={{ gap: 8 }}><Text variant="label">Language</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{langs.map((l) => <Chip key={l} label={l} selected={config.language === l} onPress={() => setConfig((c) => ({ ...c, language: l }))} />)}</View></View>
            <View style={{ gap: 8 }}><Text variant="label">Source files (optional)</Text><Button title={sourceBusy ? 'Uploading…' : 'Attach PDF / document'} variant="outline" fullWidth loading={sourceBusy} disabled={sourceBusy || config.sourceIds.length >= (policy?.max_sources ?? 8)} onPress={() => void createSource()} />{config.sourceIds.length ? <Text variant="caption" muted>{config.sourceIds.length} uploaded source file(s) attached. These files will be used as source material.</Text> : null}</View>
            <View style={{ gap: 6 }}>
              <Text variant="label">Include in the teacher version</Text>
              <ChoiceRow label="Answer key" value={config.includeAnswerKey} onChange={(v) => setConfig((c) => ({ ...c, includeAnswerKey: v }))} />
              <ChoiceRow label="Explanations" value={config.includeExplanations} onChange={(v) => setConfig((c) => ({ ...c, includeExplanations: v }))} />
              <ChoiceRow label="Marking scheme" value={config.includeMarking} onChange={(v) => setConfig((c) => ({ ...c, includeMarking: v }))} />
            </View>
            <Button title={busy ? 'Generating paper…' : `Generate test (${policy?.generation_cost ?? 10} credits)`} loading={busy} fullWidth disabled={busy || (config.mcq + config.short + config.long < 1) || (config.mcq + config.short + config.long > (policy?.max_questions ?? 50))} onPress={() => void generate()} />
          </Card>
          <Card style={{ gap: 8 }}>
            <Text variant="heading">Saved tests</Text>
            {loading ? <ActivityIndicator color={colors.primary} /> : history.length ? history.map((item) => <ListRow key={item.id} title={item.title} subtitle={`${item.total_marks} marks · ${new Date(item.updated_at).toLocaleDateString()} · v${item.version}`} onPress={() => void loadPaper(item.id)} trailing={<Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />} />) : <EmptyState icon="document-text-outline" title="No saved tests yet" message="Generate a paper and it will appear here." />}
          </Card>
        </>}
      </ScrollView>
    </Screen>
  );
}

function ChoiceRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  const { colors } = useTheme();
  return <Text onPress={() => onChange(!value)} color={value ? colors.primary : colors.mutedForeground}>{value ? '☑' : '☐'}  {label}</Text>;
}
