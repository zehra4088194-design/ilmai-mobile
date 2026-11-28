import { Alert, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Badge, Card, Chip, ListRow, Screen, Text, Button } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';

const THEMES: ThemePreference[] = ['system', 'light', 'dark'];

export default function Account() {
  const { colors, preference, setPreference } = useTheme();
  const { me, signOut } = useAuth();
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
          <ListRow title="Studios & Education" leading={<Ionicons name="sparkles-outline" size={22} color={colors.foreground} />} onPress={() => router.push('/studios')} />
        </View>
        <View style={{ gap: 8 }}>
          <Text variant="label" muted>Appearance</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>{THEMES.map((t) => <Chip key={t} label={t[0].toUpperCase() + t.slice(1)} selected={preference === t} onPress={() => setPreference(t)} />)}</View>
        </View>
        <Button title="Sign out" variant="outline" fullWidth onPress={() => Alert.alert('Sign out?', undefined, [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => void signOut() }])} />
      </ScrollView>
    </Screen>
  );
}
