import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { File } from 'expo-file-system';
import { Button, EmptyState, ErrorBanner, IconButton, ListRow, Sheet, Text, TextField } from '@/components';
import { pickDocument } from '@/features/chat/pickFile';
import { toMessage, workspaceApi } from '@/services/api';
import { shareBytes } from '@/utils/files';
import { useTheme } from '@/theme/ThemeProvider';
import type { FileEntry, SearchHit } from '@/types/workspace';
import { fmtBytes, joinPath, parentPath, validEntryName } from './workspaceLogic';

const UPLOAD_LIMIT = 25 * 1024 * 1024; // mirrors the backend UPLOAD_LIMIT_BYTES; the backend remains the authority

type Prompt = { kind: 'file' } | { kind: 'dir' } | { kind: 'rename'; entry: FileEntry } | null;

export function FilesTab({ workspaceId, ready, onOpen }: { workspaceId: string; ready: boolean; onOpen: (path: string) => void }) {
  const { colors } = useTheme();
  const [dir, setDir] = useState('.');
  const [listing, setListing] = useState<{ dir: string; tick: number; entries: FileEntry[]; error: string | null } | null>(null);
  const [tick, setTick] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [menu, setMenu] = useState<FileEntry | null>(null);
  const [prompt, setPrompt] = useState<Prompt>(null);
  const [name, setName] = useState('');

  // Listing state is derived from the latest finished request, so no setState runs synchronously inside the effect.
  useEffect(() => {
    if (!ready) return;
    let alive = true;
    workspaceApi.list(workspaceId, dir)
      .then((entries) => { if (alive) setListing({ dir, tick, entries, error: null }); })
      .catch((e: unknown) => { if (alive) setListing({ dir, tick, entries: [], error: toMessage(e) }); });
    return () => { alive = false; };
  }, [workspaceId, ready, dir, tick]);
  const current = listing && listing.dir === dir ? listing : null;
  const loading = ready && (!current || current.tick !== tick);
  const entries = current?.entries ?? [];
  const error = actionError ?? current?.error ?? null;
  const setError = setActionError;
  const load = async () => { setActionError(null); setTick((t) => t + 1); };

  const act = async (label: string, fn: () => Promise<unknown>) => {
    setBusy(label); setError(null);
    try { await fn(); await load(); } catch (e) { setError(toMessage(e)); } finally { setBusy(null); }
  };

  const submitPrompt = () => {
    const p = prompt; const v = name.trim(); if (!p || !v) return;
    if (p.kind !== 'rename' && !validEntryName(v)) { setError('Names cannot contain / or \\.'); return; }
    setPrompt(null); setName('');
    if (p.kind === 'dir') void act('Creating folder…', () => workspaceApi.mkdir(workspaceId, joinPath(dir, v)));
    else if (p.kind === 'file') void act('Creating file…', () => workspaceApi.write(workspaceId, joinPath(dir, v), ''));
    else void act('Moving…', () => workspaceApi.move(workspaceId, p.entry.path, v));
  };

  const upload = async () => {
    setError(null);
    const f = await pickDocument().catch(() => null);
    if (!f) return;
    await act('Uploading…', async () => {
      const bytes = await new File(f.uri).bytes();
      if (bytes.byteLength === 0) throw new Error('That file is empty.');
      if (bytes.byteLength > UPLOAD_LIMIT) throw new Error('That file is larger than the 25 MB workspace upload limit.');
      await workspaceApi.upload(workspaceId, joinPath(dir, f.name), bytes);
    });
  };
  const download = (e: FileEntry) => act('Downloading…', async () => { await shareBytes(await workspaceApi.download(workspaceId, e.path), e.name, 'application/octet-stream'); });
  const confirmDelete = (e: FileEntry) => Alert.alert(`Delete ${e.kind === 'dir' ? 'folder' : 'file'}?`, `${e.path}\n\nThis permanently removes it from the workspace${e.kind === 'dir' ? ' (including everything inside)' : ''}.`, [
    { text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void act('Deleting…', () => workspaceApi.remove(workspaceId, e.path)) },
  ]);
  const search = async () => {
    if (!q.trim()) { setHits(null); return; }
    setError(null); setBusy('Searching…');
    try { setHits(await workspaceApi.search(workspaceId, q.trim())); } catch (e) { setError(toMessage(e)); } finally { setBusy(null); }
  };
  const open = (e: FileEntry) => { setMenu(null); if (e.kind === 'dir') { setDir(e.path); setHits(null); } else onOpen(e.path); };

  return (
    <View style={{ flex: 1, padding: 10, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
        <IconButton icon="arrow-up" label="Up one folder" disabled={dir === '.'} onPress={() => setDir(parentPath(dir))} />
        <Text variant="caption" muted numberOfLines={1} style={{ flex: 1 }}>/workspace{dir === '.' ? '' : `/${dir}`}</Text>
        <IconButton icon="refresh" label="Refresh" onPress={() => void load()} disabled={!ready} />
        <IconButton icon="cloud-upload-outline" label="Upload file" onPress={() => void upload()} disabled={!ready || !!busy} />
        <IconButton icon="document-outline" label="New file" onPress={() => { setName(''); setPrompt({ kind: 'file' }); }} disabled={!ready} />
        <IconButton icon="folder-open-outline" label="New folder" onPress={() => { setName(''); setPrompt({ kind: 'dir' }); }} disabled={!ready} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <View style={{ flex: 1 }}><TextField value={q} onChangeText={setQ} placeholder="Search file contents" autoCapitalize="none" autoCorrect={false} returnKeyType="search" onSubmitEditing={() => void search()} /></View>
        <Button title={hits ? 'Close' : 'Search'} variant="outline" onPress={() => (hits ? (setHits(null), setQ('')) : void search())} disabled={!ready} />
      </View>
      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
      {busy ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><ActivityIndicator color={colors.primary} /><Text variant="caption" muted>{busy}</Text></View> : null}
      {hits ? (
        <FlatList data={hits} keyExtractor={(h, i) => `${h.path}:${h.line}:${i}`} keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text muted style={{ padding: 16, textAlign: 'center' }}>No matches.</Text>}
          renderItem={({ item }) => <ListRow title={`${item.path}:${item.line}`} subtitle={item.text.trim()} onPress={() => onOpen(item.path)} />} />
      ) : (
        <FlatList data={entries} keyExtractor={(e) => e.path} refreshing={loading} onRefresh={() => void load()} keyboardShouldPersistTaps="handled"
          ListEmptyComponent={loading ? undefined : <EmptyState icon="folder-open-outline" title={ready ? 'This folder is empty' : 'Workspace not ready'} message={ready ? 'Create a file, upload one, or ask the AI to build something.' : 'Files appear once the workspace is connected.'} />}
          renderItem={({ item }) => (
            <ListRow title={item.name} subtitle={item.kind === 'dir' ? 'Folder' : fmtBytes(item.size)} onPress={() => open(item)} onLongPress={() => setMenu(item)}
              leading={<Ionicons name={item.kind === 'dir' ? 'folder' : 'document-text-outline'} size={22} color={item.kind === 'dir' ? colors.primary : colors.mutedForeground} />}
              trailing={<Pressable onPress={() => setMenu(item)} hitSlop={10} accessibilityLabel={`Actions for ${item.name}`}><Ionicons name="ellipsis-vertical" size={18} color={colors.mutedForeground} /></Pressable>} />
          )} />
      )}

      <Sheet visible={!!menu} onClose={() => setMenu(null)} title={menu?.name} height="46%">
        {menu ? (
          <View style={{ paddingHorizontal: 8 }}>
            <ListRow title={menu.kind === 'dir' ? 'Open folder' : 'Open in editor'} leading={<Ionicons name="open-outline" size={22} color={colors.foreground} />} onPress={() => open(menu)} />
            <ListRow title="Rename / move" subtitle="Enter a new path relative to the workspace root" leading={<Ionicons name="create-outline" size={22} color={colors.foreground} />} onPress={() => { const e = menu; setMenu(null); setName(e.path); setPrompt({ kind: 'rename', entry: e }); }} />
            {menu.kind === 'file' ? <ListRow title="Download / share" leading={<Ionicons name="download-outline" size={22} color={colors.foreground} />} onPress={() => { const e = menu; setMenu(null); void download(e); }} /> : null}
            <ListRow title="Delete" leading={<Ionicons name="trash-outline" size={22} color={colors.danger} />} onPress={() => { const e = menu; setMenu(null); confirmDelete(e); }} />
          </View>
        ) : null}
      </Sheet>
      <Sheet visible={!!prompt} onClose={() => setPrompt(null)} title={prompt?.kind === 'dir' ? 'New folder' : prompt?.kind === 'file' ? 'New file' : 'Rename / move'} height="36%">
        <View style={{ padding: 16, gap: 12 }}>
          <TextField value={name} onChangeText={setName} autoFocus autoCapitalize="none" autoCorrect={false} spellCheck={false} onSubmitEditing={submitPrompt}
            placeholder={prompt?.kind === 'rename' ? 'new/path/name.ext' : prompt?.kind === 'dir' ? 'folder-name' : 'file-name.ext'} label={prompt?.kind === 'rename' ? 'New path' : `Created in /workspace${dir === '.' ? '' : `/${dir}`}`} />
          <Button title={prompt?.kind === 'rename' ? 'Move' : 'Create'} onPress={submitPrompt} disabled={!name.trim()} />
        </View>
      </Sheet>
    </View>
  );
}
