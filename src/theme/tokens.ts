import { channels } from '@/utils/color';

/** Mirrors `:root` / `.dark` in the web app's globals.css. */
const LIGHT = {
  background: '140 33% 97%', foreground: '156 35% 9%', card: '0 0% 100%', cardForeground: '156 35% 9%',
  muted: '140 26% 93%', mutedForeground: '152 10% 38%', border: '140 24% 87%',
  primary: '142 71% 45%', primaryForeground: '0 0% 100%', accent: '142 50% 92%', accentForeground: '152 62% 22%',
  danger: '0 72% 51%', warning: '38 92% 50%', success: '152 62% 35%',
} as const;
const DARK = {
  background: '0 0% 4%', foreground: '0 0% 94%', card: '0 0% 7%', cardForeground: '0 0% 94%',
  muted: '0 0% 12%', mutedForeground: '0 0% 62%', border: '0 0% 17%',
  primary: '142 71% 45%', primaryForeground: '0 0% 4%', accent: '142 42% 13%', accentForeground: '142 58% 78%',
  danger: '0 72% 51%', warning: '38 92% 50%', success: '142 71% 45%',
} as const;

export type ThemeColors = { [K in keyof typeof LIGHT]: string };
export type Scheme = 'light' | 'dark';

export const buildColors = (scheme: Scheme): ThemeColors => {
  const src = scheme === 'dark' ? DARK : LIGHT;
  return Object.fromEntries(Object.entries(src).map(([k, v]) => [k, channels(v)])) as ThemeColors;
};

export const radius = { md: 12, lg: 16, xl: 20, xxl: 28, pill: 999 } as const;
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
} as const;

/** Noto Nastaliq Urdu (loaded in the root layout) for Urdu / Arabic-script text. */
export const urduFonts = { regular: 'NotoNastaliqUrdu_400Regular', bold: 'NotoNastaliqUrdu_700Bold' } as const;
