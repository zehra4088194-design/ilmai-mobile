import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { AssistantMessage, Button, Card, ProviderLogo, Text, ErrorBanner } from '@/components';
import type { Turn } from '@/features/chat/useChatSession';
import type { ModelInfo } from '@/types/api';
import { cleanModelName, providerFromModelId, providerName } from '@/utils/provider';
import { useTheme } from '@/theme/ThemeProvider';
import { toMessage } from '@/services/api';

/**
 * Side-by-side comparison for one turn. Portrait: swipeable cards. Landscape: columns.
 * Provides select all / clear, summary of all or selected answers, and "ask next".
 */
export function CompareTurn({ turn, models, onSummarize, onAskNext }: {
  turn: Turn; models: ModelInfo[]; onSummarize: (userMessageId: string, answerIds: string[]) => Promise<string | null>; onAskNext: () => void;
}) {
  const { colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const [picked, setPicked] = useState<string[]>([]);
  const [summarizing, setSummarizing] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const persisted = turn.answers.filter((a) => a.id && !a.streaming && !a.error && a.content.trim());
  const ids = persisted.map((a) => a.id!);
  const summary = useMemo(() => turn.answers.find((a) => a.summary)?.summary, [turn.answers]);
  const anyStreaming = turn.answers.some((a) => a.streaming);
  const nameOf = (id: string | null) => { const m = models.find((x) => x.id === id); return m ? (m.id === 'auto' ? 'Ilm AI Auto' : cleanModelName(m.name)) : (id?.split('/').pop() ?? 'Model'); };

  const run = async (answerIds: string[]) => {
    if (!turn.user || !answerIds.length) return;
    setSummarizing(true); setErr(null);
    try { await onSummarize(turn.user.id, answerIds); } catch (e) { setErr(toMessage(e)); } finally { setSummarizing(false); }
  };
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const cardWidth = landscape ? Math.max(260, (width - 32) / Math.min(turn.answers.length, 3)) : width * 0.86;

  return (
    <View style={{ gap: 10 }}>
      <ScrollView horizontal snapToInterval={landscape ? undefined : cardWidth + 10} decelerationRate="fast" showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 2 }}>
        {turn.answers.map((a) => {
          const on = !!a.id && picked.includes(a.id);
          return (
            <Card key={a.key} style={{ width: cardWidth, borderColor: on ? colors.primary : colors.border, gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ProviderLogo provider={providerFromModelId(a.model) || 'ilmai'} size={26} />
                <View style={{ flex: 1 }}>
                  <Text variant="label" numberOfLines={1}>{nameOf(a.model)}</Text>
                  <Text variant="caption" muted numberOfLines={1}>{providerName(providerFromModelId(a.model))}</Text>
                </View>
                {a.id ? (
                  <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel="Select answer" onPress={() => toggle(a.id!)} hitSlop={8}>
                    <Ionicons name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.primary : colors.mutedForeground} />
                  </Pressable>
                ) : null}
                {a.content ? <Pressable accessibilityLabel="Copy answer" hitSlop={8} onPress={() => void Clipboard.setStringAsync(a.content)}><Ionicons name="copy-outline" size={18} color={colors.mutedForeground} /></Pressable> : null}
              </View>
              <AssistantMessage content={a.content} streaming={a.streaming} error={a.error} />
            </Card>
          );
        })}
      </ScrollView>

      {!anyStreaming && ids.length > 1 ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <Button title="Summarize all" variant="outline" loading={summarizing} onPress={() => void run(ids)} style={{ minHeight: 38 }} />
            <Button title={`Summarize selected${picked.length ? ` (${picked.length})` : ''}`} variant="outline" disabled={!picked.length || summarizing} onPress={() => void run(ids.filter((i) => picked.includes(i)))} style={{ minHeight: 38 }} />
            <Button title={picked.length === ids.length ? 'Clear' : 'Select all'} variant="ghost" onPress={() => setPicked(picked.length === ids.length ? [] : ids)} style={{ minHeight: 38 }} />
            <Button title="Ask next" variant="ghost" onPress={onAskNext} style={{ minHeight: 38 }} />
          </View>
          {err ? <ErrorBanner message={err} /> : null}
          {summary ? <Card style={{ backgroundColor: colors.accent }}><Text variant="label" color={colors.accentForeground}>Comparison summary</Text><AssistantMessage content={summary} /></Card> : null}
        </View>
      ) : null}
    </View>
  );
}
