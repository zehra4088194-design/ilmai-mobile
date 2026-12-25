import { mapCentralPlan } from './sharedBilling';
import type { BillingPlan, UserFeature } from '@/types/api';

export type OnlinePlanFeed = { plans: BillingPlan[]; signupCredits: number | null; dailyFreeCreditTarget: number | null };
const credit = (n: unknown): number | null => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : null;

/** Map the same dynamic, public Study feed as the Online website. Never display Study-only feature copy. */
export function parseOnlinePlanFeed(value: unknown): OnlinePlanFeed {
  if (!value || typeof value !== 'object') throw new Error('Central plans unavailable.');
  const r = value as Record<string, unknown>;
  if (!Array.isArray(r.plans)) throw new Error('Central plans unavailable.');
  const plans = r.plans.filter((p) => p && p.showOnOnline === true && p.family === 'student').map(p => mapCentralPlan({
    id: p.id, name: p.name, description: null, tier: p.tier, cycle: p.cycle,
    credits_per_period: p.creditsPerPeriod, period_days: p.periodDays, show_on_online: true,
    display_features: [], sort_order: p.sortOrder, prices: p.prices,
  })).sort((a,b) => a.sort_order-b.sort_order);
  return { plans, signupCredits: credit(r.signupCredits), dailyFreeCreditTarget: credit(r.dailyFreeCreditTarget) };
}
export function onlinePlanFeatures(features: UserFeature[], tier: BillingPlan['tier']): UserFeature[] {
  const rank = { free:0, pro:1, elite:2 };
  const target = rank[(tier ?? 'FREE').toLowerCase() as keyof typeof rank];
  return features.filter(f => (f.state === 'active' || f.state === 'locked_plan') && rank[f.min_plan] <= target).sort((a,b)=>a.sort_order-b.sort_order);
}
