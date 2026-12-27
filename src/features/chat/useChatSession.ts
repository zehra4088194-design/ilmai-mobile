import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, chatApi, conversationsApi, toMessage } from '@/services/api';
import type { MessageRow, ThinkingEffort } from '@/types/api';
import { groupMessages, WORKSPACE_KIND } from '@/utils/history';

export type LiveAnswer = { key: string; turn: string; model: string; actualModel?: string; content: string; status: 'streaming' | 'done' | 'error'; error?: string };
export type DisplayAnswer = { key: string; id?: string; model: string | null; content: string; streaming: boolean; error?: string; summary?: string };
export type Turn = { key: string; user?: MessageRow; answers: DisplayAnswer[]; quiz?: MessageRow };
export type SendArgs = { text: string; models: string[]; thinking?: ThinkingEffort; attachmentIds?: string[]; attachmentNames?: string[]; suggest?: boolean; onCommitted?: () => void };

const localId = () => `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Orchestrates the web's two-step chat flow: store the user message, then stream one /api/chat call per selected model. */
export function useChatSession(initialId?: string) {
  const [conversationId, setConversationId] = useState<string | null>(initialId ?? null);
  const [title, setTitle] = useState('New chat');
  const [rows, setRows] = useState<MessageRow[]>([]);
  const [live, setLive] = useState<LiveAnswer[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const abort = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const activeSend = useRef(false);
  const activeLoad = useRef(0);
  useEffect(() => () => {
    generation.current++;
    activeLoad.current++;
    abort.current?.abort();
  }, []);

  const load = useCallback(async (id: string) => {
    const request = ++activeLoad.current;
    const epoch = generation.current;
    const current = () => request === activeLoad.current && epoch === generation.current;
    setLoading(true); setError(null);
    try {
      const d = await conversationsApi.get(id);
      if (!current()) return null;
      setConversationId(id); setTitle(d.conversation.title); setRows(d.messages);
      return d.messages;
    } catch (e) { if (current()) setError(toMessage(e)); return null; } finally { if (current()) setLoading(false); }
  }, []);

  const reset = useCallback(() => { generation.current++; activeLoad.current++; activeSend.current = false; abort.current?.abort(); abort.current = null; setLoading(false); setConversationId(null); setTitle('New chat'); setRows([]); setLive([]); setError(null); setSuggestions([]); setBusy(false); }, []);
  const stop = useCallback(() => abort.current?.abort(), []);

  const send = useCallback(async ({ text, models, thinking, attachmentIds, attachmentNames, suggest, onCommitted }: SendArgs) => {
    if (activeSend.current || busy || (!text.trim() && !attachmentIds?.length) || !models.length) return;
    activeSend.current = true;
    const epoch = ++generation.current;
    const current = () => generation.current === epoch;
    setBusy(true); setError(null); setSuggestions([]);
    const ac = new AbortController();
    abort.current = ac;
    try {
      let cid = conversationId;
      let umid: string;
      if (!cid) {
        const created = await conversationsApi.create({ firstMessage: text.trim() || undefined, model: models[0], attachmentIds });
        if (!created.userMessageId) throw new ApiError(400, 'A message or attachment is required');
        cid = created.id; umid = created.userMessageId;
        if (!current()) return;
        setConversationId(cid);
      } else {
        umid = (await conversationsApi.addMessage(cid, { content: text.trim(), attachmentIds })).id;
      }
      if (!current()) return;
      onCommitted?.();
      const userRow: MessageRow = {
        id: umid, role: 'user', content: text.trim() || 'Please analyze the attached files.', model: null,
        attachments: (attachmentIds ?? []).map((asset_id, i) => ({ asset_id, name: attachmentNames?.[i] })),
        prompt_tokens: null, completion_tokens: null, cost_usd: null, meta: null, created_at: new Date().toISOString(),
      };
      setRows((r) => [...r, userRow]);
      const multi = models.length > 1;
      const answers = models.map((model) => ({ key: localId(), turn: umid, model, content: '', status: 'streaming' as const }));
      setLive((l) => [...l, ...answers]);
      const patch = (key: string, p: Partial<LiveAnswer>) => current() && setLive((l) => l.map((a) => (a.key === key ? { ...a, ...p } : a)));

      await Promise.all(answers.map(async (a) => {
        try {
          await chatApi.stream({ conversationId: cid!, userMessageId: umid, model: a.model, multi, thinking }, {
            signal: ac.signal,
            onHeaders: (h) => { const m = h.get('x-ilm-model'); if (m) patch(a.key, { actualModel: m }); },
            onText: (chunk) => { if (current()) setLive((l) => l.map((x) => (x.key === a.key ? { ...x, content: x.content + chunk } : x))); },
          });
          patch(a.key, { status: 'done' });
        } catch (e) {
          if (e instanceof ApiError && e.code === 'aborted') patch(a.key, { status: 'done' });
          else patch(a.key, { status: 'error', error: toMessage(e) });
        }
      }));

      // The server persisted each finished answer; reload to get real ids (needed for summaries) and drop finished live copies.
      if (!current()) return;
      const fresh = await load(cid);
      if (!current()) return;
      setLive((l) => l.filter((a) => a.turn !== umid || a.status === 'error'));
      if (fresh && !multi && suggest) {
        const last = [...fresh].reverse().find((m) => m.role === 'assistant' && m.meta?.kind !== WORKSPACE_KIND);
        if (last && !ac.signal.aborted) chatApi.suggest(userRow.content, last.content).then(items => { if (current()) setSuggestions(items); }).catch(() => undefined);
      }
    } catch (e) {
      if (current()) setError(toMessage(e));
    } finally { if (current()) { activeSend.current = false; setBusy(false); abort.current = null; } }
  }, [busy, conversationId, load]);

  /** Comparison summary of all or selected answers; stored by the server in the first answer's meta. */
  const summarize = useCallback(async (userMessageId: string, answerIds: string[]) => {
    if (!conversationId) return null;
    const r = await chatApi.summarize({ conversationId, userMessageId, answerIds });
    await load(conversationId);
    return r.summary;
  }, [conversationId, load]);

  const turns = useMemo<Turn[]>(() => groupMessages(rows).filter((g) => g.user || g.answers.length || g.quiz).map((g) => {
    const persisted: DisplayAnswer[] = g.answers.map((a) => ({
      key: a.id, id: a.id, model: a.model, content: a.content, streaming: false,
      summary: typeof a.meta?.comparison_summary === 'string' ? a.meta.comparison_summary : undefined,
    }));
    const pending: DisplayAnswer[] = live.filter((a) => g.user && a.turn === g.user.id).map((a) => ({
      key: a.key, model: a.actualModel ?? a.model, content: a.content, streaming: a.status === 'streaming', error: a.error,
    }));
    return { key: g.key, user: g.user, answers: [...persisted, ...pending], quiz: g.quiz };
  }), [rows, live]);

  return { conversationId, title, turns, loading, busy, error, suggestions, load, reset, send, stop, summarize, clearError: () => setError(null) };
}
