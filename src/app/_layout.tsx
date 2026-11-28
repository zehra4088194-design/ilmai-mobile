import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, useFonts } from '@expo-google-fonts/plus-jakarta-sans';
import { env } from '@/config/env';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { EmptyState } from '@/components';
import { AppearanceSync } from '@/features/settings/AppearanceSync';
import { NotoNastaliqUrdu_400Regular, NotoNastaliqUrdu_700Bold } from '@expo-google-fonts/noto-nastaliq-urdu';

void SplashScreen.preventAutoHideAsync();

function Gate() {
  const { colors, isDark } = useTheme();
  const { session, loading } = useAuth();
  if (loading) return <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>;
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {session ? <AppearanceSync userId={session.user.id} /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        {/* Deep-link handlers must remain reachable before and after Supabase establishes a session. */}
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="auth/reset-password" />
        <Stack.Protected guard={!!session}><Stack.Screen name="(app)" /></Stack.Protected>
        <Stack.Protected guard={!session}><Stack.Screen name="(auth)" /></Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({ PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, NotoNastaliqUrdu_400Regular, NotoNastaliqUrdu_700Bold });
  useEffect(() => { if (loaded) void SplashScreen.hideAsync(); }, [loaded]);
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        {env.isConfigured ? <AuthProvider><Gate /></AuthProvider> : (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <EmptyState icon="construct-outline" title="App is not configured" message="Review EXPO_PUBLIC_API_BASE_URL, EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.example, then restart." />
          </View>
        )}
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
