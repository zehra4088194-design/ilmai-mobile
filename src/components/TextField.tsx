import { forwardRef, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { fonts, radius } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

type Props = TextInputProps & { label?: string; error?: string | null };

/** Mirrors web `.input` (rounded-xl, border-input, card background). */
export const TextField = forwardRef<ComponentRef<typeof TextInput>, Props>(function TextField({ label, error, style, ...rest }, ref) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      {label ? <Text variant="label" style={styles.label}>{label}</Text> : null}
      <TextInput ref={ref} placeholderTextColor={colors.mutedForeground} accessibilityLabel={label} {...rest}
        style={[styles.input, { backgroundColor: colors.card, borderColor: error ? colors.danger : colors.border, color: colors.foreground, fontFamily: fonts.regular, writingDirection: 'auto' }, style]} />
      {error ? <Text variant="caption" color={colors.danger}>{error}</Text> : null}
    </View>
  );
});
const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { marginLeft: 2 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 10, fontSize: 15 },
});
