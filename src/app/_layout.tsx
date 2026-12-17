import { useEffect } from 'react';
import { ActivityIndicator, Pressable, Text as NativeText, View } from 'react-native';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, useFonts } from '@expo-google-fonts/plus-jakarta-sans';
import { env } from '@/config/env';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { EmptyState } from '@/components/EmptyState';
import { AppearanceSync } from '@/features/settings/AppearanceSync';
import { NotoNastaliqUrdu_400Regular, NotoNastaliqUrdu_700Bold } from '@expo-google-fonts/noto-nastaliq-urdu';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

// Keep the recovery screen independent of auth, custom fonts and feature SDKs.
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  useEffect(() => { void SplashScreen.hideAsync().catch(() => undefined); }, []);
  return (
    <View style={{ flex: 1, backgroundColor: '#101010', justifyContent: 'center', padding: 28, gap: 16 }}>
      <NativeText style={{ color: '#ffffff', fontSize: 24, fontWeight: '600' }}>Ilm AI could not open this screen</NativeText>
      <NativeText style={{ color: '#b8b8b8', fontSize: 16 }}>Try again. Your account and saved data have not been deleted.</NativeText>
      <Pressable accessibilityRole="button" onPress={() => void retry()} style={{ backgroundColor: '#16a34a', borderRadius: 12, padding: 16 }}>
        <NativeText style={{ color: '#ffffff', textAlign: 'center', fontWeight: '600' }}>Try again</NativeText>
      </Pressable>
    </View>
  );
}

function Gate() {
  const { colors, isDark } = useTheme();
  const { session, me, loading } = useAuth();
  if (loading) return <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>;
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {session && me?.id === session.user.id ? <AppearanceSync key={session.user.id} userId={session.user.id} /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        {/* The reachable main/auth group must be the first fallback, not a deep-link handler. */}
        <Stack.Protected guard={!!session}><Stack.Screen name="(app)" /></Stack.Protected>
        <Stack.Protected guard={!session}><Stack.Screen name="(auth)" /></Stack.Protected>
        <Stack.Screen name="auth/callback" />
        <Stack.Screen name="auth/reset-password" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const [loaded, fontError] = useFonts({ PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold, NotoNastaliqUrdu_400Regular, NotoNastaliqUrdu_700Bold });
  useEffect(() => { if (loaded || fontError) void SplashScreen.hideAsync().catch(() => undefined); }, [loaded, fontError]);
  if (!loaded && !fontError) return null;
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
