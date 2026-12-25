import type { PurchasesPackage, SubscriptionOption } from 'react-native-purchases';

export const ONLINE_OFFERING = 'online_play';
export const ONLINE_PLAN_IDS = ['student-pro-monthly','student-pro-annual','student-elite-monthly','student-elite-annual'] as const;
export type ApprovedPrice = { priceMinor: number; currency: string };
export type OnlinePlayPlan = { id:string; packageIdentifier:string; productIdentifier:string; displayName:string; tier:'PRO'|'ELITE'; cycle:'monthly'|'annual'; credits:number; priceMinor:number; currency:string; prices:ApprovedPrice[] };
export type OnlinePlayCatalog = { available:boolean; offeringId:typeof ONLINE_OFFERING; plans:OnlinePlayPlan[]; reason?:string };
export type Reconciliation = { tier:string; expiresAt:string|null; balance:number; pending:boolean; available:boolean; reason?:string };

const approved = (p: unknown): p is ApprovedPrice => !!p && typeof p === 'object' && 'priceMinor' in p && typeof p.priceMinor==='number' && Number.isSafeInteger(p.priceMinor) && p.priceMinor>0 && 'currency' in p && typeof p.currency==='string' && /^[A-Z]{3}$/.test(p.currency);
export function allowOnlinePlay({ debug, platform, expoGo, key, mode }: { debug:boolean; platform:string; expoGo:boolean; key:string; mode:string|undefined }) {
  return !debug && platform==='android' && !expoGo && mode==='play' && /^goog_[A-Za-z0-9]+$/.test(key);
}
export function parseOnlinePlayCatalog(value:unknown):OnlinePlayCatalog {
  if (!value || typeof value !== 'object') throw new Error('Store catalog unavailable.');
  const c=value as OnlinePlayCatalog;
  if(typeof c.available !== 'boolean' || c.offeringId!==ONLINE_OFFERING || !Array.isArray(c.plans)) throw new Error('Store catalog unavailable.');
  if(!c.available) return { ...c, plans:[] };
  const seen=new Set<string>();
  for(const p of c.plans) {
    if(!p || !ONLINE_PLAN_IDS.some(id=>id===p.id) || seen.has(p.id) || (p.tier!=='PRO' && p.tier!=='ELITE') || (p.cycle!=='monthly' && p.cycle!=='annual')) throw new Error('Store catalog mismatch.');
    const t=p.tier.toLowerCase();
    if(p.id!==`student-${t}-${p.cycle}` || p.packageIdentifier!==`${t}_${p.cycle}` || p.productIdentifier!==`online_student_${t}:${p.cycle}` || !approved(p) || !Array.isArray(p.prices) || !p.prices.every(approved) || typeof p.displayName!=='string' || !Number.isSafeInteger(p.credits) || p.credits<0) throw new Error('Store catalog mismatch.');
    seen.add(p.id);
  }
  return c;
}
export function chooseVerifiedOption(plan:OnlinePlayPlan, packages:PurchasesPackage[]):SubscriptionOption|null {
  const candidates=packages.filter(p=>p.identifier===plan.packageIdentifier && p.product.identifier===plan.productIdentifier);
  if(candidates.length!==1) return null;
  const candidatesOptions=(candidates[0].product.subscriptionOptions ?? []).filter(o=>o.id===plan.cycle && o.storeProductId===plan.productIdentifier && o.isBasePlan && !o.isPrepaid && !o.installmentsInfo && !o.freePhase && !o.introPhase && o.pricingPhases.length===1);
  if(candidatesOptions.length!==1) return null;
  const option=candidatesOptions[0], phase=option.fullPricePhase;
  if(!phase || option.billingPeriod?.iso8601!==(plan.cycle==='monthly'?'P1M':'P1Y')) return null;
  const price=phase.price;
  const possible=[...plan.prices,{priceMinor:plan.priceMinor,currency:plan.currency}];
  if(!price.formatted || !Number.isSafeInteger(price.amountMicros) || price.amountMicros<=0) return null;
  try {
    const digits=new Intl.NumberFormat('en',{style:'currency',currency:price.currencyCode}).resolvedOptions().maximumFractionDigits ?? 2;
    const minor=price.amountMicros / 10**(6-digits);
    return Number.isSafeInteger(minor) && possible.some(p=>p.currency===price.currencyCode && p.priceMinor===minor) ? option:null;
  } catch { return null; }
}
