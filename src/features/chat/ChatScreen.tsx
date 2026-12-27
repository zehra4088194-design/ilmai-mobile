import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Alert, FlatList, Pressable, Share, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { AssistantMessage, Chip, Composer, EmptyState, ErrorBanner, IconButton, Logo, ModelPicker, ProviderLogo, Screen, Text, UserBubble, type PendingAttachment } from '@/components';
import { AdvertisementBanner } from '@/features/ads/AdvertisementBanner';
import { CompareTurn } from '@/features/compare/CompareTurn';
import { useModels } from '@/hooks/useModels';
import { mediaApi, promptApi, toMessage, type PickedFile } from '@/services/api';
import { useDictation } from '@/features/voice/useDictation';
import { useReadAloud } from '@/features/voice/useReadAloud';
import { speechLanguage } from '@/utils/voice';
import type { ThinkingEffort } from '@/types/api';
import { cleanModelName } from '@/utils/provider';
import { useTheme } from '@/theme/ThemeProvider';
import { Sheet } from '@/components/Sheet';
import { ListRow } from '@/components/ListRow';
import { pickDocument, pickImage, takePhoto } from './pickFile';
import { useChatSession, type Turn } from './useChatSession';
import { workspaceEntryMode } from '@/features/workspace/workspaceLogic';

const STARTERS = ['Explain photosynthesis simply', 'Make a 10 question quiz on Pakistan history', 'Help me plan my study week'];

