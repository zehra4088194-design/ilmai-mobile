import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { fonts, type Scheme, type ThemeColors } from './tokens';
import { buildThemeColors, DEFAULT_APPEARANCE, normalizeAppearance, type Appearance, type ThemeMode } from './appearance';

export type ThemePreference = ThemeMode;
const LEGACY_KEY = 'ilmai.theme.preference';
const KEY = 'ilmai.appearance.v2';

/** Font families for answers: the website's sans / serif / mono choice mapped to native fonts. */
export function answerFontFamily(font: Appearance['font']): string {
  if (font === 'serif') return Platform.select({ ios: 'Georgia', default: 'serif' });
  if (font === 'mono') return Platform.select({ ios: 'Menlo', default: 'monospace' });
  return fonts.regular;
}

type ThemeValue = {
  colors: ThemeColors; scheme: Scheme; isDark: boolean;
  preference: ThemePreference; setPreference: (p: ThemePreference) => void;
  appearance: Appearance; setAppearance: (patch: Partial<Appearance>) => void; replaceAppearance: (next: Appearance, persistLocal?: boolean) => void;
};
const Ctx = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [appearance, setApp] = useState<Appearance>(DEFAULT_APPEARANCE);

  useEffect(() => {
    (async () => {
      try {
        const stored = await SecureStore.getItemAsync(KEY);
        if (stored) { setApp(normalizeAppearance(JSON.parse(stored))); return; }
        // v1 only stored system/light/dark; keep that choice and adopt the new defaults.
        const legacy = await SecureStore.getItemAsync(LEGACY_KEY);
        if (legacy === 'light' || legacy === 'dark' || legacy === 'system') setApp({ ...DEFAULT_APPEARANCE, mode: legacy });
      } catch { /* secure storage is optional */ }
    })();
  }, []);

  const save = useCallback((next: Appearance) => { SecureStore.setItemAsync(KEY, JSON.stringify(next)).catch(() => undefined); }, []);
  const setAppearance = useCallback((patch: Partial<Appearance>) => {
    setApp((prev) => { const next = normalizeAppearance({ ...prev, ...patch }); save(next); return next; });
  }, [save]);
  const replaceAppearance = useCallback((next: Appearance, persistLocal = true) => { setApp(next); if (persistLocal) save(next); }, [save]);
  const setPreference = useCallback((mode: ThemePreference) => setAppearance({ mode }), [setAppearance]);

  const scheme: Scheme = appearance.mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearance.mode;
  const value = useMemo<ThemeValue>(
    () => ({ colors: buildThemeColors(scheme, appearance), scheme, isDark: scheme === 'dark', preference: appearance.mode, setPreference, appearance, setAppearance, replaceAppearance }),
    [scheme, appearance, setPreference, setAppearance, replaceAppearance],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme(): ThemeValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme must be used inside <ThemeProvider>');
  return v;
}
