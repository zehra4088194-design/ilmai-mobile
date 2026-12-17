import { useEffect, useRef, useState } from 'react';
import { appearanceEquals, normalizeAppearance, type Appearance } from '@/theme/appearance';
import { useTheme } from '@/theme/ThemeProvider';
import { profileApi } from '@/services/profile';

/** Key this component by user ID. Never let an old account's queued save target a new account. */
export function AppearanceSync({ userId }: { userId: string }) {
  const { appearance, replaceAppearance } = useTheme();
  const [ready, setReady] = useState(false);
  const lastSaved = useRef<Appearance>(appearance);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let alive = true;
    profileApi.get(userId).then(({ preferences }) => {
      if (!alive) return;
      if (preferences.appearance) {
        const remote = normalizeAppearance(preferences.appearance);
        lastSaved.current = remote;
        replaceAppearance(remote);
      }
      setReady(true);
    }).catch(() => undefined); // No remote read means no automatic write-back.
    return () => { alive = false; };
  }, [userId, replaceAppearance]);

  useEffect(() => {
    if (!ready || appearanceEquals(lastSaved.current, appearance)) return undefined;
    let active = true;
    const t = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        if (!active) return;
        await profileApi.savePreference('appearance', appearance, userId);
        if (active) lastSaved.current = appearance;
      }).catch(() => undefined);
    }, 800);
    return () => { active = false; clearTimeout(t); };
  }, [appearance, ready, userId]);

  return null;
}
