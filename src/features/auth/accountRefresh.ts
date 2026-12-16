import type { Me } from '@/types/api';
import { AD_MAX_AGE_MS, isAdEligible } from '../ads/adPolicy';

type Publish = (update: (previous: Me | null) => Me | null) => void;

function withoutAds(profile: Me | null) {
  return profile && { ...profile, adEligible: false, adVerifiedAt: null };
}

/** One instance per provider. A request belongs to a foreground session, not just a UUID. */
export function createAccountRefresh(load: () => Promise<Me>, publish: Publish) {
  let owner: string | undefined;
  let active = false;
  let generation = 0;
  let pending: Promise<void> | undefined;
  let expiry: ReturnType<typeof setTimeout> | undefined;

  function revoke() {
    clearTimeout(expiry);
    expiry = undefined;
    publish(withoutAds);
  }

  function invalidate() {
    generation += 1;
    pending = undefined;
    revoke();
  }

  function bind(id: string | undefined) {
    if (id === owner) return;
    owner = id;
    invalidate();
    publish(() => null);
  }

  function foreground(value: boolean) {
    active = value;
    if (!active) invalidate();
  }

  function refresh(id: string | undefined): Promise<void> {
    if (!active || !id || owner !== id) return Promise.resolve();
    if (pending) return pending;
    const version = ++generation;
    const started = Date.now();
    const request = (async () => {
      try {
        const profile = await load();
        if (version !== generation) return;
        if (profile?.id !== id) { revoke(); return; }
        clearTimeout(expiry);
        const now = Date.now();
        const verifiedAt = profile.adVerifiedAt;
        if (typeof verifiedAt !== 'number' || !isAdEligible(profile, id, now) ||
            now < started || now - started >= AD_MAX_AGE_MS) {
          publish(() => withoutAds(profile));
          return;
        }
        publish(() => profile);
        // Expire even if the next request hangs. A later successful check replaces this timer.
        expiry = setTimeout(revoke, verifiedAt + AD_MAX_AGE_MS - now);
      } catch {
        if (version === generation) revoke();
      }
    })();
    pending = request;
    return request.finally(() => { if (version === generation) pending = undefined; });
  }

  return { bind, foreground, refresh, invalidate };
}