export function ChatScreen({ id }: { id?: string }) {
  const { colors } = useTheme();
  const { width: screenWidth } = useWindowDimensions();
  const m = useModels();
  const chat = useChatSession(id);
  const [text, setText] = useState('');
  const [thinking, setThinking] = useState<ThinkingEffort | 'auto'>('auto');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [attachError, setAttachError] = useState<string | null>(null);
  const [enhancing, setEnhancing] = useState(false);
  const list = useRef<FlatList<Turn>>(null);
  const dictBase = useRef('');
  const reader = useReadAloud();
  const dictation = useDictation(
    (transcript) => setText(`${dictBase.current}${dictBase.current && !/\s$/.test(dictBase.current) ? ' ' : ''}${transcript}`),
    (message) => setAttachError(message),
  );

  // Refresh on return from a quiz generator; do not reload during an in-flight streaming turn.
  const refreshChat = useRef({ id: chat.conversationId, busy: chat.busy, load: chat.load });
  useEffect(() => { refreshChat.current = { id: chat.conversationId, busy: chat.busy, load: chat.load }; }, [chat.conversationId, chat.busy, chat.load]);
  useFocusEffect(useCallback(() => {
    const state = refreshChat.current;
    if (state.id && !state.busy) void state.load(state.id);
  }, []));
  useEffect(() => { if (chat.turns.length) setTimeout(() => list.current?.scrollToEnd({ animated: true }), 80); }, [chat.turns.length, chat.busy]);

  const selectedModels = m.selected.map((sid) => m.models.find((x) => x.id === sid)).filter((x): x is NonNullable<typeof x> => !!x);
  const label = selectedModels.length > 1 ? `${selectedModels.length} models` : selectedModels[0] ? (selectedModels[0].id === 'auto' ? 'Ilm AI Auto' : cleanModelName(selectedModels[0].name)) : 'Choose model';
  const canThink = m.featureState('text_chat') === 'active';
  const quizOn = m.featureState('quiz') === 'active';
  // AI Workspace entry: the backend feature list is the only source of truth (hidden -> absent from the list -> no entry).
  const workspaceState = workspaceEntryMode(m.featureState('ai_workspace'));
  const openWorkspace = () => {
    if (workspaceState === 'plan_locked') { router.push('/plans'); return; }
    if (workspaceState === 'coming_soon') { Alert.alert('AI Workspace is coming soon', 'It will appear here once it is switched on for your account.'); return; }
    if (!chat.conversationId) { Alert.alert('Start a chat first', 'Each chat gets its own Linux workspace. Send a message, then open the Workspace for this chat.'); return; }
    router.push(`/workspace/${chat.conversationId}` as never);
  };
  const fileState = m.featureState('file_upload');
  const voiceState = m.featureState('voice_input');

  const enhance = async () => {
    const body = text.trim();
    if (!body || enhancing) return;
    setEnhancing(true); setAttachError(null);
    try { setText(await promptApi.enhance(body)); } catch (e) { setAttachError(toMessage(e)); } finally { setEnhancing(false); }
  };
  const toggleMic = () => { dictBase.current = text; void dictation.toggle(speechLanguage(text)); };

  const send = (override?: string) => {
    if (!canThink || m.loading || m.error || chat.busy || chat.loading || !m.selected.length || attachments.some(a => a.uploading)) return;
    const body = (override ?? text).trim();
    const ready = attachments.filter((a) => !a.uploading);
    if (!body && !ready.length) return;
    const draft = text;
    const ids = ready.map(a => a.id);
    void chat.send({ text: body, models: m.selected, thinking: thinking === 'auto' ? undefined : thinking,
      attachmentIds: ids, attachmentNames: ready.map(a => a.name), suggest: m.featureState('suggestions') === 'active',
      onCommitted: () => {
        if (override === undefined) setText(current => current === draft ? '' : current);
        setAttachments(current => current.filter(a => !ids.includes(a.id)));
      },
    });
  };

  const attach = async (pick: () => Promise<PickedFile | null>) => {
    setAttachOpen(false); setAttachError(null);
    if (fileState !== 'active' || chat.busy || m.loading || m.error) return;
    const f = await pick().catch(() => null);
    if (!f) return;
    const temp = `up-${Date.now()}`;
    setAttachments((a) => [...a, { id: temp, name: f.name, uploading: true }]);
    try {
      const assetId = await mediaApi.upload(f);
      setAttachments((a) => a.map((x) => (x.id === temp ? { id: assetId, name: f.name } : x)));
    } catch (e) {
      setAttachments((a) => a.filter((x) => x.id !== temp));
      setAttachError(toMessage(e));
    }
  };

  const renderTurn = ({ item: t }: { item: Turn }) => (
    <View style={{ gap: 10, marginBottom: 22 }}>
      {t.user ? <UserBubble text={t.user.content} attachmentNames={(t.user.attachments ?? []).map((a) => a.name ?? 'file')} /> : null}
      {t.quiz ? (
        <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 18, backgroundColor: colors.card, padding: 14, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="help-circle-outline" size={22} color={colors.primary} />
            <Text variant="label" style={{ flex: 1 }}>Quiz · {t.quiz.content}</Text>
          </View>
          <Pressable onPress={() => {
            const quizId = t.quiz?.meta?.quiz_id;
            if (typeof quizId === 'string') router.push((`/education/quiz?quizId=${encodeURIComponent(quizId)}`) as never);
          }} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.accent }}>
            <Text variant="label" color={colors.primary}>Open quiz</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.primary} />
          </Pressable>
        </View>
      ) : null}
      {t.answers.length > 1 ? (
        <CompareTurn turn={t} models={m.models} onSummarize={chat.summarize} onAskNext={() => setText('')} />
      ) : t.answers.map((a) => (
        <View key={a.key} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <ProviderLogo provider={a.model?.includes('/') ? a.model.split('/')[0] : 'ilmai'} size={22} />
            <Text variant="caption" muted>{a.model ? cleanModelName(m.models.find((x) => x.id === a.model)?.name ?? a.model.split('/').pop() ?? a.model) : 'Ilm AI'}</Text>
          </View>
          <AssistantMessage content={a.content} streaming={a.streaming} error={a.error} />
          {!a.streaming && a.content ? (
            <View style={{ flexDirection: 'row', gap: 4 }}>
              <IconButton icon="copy-outline" label="Copy" size={18} onPress={() => void Clipboard.setStringAsync(a.content)} />
              <IconButton icon="share-outline" label="Share" size={18} onPress={() => void Share.share({ message: a.content })} />
              <IconButton icon={reader.speakingKey === a.key ? 'stop-circle-outline' : 'volume-high-outline'} label={reader.speakingKey === a.key ? 'Stop reading' : 'Read aloud'} size={18} onPress={() => void reader.speak(a.key, a.content)} />
              {t.user && !chat.busy ? <IconButton icon="refresh" label="Regenerate" size={18} onPress={() => send(t.user!.content)} /> : null}
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );

  return (
    <Screen keyboard edges={['top']}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, gap: 6 }}>
        <Logo size={30} />
        <Pressable onPress={() => setPickerOpen(true)} accessibilityRole="button" accessibilityLabel="Choose model" disabled={m.loading || chat.busy}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, paddingHorizontal: 10, height: 38, borderRadius: 19, backgroundColor: colors.muted }}>
          {selectedModels[0] ? <ProviderLogo provider={selectedModels[0].provider} size={22} /> : null}
          <Text variant="label" numberOfLines={1} style={{ flex: 1 }}>{m.loading ? 'Loading models…' : label}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.mutedForeground} />
        </Pressable>
        {(workspaceState === 'open' || workspaceState === 'plan_locked') ? <IconButton icon={workspaceState === 'plan_locked' ? 'lock-closed-outline' : 'terminal-outline'} label="AI Workspace" onPress={openWorkspace} /> : null}
        <IconButton icon="create-outline" label="New chat" disabled={chat.busy || chat.loading || attachments.some(a => a.uploading)} onPress={() => { if (id) router.replace('/(app)/(tabs)'); else { chat.reset(); setAttachments([]); setText(''); } }} />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 4 }}>
        {m.multi && canThink && !chat.busy ? <Chip label={m.compareMode ? 'Compare models ✓' : 'Single model'} selected={m.compareMode} onPress={() => m.setCompareMode(!m.compareMode)} /> : null}
        {!chat.busy && quizOn ? <Chip label="Create quiz" onPress={() => router.push({ pathname: '/education/quiz', params: { fresh: '1', ...(chat.conversationId ? { conversationId: chat.conversationId } : {}) } })} /> : null}
        {!chat.busy && canThink ? <Chip label="Build website" onPress={() => router.push('/education/website')} /> : null}
      </View>
      {m.error ? <View style={{ padding: 12 }}><ErrorBanner message={m.error} onRetry={m.retry} /></View> : null}

      <FlatList ref={list} data={chat.turns} keyExtractor={(t) => t.key} renderItem={renderTurn} keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, flexGrow: 1 }}
        ListHeaderComponent={!id && !chat.loading && !chat.busy && !chat.turns.length ? <AdvertisementBanner width={screenWidth - 32} /> : undefined}
        ListEmptyComponent={chat.loading ? undefined : (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <EmptyState title="How can I help you study?" message="Ask anything — or pick several models to compare their answers." />
            <View style={{ gap: 8, paddingHorizontal: 16 }}>{STARTERS.map((s) => <ListRow key={s} title={s} onPress={() => send(s)} />)}</View>
          </View>
        )} />

      {chat.error ? <View style={{ paddingHorizontal: 12 }}><ErrorBanner message={chat.error} onRetry={chat.conversationId ? () => void chat.load(chat.conversationId!) : undefined} /></View> : null}
      {attachError ? <View style={{ paddingHorizontal: 12 }}><ErrorBanner message={attachError} /></View> : null}
      {m.featureState('suggestions') === 'active' && chat.suggestions.length && !chat.busy ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 12 }}>
          {chat.suggestions.map((s) => <Pressable key={s} onPress={() => send(s)} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: colors.card }}><Text variant="caption">{s}</Text></Pressable>)}
        </View>
      ) : null}

      <Composer value={text} onChangeText={setText} onSend={() => send()} onStop={chat.stop} busy={chat.busy} disabled={m.loading || chat.loading || !m.selected.length || !canThink || !!m.error}
        attachments={attachments} onRemoveAttachment={(aid) => setAttachments((a) => a.filter((x) => x.id !== aid))}
        onAttach={fileState === 'active' ? () => setAttachOpen(true) : undefined} canThink={canThink} thinking={thinking} onThinkingChange={setThinking}
        onEnhance={canThink ? () => void enhance() : undefined} enhancing={enhancing} onMic={voiceState === 'active' ? toggleMic : undefined} listening={dictation.listening} />

      <ModelPicker visible={pickerOpen} onClose={() => setPickerOpen(false)} models={m.models} selected={m.selected} onToggle={m.toggle} max={m.compareMode && m.multi ? m.maxParallel : 1} />
      <Sheet visible={attachOpen} onClose={() => setAttachOpen(false)} title="Attach" height="38%">
        <ListRow title="Photo library" leading={<Ionicons name="image-outline" size={22} color={colors.foreground} />} onPress={() => void attach(pickImage)} />
        <ListRow title="Camera" leading={<Ionicons name="camera-outline" size={22} color={colors.foreground} />} onPress={() => void attach(takePhoto)} />
        <ListRow title="Document / PDF" leading={<Ionicons name="document-outline" size={22} color={colors.foreground} />} onPress={() => void attach(pickDocument)} />
      </Sheet>
    </Screen>
  );
}
