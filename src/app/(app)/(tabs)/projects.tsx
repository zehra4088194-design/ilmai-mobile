import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Button, EmptyState, ErrorBanner, IconButton, ListRow, Screen, Sheet, Text, TextField } from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { projectsApi, toMessage } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';

export default function Projects() {
  const { colors } = useTheme();
  const projects = useAsync(() => projectsApi.list());
  const [name, setName] = useState<string | null>(null);
  const { reload } = projects;
  useFocusEffect(useCallback(() => { void reload(); }, [reload]));
  const [err, setErr] = useState<string | null>(null);
  const create = async () => {
    const n = name!.trim(); setName(null); setErr(null);
    try { await projectsApi.create({ name: n }); await projects.reload(); } catch (e) { setErr(toMessage(e)); }
  };
  return (
    <Screen edges={['top']}>
      <View style={{ padding: 16, flexDirection: 'row', alignItems: 'center' }}>
        <Text variant="title" style={{ flex: 1 }}>Projects</Text>
        <IconButton icon="add" label="New project" filled onPress={() => setName('')} />
      </View>
      <View style={{ paddingHorizontal: 16 }}>{err || projects.error ? <ErrorBanner message={(err ?? projects.error)!} onRetry={projects.reload} /> : null}</View>
      {projects.loading && !projects.data ? <ActivityIndicator color={colors.primary} /> : (
        <FlatList data={projects.data ?? []} keyExtractor={(p) => p.id} refreshing={projects.loading} onRefresh={projects.reload} contentContainerStyle={{ paddingHorizontal: 8, flexGrow: 1 }}
          ListEmptyComponent={<EmptyState icon="albums-outline" title="No projects yet" message="Group files and chats for a subject or exam." actionLabel="Create project" onAction={() => setName('')} />}
          renderItem={({ item }) => <ListRow title={item.name} subtitle={`${item.assetCount} files${item.description ? ` · ${item.description}` : ''}`} leading={<Ionicons name="albums-outline" size={24} color={colors.primary} />} onPress={() => router.push({ pathname: '/project/[id]', params: { id: item.id } })} />} />
      )}
      <Sheet visible={name !== null} onClose={() => setName(null)} title="New project" height="34%">
        <View style={{ padding: 16, gap: 12 }}>
          <TextField value={name ?? ''} onChangeText={setName} placeholder="Project name" autoFocus maxLength={80} />
          <Button title="Create" fullWidth disabled={!name?.trim()} onPress={() => void create()} />
        </View>
      </Sheet>
    </Screen>
  );
}
