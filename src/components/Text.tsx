import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

export type TextVariant = 'title' | 'heading' | 'body' | 'bodyMedium' | 'caption' | 'label';
const VARIANTS: Record<TextVariant, TextStyle> = {
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32 },
  heading: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
};

type Props = TextProps & { variant?: TextVariant; muted?: boolean; color?: string };

/** Themed text. Uses `writingDirection: 'auto'` so Urdu/RTL user text lays out correctly (web uses dir="auto"). */
export function Text({ variant = 'body', muted, color, style, ...rest }: Props) {
  const { colors } = useTheme();
  return <RNText {...rest} style={[VARIANTS[variant], { color: color ?? (muted ? colors.mutedForeground : colors.foreground), writingDirection: 'auto' }, style]} />;
}
