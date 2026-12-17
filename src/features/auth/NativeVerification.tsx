import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { SafeAreaView } from 'react-native-safe-area-context';
import { env } from '@/config/env';
import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { makeVerificationRequest, matchesVerificationPage, parseVerificationMessage, type VerificationAction, type VerificationFlow, type VerificationRequest } from './nativeVerificationProtocol';

const ChallengeWebView = lazy(async () => ({ default: (await import('react-native-webview')).WebView }));
type Pending = { resolve: (token: string | undefined) => void; reject: (reason: Error) => void; timer: ReturnType<typeof setTimeout> };

export function useNativeVerification() {
  const [challenge, setChallenge] = useState<VerificationRequest | null>(null);
  const pending = useRef<Pending | null>(null);
  const finish = useCallback((error?: string, token?: string) => {
    const current = pending.current;
    if (!current) return;
    pending.current = null;
    clearTimeout(current.timer);
    setChallenge(null);
    if (error) current.reject(new Error(error));
    else current.resolve(token);
  }, []);

  useEffect(() => () => {
    const current = pending.current;
    if (current) {
      pending.current = null;
      clearTimeout(current.timer);
      current.reject(new Error('Security verification was closed.'));
    }
  }, []);

  const request = useCallback((action: VerificationAction, flow: VerificationFlow = 'email'): Promise<string | undefined> => {
    if (pending.current) return Promise.reject(new Error('Finish the current security check first.'));
    let next: VerificationRequest;
    try { next = makeVerificationRequest(env.siteUrl, action, flow, randomUUID()); }
    catch { return Promise.reject(new Error('Ilm AI security verification is not configured.')); }
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => finish('Security verification timed out. Please try again.'), 180000);
      pending.current = { resolve, reject, timer };
      setChallenge(next);
    });
  }, [finish]);

  return { request, dialog: challenge ? <VerificationDialog key={challenge.nonce} challenge={challenge} finish={finish} /> : null };
}

function VerificationDialog({ challenge, finish }: { challenge: VerificationRequest; finish: (error?: string, token?: string) => void }) {
  const { colors } = useTheme();
  const origin = new URL(challenge.url).origin;
  const unavailable = () => finish('Unable to open the Ilm AI security check. Check your connection or try again later.');
  const cancel = () => finish('Security verification was cancelled.');
  return <Modal visible animationType="slide" onRequestClose={cancel}>
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text variant="heading" style={{ flex: 1 }}>Security verification</Text>
        <Button title="Cancel" variant="outline" onPress={cancel} />
      </View>
      <Suspense fallback={<ActivityIndicator color={colors.primary} />}>
        <ChallengeWebView
          source={{ uri: challenge.url }}
          originWhitelist={[origin, 'https://challenges.cloudflare.com']}
          javaScriptEnabled domStorageEnabled
          mixedContentMode="never"
          allowFileAccess={false}
          allowUniversalAccessFromFileURLs={false}
          sharedCookiesEnabled={false}
          setSupportMultipleWindows={false}
          onShouldStartLoadWithRequest={(req) => {
            if (req.url === 'about:blank' || matchesVerificationPage(challenge, req.url)) return true;
            try { return new URL(req.url).origin === 'https://challenges.cloudflare.com'; } catch { return false; }
          }}
          onMessage={({ nativeEvent }) => {
            const result = parseVerificationMessage(challenge, nativeEvent.url, nativeEvent.data);
            if (result) {
              if (result.ok) finish(undefined, result.token);
              else finish(result.error);
            }
          }}
          onError={unavailable}
          onHttpError={({ nativeEvent }) => { if (matchesVerificationPage(challenge, nativeEvent.url)) unavailable(); }}
          startInLoadingState
          renderLoading={() => <ActivityIndicator color={colors.primary} />}
          style={{ flex: 1, backgroundColor: colors.background }}
        />
      </Suspense>
    </SafeAreaView>
  </Modal>;
}
