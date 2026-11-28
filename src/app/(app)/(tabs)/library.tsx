import { useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Share, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Chip, EmptyState, ErrorBanner, IconButton, ListRow, Screen, Text, TextField } from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { libraryApi } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';

const KINDS = ['all', 'image', 'video', 'document'] as const;
const ICON: Record<string, keyof typeof Ionicons.glyphMap> = { image: 'image-outline', video: 'videocam-outline', document: 'document-outline' };
const size = (b: number) => (b > 1_048_576 ? `${(b / 1_048_576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export default function Library() {
  const { colors } = useTheme();
  const [kind, setKind] = useState<(typeof KINDS)[number]>('all');
  const [q, setQ] = useState('');
  const lib = useAsync(() => libraryApi.list({ kind, q: q.trim() || undefined }), `${kind}|${q}`);
  return (
    <Screen edges={['top']}>
      <View style={{ padding: 16, gap: 10 }}>
        <Text variant="title">Library</Text>
        <TextField placeholder="Search files…" value={q} onChangeText={setQ} />
        <View style={{ flexDirection: 'row', gap: 8 }}>{KINDS.map((k) => <Chip key={k} label={k[0].toUpperCase() + k.slice(1)} selected={kind === k} onPress={() => setKind(k)} />)}</View>
        {lib.error ? <ErrorBanner message={lib.error} onRetry={lib.reload} /> : null}
      </View>
      {lib.loading && !lib.data ? <ActivityIndicator color={colors.primary} /> : (
        <FlatList data={lib.data ?? []} keyExtractor={(a) => a.id} refreshing={lib.loading} onRefresh={lib.reload} contentContainerStyle={{ paddingHorizontal: 8, flexGrow: 1 }}
          ListEmptyComponent={<EmptyState icon="folder-open-outline" title="Nothing here yet" message="Files you upload or generate appear in your library." />}
          renderItem={({ item }) => (
            <ListRow title={item.name} subtitle={`${item.kind} · ${size(item.sizeBytes)} · ${new Date(item.createdAt).toLocaleDateString()}`}
              leading={<Ionicons name={ICON[item.kind] ?? 'document-outline'} size={24} color={colors.primary} />}
              onPress={() => void Linking.openURL(item.downloadUrl)}
              trailing={<IconButton icon="share-outline" label="Share link" size={18} onPress={() => void Share.share({ message: item.downloadUrl })} />} />
          )} />
      )}
    </Screen>
  );
}
