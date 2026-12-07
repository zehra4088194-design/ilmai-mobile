import { ActivityIndicator, FlatList, View } from 'react-native';
import { Badge, Card, EmptyState, ErrorBanner, Screen, Text } from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { billingApi } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';
import { fmtDate } from '@/utils/format';

/** Payment history from `/api/billing/payments` (read-only; purchases happen on the website). */
export default function Payments() {
  const { colors } = useTheme();
  const pay = useAsync(() => billingApi.payments());
  useRefreshOnFocus(pay.reload);
  return (
    <Screen edges={[]}>
      {pay.loading && !pay.data ? <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} /> : (
        <FlatList data={pay.data ?? []} keyExtractor={(p) => p.id} refreshing={pay.loading} onRefresh={pay.reload} contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
          ListHeaderComponent={pay.error ? <ErrorBanner message={pay.error} onRetry={pay.reload} /> : undefined}
          ListEmptyComponent={pay.error ? undefined : <EmptyState icon="receipt-outline" title="No payments yet" message="Purchases you make on ilmai.online will appear here." />}
          renderItem={({ item }) => (
            <Card style={{ gap: 4 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text variant="heading" style={{ flex: 1 }}>{Number(item.amount).toLocaleString('en-US')} {item.currency}</Text>
                <Badge label={item.status} />
              </View>
              <Text variant="caption" muted>{item.plan_id ? `${item.plan_id.toUpperCase()} · ` : ''}{item.provider}{item.payment_method ? ` · ${item.payment_method}` : ''}</Text>
              <Text variant="caption" muted>{item.paid_at ? `Paid ${fmtDate(item.paid_at)}` : `Created ${fmtDate(item.created_at)}`}{item.provider_reference ? ` · ref ${item.provider_reference}` : ''}</Text>
            </Card>
          )} />
      )}
    </Screen>
  );
}
