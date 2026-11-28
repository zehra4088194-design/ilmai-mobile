import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';

/** Safe-area + keyboard-aware page container with the app background. */
export function Screen({ children, style, edges = ['top', 'bottom'], keyboard = false }: { children: ReactNode; style?: ViewStyle; edges?: ('top' | 'bottom')[]; keyboard?: boolean }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const pad = { paddingTop: edges.includes('top') ? insets.top : 0, paddingBottom: edges.includes('bottom') ? insets.bottom : 0 };
  const body = <View style={[styles.flex, { backgroundColor: colors.background }, pad, style]}>{children}</View>;
  return keyboard ? <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>{body}</KeyboardAvoidingView> : body;
}
const styles = StyleSheet.create({ flex: { flex: 1 } });
