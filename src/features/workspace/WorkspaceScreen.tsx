import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, AppState, Keyboard, Pressable, View } from 'react-native';
import { router, useNavigation } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, EmptyState, ErrorBanner, IconButton, Screen, Sheet, Text } from '@/components';
import { useModels } from '@/hooks/useModels';
import { newRequestId, conversationsApi, workspaceApi } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';
import { AiTab } from './AiTab';
import { EditorTab } from './EditorTab';
import { FilesTab } from './FilesTab';
import { PreviewTab } from './PreviewTab';
import { TerminalTab } from './TerminalTab';
import { AgentSession, EditorSession, TerminalSession, WorkspaceSession } from './sessions';
import { useStore } from './store';
import { BUSY_STATUSES, MANUAL_START_STATUSES, STATUS_LABEL, fmtBytes, isReady } from './workspaceLogic';
import type { IconName } from '@/components/IconButton';

/** expo-router's useNavigation is untyped for the stack's `beforeRemove` event, so describe just what we use. */
type RemoveGuard = { addListener(type: 'beforeRemove', cb: (e: { preventDefault(): void; data: { action: unknown } }) => void): () => void; dispatch(action: never): void };
type Tab = 'ai' | 'terminal' | 'files' | 'editor' | 'preview';
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'ai', label: 'AI', icon: 'sparkles-outline' }, { id: 'terminal', label: 'Terminal', icon: 'terminal-outline' }, { id: 'files', label: 'Files', icon: 'folder-outline' },
  { id: 'editor', label: 'Editor', icon: 'code-slash-outline' }, { id: 'preview', label: 'Preview', icon: 'eye-outline' },
];

function useKeyboardVisible() {
  const [v, setV] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setV(true));
    const b = Keyboard.addListener('keyboardDidHide', () => setV(false));
    return () => { a.remove(); b.remove(); };
  }, []);
  return v;
}

function Header({ title, subtitle, dot, right }: { title: string; subtitle?: string; dot?: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 4, gap: 2 }}>
      <IconButton icon="chevron-back" label="Back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
      <View style={{ flex: 1 }}>
        <Text variant="heading" numberOfLines={1}>{title}</Text>
        {subtitle ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>{dot ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: dot }} /> : null}<Text variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>{subtitle}</Text></View> : null}
      </View>
      {right}
      <View style={{ width: 2, backgroundColor: colors.background }} />
    </View>
  );
}

