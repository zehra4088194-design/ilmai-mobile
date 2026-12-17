import { useState } from 'react';
import { Platform, View } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { PurchasesPackage } from 'react-native-purchases';
type PurchasesSdk = typeof import('react-native-purchases')['default'];
import { Button, Card, ErrorBanner, Text } from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { supabase } from '@/services/supabase';
import { allowRevenueCatTest, isIlmaiTestPackage, selectIlmaiTestEntitlements } from '@/utils/revenuecatCatalog';

const apiKey = (process.env.EXPO_PUBLIC_REVENUECAT_TEST_KEY ?? '').trim();

// Never configure Test Store in release, Expo Go (mock purchases), or iOS/web.
export const revenueCatTestEnabled = allowRevenueCatTest({ debug: __DEV__, platform: Platform.OS, expoGo: Constants.executionEnvironment === ExecutionEnvironment.StoreClient, key: apiKey });

// Serialize all SDK calls, including account switches and purchase operations.
// Keep only explicit customer IDs; signed-out screens cannot call the SDK.
let queue: Promise<unknown> = Promise.resolve();
let configured = false;
let identifiedUser: string | null = null;

function forUser<T>(userId: string, operation: (purchases: PurchasesSdk) => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    if (!revenueCatTestEnabled) throw new Error('RevenueCat Test Store requires an Android debug development build and a test SDK key.');
    const { data, error } = await supabase.auth.getSession();
    if (error || data.session?.user.id !== userId) throw new Error('Your account changed. Sign in again before testing a purchase.');
    // Test Store is disabled in release; never eagerly evaluate its native SDK.
    const { default: Purchases } = await import('react-native-purchases');
    if (!configured) {
      Purchases.configure({ apiKey, appUserID: userId });
      configured = true;
      identifiedUser = userId;
    } else if (identifiedUser !== userId) {
      await Purchases.logIn(userId);
      identifiedUser = userId;
    }
    const current = await supabase.auth.getSession();
    if (current.error || current.data.session?.user.id !== userId) throw new Error('Your account changed. Reopen this screen.');
    return operation(Purchases);
  });
  queue = run.catch(() => undefined);
  return run;
}

const message = (error: unknown) => error instanceof Error ? error.message : 'RevenueCat could not complete the request.';
const cancelled = (error: unknown) => !!error && typeof error === 'object' && 'userCancelled' in error && error.userCancelled === true;

/** Test Store only. Never grants ILMAI plans, credits or access from CustomerInfo. */
export function RevenueCatTestPanel({ userId }: { userId: string }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const catalog = useAsync(() => forUser(userId, async (Purchases) => {
    const [offerings, customer] = await Promise.all([Purchases.getOfferings(), Purchases.getCustomerInfo()]);
    return { packages: (offerings.all.default?.availablePackages ?? []).filter(isIlmaiTestPackage), entitlements: selectIlmaiTestEntitlements(Object.keys(customer.entitlements.active)) };
  }), userId);

  const buy = async (item: PurchasesPackage) => {
    setBusy(true); setFailure(null); setNote(null);
    try {
      if (!isIlmaiTestPackage(item)) throw new Error('This test product is not part of the ILMAI catalog.');
      await forUser(userId, (Purchases) => Purchases.purchasePackage(item));
      setNote('Test transaction completed in RevenueCat. No real money was charged and no ILMAI plan or credits were granted.');
      await catalog.reload();
    } catch (error) {
      if (cancelled(error)) setNote('Test purchase cancelled.');
      else setFailure(message(error));
    } finally { setBusy(false); }
  };
  return (
    <Card style={{ gap: 8 }}>
      <Text variant="heading">RevenueCat Test Store</Text>
      <Text variant="caption" muted>Development only. These sandbox transactions never change your real subscription or credits.</Text>
      {catalog.loading ? <Text muted>Loading test offerings…</Text> : null}
      {catalog.error ? <ErrorBanner message={catalog.error} onRetry={catalog.reload} /> : null}
      {!catalog.loading && !catalog.error && !catalog.data?.packages.length ? <Text muted>No matching ILMAI packages in the default offering. Check the two product and package identifiers.</Text> : null}
      {(catalog.data?.packages ?? []).map((item) => (
        <View key={item.identifier} style={{ gap: 4 }}>
          <Text>{item.product.title} · {item.product.priceString}</Text>
          <Button title="Test purchase" disabled={busy || catalog.loading} onPress={() => void buy(item)} />
        </View>
      ))}
      <Text variant="caption" muted>Active test entitlements: {catalog.data?.entitlements.join(', ') || 'None'}</Text>
      <Button title="Refresh test status" variant="outline" disabled={busy || catalog.loading} onPress={() => void catalog.reload()} />
      {note ? <Text variant="caption">{note}</Text> : null}
      {failure ? <ErrorBanner message={failure} /> : null}
    </Card>
  );
}
