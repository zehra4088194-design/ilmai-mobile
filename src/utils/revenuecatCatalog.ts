/** Test Store catalog contract selected by the owner. Do not expose demo packages. */
export const TEST_PRODUCTS = {
  pro_monthly: 'ilmai_pro_monthly',
  elite_monthly: 'ilmai_elite_monthly',
} as const;

export function isIlmaiTestPackage(item: { identifier: string; product: { identifier: string } }): boolean {
  const expected = Object.prototype.hasOwnProperty.call(TEST_PRODUCTS, item.identifier)
    ? TEST_PRODUCTS[item.identifier as keyof typeof TEST_PRODUCTS] : undefined;
  return expected !== undefined && item.product.identifier === expected;
}

export function selectIlmaiTestEntitlements(ids: readonly string[]): ('pro' | 'elite')[] {
  return (['pro', 'elite'] as const).filter((id) => ids.includes(id));
}

export function allowRevenueCatTest(input: { debug: boolean; platform: string; expoGo: boolean; key: string }): boolean {
  return input.debug && input.platform === 'android' && !input.expoGo && /^test_[A-Za-z0-9]+$/.test(input.key.trim());
}
