import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Chip, EmptyState, ErrorBanner, IconButton, ListRow, Screen, Text, TextField } from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { libraryApi, mediaApi, toMessage } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';
import { shareRemoteFile } from '@/utils/files';
import type { LibraryAsset } from '@/types/api';

const KINDS = ['all', 'image', 'video', 'audio', 'pdf', 'pptx', 'docx', 'file'] as const;
const ICON: Record<string, keyof typeof Ionicons.glyphMap> = { image: 'image-outline', video: 'videocam-outline', audio: 'musical-note-outline', pdf: 'document-text-outline', pptx: 'easel-outline', docx: 'document-text-outline', file: 'document-outline' };
const size = (b: number) => (b > 1_048_576 ? `${(b / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export default function Library() {
  const { colors } = useTheme();
  const [kind, setKind] = useState<(typeof KINDS)[number]>('all');
  const [q, setQ] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const lib = useAsync(() => libraryApi.list({ kind, q: q.trim() || undefined }), `${kind}|${q}`);
  const perform = async (item: LibraryAsset, action: 'open' | 'share' | 'delete') => {
    if (pending) return;
    setPending(item.id); setActionError(null);
    try {
      if (action === 'delete') {
        await mediaApi.remove(item.id);
        await lib.reload();
      } else {
        const asset = await mediaApi.signedUrl(item.id);
        if (action === 'open') await Linking.openURL(asset.url);
        else await shareRemoteFile(asset.url, asset.name, asset.mime);
      }
    } catch (e) { setActionError(toMessage(e)); }
    finally { setPending(null); }
  };
  const confirmDelete = (item: LibraryAsset) => Alert.alert('Delete file?', 'This permanently removes the saved file and may affect conversations or projects that use it.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => void perform(item, 'delete') },
  ]);

  return (
    <Screen edges={['top']}>
      <View style={{ padding: 16, gap: 10 }}>
        <Text variant="title">Library</Text>
        <TextField placeholder="Search files…" maxLength={120} value={q} onChangeText={setQ} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{KINDS.map((k) => <Chip key={k} label={k === 'pdf' || k === 'pptx' || k === 'docx' ? k.toUpperCase() : k[0].toUpperCase() + k.slice(1)} selected={kind === k} onPress={() => setKind(k)} />)}</ScrollView>
        {lib.error ? <ErrorBanner message={lib.error} onRetry={lib.reload} /> : null}
        {actionError ? <ErrorBanner message={actionError} /> : null}
      </View>
      {lib.loading && !lib.data ? <ActivityIndicator color={colors.primary} /> : (
        <FlatList data={lib.data ?? []} keyExtractor={(a) => a.id} refreshing={lib.loading} onRefresh={lib.reload} contentContainerStyle={{ paddingHorizontal: 8, flexGrow: 1 }}
          ListEmptyComponent={!lib.error ? <EmptyState icon="folder-open-outline" title="Nothing here yet" message="Files you upload or generate appear in your library." /> : undefined}
          renderItem={({ item }) => (
            <ListRow title={item.name} subtitle={`${item.kind} · ${size(item.sizeBytes)} · ${new Date(item.createdAt).toLocaleDateString()}`}
              leading={<Ionicons name={ICON[item.kind] ?? 'document-outline'} size={24} color={colors.primary} />}
              onPress={() => void perform(item, 'open')}
              trailing={pending === item.id ? <ActivityIndicator color={colors.primary} /> : <View style={{ flexDirection: 'row' }}>
                <IconButton icon="share-outline" label="Share file" size={18} onPress={() => void perform(item, 'share')} />
                <IconButton icon="trash-outline" label="Delete file" size={18} onPress={() => confirmDelete(item)} />
              </View>} />
          )} />
      )}
    </Screen>
  );
}
