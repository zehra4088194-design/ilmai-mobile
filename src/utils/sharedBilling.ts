import type { BillingPlan } from '@/types/api';

const object = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Invalid central billing catalog');
  return v as Record<string, unknown>;
};
const string = (v: unknown): string => {
  if (typeof v !== 'string' || !v) throw new Error('Invalid billing catalog field');
  return v;
};
const integer = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN;
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('Invalid credit allowance');
  return n;
};

/** Public, active central plans only. No local prices or subscription grants. */
export function mapCentralPlan(input: unknown): BillingPlan {
  const row = object(input);
  const tier = row.tier;
  if (tier !== 'FREE' && tier !== 'PRO' && tier !== 'ELITE') throw new Error('Invalid billing tier');
  if (row.show_on_online !== true) throw new Error('Plan is not available in Ilm AI Online');
  if (!Array.isArray(row.prices)) throw new Error('Invalid billing prices');
  const prices = row.prices.map((raw) => {
    const p = object(raw);
    const currency = string(p.currency);
    if (!/^[A-Z]{3}$/.test(currency)) throw new Error('Invalid billing currency');
    const amount = typeof p.amount === 'number' ? p.amount : typeof p.amount === 'string' && /^\d+(\.\d+)?$/.test(p.amount) ? Number(p.amount) : NaN;
    if (!Number.isFinite(amount) || amount < 0) throw new Error('Invalid billing amount');
    return { currency, amount, provider: string(p.provider) };
  });
  const primary = prices.find((p) => p.currency === 'USD') ?? prices[0];
  return {
    id: string(row.id), name: string(row.name), description: typeof row.description === 'string' ? row.description : null,
    tier, cycle: string(row.cycle), prices, currency: primary?.currency ?? '', price_amount: primary?.amount ?? 0,
    credits_per_period: integer(row.credits_per_period), period_days: integer(row.period_days),
    active: true, display_features: Array.isArray(row.display_features) ? row.display_features.filter((v): v is string => typeof v === 'string') : [],
    sort_order: typeof row.sort_order === 'number' ? row.sort_order : 0,
    paddleAvailable: prices.some((p) => p.provider === 'paddle'), payproAvailable: prices.some((p) => p.provider === 'paypro'),
  };
}
