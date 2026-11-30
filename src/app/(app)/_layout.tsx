import { Stack } from 'expo-router';
import { useTheme } from '@/theme/ThemeProvider';

export default function AppLayout() {
  const { colors } = useTheme();
  return (
    <Stack screenOptions={{ headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.foreground, headerShadowVisible: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="chat/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="workspace/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="plans" options={{ title: 'Plans & credits' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="usage" options={{ title: 'Usage' }} />
      <Stack.Screen name="payments" options={{ title: 'Payment history' }} />
      <Stack.Screen name="studios" options={{ title: 'Studios & Education' }} />
      <Stack.Screen name="project/[id]" options={{ title: 'Project' }} />
      <Stack.Screen name="photo" options={{ title: 'Photo Studio' }} />
      <Stack.Screen name="video" options={{ title: 'Video Studio' }} />
      <Stack.Screen name="education/presentations" options={{ title: 'Presentation Builder' }} />
      <Stack.Screen name="education/tests" options={{ title: 'Test Studio' }} />
      <Stack.Screen name="education/website" options={{ title: 'Website Builder' }} />
      <Stack.Screen name="education/quiz" options={{ title: 'Quiz Studio' }} />
    </Stack>
  );
}
