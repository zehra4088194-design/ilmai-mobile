import { supabase } from '@/services/supabase';
import type { BillingPlan, PaymentRecord, Subscription } from '@/types/api';
import { mapCentralPlan } from '@/utils/sharedBilling';

async function signedInId(): Promise<string> {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session?.user.id) throw new Error('Please sign in again.');
  return data.session.user.id;
}
async function assertSameAccount(id: string) {
  if (await signedInId() !== id) throw new Error('Your account changed. Reopen this screen.');
}

/** Central billing is owned by Study. RLS enforces owner-only reads, including on custom wallet schema.
 * The explicit user_id filter and post-read session check provide defense in depth.
 * Do not read payment raw payloads or use a service key; all mutations stay on the server.
 */
export const sharedBillingApi = {
  async plans(): Promise<BillingPlan[]> {
    const { data, error } = await supabase.from('public_plans')
      .select('id,name,description,tier,cycle,credits_per_period,period_days,display_features,sort_order,show_on_online,prices')
      .eq('show_on_online', true).order('sort_order');
    if (error) throw new Error('Central plans are temporarily unavailable.');
    return (data ?? []).map(mapCentralPlan);
  },
  async subscriptions(): Promise<Subscription[]> {
    const id = await signedInId();
    const { data, error } = await supabase.from('subscriptions')
      .select('id,tier,provider,status,current_period_start,current_period_end,cancel_at_period_end')
      .eq('user_id', id).order('created_at', { ascending: false }).limit(100);
    if (error) throw new Error('Could not load your subscriptions.');
    await assertSameAccount(id);
    return (data ?? []).map((row) => ({ ...row, plan_id: row.tier, provider: row.provider ?? undefined }));
  },
  async payments(): Promise<PaymentRecord[]> {
    const id = await signedInId();
    const { data, error } = await supabase.schema('wallet').from('payments')
      .select('id,provider,plan_id,amount,currency,status,created_at,paid_at')
      .eq('user_id', id).order('created_at', { ascending: false }).limit(100);
    if (error) throw new Error('Could not load your central payment history.');
    await assertSameAccount(id);
    return (data ?? []).map((row) => ({ ...row, payment_method: null, provider_reference: null }));
  },
};