/** Native AI Workspace: five tabs over the SAME backend workspace the website uses (one conversation = one E2B sandbox). */
export function WorkspaceScreen({ conversationId }: { conversationId: string }) {
  const { colors } = useTheme();
  const navigation = useNavigation() as unknown as RemoveGuard;
  const m = useModels();
  const access = m.featureState('ai_workspace');
  const [tab, setTab] = useState<Tab>('ai');
  const [chosenModel, setModel] = useState('auto');
  const [info, setInfo] = useState(false);
  const keyboard = useKeyboardVisible();
  // Default Ilm AI Auto; if the chosen model is missing/locked per the backend's list, fall back to Auto or the first unlocked model.
  const model = useMemo(() => {
    if (m.loading || !m.models.length || m.models.some((x) => x.id === chosenModel && !x.locked)) return chosenModel;
    return m.models.find((x) => x.id === 'auto' && !x.locked)?.id ?? m.models.find((x) => !x.locked)?.id ?? chosenModel;
  }, [m.loading, m.models, chosenModel]);

  const session = useMemo(() => new WorkspaceSession(conversationId, workspaceApi), [conversationId]);
  const ss = useStore(session);
  const ws = ss.workspace;
  const wsId = ws?.id ?? null;
  const ready = isReady(ws?.status);

  // Sessions are created once per workspace id, so tab switches / resumes never reset the transcript, terminal or editor.
  const agent = useMemo(() => (wsId ? new AgentSession(wsId, conversationId, { api: workspaceApi, loadRows: async (cid) => (await conversationsApi.get(cid)).messages, makeId: newRequestId }) : null), [wsId, conversationId]);
  const terminal = useMemo(() => (wsId ? new TerminalSession(wsId, workspaceApi) : null), [wsId]);
  const editor = useMemo(() => (wsId ? new EditorSession(wsId, workspaceApi) : null), [wsId]);

  useEffect(() => { if (access === 'active') void session.open(); return () => session.dispose(); }, [session, access]);
  useEffect(() => { const sub = AppState.addEventListener('change', (st) => { if (st === 'active' && session.getState().workspace) void session.refresh(true); }); return () => sub.remove(); }, [session]);
  useEffect(() => { if (!ss.notice) return; const t = setTimeout(() => session.clearNotice(), 2500); return () => clearTimeout(t); }, [ss.notice, session]);
  // Leaving the screen with unsaved edits asks first (also covers the Android back button).
  useEffect(() => navigation.addListener('beforeRemove', (e) => {
    if (!editor?.dirty) return;
    e.preventDefault();
    Alert.alert('Unsaved changes', `${editor.getState().path ?? 'This file'} has edits that are not saved to the workspace.`, [
      { text: 'Stay', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => { editor.discard(); navigation.dispatch(e.data.action as never); } },
      { text: 'Save & leave', onPress: () => { void editor.save().then((ok) => { if (ok) navigation.dispatch(e.data.action as never); }); } },
    ]);
  }), [navigation, editor]);

  const openFile = useCallback(async (path: string) => {
    if (!editor) return;
    const show = () => setTab('editor');
    if (await editor.open(path)) { show(); return; }
    Alert.alert('Unsaved changes', `Save ${editor.getState().path} before opening ${path}?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => { void editor.open(path, true); show(); } },
      { text: 'Save', onPress: () => { void editor.save().then(async (ok) => { if (ok) { await editor.open(path, true); show(); } }); } },
    ]);
  }, [editor]);

  // ---- access gate (backend feature flag; never bypassed) -------------------------------------------------------------
  if (m.loading) return <Screen><Header title="AI Workspace" /><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View></Screen>;
  if (access !== 'active') {
    return (
      <Screen>
        <Header title="AI Workspace" />
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <EmptyState icon={access === 'locked_plan' ? 'lock-closed-outline' : 'time-outline'}
            title={access === 'locked_plan' ? 'AI Workspace needs a higher plan' : access === 'coming_soon' ? 'AI Workspace is coming soon' : 'AI Workspace is not available'}
            message={access === 'locked_plan' ? 'Upgrade your plan to get a persistent Linux workspace for each chat.' : access === 'coming_soon' ? 'We are still getting this ready. It will appear here when it is switched on.' : m.error ?? 'It is not enabled for your account right now.'}
            actionLabel={access === 'locked_plan' ? 'View plans' : undefined} onAction={access === 'locked_plan' ? () => router.push('/plans') : undefined} />
        </View>
      </Screen>
    );
  }

  const statusText = ws ? STATUS_LABEL[ws.status] : ss.phase === 'loading' ? 'Looking up workspace…' : 'No workspace yet';
  const dot = ready ? colors.success : ws && BUSY_STATUSES.has(ws.status) ? colors.warning : colors.mutedForeground;
  const saved = ws?.lastCheckpointAt ? `saved ${new Date(ws.lastCheckpointAt).toLocaleString()}` : ws ? 'no checkpoint yet' : '';

  const right = (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {ss.savingCheckpoint ? <ActivityIndicator color={colors.primary} style={{ marginHorizontal: 10 }} /> : <IconButton icon="save-outline" label="Save checkpoint" disabled={!ready} onPress={() => void session.checkpoint()} />}
      <IconButton icon="information-circle-outline" label="Workspace status" onPress={() => setInfo(true)} disabled={!ws} />
    </View>
  );

  // ---- no workspace row loaded yet ---------------------------------------------------------------------------------
  if (!wsId || !agent || !terminal || !editor) {
    return (
      <Screen>
        <Header title="AI Workspace" subtitle={statusText} dot={dot} />
        <View style={{ flex: 1, justifyContent: 'center', padding: 16, gap: 12 }}>
          {ss.phase === 'loading' || ss.ensuring ? (
            <View style={{ alignItems: 'center', gap: 12 }}><ActivityIndicator color={colors.primary} size="large" /><Text muted style={{ textAlign: 'center' }}>{ss.ensuring ? 'Creating or resuming your Linux workspace… this can take up to a minute.' : 'Looking up your workspace…'}</Text></View>
          ) : ss.phase === 'error' ? (
            <ErrorBanner message={ss.error ?? 'Could not open the workspace.'} onRetry={() => void session.open()} />
          ) : (
            <>
              {ss.error ? <ErrorBanner message={ss.error} onRetry={() => void session.ensure()} /> : null}
              <EmptyState icon="terminal-outline" title="Start a Linux workspace" message="Each chat gets its own persistent workspace. The same files, terminal and checkpoints are shared with the website, so you can continue there or here." actionLabel="Create workspace" onAction={() => void session.ensure()} />
            </>
          )}
        </View>
      </Screen>
    );
  }

  const needsAction = !ready && !BUSY_STATUSES.has(ws!.status) && !ss.ensuring;
  return (
    <Screen keyboard>
      <Header title="AI Workspace" subtitle={ss.notice ?? `${statusText}${saved ? ` · ${saved}` : ''}`} dot={dot} right={right} />
      {!ready ? (
        <View style={{ paddingHorizontal: 12, paddingBottom: 6, gap: 6 }}>
          {ss.error || ws!.status === 'error' ? <ErrorBanner message={ss.error ?? ws!.error ?? 'The workspace failed to start.'} onRetry={() => void session.ensure()} /> : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {BUSY_STATUSES.has(ws!.status) || ss.ensuring ? <ActivityIndicator color={colors.primary} /> : null}
            <Text variant="caption" muted style={{ flex: 1 }}>{ss.ensuring ? 'Working on it…' : STATUS_LABEL[ws!.status]}</Text>
            {needsAction ? <Button title={MANUAL_START_STATUSES.has(ws!.status) ? (ws!.status === 'deleted' ? 'Create new' : 'Retry') : 'Resume'} onPress={() => void session.ensure()} style={{ minHeight: 36 }} /> : null}
          </View>
        </View>
      ) : ss.error ? <View style={{ paddingHorizontal: 12, paddingBottom: 6 }}><ErrorBanner message={ss.error} onRetry={() => void session.refresh()} /></View> : null}

      {/* Every tab stays mounted: terminal output, the agent transcript and unsaved edits survive tab switches. */}
      <View style={{ flex: 1 }}>
        <View style={{ flex: 1, display: tab === 'ai' ? 'flex' : 'none' }}><AiTab agent={agent} ready={ready} models={m.models} modelsLoading={m.loading} model={model} onModel={setModel} /></View>
        <View style={{ flex: 1, display: tab === 'terminal' ? 'flex' : 'none' }}><TerminalTab term={terminal} ready={ready} /></View>
        <View style={{ flex: 1, display: tab === 'files' ? 'flex' : 'none' }}><FilesTab workspaceId={wsId} ready={ready} onOpen={(p) => void openFile(p)} /></View>
        <View style={{ flex: 1, display: tab === 'editor' ? 'flex' : 'none' }}><EditorTab editor={editor} onBrowse={() => setTab('files')} /></View>
        <View style={{ flex: 1, display: tab === 'preview' ? 'flex' : 'none' }}><PreviewTab workspaceId={wsId} ready={ready} /></View>
      </View>

      {keyboard ? null : (
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card }}>
          {TABS.map((t) => {
            const on = tab === t.id;
            return (
              <Pressable key={t.id} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label} onPress={() => setTab(t.id)} style={{ flex: 1, alignItems: 'center', paddingVertical: 8, gap: 2 }}>
                <Ionicons name={t.icon} size={22} color={on ? colors.primary : colors.mutedForeground} />
                <Text variant="caption" color={on ? colors.primary : colors.mutedForeground}>{t.label}{t.id === 'editor' && editor.dirty ? ' •' : ''}</Text>
              </Pressable>
            );
          })}
        </View>
      )}

      <Sheet visible={info} onClose={() => setInfo(false)} title="Workspace status" height="52%">
        <View style={{ padding: 16, gap: 10 }}>
          <Card style={{ gap: 6 }}>
            <Text variant="label">{STATUS_LABEL[ws!.status]}</Text>
            <Text variant="caption" muted>Last checkpoint: {ws!.lastCheckpointAt ? new Date(ws!.lastCheckpointAt).toLocaleString() : 'none yet'}</Text>
            <Text variant="caption" muted>Last activity: {new Date(ws!.lastActivityAt).toLocaleString()}</Text>
            <Text variant="caption" muted>Storage: {fmtBytes(ws!.usage.storageBytes)} of {fmtBytes(ws!.usage.limitStorageBytes)}</Text>
            <Text variant="caption" muted>Compute: {Math.round(ws!.usage.computeSeconds / 60)} min · Credits used: {ws!.usage.creditsUsed}</Text>
            {ws!.error ? <Text variant="caption" color={colors.danger}>{ws!.error}</Text> : null}
          </Card>
          <Text variant="caption" muted>Closing this screen does not stop or delete the workspace. Idle workspaces are paused by the backend and restored from the latest checkpoint if needed.</Text>
          <Button title="Refresh status" variant="outline" onPress={() => void session.refresh()} />
          <Button title="Save checkpoint now" onPress={() => { setInfo(false); void session.checkpoint(); }} disabled={!ready || ss.savingCheckpoint} />
        </View>
      </Sheet>
    </Screen>
  );
}
