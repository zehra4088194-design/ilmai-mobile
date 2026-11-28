import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/** Settings / history style row: leading slot, title + subtitle, trailing slot or chevron. */
export function ListRow({ title, subtitle, leading, trailing, onPress, onLongPress, selected, disabled }: {
  title: string; subtitle?: string; leading?: ReactNode; trailing?: ReactNode; onPress?: () => void; onLongPress?: () => void; selected?: boolean; disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} onLongPress={onLongPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 14, opacity: disabled ? 0.5 : 1, backgroundColor: selected ? colors.accent : pressed ? colors.muted : 'transparent' })}>
      {leading}
      <View style={{ flex: 1 }}>
        <Text variant="bodyMedium" numberOfLines={1}>{title}</Text>
        {subtitle ? <Text variant="caption" muted numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {trailing ?? (onPress ? <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} /> : null)}
    </Pressable>
  );
}
