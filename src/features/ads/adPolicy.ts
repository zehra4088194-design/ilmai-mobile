import type { Me } from '@/types/api';

/** Keep ads off unless the account and build are explicitly eligible. */
export const ANDROID_BANNER_ID = 'ca-app-pub-7129832902167595/3876190774';
export const ANDROID_TEST_BANNER_ID = 'ca-app-pub-3940256099942544/9214589741';

export const AD_MAX_AGE_MS = 10_000;
type AdAccount = Pick<Me, 'id' | 'plan' | 'isAdmin' | 'adEligible' | 'adVerifiedAt'>;

export function isAdEligible(account: AdAccount | null, userId: string | undefined, now = Date.now()): boolean {
  if (!userId || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(userId) ||
      account?.id !== userId || account.isAdmin !== false || account.plan !== 'free' ||
      account.adEligible !== true) return false;
  const at = account.adVerifiedAt;
  return typeof at === 'number' && Number.isSafeInteger(at) && at > 0 && at <= now && now - at < AD_MAX_AGE_MS;
}

export function androidBannerUnitId(options: { platform: string; expoGo: boolean; debug: boolean; testAds: boolean; liveAds: boolean }): string | null {
  if (options.platform !== 'android' || options.expoGo) return null;
  if (options.debug || options.testAds) return ANDROID_TEST_BANNER_ID;
  return options.liveAds ? ANDROID_BANNER_ID : null;
}
