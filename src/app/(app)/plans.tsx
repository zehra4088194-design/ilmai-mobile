import { useCallback, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, View } from 'react-native';
import { Badge, Button, Card, EmptyState, ErrorBanner, Screen, Text } from '@/components';
import { env } from '@/config/env';
import { useAuth } from '@/features/auth/AuthProvider';
import { RevenueCatTestPanel, revenueCatTestEnabled } from '@/features/billing/RevenueCatTestPanel';
import { useAsync } from '@/hooks/useAsync';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { billingApi, toMessage, usageApi } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';
import { fmtDate, fmtNum } from '@/utils/format';
import { meApi } from '@/services/api';
import { onlinePlanFeatures } from '@/utils/onlinePlanFeed';
import { OnlinePlayPanel, onlinePlayEnabled } from '@/features/billing/OnlinePlayPanel';

/** Shared entitlements; the direct APK may open existing web checkout. No Play billing is simulated. */
export default function Plans() {
  const { session } = useAuth();
  return session ? <PlansAccount key={session.user.id} /> : null;
}

function PlansAccount() {
  const { colors } = useTheme();
  const { me, refreshMe, session } = useAuth();
  const plans = useAsync(() => billingApi.plans());
  const features=useAsync(()=>meApi.features(), me?.plan ?? '');
  const subscriptions = useAsync(() => billingApi.subscriptions(), me?.plan ?? '');
  const usage = useAsync(() => usageApi.get(30, 1), `${me?.plan ?? ''}:${me?.credits ?? ''}`);
  const [linkError, setLinkError] = useState<string | null>(null);
  const { reload: reloadPlans } = plans;
  const { reload: reloadSubscriptions } = subscriptions;
  const { reload: reloadUsage } = usage;
  const { reload: reloadFeatures } = features;
  const refresh = useCallback(async () => {
    await Promise.all([refreshMe(), reloadPlans(), reloadSubscriptions(), reloadUsage(), reloadFeatures()]);
  }, [refreshMe, reloadPlans, reloadSubscriptions, reloadUsage, reloadFeatures]);
  useRefreshOnFocus(refresh);
  const loading = plans.loading || subscriptions.loading || usage.loading;

  const openCheckout = async () => {
    setLinkError(null);
    try { await Linking.openURL(`${env.siteUrl}/pricing`); }
    catch (error) { setLinkError(toMessage(error)); }
  };

  return (
    <Screen edges={[]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Card style={{ gap: 10, borderColor: colors.primary }}>
          <Badge label="Shared Ilm AI wallet" />
          <Text variant="label" muted>Current membership</Text>
          <Text variant="heading">{me ? me.plan.toUpperCase() : '—'} · {me ? fmtNum(me.credits) : '—'} available credits</Text>
          {usage.data ? <>
            <Text>Plan credits: {fmtNum(usage.data.balances.plan)}</Text>
            <Text>Wallet credits: {fmtNum(usage.data.balances.wallet)}</Text>
            {usage.data.balances.periodEnd ? <Text variant="caption" muted>Plan allowance expires {fmtDate(usage.data.balances.periodEnd)}</Text> : null}
          </> : null}
          <Button title="Refresh account" variant="outline" loading={loading} onPress={() => void refresh()} />
          {usage.error ? <ErrorBanner message={usage.error} onRetry={reloadUsage} /> : null}
        </Card>
        {revenueCatTestEnabled && session ? <RevenueCatTestPanel key={session.user.id} userId={session.user.id} /> : null}
        {onlinePlayEnabled && session ? <OnlinePlayPanel userId={session.user.id} onRefresh={refresh} accountTier={me?.plan} /> : null}
        <Text variant="heading">Your subscriptions</Text>
        {subscriptions.error ? <ErrorBanner message={subscriptions.error} onRetry={reloadSubscriptions} /> : null}
        {!subscriptions.loading && !subscriptions.error && !subscriptions.data?.length ? <Text muted>No subscriptions recorded.</Text> : null}
        {(subscriptions.data ?? []).map((s) => (
          <Card key={s.id} style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text variant="heading" style={{ flex: 1 }}>{typeof s.plan_id === 'string' ? s.plan_id.toUpperCase() : 'Subscription'}</Text>
              <Badge label={s.status ?? 'Unknown'} />
            </View>
            {s.provider ? <Text muted>{s.provider}</Text> : null}
            {typeof s.current_period_end === 'string' ? <Text variant="caption" muted>{s.cancel_at_period_end === true ? 'Ends' : 'Current period ends'} {fmtDate(s.current_period_end)}</Text> : null}
          </Card>
        ))}
        {loading ? <ActivityIndicator color={colors.primary} /> : null}
        <Text variant="title">Compare plans</Text>
        <Text muted>Current credits and plans are managed centrally by Ilm AI. Only Online features are listed below.</Text>
        {features.error ? <ErrorBanner message={features.error} onRetry={reloadFeatures} /> : null}
        {plans.error ? <ErrorBanner message={plans.error} onRetry={reloadPlans} /> : null}
        {!plans.loading && !plans.error && !plans.data?.plans.length ? <EmptyState title="No plans available" /> : null}
        {(plans.data?.plans ?? []).map((p) => (
          <Card key={p.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <Text variant="heading" style={{ flex: 1 }}>{p.name}{p.cycle === 'monthly' ? ' · Monthly' : p.cycle === 'annual' ? ' · Yearly' : ''}</Text>
            </View>
            {env.allowWebCheckout ? (p.prices ?? []).map((price, i) => <Text key={`${price.currency}-${price.provider}-${i}`} variant="label">{price.amount} {price.currency}{p.period_days && p.tier !== 'FREE' ? ` / ${p.period_days}d` : ''}</Text>) : null}
            {p.tier === me?.plan?.toUpperCase() ? <Badge label="Current tier" /> : null}
            {p.tier === 'FREE' ? <>
              <Text variant="label">{plans.data?.signupCredits == null ? 'Signup credit allowance unavailable' : fmtNum(plans.data.signupCredits) + ' signup credits'}</Text>
              <Text muted>{plans.data?.dailyFreeCreditTarget == null ? 'Daily credit target unavailable' : 'Daily free credit target: ' + fmtNum(plans.data.dailyFreeCreditTarget)}</Text>
            </> : <Text variant="label">{fmtNum(p.credits_per_period)} credits per billing period</Text>}
            {!features.error && !features.loading ? onlinePlanFeatures(features.data ?? [], p.tier).map(f => <Text key={f.key} variant="caption">✓ {f.label}</Text>) : null}
            {env.allowWebCheckout && p.tier !== 'FREE' ? <Text variant="caption" muted>{[p.paddleAvailable ? 'Paddle' : '', p.payproAvailable ? 'JazzCash / Easypaisa' : ''].filter(Boolean).join(' · ') || 'Online payment currently unavailable for this plan.'}</Text> : null}
          </Card>
        ))}
        {env.allowWebCheckout ? <>
          <Button title={me?.plan === 'free' ? 'Compare on the web' : 'Manage subscription on the web'} fullWidth onPress={() => void openCheckout()} />
          <Text variant="caption" muted style={{ textAlign: 'center' }}>Use the same Ilm AI account in your browser. Credits and plans update here after server-confirmed payment. Return and refresh your account to see the change.</Text>
          {linkError ? <ErrorBanner message={linkError} /> : null}
        </> : !onlinePlayEnabled ? <Text variant="caption" muted style={{ textAlign: 'center' }}>This app uses your existing Ilm AI account and its verified subscription. Purchases are not available in this build.</Text> : null}
      </ScrollView>
    </Screen>
  );
}
