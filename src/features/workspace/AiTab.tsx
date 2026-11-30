import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AssistantMessage, Composer, EmptyState, ErrorBanner, ModelPicker, ProviderLogo, Text, UserBubble } from '@/components';
import type { ModelInfo } from '@/types/api';
import { cleanModelName } from '@/utils/provider';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { useStore } from './store';
import type { AgentSession } from './sessions';
import type { AgentTurn } from './workspaceLogic';
import { MONO } from './ui';

const STARTERS = ['Inspect this project and explain its structure', 'Create a responsive login page', 'Install the required dependencies', 'Run the app and show me its preview'];

const STATUS_TEXT: Record<AgentTurn['status'], string | null> = {
  running: 'Working…', done: 'Finished', limit: 'Stopped at the step limit — the task may be incomplete', error: 'Failed', cancelled: 'Stopped by you',
  unconfirmed: 'Connection ended without a completion signal — outcome not confirmed', restored: null,
};

function Turn({ t }: { t: AgentTurn }) {
  const { colors } = useTheme();
  const tone = t.status === 'error' || t.status === 'unconfirmed' || t.status === 'limit' ? colors.danger : colors.mutedForeground;
  const earlier = t.texts.length > 1 ? t.texts.slice(0, -1) : [];
  return (
    <View style={{ gap: 8, marginBottom: 20 }}>
      {t.prompt ? <UserBubble text={t.prompt} /> : null}
      {t.steps.map((s) => (
        <View key={s.id} style={{ borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, borderRadius: radius.md, padding: 10, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={s.name.startsWith('terminal') ? 'terminal-outline' : s.name.startsWith('preview') ? 'eye-outline' : 'document-text-outline'} size={15} color={colors.primary} />
            <Text variant="label" style={{ flex: 1 }}>{s.name}</Text>
            {s.result ? <Ionicons name={s.result.ok ? 'checkmark-circle' : 'close-circle'} size={16} color={s.result.ok ? colors.success : colors.danger} /> : <Text variant="caption" muted>running…</Text>}
          </View>
          <Text style={MONO} muted selectable numberOfLines={4}>{s.summary}</Text>
          {s.result ? <Text style={MONO} color={s.result.ok ? colors.mutedForeground : colors.danger} selectable numberOfLines={12}>{s.result.text}</Text> : null}
        </View>
      ))}
      {earlier.map((x, i) => <AssistantMessage key={i} content={x} />)}
      {t.final ? <AssistantMessage content={t.final} /> : null}
      {t.status === 'running' && !t.final ? <AssistantMessage content="" streaming /> : null}
      {t.error ? <Text variant="caption" color={colors.danger}>{t.error}</Text> : null}
      {STATUS_TEXT[t.status] ? <Text variant="caption" color={tone}>{t.status === 'done' ? '✓ ' : ''}{STATUS_TEXT[t.status]}</Text> : null}
      {t.status === 'restored' && !t.steps.length ? <Text variant="caption" muted>Saved answer. Tool-call logs are only shown while a run is live; the backend stores the prompt and final answer.</Text> : null}
    </View>
  );
}

export function AiTab({ agent, ready, models, modelsLoading, model, onModel }: { agent: AgentSession; ready: boolean; models: ModelInfo[]; modelsLoading: boolean; model: string; onModel: (id: string) => void }) {
  const { colors } = useTheme();
  const s = useStore(agent);
  const [text, setText] = useState('');
  const [pick, setPick] = useState(false);
  const list = useRef<FlatList<AgentTurn>>(null);
  useEffect(() => { void agent.loadHistory(); }, [agent]);
  const picked = models.find((m) => m.id === model);
  const label = model === 'auto' ? 'Ilm AI Auto' : picked ? cleanModelName(picked.name) : model;
  const send = (override?: string) => { const body = (override ?? text).trim(); if (!body || !ready) return; setText(''); void agent.run(body, model); };

  return (
    <View style={{ flex: 1 }}>
      <FlatList ref={list} data={s.turns} keyExtractor={(t) => t.requestId} renderItem={({ item }) => <Turn t={item} />} keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => list.current?.scrollToEnd({ animated: true })} contentContainerStyle={{ padding: 16, flexGrow: 1 }}
        ListEmptyComponent={s.loadingHistory ? <Text muted style={{ textAlign: 'center', padding: 24 }}>Loading workspace conversation…</Text> : (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <EmptyState icon="sparkles-outline" title="Build with the workspace agent" message="It can read and write files, run commands, install packages and start servers in this chat's Linux workspace." />
            <View style={{ gap: 8, paddingHorizontal: 8 }}>
              {STARTERS.map((x) => (
                <Pressable key={x} disabled={!ready} onPress={() => send(x)} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 14, padding: 12, backgroundColor: colors.card, opacity: ready ? 1 : 0.5 }}><Text variant="caption">{x}</Text></Pressable>
              ))}
            </View>
          </View>
        )} />
      {s.error ? <View style={{ paddingHorizontal: 12 }}><ErrorBanner message={s.error} onRetry={() => void agent.loadHistory()} /></View> : null}
      <Pressable onPress={() => setPick(true)} accessibilityRole="button" accessibilityLabel="Choose model for the workspace agent" disabled={s.running}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginLeft: 14, marginTop: 6, paddingHorizontal: 10, height: 32, borderRadius: 16, backgroundColor: colors.muted, opacity: s.running ? 0.5 : 1 }}>
        <ProviderLogo provider={picked?.provider ?? 'ilmai'} size={20} />
        <Text variant="caption" numberOfLines={1}>{modelsLoading ? 'Loading models…' : label}</Text>
        <Ionicons name="chevron-down" size={14} color={colors.mutedForeground} />
      </Pressable>
      <Composer value={text} onChangeText={setText} onSend={() => send()} onStop={() => agent.cancel()} busy={s.running} disabled={!ready || modelsLoading}
        placeholder={ready ? 'Ask the agent to work in this workspace' : 'Waiting for the workspace…'} />
      <ModelPicker visible={pick} onClose={() => setPick(false)} models={models} selected={[model]} onToggle={onModel} max={1} />
    </View>
  );
}
