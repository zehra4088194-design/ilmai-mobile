import { buildColors, type Scheme, type ThemeColors } from './tokens';
import { channels, hslToHex } from '@/utils/color';

/**
 * Appearance settings shared with the website. The web stores the same object in
 * `profiles.preferences.appearance`, so a theme chosen on either client follows the account.
 * Values mirror `components/providers.tsx` and `app/globals.css` in the web repo.
 */
export type LoaderStyle = 'logo' | 'dots' | 'orbit' | 'sparkle' | 'wave' | 'pulse';
export type FontStyle = 'sans' | 'serif' | 'mono';
export type HeadingStyle = 'auto' | 'handwritten' | 'serif' | 'minimal';
export type CodeFontSize = 'small' | 'medium' | 'large';
export type ThemeMode = 'system' | 'light' | 'dark';

export type Appearance = {
  family: string;
  mode: ThemeMode;
  /** 'neutral' (black/white) or a #rrggbb colour. */
  accent: string;
  monochrome: boolean;
  /** 'auto' (follows the accent) or a #rrggbb colour. */
  headingColor: string;
  headingStyle: HeadingStyle;
  font: FontStyle;
  loader: LoaderStyle;
  codeFontSize: CodeFontSize;
};

export const NEUTRAL_ACCENT = 'neutral';
export const DEFAULT_APPEARANCE: Appearance = {
  family: 'classic', mode: 'system', accent: NEUTRAL_ACCENT, monochrome: false,
  headingColor: 'auto', headingStyle: 'auto', font: 'sans', loader: 'logo', codeFontSize: 'medium',
};

export const THEME_FAMILIES = [
  { id: 'classic', label: 'Ilm Mono', swatches: ['#0a0a0a', '#f5f5f5', '#171717'] },
  { id: 'violet', label: 'Violet Focus', swatches: ['#100c1b', '#a78bfa', '#211831'] },
  { id: 'rose', label: 'Rose Focus', swatches: ['#170d12', '#f472b6', '#2a1721'] },
  { id: 'blue', label: 'Blue Night', swatches: ['#0a101a', '#60a5fa', '#172336'] },
  { id: 'paper', label: 'Paper Notes', swatches: ['#f5f0e5', '#2563eb', '#e7dfcd'] },
  { id: 'midnight', label: 'Midnight Grain', swatches: ['#101010', '#f59e0b', '#242424'] },
  { id: 'forest', label: 'Forest Study', swatches: ['#0d1711', '#4ade80', '#1a2c20'] },
  { id: 'sunset', label: 'Sunset Atelier', swatches: ['#19100b', '#fb923c', '#2a1c13'] },
  { id: 'copper', label: 'Copper Lab', swatches: ['#17120e', '#d97706', '#2b2119'] },
  { id: 'ice', label: 'Ice Glass', swatches: ['#08131c', '#22d3ee', '#142633'] },
] as const;

export const ACCENTS = [
  { id: 'neutral', label: 'Black / White', swatch: '#171717' },
  { id: '#22c55e', label: 'Green', swatch: '#22c55e' },
  { id: '#a78bfa', label: 'Violet', swatch: '#a78bfa' },
  { id: '#f472b6', label: 'Pink', swatch: '#f472b6' },
  { id: '#60a5fa', label: 'Blue', swatch: '#60a5fa' },
  { id: '#f59e0b', label: 'Amber', swatch: '#f59e0b' },
  { id: '#22d3ee', label: 'Cyan', swatch: '#22d3ee' },
  { id: '#fb7185', label: 'Coral', swatch: '#fb7185' },
  { id: '#a3e635', label: 'Lime', swatch: '#a3e635' },
  { id: '#a1a1aa', label: 'Monochrome', swatch: '#a1a1aa' },
] as const;

export const HEADING_COLORS = [
  { value: 'auto', label: 'Theme colour' },
  { value: '#8b5cf6', label: 'Violet' },
  { value: '#e11d48', label: 'Rose' },
  { value: '#d97706', label: 'Amber' },
  { value: '#059669', label: 'Emerald' },
  { value: '#0284c7', label: 'Sky' },
  { value: '#c026d3', label: 'Fuchsia' },
] as const;

export const LOADERS: { id: LoaderStyle; label: string }[] = [
  { id: 'logo', label: 'Ilm logo spin' },
  { id: 'dots', label: 'Bouncing dots' },
  { id: 'orbit', label: 'Orbit' },
  { id: 'sparkle', label: 'Sparkle' },
  { id: 'wave', label: 'Sound wave' },
  { id: 'pulse', label: 'Soft pulse' },
];

const HEX = /^#[0-9a-fA-F]{6}$/;
export const isHexColor = (value: unknown): value is string => typeof value === 'string' && HEX.test(value);
const oneOf = <T extends string>(value: unknown, allowed: readonly T[], fallback: T): T =>
  typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;

