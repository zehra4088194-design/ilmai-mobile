import { useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Linking, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, EmptyState, ErrorBanner, IconButton, ListRow, Screen, Sheet, Text, TextField } from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { libraryApi, mediaApi, projectsApi, toMessage } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';

/** Project detail: files linked to a project, add from your Library, rename, archive, delete. */
export default function ProjectDetail() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const detail = useAsync(() => projectsApi.get(id), id);
  const library = useAsync(() => libraryApi.list({ projectId: undefined }), 'lib');
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const act = async (fn: () => Promise<unknown>) => { setErr(null); try { await fn(); await detail.reload(); } catch (e) { setErr(toMessage(e)); } };
  const project = detail.data?.project;
  const linked = new Set((detail.data?.assets ?? []).map((a) => a.id));
  const addable = (library.data ?? []).filter((a) => !linked.has(a.id));

  if (detail.loading && !detail.data) return <Screen edges={[]}><ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /></Screen>;
  if (detail.error || !project) return <Screen edges={[]}><View style={{ padding: 16 }}><ErrorBanner message={detail.error ?? 'Project not found.'} onRetry={detail.reload} /></View></Screen>;

  return (
    <Screen edges={[]}>
      <FlatList data={detail.data?.assets ?? []} keyExtractor={(a) => a.id} contentContainerStyle={{ padding: 12, gap: 4, flexGrow: 1 }}
        ListHeaderComponent={(
          <View style={{ gap: 10, paddingBottom: 8 }}>
            <Card style={{ gap: 4 }}>
              <Text variant="heading">{project.name}</Text>
              {project.description ? <Text muted>{project.description}</Text> : null}
              <Text variant="caption" muted>{project.status === 'archived' ? 'Archived' : 'Active'} · {(detail.data?.assets ?? []).length} files</Text>
            </Card>
            {err ? <ErrorBanner message={err} /> : null}
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Button title="Add files" onPress={() => setAdding(true)} style={{ minHeight: 40 }} />
              <Button title="Rename" variant="outline" onPress={() => setRenaming(project.name)} style={{ minHeight: 40 }} />
              <Button title={project.status === 'archived' ? 'Unarchive' : 'Archive'} variant="outline" onPress={() => void act(() => projectsApi.update(id, { status: project.status === 'archived' ? 'active' : 'archived' }))} style={{ minHeight: 40 }} />
              <Button title="Delete" variant="danger" style={{ minHeight: 40 }} onPress={() => Alert.alert('Delete project?', 'Files stay in your Library; only the project is removed.', [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => void projectsApi.remove(id).then(() => router.back()).catch((e) => setErr(toMessage(e))) }])} />
            </View>
          </View>
        )}
        ListEmptyComponent={<EmptyState icon="document-attach-outline" title="No files yet" message="Add files from your Library to keep them together." actionLabel="Add files" onAction={() => setAdding(true)} />}
        renderItem={({ item }) => (
          <ListRow title={item.name} subtitle={`${item.kind} · ${item.mime}`} leading={<Ionicons name="document-outline" size={22} color={colors.primary} />} onPress={() => void mediaApi.signedUrl(item.id).then(asset => Linking.openURL(asset.url)).catch(e => setErr(toMessage(e)))}
            trailing={<IconButton icon="close" label="Remove from project" size={18} onPress={() => void act(() => projectsApi.removeAsset(id, item.id))} />} />
        )} />

      <Sheet visible={adding} onClose={() => setAdding(false)} title="Add from Library">
        {library.loading ? <ActivityIndicator color={colors.primary} /> : (
          <FlatList data={addable} keyExtractor={(a) => a.id} contentContainerStyle={{ paddingHorizontal: 8 }}
            ListEmptyComponent={<Text muted style={{ textAlign: 'center', padding: 24 }}>Nothing left to add.</Text>}
            renderItem={({ item }) => <ListRow title={item.name} subtitle={item.kind} leading={<Ionicons name="add-circle-outline" size={22} color={colors.primary} />}
              onPress={() => { setAdding(false); void act(() => projectsApi.addAssets(id, [item.id])); }} />} />
        )}
      </Sheet>

      <Sheet visible={renaming !== null} onClose={() => setRenaming(null)} title="Rename project" height="34%">
        <View style={{ padding: 16, gap: 12 }}>
          <TextField value={renaming ?? ''} onChangeText={setRenaming} autoFocus maxLength={120} />
          <Button title="Save" fullWidth disabled={!renaming?.trim()} onPress={() => { const name = renaming!.trim(); setRenaming(null); void act(() => projectsApi.update(id, { name })); }} />
        </View>
      </Sheet>
    </Screen>
  );
}
