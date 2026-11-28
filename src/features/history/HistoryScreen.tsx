import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Button, Chip, EmptyState, ErrorBanner, IconButton, ListRow, Screen, Sheet, Text, TextField } from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { conversationsApi, foldersApi, toMessage } from '@/services/api';
import { FOLDER_COLORS, type ConversationSummary, type Folder } from '@/types/api';
import { useTheme } from '@/theme/ThemeProvider';

/** Conversation history: search, pinned-first, folders, rename / pin / move / delete. */
export function HistoryScreen() {
  const { colors } = useTheme();
  const convs = useAsync(() => conversationsApi.list());
  const folders = useAsync(() => foldersApi.list());
  const [q, setQ] = useState('');
  const [folder, setFolder] = useState<string>('all');
  const [active, setActive] = useState<ConversationSummary | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  const [newFolder, setNewFolder] = useState<string | null>(null);
  const [folderEdit, setFolderEdit] = useState<{ folder: Folder; name: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const { reload: reloadConvs } = convs;
  const { reload: reloadFolders } = folders;
  // History changes while chatting, so refresh whenever this tab regains focus.
  useFocusEffect(useCallback(() => { void reloadConvs(); void reloadFolders(); }, [reloadConvs, reloadFolders]));

  const rows = useMemo(() => (convs.data ?? []).filter((c) =>
    (folder === 'all' || (folder === 'pinned' ? c.pinned : c.folder_id === folder)) && (!q.trim() || c.title.toLowerCase().includes(q.trim().toLowerCase()))), [convs.data, q, folder]);

  const act = async (fn: () => Promise<unknown>) => { setErr(null); try { await fn(); await reloadConvs(); } catch (e) { setErr(toMessage(e)); } };

  return (
    <Screen edges={['top']}>
      <View style={{ padding: 16, gap: 10 }}>
        <Text variant="title">History</Text>
        <TextField placeholder="Search chats…" value={q} onChangeText={setQ} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip label="All" selected={folder === 'all'} onPress={() => setFolder('all')} />
          <Chip label="Pinned" selected={folder === 'pinned'} onPress={() => setFolder('pinned')} />
          {(folders.data ?? []).map((f) => <Chip key={f.id} label={f.name} selected={folder === f.id} onPress={() => setFolder(f.id)} onLongPress={() => setFolderEdit({ folder: f, name: f.name })} />)}
          <Chip label="+ Folder" onPress={() => setNewFolder('')} />
        </ScrollView>
        {err || convs.error ? <ErrorBanner message={(err ?? convs.error)!} onRetry={reloadConvs} /> : null}
      </View>
      {convs.loading && !convs.data ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : (
        <FlatList data={rows} keyExtractor={(c) => c.id} refreshing={convs.loading} onRefresh={reloadConvs} contentContainerStyle={{ paddingHorizontal: 8, flexGrow: 1 }}
          ListEmptyComponent={<EmptyState icon="chatbubbles-outline" title={q ? 'No chats match' : 'No conversations yet'} message={q ? undefined : 'Start a chat and it will show up here.'} />}
          renderItem={({ item }) => (
            <ListRow title={item.title} subtitle={new Date(item.updated_at).toLocaleString()} onPress={() => router.push({ pathname: '/chat/[id]', params: { id: item.id } })} onLongPress={() => setActive(item)}
              trailing={<View style={{ flexDirection: 'row', alignItems: 'center' }}>{item.pinned ? <Ionicons name="pin" size={14} color={colors.primary} /> : null}<IconButton icon="ellipsis-horizontal" label="Chat actions" size={18} onPress={() => setActive(item)} /></View>} />
          )} />
      )}

      <Sheet visible={!!active && renaming === null && !moving} onClose={() => setActive(null)} title={active?.title} height="42%">
        <ListRow title={active?.pinned ? 'Unpin' : 'Pin'} leading={<Ionicons name="pin-outline" size={20} color={colors.foreground} />} onPress={() => { const c = active!; setActive(null); void act(() => conversationsApi.patch(c.id, { pinned: !c.pinned })); }} />
        <ListRow title="Rename" leading={<Ionicons name="create-outline" size={20} color={colors.foreground} />} onPress={() => setRenaming(active!.title)} />
        <ListRow title="Move to folder" leading={<Ionicons name="folder-open-outline" size={20} color={colors.foreground} />} onPress={() => setMoving(true)} />
        <ListRow title="Delete" leading={<Ionicons name="trash-outline" size={20} color={colors.danger} />} onPress={() => {
          const c = active!; setActive(null);
          Alert.alert('Delete chat?', 'This cannot be undone.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void act(() => conversationsApi.remove(c.id)) }]);
        }} />
      </Sheet>

      <Sheet visible={renaming !== null} onClose={() => { setRenaming(null); setActive(null); }} title="Rename chat" height="34%">
        <View style={{ padding: 16, gap: 12 }}>
          <TextField value={renaming ?? ''} onChangeText={setRenaming} autoFocus maxLength={120} />
          <Button title="Save" fullWidth disabled={!renaming?.trim()} onPress={() => { const c = active!; const title = renaming!.trim(); setRenaming(null); setActive(null); void act(() => conversationsApi.patch(c.id, { title })); }} />
        </View>
      </Sheet>

      <Sheet visible={moving} onClose={() => { setMoving(false); setActive(null); }} title="Move to folder" height="50%">
        <ScrollView>
          <ListRow title="No folder" onPress={() => { const c = active!; setMoving(false); setActive(null); void act(() => conversationsApi.patch(c.id, { folderId: null })); }} />
          {(folders.data ?? []).map((f) => (
            <ListRow key={f.id} title={f.name} leading={<View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: f.color }} />} selected={active?.folder_id === f.id}
              onPress={() => { const c = active!; setMoving(false); setActive(null); void act(() => conversationsApi.patch(c.id, { folderId: f.id })); }} />
          ))}
        </ScrollView>
      </Sheet>

      <Sheet visible={folderEdit !== null} onClose={() => setFolderEdit(null)} title="Edit folder" height="52%">
        <View style={{ padding: 16, gap: 12 }}>
          <TextField value={folderEdit?.name ?? ''} onChangeText={(name) => setFolderEdit((f) => (f ? { ...f, name } : f))} maxLength={40} autoFocus />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {FOLDER_COLORS.map((c) => <Pressable key={c} accessibilityRole="button" accessibilityLabel={`Colour ${c}`} onPress={() => { const f = folderEdit!.folder; setFolderEdit(null); void foldersApi.update(f.id, { color: c }).then(reloadFolders).catch((e) => setErr(toMessage(e))); }} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: c, borderWidth: folderEdit?.folder.color === c ? 3 : 0, borderColor: colors.foreground }} />)}
          </View>
          <Button title="Save name" fullWidth disabled={!folderEdit?.name.trim()} onPress={() => { const { folder: f, name } = folderEdit!; setFolderEdit(null); void foldersApi.update(f.id, { name: name.trim() }).then(reloadFolders).catch((e) => setErr(toMessage(e))); }} />
          <Button title="Delete folder" variant="outline" fullWidth onPress={() => {
            const f = folderEdit!.folder; setFolderEdit(null);
            Alert.alert(`Delete "${f.name}"?`, 'Chats inside are kept; only the folder is removed.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { if (folder === f.id) setFolder('all'); void foldersApi.remove(f.id).then(() => { void reloadFolders(); void reloadConvs(); }).catch((e) => setErr(toMessage(e))); } }]);
          }} />
        </View>
      </Sheet>

      <Sheet visible={newFolder !== null} onClose={() => setNewFolder(null)} title="New folder" height="34%">
        <View style={{ padding: 16, gap: 12 }}>
          <TextField value={newFolder ?? ''} onChangeText={setNewFolder} placeholder="Folder name" autoFocus maxLength={40} />
          <Button title="Create" fullWidth disabled={!newFolder?.trim()} onPress={() => {
            const name = newFolder!.trim(); setNewFolder(null);
            void foldersApi.create({ name, color: FOLDER_COLORS[(folders.data?.length ?? 0) % FOLDER_COLORS.length] }).then(reloadFolders).catch((e) => setErr(toMessage(e)));
          }} />
        </View>
      </Sheet>
    </Screen>
  );
}
