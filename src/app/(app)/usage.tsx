import { ActivityIndicator, FlatList, View } from 'react-native';
import { Badge, Card, EmptyState, ErrorBanner, Screen, Text } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { useAsync } from '@/hooks/useAsync';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { usageApi } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';
import { fmtDate, fmtNum, fmtUsd } from '@/utils/format';

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return <Card style={{ flexBasis: '47%', flexGrow: 1, gap: 2 }}><Text variant="caption" muted>{label}</Text><Text variant="heading">{value}</Text>{sub ? <Text variant="caption" muted>{sub}</Text> : null}</Card>;
}

/** The website's Usage page: 30-day totals, plan vs wallet credits, and recent activity. */
export default function Usage() {
  const { session } = useAuth();
  return session ? <UsageAccount key={session.user.id} /> : null;
}
function UsageAccount() {
  const { colors } = useTheme();
  const { me } = useAuth();
  const usage = useAsync(() => usageApi.get(30), `${me?.plan ?? ''}:${me?.credits ?? ''}`);
  useRefreshOnFocus(usage.reload);
  const d = usage.data;
  return (
    <Screen edges={[]}>
      {usage.loading && !d ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : (
        <FlatList data={d?.rows ?? []} keyExtractor={(r) => r.id} refreshing={usage.loading} onRefresh={usage.reload} contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
          ListHeaderComponent={d ? (
            <View style={{ gap: 10, marginBottom: 6 }}>
              <Text variant="caption" muted>Activity and provider usage over the last {d.days} days.</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                <Stat label="Credits used" value={fmtNum(d.totals.credits)} />
                <Stat label="Tokens processed" value={fmtNum(d.totals.tokens)} />
                <Stat label="Provider cost" value={fmtUsd(d.totals.costUsd)} sub={d.totals.hasPkrSnapshot ? `≈ Rs. ${d.totals.costPkr.toFixed(2)}` : undefined} />
                <Stat label="Available credits" value={fmtNum(me?.credits ?? d.balances.total)} sub={`Plan ${fmtNum(d.balances.plan)} · Wallet ${fmtNum(d.balances.wallet)}`} />
              </View>
              {d.balances.periodEnd ? <Text variant="caption" muted>Your {d.balances.planId.toUpperCase()} allowance refreshes on {fmtDate(d.balances.periodEnd)}. Plan credits are used before wallet credits.</Text> : null}
              {usage.error ? <ErrorBanner message={usage.error} onRetry={usage.reload} /> : null}
            </View>
          ) : usage.error ? <ErrorBanner message={usage.error} onRetry={usage.reload} /> : undefined}
          ListEmptyComponent={usage.error ? undefined : <EmptyState icon="stats-chart-outline" title="No usage yet" message={`Nothing recorded in the last ${d?.days ?? 30} days.`} />}
          renderItem={({ item }) => (
            <Card style={{ gap: 4, borderColor: item.status === 'error' ? colors.danger : colors.border }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Badge label={item.kind} />
                <Text variant="caption" muted style={{ flex: 1 }}>{fmtDate(item.createdAt)}</Text>
                <Text variant="label" color={item.status === 'error' ? colors.danger : colors.success}>{item.status}</Text>
              </View>
              <Text numberOfLines={1}>{item.model ?? (item.status === 'error' ? item.error : '—')}{item.provider ? ` · ${item.provider}` : ''}</Text>
              <Text variant="caption" muted>{fmtNum(item.tokens)} tokens · {fmtUsd(item.costUsd)}{item.costPkr !== null ? ` (Rs. ${item.costPkr.toFixed(2)})` : ''} · {item.creditMultiplier.toFixed(2)}× · {fmtNum(item.credits)} credits (plan {fmtNum(item.planCredits)} / wallet {fmtNum(item.walletCredits)})</Text>
            </Card>
          )} />
      )}
    </Screen>
  );
}
