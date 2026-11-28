import { ActivityIndicator, Linking, ScrollView, View } from 'react-native';
import { Button, Card, EmptyState, ErrorBanner, Screen, Text } from '@/components';
import { env } from '@/config/env';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAsync } from '@/hooks/useAsync';
import { billingApi } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';

/** Read-only plans/credits. Purchasing happens on the website (no in-app payments are simulated). */
export default function Plans() {
  const { colors } = useTheme();
  const { me } = useAuth();
  const plans = useAsync(() => billingApi.plans());
  return (
    <Screen edges={[]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Card><Text variant="label" muted>Current plan</Text><Text variant="heading">{me ? me.plan.toUpperCase() : '—'} · {me?.credits.toLocaleString() ?? '—'} credits</Text></Card>
        {plans.loading ? <ActivityIndicator color={colors.primary} /> : null}
        {plans.error ? <ErrorBanner message={plans.error} onRetry={plans.reload} /> : null}
        {!plans.loading && !plans.error && !plans.data?.length ? <EmptyState title="No plans available" /> : null}
        {(plans.data ?? []).map((p) => (
          <Card key={p.id} style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}><Text variant="heading" style={{ flex: 1 }}>{p.name}</Text><Text variant="label">{p.price_amount} {p.currency}{p.period_days ? ` / ${p.period_days}d` : ''}</Text></View>
            {p.description ? <Text muted>{p.description}</Text> : null}
            <Text variant="caption" muted>{p.credits_per_period.toLocaleString()} credits per period</Text>
            {(p.display_features ?? []).map((f) => <Text key={f} variant="caption">• {f}</Text>)}
          </Card>
        ))}
        <Button title="Manage subscription on ilmai.online" fullWidth onPress={() => void Linking.openURL(`${env.siteUrl}/plans`)} />
        <Text variant="caption" muted style={{ textAlign: 'center' }}>In-app purchase is not available yet; checkout happens on the website.</Text>
      </ScrollView>
    </Screen>
  );
}
