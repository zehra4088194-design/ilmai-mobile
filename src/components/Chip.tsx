import { Pressable } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/** Filter chip (model picker: All / Free / Vision). */
export function Chip({ label, selected, onPress, onLongPress }: { label: string; selected?: boolean; onPress?: () => void; onLongPress?: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!selected }} onPress={onPress} onLongPress={onLongPress}
      style={{ paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.accent : colors.card }}>
      <Text variant="label" color={selected ? colors.accentForeground : colors.mutedForeground}>{label}</Text>
    </Pressable>
  );
}
