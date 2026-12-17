import { Alert, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Badge, Card, ListRow, Screen, Text, Button } from '@/components';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { useAuth } from '@/features/auth/AuthProvider';
import { toMessage } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';

export default function Account() {
  const { colors } = useTheme();
  const { me, signOut, refreshMe } = useAuth();
  useRefreshOnFocus(refreshMe);
  return (
    <Screen edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 16 }}>
        <Text variant="title">Account</Text>
        <Card style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text variant="heading" style={{ flex: 1 }} numberOfLines={1}>{me?.name || me?.email || '…'}</Text>{me ? <Badge label={me.plan} uppercase /> : null}</View>
          {me?.name && me.email ? <Text muted>{me.email}</Text> : null}
        </Card>
        <Card style={{ gap: 4 }}>
          <Text variant="label" muted>Credits balance</Text>
          <Text variant="title" color={colors.primary}>{me ? me.credits.toLocaleString() : '—'}</Text>
        </Card>
        <View>
          <ListRow title="Plans & credits" leading={<Ionicons name="card-outline" size={22} color={colors.foreground} />} onPress={() => router.push('/plans')} />
          <ListRow title="Usage" leading={<Ionicons name="stats-chart-outline" size={22} color={colors.foreground} />} onPress={() => router.push('/usage')} />
          <ListRow title="Payment history" leading={<Ionicons name="receipt-outline" size={22} color={colors.foreground} />} onPress={() => router.push('/payments')} />
          <ListRow title="Settings" leading={<Ionicons name="settings-outline" size={22} color={colors.foreground} />} onPress={() => router.push('/settings')} />
          <ListRow title="Studios & Education" leading={<Ionicons name="sparkles-outline" size={22} color={colors.foreground} />} onPress={() => router.push('/studios')} />
        </View>
        <Button title="Sign out" variant="outline" fullWidth onPress={() => Alert.alert('Sign out?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => { void signOut().catch((e) => Alert.alert('Could not sign out', toMessage(e))); } }])} />
      </ScrollView>
    </Screen>
  );
}
