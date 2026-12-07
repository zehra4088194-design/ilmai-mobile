import { allowRevenueCatTest, isIlmaiTestPackage, selectIlmaiTestEntitlements } from '@/utils/revenuecatCatalog';

describe('RevenueCat Test Store safety and catalog', () => {
  it('matches the two configured package/product pairs', () => {
    expect(isIlmaiTestPackage({ identifier: 'pro_monthly', product: { identifier: 'ilmai_pro_monthly' } })).toBe(true);
    expect(isIlmaiTestPackage({ identifier: 'elite_monthly', product: { identifier: 'ilmai_elite_monthly' } })).toBe(true);
    expect(isIlmaiTestPackage({ identifier: 'pro_monthly', product: { identifier: 'ilmai_elite_monthly' } })).toBe(false);
    expect(isIlmaiTestPackage({ identifier: '$rc_monthly', product: { identifier: 'monthly' } })).toBe(false);
    expect(isIlmaiTestPackage({ identifier: 'constructor', product: { identifier: 'monthly' } })).toBe(false);
  });
  it('ignores legacy demo entitlements', () => {
    expect(selectIlmaiTestEntitlements(['ilm_ai_pro', 'elite', 'pro', 'pro'])).toEqual(['pro', 'elite']);
    expect(selectIlmaiTestEntitlements(['ilm_ai_pro'])).toEqual([]);
  });
  it('enables only a configured Android debug development build', () => {
    const config = { debug: true, platform: 'android', expoGo: false, key: 'test_Example123' };
    expect(allowRevenueCatTest(config)).toBe(true);
    expect(allowRevenueCatTest({ ...config, debug: false })).toBe(false);
    expect(allowRevenueCatTest({ ...config, expoGo: true })).toBe(false);
    expect(allowRevenueCatTest({ ...config, platform: 'web' })).toBe(false);
    expect(allowRevenueCatTest({ ...config, key: 'goog_example' })).toBe(false);
    expect(allowRevenueCatTest({ ...config, key: 'test_' })).toBe(false);
  });
});
