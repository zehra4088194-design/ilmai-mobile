import { Linking, ScrollView } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Badge, ListRow, Screen, Text } from '@/components';
import { env } from '@/config/env';
import { useModels } from '@/hooks/useModels';
import { useTheme } from '@/theme/ThemeProvider';

const NATIVE = [
  { key: 'image_generation', title: 'Photo Studio', route: '/photo', icon: 'image-outline' },
  { key: 'video_generation', title: 'Video Studio', route: '/video', icon: 'videocam-outline' },
] as const;
const ITEMS = [
  { key: 'presentations', title: 'Education: Presentation Builder', path: '/education/presentations', icon: 'easel-outline' },
  { key: 'teacher_tests', title: 'Education: Test Studio', path: '/education/tests', icon: 'school-outline' },
] as const;

/**
 * Photo and Video Studio are native. Education tools (Presentation Builder, Test Studio) are still web-only (see docs/HANDOFF.md).
 * Nothing is simulated: rows show the user's real feature state.
 */
export default function Studios() {
  const { colors } = useTheme();
  const m = useModels();
  return (
    <Screen edges={[]}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 6 }}>
        {NATIVE.map((i) => {
          const state = m.featureState(i.key);
          return <ListRow key={i.key} title={i.title} subtitle={state === 'locked_plan' ? 'Locked on your plan' : state === 'coming_soon' ? 'Coming soon' : 'Create with AI'}
            leading={<Ionicons name={i.icon} size={24} color={colors.primary} />} disabled={state === 'locked_plan' || state === 'coming_soon'} onPress={() => router.push(i.route)} />;
        })}
        <Text muted style={{ marginTop: 10 }}>Education tools open on ilmai.online for now.</Text>
        {ITEMS.map((i) => {
          const state = m.featureState(i.key);
          return <ListRow key={i.key} title={i.title} subtitle={state === 'locked_plan' ? 'Locked on your plan' : state === 'coming_soon' ? 'Coming soon' : 'Open on the web'}
            leading={<Ionicons name={i.icon} size={24} color={colors.primary} />} disabled={state === 'locked_plan' || state === 'coming_soon'}
            trailing={<Badge label="Web" />} onPress={() => void Linking.openURL(`${env.siteUrl}${i.path}`)} />;
        })}
      </ScrollView>
    </Screen>
  );
}
