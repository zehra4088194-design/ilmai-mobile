import { useEffect } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeProvider';
import { Logo } from './Logo';

const loop = (to: number, duration: number, easing = Easing.inOut(Easing.quad)) => withRepeat(withTiming(to, { duration, easing }), -1, true);

function Dot({ delay }: { delay: number }) {
  const { colors } = useTheme();
  const v = useSharedValue(0);
  useEffect(() => { v.value = withDelay(delay, loop(1, 450)); }, [delay, v]);
  const style = useAnimatedStyle(() => ({ opacity: 0.4 + v.value * 0.6, transform: [{ translateY: -6 * v.value }] }));
  return <Animated.View style={[{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary }, style]} />;
}

function Bar({ delay }: { delay: number }) {
  const { colors } = useTheme();
  const v = useSharedValue(0.35);
  useEffect(() => { v.value = withDelay(delay, loop(1, 500)); }, [delay, v]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: v.value }] }));
  return <Animated.View style={[{ width: 4, height: 20, borderRadius: 2, backgroundColor: colors.primary }, style]} />;
}

function Spin({ children, duration }: { children: React.ReactNode; duration: number }) {
  const r = useSharedValue(0);
  useEffect(() => { r.value = withRepeat(withTiming(360, { duration, easing: Easing.linear }), -1, false); }, [duration, r]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.value}deg` }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

function Pulse() {
  const { colors } = useTheme();
  const v = useSharedValue(0);
  useEffect(() => { v.value = withRepeat(withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }), -1, false); }, [v]);
  const style = useAnimatedStyle(() => ({ opacity: 0.7 * (1 - v.value), transform: [{ scale: 0.55 + 0.95 * v.value }] }));
  return <Animated.View style={[{ width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary }, style]} />;
}

function Sparkle() {
  const { colors } = useTheme();
  const v = useSharedValue(0);
  useEffect(() => { v.value = withRepeat(withSequence(withTiming(1, { duration: 800 }), withTiming(0, { duration: 800 })), -1, false); }, [v]);
  const style = useAnimatedStyle(() => ({ opacity: 0.55 + v.value * 0.45, transform: [{ scale: 0.7 + v.value * 0.4 }, { rotate: `${v.value * 90}deg` }] }));
  return <Animated.View style={style}><Ionicons name="sparkles" size={22} color={colors.primary} /></Animated.View>;
}

/** "Model is thinking" indicator shown before the first streamed token. The style comes from Settings → Appearance. */
export function LoadingDots() {
  const { colors, appearance } = useTheme();
  const kind = appearance.loader;
  return (
    <View accessibilityLabel="Loading" style={{ flexDirection: 'row', gap: 5, paddingVertical: 8, alignItems: 'center', minHeight: 36 }}>
      {kind === 'dots' ? <><Dot delay={0} /><Dot delay={150} /><Dot delay={300} /></> : null}
      {kind === 'wave' ? <><Bar delay={0} /><Bar delay={120} /><Bar delay={240} /><Bar delay={360} /></> : null}
      {kind === 'logo' ? <Spin duration={1400}><Logo size={24} /></Spin> : null}
      {kind === 'orbit' ? <Spin duration={1100}><View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.border, borderTopColor: colors.primary }} /></Spin> : null}
      {kind === 'sparkle' ? <Sparkle /> : null}
      {kind === 'pulse' ? <Pulse /> : null}
    </View>
  );
}
