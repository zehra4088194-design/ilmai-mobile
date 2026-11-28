import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';

function Dot({ delay }: { delay: number }) {
  const { colors } = useTheme();
  const v = useSharedValue(0.3);
  useEffect(() => { v.value = withDelay(delay, withRepeat(withTiming(1, { duration: 500 }), -1, true)); }, [delay, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.value }));
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary }, style]} />;
}

/** "Model is thinking" indicator shown before the first streamed token. */
export function LoadingDots() {
  return <View accessibilityLabel="Loading" style={{ flexDirection: 'row', gap: 5, paddingVertical: 8 }}><Dot delay={0} /><Dot delay={150} /><Dot delay={300} /></View>;
}
