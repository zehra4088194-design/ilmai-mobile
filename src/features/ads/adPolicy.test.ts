import { describe, expect, test } from '@jest/globals';
import { AD_MAX_AGE_MS, ANDROID_BANNER_ID, ANDROID_TEST_BANNER_ID, androidBannerUnitId, isAdEligible } from './adPolicy';

describe('AdMob policy', () => {
  const release = { platform: 'android', expoGo: false, debug: false, testAds: false, liveAds: false };
  const id = '11111111-1111-4111-8111-111111111111';
  const now = 1_800_000_000_000;
  const valid = { id, plan: 'free', isAdmin: false, adEligible: true, adVerifiedAt: now } as const;
  test('only a recent explicit decision for the signed-in UUID permits a banner', () => {
    expect(isAdEligible(valid, id, now)).toBe(true);
    expect(isAdEligible(valid, id, now + AD_MAX_AGE_MS - 1)).toBe(true);
    expect(isAdEligible(valid, id, now + AD_MAX_AGE_MS)).toBe(false);
    expect(isAdEligible(valid, id, now - 1)).toBe(false);
    expect(isAdEligible(null, id, now)).toBe(false);
    expect(isAdEligible(valid, undefined, now)).toBe(false);
    expect(isAdEligible(valid, '22222222-2222-4222-8222-222222222222', now)).toBe(false);
    expect(isAdEligible({ ...valid, id: 'bad' }, 'bad', now)).toBe(false);
  });
  test('denies legacy, malformed, admin and paid responses even with conflicting fields', () => {
    for (const patch of [
      { plan: 'pro' }, { plan: 'elite' }, { plan: 'unknown' }, { plan: null },
      { isAdmin: true }, { isAdmin: undefined }, { adEligible: undefined }, { adEligible: false },
      { adEligible: 'true' }, { adVerifiedAt: null }, { adVerifiedAt: undefined },
      { adVerifiedAt: String(now) }, { adVerifiedAt: NaN }, { adVerifiedAt: Infinity },
    ]) {
      expect(isAdEligible({ ...valid, ...patch } as unknown as typeof valid, id, now)).toBe(false);
    }
  });
  test('development and preview builds never request live ads', () => {
    expect(androidBannerUnitId({ ...release, debug: true, liveAds: true })).toBe(ANDROID_TEST_BANNER_ID);
    expect(androidBannerUnitId({ ...release, testAds: true, liveAds: true })).toBe(ANDROID_TEST_BANNER_ID);
  });
  test('production must explicitly opt in; Expo Go, iOS and web are disabled', () => {
    expect(androidBannerUnitId(release)).toBeNull();
    expect(androidBannerUnitId({ ...release, liveAds: true })).toBe(ANDROID_BANNER_ID);
    expect(androidBannerUnitId({ ...release, expoGo: true, debug: true })).toBeNull();
    for (const platform of ['ios', 'web']) expect(androidBannerUnitId({ ...release, platform, liveAds: true })).toBeNull();
  });
});