/** Accepts anything stored in `profiles.preferences.appearance` and returns a safe Appearance. */
export function normalizeAppearance(raw: unknown): Appearance {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_APPEARANCE;
  const accent = o.accent === NEUTRAL_ACCENT || isHexColor(o.accent) ? (o.accent as string) : d.accent;
  return {
    family: oneOf(o.family, THEME_FAMILIES.map((f) => f.id), d.family),
    mode: oneOf(o.mode, ['system', 'light', 'dark'] as const, d.mode),
    accent,
    monochrome: o.monochrome === true,
    headingColor: o.headingColor === 'auto' || isHexColor(o.headingColor) ? (o.headingColor as string) : d.headingColor,
    headingStyle: oneOf(o.headingStyle, ['auto', 'handwritten', 'serif', 'minimal'] as const, d.headingStyle),
    font: oneOf(o.font, ['sans', 'serif', 'mono'] as const, d.font),
    loader: oneOf(o.loader, LOADERS.map((l) => l.id), d.loader),
    codeFontSize: oneOf(o.codeFontSize, ['small', 'medium', 'large'] as const, d.codeFontSize),
  };
}

export const appearanceEquals = (a: Appearance, b: Appearance) => (Object.keys(a) as (keyof Appearance)[]).every((k) => a[k] === b[k]);

