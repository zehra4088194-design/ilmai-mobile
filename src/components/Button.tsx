import { ActivityIndicator, Pressable, StyleSheet, type ViewStyle } from 'react-native';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'danger';

/** Mirrors web `.btn-primary / .btn-outline / .btn-ghost / .btn-danger`. */
export function Button({ title, onPress, variant = 'primary', loading, disabled, fullWidth, style }: {
  title: string; onPress?: () => void; variant?: ButtonVariant; loading?: boolean; disabled?: boolean; fullWidth?: boolean; style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const bg = { primary: colors.primary, outline: colors.card, ghost: 'transparent', danger: colors.danger }[variant];
  const fg = { primary: colors.primaryForeground, outline: colors.foreground, ghost: colors.foreground, danger: '#ffffff' }[variant];
  const off = disabled || loading;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!loading }} disabled={off} onPress={onPress}
      style={({ pressed }) => [styles.base, { backgroundColor: bg, borderColor: variant === 'outline' ? colors.border : 'transparent', opacity: off ? 0.5 : pressed ? 0.85 : 1 }, fullWidth && styles.full, style]}>
      {loading ? <ActivityIndicator color={fg} size="small" /> : <Text variant="label" color={fg} style={styles.label}>{title}</Text>}
    </Pressable>
  );
}
const styles = StyleSheet.create({
  base: { minHeight: 46, paddingHorizontal: 18, borderRadius: radius.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  full: { alignSelf: 'stretch' },
  label: { fontSize: 14 },
});
