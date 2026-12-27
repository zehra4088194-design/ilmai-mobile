import { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { Button, Card, Chip, ErrorBanner, Screen, Text, TextField } from '@/components';
import { conversationsApi, quizApi, toMessage } from '@/services/api';
import type { QuizDetail } from '@/types/api';
import { useAuth } from '@/features/auth/AuthProvider';
import { hasArabicScript } from '@/utils/script';
import { useTheme } from '@/theme/ThemeProvider';

const LAST_QUIZ_KEY = 'ilmai-mobile-last-quiz';

export function QuizScreen() {
  const { colors } = useTheme();
  const { session } = useAuth();
  const lastQuizKey = session?.user.id ? `${LAST_QUIZ_KEY}-${session.user.id}` : null;
  const params = useLocalSearchParams<{ quizId?: string | string[]; conversationId?: string | string[]; fresh?: string }>();
  const conversationId = Array.isArray(params.conversationId) ? params.conversationId[0] : params.conversationId;
  const fresh = params.fresh === '1';
  const routeQuizId = Array.isArray(params.quizId) ? params.quizId[0] : params.quizId;
  const [topic, setTopic] = useState('');
  const [count, setCount] = useState(10);
  const [difficulty, setDifficulty] = useState<'easy'|'medium'|'hard'>('medium');
  const [kind, setKind] = useState<'mcq'|'tf'|'mixed'>('mcq');
  const [language, setLanguage] = useState('Auto');
  const [context, setContext] = useState<string | undefined>();
  const [quiz, setQuiz] = useState<QuizDetail['quiz'] | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [score, setScore] = useState<{ score: number; total: number } | null>(null);
  const [startedAt, setStartedAt] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [loadingPrevious, setLoadingPrevious] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      if (fresh && !routeQuizId) {
        if (conversationId) {
          const detail = await conversationsApi.get(conversationId);
          if (!active) return;
          const lastUser = [...detail.messages].reverse().find(message => message.role === 'user');
          const lastAnswer = [...detail.messages].reverse().find(message => message.role === 'assistant' && !message.meta?.kind);
          setTopic(lastUser?.content.slice(0, 120) ?? '');
          setContext(lastAnswer?.content.slice(0, 4000));
        }
        return;
      }
      const id = routeQuizId || (lastQuizKey ? await SecureStore.getItemAsync(lastQuizKey) : null);
      if (!id) return;
      const result = await quizApi.get(id);
      if (!active) return;
      setQuiz(result.quiz);
      setAnswers(result.lastAttempt?.answers ?? result.quiz.questions.map(() => -1));
      setScore(result.lastAttempt ? { score: result.lastAttempt.score, total: result.lastAttempt.total } : null);
      setStartedAt(Date.now());
      if (lastQuizKey) await SecureStore.setItemAsync(lastQuizKey, id).catch(() => undefined);
    })().catch(e => { if (active && (routeQuizId || conversationId)) setError(toMessage(e)); }).finally(() => { if (active) setLoadingPrevious(false); });
    return () => { active = false; };
  }, [routeQuizId, conversationId, fresh, lastQuizKey]);

  const answered = useMemo(() => answers.filter((a) => a >= 0).length, [answers]);

  async function generate() {
    if (busy || loadingPrevious || topic.trim().length < 3) return;
    setBusy(true); setError(null); setScore(null); setQuiz(null);
    try {
      const resolvedLanguage = language === 'Auto' ? (hasArabicScript(topic) ? 'Urdu' : 'English') : language;
      const created = await quizApi.generate({ topic: topic.trim(), count, difficulty, kind,
        language: resolvedLanguage, ...(conversationId ? { conversationId, context } : {}) });
      const result = await quizApi.get(created.quizId);
      setQuiz(result.quiz); setAnswers(result.quiz.questions.map(() => -1)); setScore(null); setStartedAt(Date.now());
      if (lastQuizKey) await SecureStore.setItemAsync(lastQuizKey, created.quizId).catch(() => undefined);
    } catch (e) { setError(toMessage(e)); }
    finally { setBusy(false); setLoadingPrevious(false); }
  }

  async function submit() {
    if (!quiz || busy || score || answered !== quiz.questions.length) return;
    setBusy(true); setError(null);
    try {
      const result = await quizApi.attempt(quiz.id, answers, Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
      setScore(result);
    } catch (e) { setError(toMessage(e)); }
    finally { setBusy(false); }
  }

  function restart() {
    if (!quiz) return;
    setAnswers(quiz.questions.map(() => -1)); setScore(null); setStartedAt(Date.now());
  }

  return (
    <Screen edges={[]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <View style={{ gap: 4 }}><Text variant="title">Quiz Studio</Text><Text muted>Create practice quizzes and get server-checked results.</Text></View>
        {error ? <ErrorBanner message={error} /> : null}
        {quiz ? <>
          <Card style={{ gap: 8 }}>
            <Text variant="heading">{quiz.topic}</Text>
            <Text variant="caption" muted>{quiz.questions.length} questions · {quiz.config.difficulty} · {quiz.config.language}</Text>
            {score ? <Text variant="title" color={colors.primary}>{score.score} / {score.total}</Text> : <Text muted>{answered} of {quiz.questions.length} answered</Text>}
            {score ? <Text color={score.score / Math.max(score.total, 1) >= 0.7 ? colors.success : colors.warning}>{Math.round(score.score / Math.max(score.total, 1) * 100)}% correct</Text> : null}
          </Card>
          {quiz.questions.map((question, index) => (
            <Card key={`${index}-${question.question}`} style={{ gap: 10 }}>
              <Text variant="label" color={colors.primary}>QUESTION {index + 1} · {question.type === 'tf' ? 'TRUE / FALSE' : 'MULTIPLE CHOICE'}</Text>
              <Text variant="bodyMedium">{question.question}</Text>
              <View style={{ gap: 7 }}>{question.options.map((option, optionIndex) => {
                const selected = answers[index] === optionIndex;
                return <Chip key={`${optionIndex}-${option}`} label={`${String.fromCharCode(65 + optionIndex)}. ${option}`} selected={selected} onPress={() => !score && setAnswers((current) => current.map((value, i) => i === index ? optionIndex : value))} />;
              })}</View>
              {score ? <View style={{ backgroundColor: colors.muted, borderRadius: 12, padding: 10, gap: 4 }}>
                <Text variant="label" color={answers[index] === question.answer ? colors.success : colors.danger}>{answers[index] === question.answer ? 'Correct' : `Correct answer: ${question.options[question.answer]}`}</Text>
                {question.explanation ? <Text variant="caption">{question.explanation}</Text> : null}
              </View> : null}
            </Card>
          ))}
          {!score ? <Button title={busy ? 'Checking answers…' : `Submit quiz (${answered}/${quiz.questions.length})`} loading={busy} disabled={busy || answered !== quiz.questions.length} fullWidth onPress={() => void submit()} /> : <Button title="Try again" variant="outline" fullWidth onPress={restart} />}
          <Button title="Create a different quiz" variant="ghost" fullWidth onPress={() => setQuiz(null)} />
        </> : <>
          <Card style={{ gap: 12 }}>
            <Text variant="heading">Build a quiz</Text>
            {conversationId ? <Text muted>This quiz will be saved in the current chat.{context ? ' It can use the latest answer as study context.' : ''}</Text> : null}
            <TextField label="Topic" value={topic} onChangeText={setTopic} placeholder="e.g. Pakistan history, Class 8 science" maxLength={500} />
            <View style={{ gap: 8 }}><Text variant="label">Question count</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{[5, 10, 15, 20].map((n) => <Chip key={n} label={`${n}`} selected={count === n} onPress={() => setCount(n)} />)}</View></View>
            <View style={{ gap: 8 }}><Text variant="label">Difficulty</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['easy','medium','hard'] as const).map((v) => <Chip key={v} label={v} selected={difficulty === v} onPress={() => setDifficulty(v)} />)}</View></View>
            <View style={{ gap: 8 }}><Text variant="label">Question type</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['mcq','tf','mixed'] as const).map((v) => <Chip key={v} label={v === 'tf' ? 'True / False' : v.toUpperCase()} selected={kind === v} onPress={() => setKind(v)} />)}</View></View>
            <View style={{ gap: 8 }}><Text variant="label">Language</Text><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{['Auto','English','Urdu','Roman Urdu'].map((v) => <Chip key={v} label={v} selected={language === v} onPress={() => setLanguage(v)} />)}</View></View>
            <Button title={busy ? 'Writing questions…' : 'Generate quiz'} loading={busy} disabled={busy || loadingPrevious || topic.trim().length < 3} fullWidth onPress={() => void generate()} />
            <Text variant="caption" muted>Quiz generation uses the backend&apos;s free-model route and does not charge Ilm AI credits.</Text>
          </Card>
          {loadingPrevious ? <ActivityIndicator color={colors.primary} /> : null}
          {!loadingPrevious && !quiz ? <Text variant="caption" muted>Only your latest quiz is restored automatically. Other quizzes remain available from their saved chat messages.</Text> : null}
        </>}
      </ScrollView>
    </Screen>
  );
}