/** #rrggbb -> "H S% L%" channels (same maths as the web's hexToHsl). */
export function hexToChannels(hex: string): string {
  const clean = hex.replace('#', '');
  if (!HEX.test(`#${clean}`)) return '142 71% 45%';
  const r = parseInt(clean.slice(0, 2), 16) / 255, g = parseInt(clean.slice(2, 4), 16) / 255, b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0, s = 0; const l = (max + min) / 2;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/** Black or white, whichever reads better on the given hex colour. */
export function readableOn(hex: string): string {
  const v = hex.replace('#', '');
  const lin = (i: number) => { const c = parseInt(v.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const lum = 0.2126 * lin(0) + 0.7152 * lin(2) + 0.0722 * lin(4);
  return lum > 0.5 ? '#0a0a0a' : '#ffffff';
}

type Overrides = Partial<Record<'background' | 'foreground' | 'card' | 'cardForeground' | 'muted' | 'mutedForeground' | 'border' | 'accent' | 'accentForeground', string>>;
const o = (v: Overrides) => v;

/** Surface palettes from the web's "Theme families v2" CSS (HSL channels). */
const FAMILY: Record<string, { light: Overrides; dark: Overrides }> = {
  violet: { dark: o({ background: '262 42% 6%', foreground: '262 25% 95%', card: '262 36% 10%', cardForeground: '262 25% 95%', muted: '262 32% 15%', mutedForeground: '262 16% 68%', border: '262 30% 21%', accent: '262 42% 20%', accentForeground: '262 75% 86%' }),
    light: o({ background: '262 55% 96%', foreground: '262 40% 10%', card: '262 45% 99%', cardForeground: '262 40% 10%', muted: '262 42% 92%', mutedForeground: '262 14% 38%', border: '262 34% 84%', accent: '262 60% 90%', accentForeground: '262 55% 22%' }) },
  rose: { dark: o({ background: '338 42% 6%', foreground: '338 25% 95%', card: '338 36% 10%', cardForeground: '338 25% 95%', muted: '338 32% 15%', mutedForeground: '338 16% 68%', border: '338 30% 21%', accent: '338 42% 20%', accentForeground: '338 75% 86%' }),
    light: o({ background: '338 55% 96%', foreground: '338 40% 10%', card: '338 45% 99%', cardForeground: '338 40% 10%', muted: '338 42% 92%', mutedForeground: '338 14% 38%', border: '338 34% 84%', accent: '338 60% 90%', accentForeground: '338 55% 22%' }) },
  blue: { dark: o({ background: '218 42% 6%', foreground: '218 25% 95%', card: '218 36% 10%', cardForeground: '218 25% 95%', muted: '218 32% 15%', mutedForeground: '218 16% 68%', border: '218 30% 21%', accent: '218 42% 20%', accentForeground: '218 75% 86%' }),
    light: o({ background: '218 55% 96%', foreground: '218 40% 10%', card: '218 45% 99%', cardForeground: '218 40% 10%', muted: '218 42% 92%', mutedForeground: '218 14% 38%', border: '218 34% 84%', accent: '218 60% 90%', accentForeground: '218 55% 22%' }) },
  forest: { dark: o({ background: '145 38% 6%', foreground: '145 25% 95%', card: '145 32% 10%', cardForeground: '145 25% 95%', muted: '145 29% 15%', mutedForeground: '145 16% 68%', border: '145 27% 21%', accent: '145 38% 20%', accentForeground: '145 75% 86%' }),
    light: o({ background: '145 50% 96%', foreground: '145 40% 10%', card: '145 40% 99%', cardForeground: '145 40% 10%', muted: '145 38% 92%', mutedForeground: '145 14% 38%', border: '145 31% 84%', accent: '145 54% 90%', accentForeground: '145 55% 22%' }) },
  sunset: { dark: o({ background: '24 42% 6%', foreground: '24 25% 95%', card: '24 36% 10%', cardForeground: '24 25% 95%', muted: '24 32% 15%', mutedForeground: '24 16% 68%', border: '24 30% 21%', accent: '24 42% 20%', accentForeground: '24 75% 86%' }),
    light: o({ background: '24 55% 96%', foreground: '24 40% 10%', card: '24 45% 99%', cardForeground: '24 40% 10%', muted: '24 42% 92%', mutedForeground: '24 14% 38%', border: '24 34% 84%', accent: '24 60% 90%', accentForeground: '24 55% 22%' }) },
  copper: { dark: o({ background: '28 34% 6%', foreground: '28 25% 95%', card: '28 29% 10%', cardForeground: '28 25% 95%', muted: '28 26% 15%', mutedForeground: '28 16% 68%', border: '28 24% 21%', accent: '28 34% 20%', accentForeground: '28 75% 86%' }),
    light: o({ background: '28 44% 96%', foreground: '28 40% 10%', card: '28 36% 99%', cardForeground: '28 40% 10%', muted: '28 34% 92%', mutedForeground: '28 14% 38%', border: '28 27% 84%', accent: '28 48% 90%', accentForeground: '28 55% 22%' }) },
  ice: { dark: o({ background: '195 42% 6%', foreground: '195 25% 95%', card: '195 36% 10%', cardForeground: '195 25% 95%', muted: '195 32% 15%', mutedForeground: '195 16% 68%', border: '195 30% 21%', accent: '195 42% 20%', accentForeground: '195 75% 86%' }),
    light: o({ background: '195 55% 96%', foreground: '195 40% 10%', card: '195 45% 99%', cardForeground: '195 40% 10%', muted: '195 42% 92%', mutedForeground: '195 14% 38%', border: '195 34% 84%', accent: '195 60% 90%', accentForeground: '195 55% 22%' }) },
  paper: { dark: o({ background: '32 15% 12%', foreground: '42 30% 90%', card: '30 15% 16%', cardForeground: '42 30% 90%', muted: '30 12% 22%', mutedForeground: '35 12% 62%', border: '30 12% 27%', accent: '35 20% 24%', accentForeground: '42 35% 82%' }),
    light: o({ background: '42 42% 94%', foreground: '30 20% 15%', card: '42 36% 98%', cardForeground: '30 20% 15%', muted: '40 24% 88%', mutedForeground: '30 12% 43%', border: '38 24% 82%', accent: '42 30% 88%', accentForeground: '30 30% 22%' }) },
  midnight: { dark: o({ background: '36 8% 6%', foreground: '0 0% 94%', card: '36 8% 10%', cardForeground: '0 0% 94%', muted: '36 7% 15%', mutedForeground: '0 0% 62%', border: '36 7% 21%', accent: '36 30% 18%', accentForeground: '38 70% 84%' }),
    light: o({ background: '0 0% 96%', foreground: '0 0% 9%', card: '0 0% 100%', cardForeground: '0 0% 9%', muted: '0 0% 91%', mutedForeground: '0 0% 42%', border: '0 0% 84%', accent: '0 0% 90%', accentForeground: '0 0% 22%' }) },
};

/** Web "neutral" mode: black in light, white in dark; surfaces become pure greys. */
const NEUTRAL = {
  light: { background: '0 0% 100%', foreground: '0 0% 9%', card: '0 0% 100%', cardForeground: '0 0% 9%', muted: '0 0% 96%', mutedForeground: '0 0% 42%', border: '0 0% 90%', accent: '0 0% 94%', accentForeground: '0 0% 10%', primary: '0 0% 9%', primaryForeground: '0 0% 100%' },
  dark: { background: '0 0% 7%', foreground: '0 0% 95%', card: '0 0% 10%', cardForeground: '0 0% 95%', muted: '0 0% 14%', mutedForeground: '0 0% 64%', border: '0 0% 20%', accent: '0 0% 17%', accentForeground: '0 0% 94%', primary: '0 0% 96%', primaryForeground: '0 0% 8%' },
} as const;

export const isNeutralAppearance = (a: Appearance) => !a.monochrome && !isHexColor(a.accent);

/** Resolves the colours for a scheme exactly like the website's CSS cascade does. */
export function buildThemeColors(scheme: Scheme, appearance: Appearance): ThemeColors {
  const base = buildColors(scheme);
  if (isNeutralAppearance(appearance)) {
    return { ...base, ...Object.fromEntries(Object.entries(NEUTRAL[scheme]).map(([k, v]) => [k, channels(v)])) } as ThemeColors;
  }
  const colors: ThemeColors = { ...base, ...Object.fromEntries(Object.entries(FAMILY[appearance.family]?.[scheme] ?? {}).map(([k, v]) => [k, channels(v as string)])) } as ThemeColors;
  if (appearance.monochrome) {
    const primary = channels(scheme === 'dark' ? '0 0% 62%' : '0 0% 40%');
    return { ...colors, primary, primaryForeground: readableOn(primary), accent: channels(scheme === 'dark' ? '0 0% 16%' : '0 0% 90%'), accentForeground: channels(scheme === 'dark' ? '0 0% 90%' : '0 0% 20%') };
  }
  const primary = hslToHex(...(hexToChannels(appearance.accent).replace(/%/g, '').split(' ').map(Number) as [number, number, number]));
  return { ...colors, primary, primaryForeground: readableOn(primary) };
}
