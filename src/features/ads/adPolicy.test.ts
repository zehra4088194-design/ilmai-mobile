import { describe, expect, test } from '@jest/globals';
import { ANDROID_BANNER_ID, ANDROID_TEST_BANNER_ID, androidBannerUnitId, isAdEligible } from './adPolicy';

describe('AdMob policy', () => {
  const release = { platform: 'android', expoGo: false, debug: false, testAds: false, liveAds: false };
  test('only authenticated free users are eligible; paid/admin/unknown accounts are not', () => {
    expect(isAdEligible('free', true, false)).toBe(true);
    for (const plan of ['pro', 'elite', 'unknown', undefined, null]) expect(isAdEligible(plan, true, false)).toBe(false);
    expect(isAdEligible('free', false, false)).toBe(false);
    expect(isAdEligible('free', true, true)).toBe(false);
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
