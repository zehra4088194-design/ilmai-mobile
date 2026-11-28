import { Pressable, StyleSheet, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';

export type IconName = keyof typeof Ionicons.glyphMap;

export function IconButton({ icon, onPress, label, size = 22, filled, disabled, style }: {
  icon: IconName; onPress?: () => void; label: string; size?: number; filled?: boolean; disabled?: boolean; style?: ViewStyle;
}) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={8}
      style={({ pressed }) => [styles.base, { backgroundColor: filled ? colors.primary : pressed ? colors.muted : 'transparent', opacity: disabled ? 0.4 : 1 }, style]}>
      <Ionicons name={icon} size={size} color={filled ? colors.primaryForeground : colors.foreground} />
    </Pressable>
  );
}
const styles = StyleSheet.create({ base: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' } });
