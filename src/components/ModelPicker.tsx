import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { ModelInfo } from '@/types/api';
import { cleanModelName, formatContext, providerName } from '@/utils/provider';
import { useTheme } from '@/theme/ThemeProvider';
import { Badge } from './Badge';
import { Chip } from './Chip';
import { ListRow } from './ListRow';
import { ProviderLogo } from './ProviderLogo';
import { Sheet } from './Sheet';
import { TextField } from './TextField';
import { Text } from './Text';

type Filter = 'all' | 'free' | 'vision';

/**
 * Bottom-sheet model picker (web: ModelPicker/ModelBar). "Ilm AI Auto" (id `auto`) is always first;
 * plan-locked models are visible but disabled. `max > 1` enables multi-select for comparison.
 */
export function ModelPicker({ visible, onClose, models, selected, onToggle, max = 1 }: {
  visible: boolean; onClose: () => void; models: ModelInfo[]; selected: string[]; onToggle: (id: string) => void; max?: number;
}) {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const data = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return models
      .filter((m) => (filter === 'free' ? m.isFree : filter === 'vision' ? m.vision : true))
      .filter((m) => !needle || m.name.toLowerCase().includes(needle) || providerName(m.provider).toLowerCase().includes(needle))
      .sort((a, b) => Number(b.id === 'auto') - Number(a.id === 'auto') || a.name.localeCompare(b.name));
  }, [models, q, filter]);

  return (
    <Sheet visible={visible} onClose={onClose} title={max > 1 ? `Choose up to ${max} models` : 'Choose model'}>
      <View style={{ paddingHorizontal: 16, gap: 10, paddingBottom: 8 }}>
        <TextField placeholder="Search models…" value={q} onChangeText={setQ} autoCorrect={false} />
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
          <Chip label="Free" selected={filter === 'free'} onPress={() => setFilter('free')} />
          <Chip label="Vision" selected={filter === 'vision'} onPress={() => setFilter('vision')} />
          <Text variant="caption" muted style={{ marginLeft: 'auto' }}>{data.length} models</Text>
        </View>
      </View>
      <FlatList data={data} keyExtractor={(m) => m.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: 16 }}
        ListEmptyComponent={<Text muted style={{ textAlign: 'center', padding: 24 }}>No models match.</Text>}
        renderItem={({ item: m }) => {
          const on = selected.includes(m.id);
          const full = !on && selected.length >= max && max > 1;
          return (
            <ListRow
              title={m.id === 'auto' ? 'Ilm AI Auto' : cleanModelName(m.name)}
              subtitle={m.id === 'auto' ? 'Automatically picks a suitable model' : `${providerName(m.provider)} · ${formatContext(m.context)} ctx${m.isFree ? '' : ` · $${m.pricePromptPerM.toFixed(2)}/M in`}`}
              leading={<ProviderLogo provider={m.provider} size={34} />}
              disabled={m.locked || full}
              selected={on}
              onPress={() => { onToggle(m.id); if (max === 1) onClose(); }}
              trailing={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {m.isFree ? <Badge label="Free" /> : m.tier !== 'free' ? <Badge label={m.tier} uppercase /> : null}
                {m.locked ? <Ionicons name="lock-closed" size={15} color={colors.mutedForeground} /> : on ? <Ionicons name="checkmark-circle" size={20} color={colors.primary} /> : null}
              </View>}
            />
          );
        }} />
    </Sheet>
  );
}
