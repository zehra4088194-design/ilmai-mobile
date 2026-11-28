import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Button } from './Button';
import { Text } from './Text';

/** Inline error with optional retry. Used for network/API/model-specific failures. */
export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="alert" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.card }}>
      <Ionicons name="alert-circle" size={20} color={colors.danger} />
      <Text variant="caption" style={{ flex: 1 }}>{message}</Text>
      {onRetry ? <Button title="Retry" variant="outline" onPress={onRetry} style={{ minHeight: 34, paddingHorizontal: 12 }} /> : null}
    </View>
  );
}
