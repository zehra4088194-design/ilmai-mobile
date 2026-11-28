import { View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { Text } from './Text';

/** Web `.badge` (Free / PRO / ELITE tags). */
export function Badge({ label, uppercase }: { label: string; uppercase?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={{ backgroundColor: colors.accent, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 }}>
      <Text variant="caption" color={colors.accentForeground} style={{ fontFamily: 'PlusJakartaSans_600SemiBold' }}>{uppercase ? label.toUpperCase() : label}</Text>
    </View>
  );
}
