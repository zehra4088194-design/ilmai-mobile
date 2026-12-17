import { mapCentralPlan } from '../src/utils/sharedBilling';

const row = { id: 'student-pro-monthly', name: 'Pro', tier: 'PRO', cycle: 'monthly', credits_per_period: '12000', period_days: 30,
  show_on_online: true, display_features: ['AI'], sort_order: 1, prices: [{ currency: 'USD', amount: 2.99, provider: 'paddle' }] };

describe('central plan catalog', () => {
  it('uses authoritative credits, tier and prices, not the old local products', () => {
    expect(mapCentralPlan(row)).toMatchObject({ id: row.id, tier: 'PRO', credits_per_period: 12000, price_amount: 2.99, prices: row.prices });
  });
  it('rejects unavailable or invalid plan data', () => {
    expect(() => mapCentralPlan({ ...row, show_on_online: false })).toThrow();
    expect(() => mapCentralPlan({ ...row, credits_per_period: -1 })).toThrow();
    expect(() => mapCentralPlan({ ...row, prices: [{ currency: 'USD', amount: -1, provider: 'paddle' }] })).toThrow();
  });
  it('does not manufacture an unavailable payment price', () => {
    expect(mapCentralPlan({ ...row, prices: [] }).prices).toEqual([]);
  });
});
