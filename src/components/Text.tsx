import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { fonts, urduFonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { childrenText, hasArabicScript } from '@/utils/script';

export type TextVariant = 'title' | 'heading' | 'body' | 'bodyMedium' | 'caption' | 'label';
const VARIANTS: Record<TextVariant, TextStyle> = {
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32 },
  heading: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  bodyMedium: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
};
const BOLD = new Set<string>([fonts.bold, fonts.semibold]);

type Props = TextProps & { variant?: TextVariant; muted?: boolean; color?: string };

/**
 * Themed text. `writingDirection: 'auto'` lays out Urdu/RTL correctly (web uses dir="auto") and
 * Arabic-script strings switch to Noto Nastaliq Urdu with the extra line height that script needs.
 */
export function Text({ variant = 'body', muted, color, style, children, ...rest }: Props) {
  const { colors } = useTheme();
  const base = VARIANTS[variant];
  const urdu = hasArabicScript(childrenText(children));
  const script: TextStyle | null = urdu
    ? { fontFamily: BOLD.has(String(base.fontFamily)) ? urduFonts.bold : urduFonts.regular, lineHeight: Math.round((base.lineHeight ?? 22) * 1.75) }
    : null;
  return <RNText {...rest} style={[base, { color: color ?? (muted ? colors.mutedForeground : colors.foreground), writingDirection: 'auto' }, script, style]}>{children}</RNText>;
}
