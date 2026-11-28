import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

type Icon = keyof typeof Ionicons.glyphMap;
const tab = (title: string, icon: Icon, focused: Icon) => ({
  title,
  tabBarIcon: ({ color, size, focused: f }: { color: unknown; size: number; focused: boolean }) => <Ionicons name={f ? focused : icon} size={size} color={color as string} />,
});

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: colors.primary, tabBarInactiveTintColor: colors.mutedForeground,
      tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border }, tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
    }}>
      <Tabs.Screen name="index" options={tab('Chat', 'chatbubble-outline', 'chatbubble')} />
      <Tabs.Screen name="history" options={tab('History', 'time-outline', 'time')} />
      <Tabs.Screen name="library" options={tab('Library', 'folder-outline', 'folder')} />
      <Tabs.Screen name="projects" options={tab('Projects', 'albums-outline', 'albums')} />
      <Tabs.Screen name="account" options={tab('Account', 'person-circle-outline', 'person-circle')} />
    </Tabs>
  );
}
