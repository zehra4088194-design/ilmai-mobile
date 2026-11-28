import { useEffect, useRef } from 'react';
import { appearanceEquals, normalizeAppearance, type Appearance } from '@/theme/appearance';
import { useTheme } from '@/theme/ThemeProvider';
import { profileApi } from '@/services/profile';

/**
 * Keeps the theme in sync with `profiles.preferences.appearance`, the same field the website uses.
 * The server value wins once on sign-in; later local changes are saved back (debounced).
 */
export function AppearanceSync({ userId }: { userId: string }) {
  const { appearance, replaceAppearance } = useTheme();
  const ready = useRef(false);
  const lastSaved = useRef<Appearance | null>(null);

  useEffect(() => {
    let alive = true;
    ready.current = false;
    profileApi.get().then(({ preferences }) => {
      if (!alive) return;
      if (preferences.appearance) {
        const remote = normalizeAppearance(preferences.appearance);
        lastSaved.current = remote;
        replaceAppearance(remote);
      }
    }).catch(() => undefined).finally(() => { if (alive) ready.current = true; });
    return () => { alive = false; };
  }, [userId, replaceAppearance]);

  useEffect(() => {
    if (!ready.current) return undefined;
    if (lastSaved.current && appearanceEquals(lastSaved.current, appearance)) return undefined;
    const t = setTimeout(() => {
      profileApi.savePreference('appearance', appearance).then(() => { lastSaved.current = appearance; }).catch(() => undefined);
    }, 800);
    return () => clearTimeout(t);
  }, [appearance]);

  return null;
}
