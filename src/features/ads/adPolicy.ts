/** Keep ads off unless the account and build are explicitly eligible. */
export const ANDROID_BANNER_ID = 'ca-app-pub-7129832902167595/3876190774';
export const ANDROID_TEST_BANNER_ID = 'ca-app-pub-3940256099942544/9214589741';

export function isAdEligible(plan: string | null | undefined, authenticated: boolean, admin: boolean): boolean {
  return authenticated && !admin && plan === 'free';
}

export function androidBannerUnitId(options: { platform: string; expoGo: boolean; debug: boolean; testAds: boolean; liveAds: boolean }): string | null {
  if (options.platform !== 'android' || options.expoGo) return null;
  if (options.debug || options.testAds) return ANDROID_TEST_BANNER_ID;
  return options.liveAds ? ANDROID_BANNER_ID : null;
}
