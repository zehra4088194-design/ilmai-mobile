import { ActivityIndicator, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge, Card, EmptyState, ErrorBanner, ListRow, Screen, Text } from '@/components';
import { useAsync } from '@/hooks/useAsync';
import { meApi } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';

const ITEMS = [
  { key: 'image_generation', title: 'Photo Studio', subtitle: 'Create and edit images', route: '/photo', icon: 'image-outline' },
  { key: 'video_generation', title: 'Video Studio', subtitle: 'Generate AI videos', route: '/video', icon: 'videocam-outline' },
  { key: 'presentations', title: 'Presentation Builder', subtitle: 'Create and export slide decks', route: '/education/presentations', icon: 'easel-outline' },
  { key: 'teacher_tests', title: 'Test Studio', subtitle: 'Build papers and answer keys', route: '/education/tests', icon: 'school-outline' },
  { key: 'text_chat', title: 'Website Builder', subtitle: 'Generate a complete website project', route: '/education/website', icon: 'globe-outline' },
  { key: 'quiz', title: 'Quiz Studio', subtitle: 'Create quizzes and check your score', route: '/education/quiz', icon: 'help-circle-outline' },
] as const;

export default function Studios() {
  const { colors } = useTheme();
  const features = useAsync(() => meApi.features());
  // The API excludes hidden features for ordinary users; do not expose them via static links.
  const items = ITEMS.flatMap((item) => {
    const feature = features.data?.find((entry) => entry.key === item.key);
    return feature && feature.state !== 'hidden' ? [{ ...item, state: feature.state }] : [];
  });
  return (
    <Screen edges={[]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 36 }}>
        <View style={{ gap: 4 }}><Text variant="title">Ilm AI Studios</Text><Text muted>Creative tools and learning workspaces in one place.</Text></View>
        {features.loading && !features.data ? <ActivityIndicator color={colors.primary} /> : null}
        {features.error ? <ErrorBanner message={features.error} onRetry={features.reload} /> : null}
        {!features.loading && !features.error && !items.length ? <EmptyState icon="sparkles-outline" title="No studios available" message="Available tools are configured by your administrator." /> : null}
        {items.length ? <Card style={{ padding: 6, gap: 2 }}>
          {items.map((item) => {
            const state = item.state;
            const locked = state === 'locked_plan' || state === 'coming_soon';
            return <ListRow key={item.route} title={item.title} subtitle={state === 'locked_plan' ? 'Locked on your current plan' : state === 'coming_soon' ? 'Coming soon for your plan' : item.subtitle}
              leading={<View style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent }}><Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={23} color={colors.primary} /></View>}
              trailing={locked ? <Badge label={state === 'coming_soon' ? 'Coming soon' : 'Locked'} /> : <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />}
              disabled={locked || features.loading || !!features.error} onPress={() => router.push(item.route as never)} />;
          })}
        </Card> : null}
        <Text variant="caption" muted>Availability and plan limits are checked by the Ilm AI backend when you open or run a tool.</Text>
      </ScrollView>
    </Screen>
  );
}