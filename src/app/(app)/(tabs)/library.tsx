import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, Share, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Chip, EmptyState, ErrorBanner, IconButton, ListRow, Screen, Text, TextField } from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { libraryApi, mediaApi, toMessage } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';
import { LIBRARY_KINDS, type LibraryAsset, type LibraryKind } from '@/types/api';

const ICON: Record<string, keyof typeof Ionicons.glyphMap> = { image: 'image-outline', video: 'videocam-outline', audio: 'musical-notes-outline', pptx: 'easel-outline' };
const size = (b: number) => (b > 1_048_576 ? `${(b / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export default function Library() {
  const { colors } = useTheme();
  const [kind, setKind] = useState<LibraryKind>('all');
  const [q, setQ] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const lib = useAsync(() => libraryApi.list({ kind, q: q.trim() || undefined }), `${kind}|${q}`);
  useRefreshOnFocus(lib.reload);
  const action = async (item: LibraryAsset, type: 'open' | 'share' | 'delete') => {
    if (busyId) return;
    setBusyId(item.id); setError(null);
    try {
      if (type === 'delete') {
        await mediaApi.remove(item.id);
        lib.setData(current => (current ?? []).filter(asset => asset.id !== item.id));
        await lib.reload();
      } else {
        // List links expire after five minutes. Authorize and obtain a fresh link from the owner-only route.
        const { url } = await mediaApi.signedUrl(item.id);
        if (type === 'share') await Share.share({ message: url });
        else await Linking.openURL(url);
      }
    } catch (e) { setError(toMessage(e)); }
    finally { setBusyId(null); }
  };
  return (
    <Screen edges={['top']}>
      <View style={{ padding: 16, gap: 10 }}>
        <Text variant="title">Library</Text>
        <TextField placeholder="Search files, prompts or models…" value={q} onChangeText={setQ} maxLength={120} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{LIBRARY_KINDS.map(k => <Chip key={k} label={k === 'all' ? 'All' : k.toUpperCase()} selected={kind === k} onPress={() => setKind(k)} />)}</View>
        {lib.error || error ? <ErrorBanner message={error ?? lib.error ?? 'Library unavailable'} onRetry={lib.reload} /> : null}
      </View>
      {lib.loading && !lib.data ? <ActivityIndicator color={colors.primary} /> : (
        <FlatList data={lib.data ?? []} keyExtractor={a => a.id} refreshing={lib.loading} onRefresh={lib.reload} contentContainerStyle={{ paddingHorizontal: 8, flexGrow: 1 }}
          ListEmptyComponent={<EmptyState icon="folder-open-outline" title="Nothing here yet" message="Files you upload or generate appear in your library." />}
          renderItem={({ item }) => (
            <ListRow title={item.name} subtitle={`${item.kind} · ${size(item.sizeBytes)} · ${new Date(item.createdAt).toLocaleDateString()}`}
              leading={<Ionicons name={ICON[item.kind] ?? 'document-outline'} size={24} color={colors.primary} />}
              disabled={!!busyId || lib.loading} onPress={() => void action(item, 'open')}
              trailing={<View style={{ flexDirection: 'row' }}>
                <IconButton icon="share-outline" label="Share temporary link" size={18} disabled={!!busyId || lib.loading} onPress={() => void action(item, 'share')} />
                <IconButton icon="trash-outline" label="Delete file" size={18} disabled={!!busyId || lib.loading} onPress={() => Alert.alert('Permanently delete file?', 'This also removes the file from linked projects.', [{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void action(item,'delete')}])} />
              </View>} />
          )} />
      )}
    </Screen>
  );
}
