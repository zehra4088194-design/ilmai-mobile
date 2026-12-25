import Purchases from 'react-native-purchases';
import type { PurchasesPackage, SubscriptionOption } from 'react-native-purchases';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from '@/services/supabase';
import { allowOnlinePlay, chooseVerifiedOption, ONLINE_OFFERING, parseOnlinePlayCatalog, type OnlinePlayCatalog, type OnlinePlayPlan, type Reconciliation } from '@/utils/onlinePlayCatalog';

const key=(process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '').trim();
export const onlinePlayEnabled=allowOnlinePlay({ debug:__DEV__, platform:Platform.OS, expoGo:Constants.executionEnvironment===ExecutionEnvironment.StoreClient, key, mode:process.env.EXPO_PUBLIC_BILLING_MODE });
let queue:Promise<unknown>=Promise.resolve();
let busy=false;
export const onlinePlayTransactionBusy=()=>busy;
async function currentSession(userId:string) {
  const {data,error}=await supabase.auth.getSession();
  if(error || data.session?.user.id!==userId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId)) throw new Error('Your account changed. Sign in again.');
  return data.session;
}
async function central(userId:string, path:'catalog'|'reconcile') {
  const s=await currentSession(userId);
  const response=await fetch('https://ilmai.study/api/mobile/billing/online/'+path,{method:path==='catalog'?'GET':'POST',headers:{Authorization:'Bearer '+s.access_token,'Cache-Control':'no-cache',...(path==='reconcile'?{'Content-Type':'application/json'}:{})},body:path==='reconcile'?'{}':undefined,redirect:'error',cache:'no-store'});
  await currentSession(userId);
  if(!response.ok) throw new Error('Membership service unavailable. Please try again.');
  return response.json() as Promise<unknown>;
}
async function catalog(userId:string) { return parseOnlinePlayCatalog(await central(userId,'catalog')); }
async function reconcile(userId:string):Promise<Reconciliation> {
  const r=await central(userId,'reconcile') as Reconciliation;
  if(!r || typeof r.available!=='boolean' || typeof r.pending!=='boolean' || !Number.isSafeInteger(r.balance) || r.balance<0 || !['FREE','PRO','ELITE'].includes(r.tier)) throw new Error('Membership status unavailable. Refresh your account.');
  return r;
}
async function identify(userId:string) {
  await currentSession(userId);
  if(!await Purchases.isConfigured()) Purchases.configure({apiKey:key,appUserID:userId});
  if(await Purchases.getAppUserID()!==userId) await Purchases.logIn(userId);
  if(await Purchases.getAppUserID()!==userId) throw new Error('Store account does not match your Ilm AI account.');
  await currentSession(userId);
}
function serialized<T>(fn:()=>Promise<T>):Promise<T> {
  const next=queue.then(fn); queue=next.catch(()=>undefined); return next;
}
async function verified(userId:string):Promise<{catalog:OnlinePlayCatalog; packages:PurchasesPackage[]}> {
  if(!onlinePlayEnabled) throw new Error('Google Play membership is not configured in this build.');
  const c=await catalog(userId);
  if(!c.available) return {catalog:c,packages:[]};
  await identify(userId);
  const offerings=await Purchases.getOfferings();
  await currentSession(userId);
  return {catalog:c,packages:offerings.all[ONLINE_OFFERING]?.availablePackages ?? []};
}
export type VerifiedPurchase={plan:OnlinePlayPlan; option:SubscriptionOption; formattedPrice:string};
export const onlinePlayBilling={
  list:(userId:string)=>serialized(async()=>{
    const {catalog:c,packages}=await verified(userId);
    const purchases=c.plans.flatMap(plan=>{
      const option=chooseVerifiedOption(plan,packages);
      return option && option.fullPricePhase ? [{plan,option,formattedPrice:option.fullPricePhase.price.formatted}]:[];
    });
    return {catalog:c,purchases};
  }),
  buy(userId:string, shown:VerifiedPurchase) {
    if(busy) return Promise.reject(new Error('A membership transaction is already in progress.'));
    busy=true;
    return serialized(async()=>{
      const {catalog:c,packages}=await verified(userId);
      const plan=c.plans.find(p=>p.id===shown.plan.id);
      const option=plan && chooseVerifiedOption(plan,packages);
      // A changed displayed price requires a fresh confirmation instead of silently charging it.
      if(!plan || !option || !option.fullPricePhase || option.fullPricePhase.price.formatted!==shown.formattedPrice || option.fullPricePhase.price.amountMicros!==shown.option.fullPricePhase?.price.amountMicros || option.fullPricePhase.price.currencyCode!==shown.option.fullPricePhase?.price.currencyCode) throw new Error('The verified price or availability changed. Refresh and choose the plan again.');
      await currentSession(userId);
      if(await Purchases.getAppUserID()!==userId) throw new Error('Store account changed.');
      await currentSession(userId);
      await Purchases.purchaseSubscriptionOption(option);
      // CustomerInfo is not wallet authority. The server processes authenticated webhooks.
      await currentSession(userId);
      return reconcile(userId);
    }).finally(()=>{busy=false;});
  },
  restore(userId:string) {
    if(busy) return Promise.reject(new Error('A membership transaction is already in progress.'));
    busy=true;
    return serialized(async()=>{
      if(!onlinePlayEnabled || !(await catalog(userId)).available) throw new Error('Google Play membership is temporarily unavailable.');
      await identify(userId);
      await Purchases.restorePurchases();
      await currentSession(userId);
      return reconcile(userId);
    }).finally(()=>{busy=false;});
  },
  reconcile:(userId:string)=>serialized(()=>reconcile(userId)),
};
