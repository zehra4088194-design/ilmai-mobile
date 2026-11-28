import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { buildColors, type Scheme, type ThemeColors } from './tokens';

export type ThemePreference = 'system' | 'light' | 'dark';
const KEY = 'ilmai.theme.preference';

type ThemeValue = { colors: ThemeColors; scheme: Scheme; isDark: boolean; preference: ThemePreference; setPreference: (p: ThemePreference) => void };
const Ctx = createContext<ThemeValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [preference, setPref] = useState<ThemePreference>('system');

  useEffect(() => {
    SecureStore.getItemAsync(KEY).then((v) => { if (v === 'light' || v === 'dark' || v === 'system') setPref(v); }).catch(() => undefined);
  }, []);

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p);
    SecureStore.setItemAsync(KEY, p).catch(() => undefined);
  }, []);

  const scheme: Scheme = preference === 'system' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const value = useMemo<ThemeValue>(
    () => ({ colors: buildColors(scheme), scheme, isDark: scheme === 'dark', preference, setPreference }),
    [scheme, preference, setPreference],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme(): ThemeValue {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTheme must be used inside <ThemeProvider>');
  return v;
}
