import { useState } from 'react';
import { ActivityIndicator, Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';
import * as WebBrowser from 'expo-web-browser';
import { Button, EmptyState, ErrorBanner, Text, TextField } from '@/components';
import { toMessage, workspaceApi } from '@/services/api';
import { useTheme } from '@/theme/ThemeProvider';
import { radius } from '@/theme/tokens';
import { validPortInput } from './workspaceLogic';

export function PreviewTab({ workspaceId, ready }: { workspaceId: string; ready: boolean }) {
  const { colors } = useTheme();
  const [port, setPort] = useState('3000');
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [webError, setWebError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = async () => {
    const n = validPortInput(port);
    if (n === null) { setError('Enter a port between 1024 and 65535 (49982/49983 are reserved).'); return; }
    setBusy(true); setError(null); setWebError(null);
    try { const r = await workspaceApi.preview(workspaceId, n); setUrl(r.url); } // the backend returns a URL only after confirming the port is listening
    catch (e) { setUrl(null); setError(toMessage(e)); } finally { setBusy(false); }
  };
  const external = () => { if (!url) return; WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url).catch(() => setError('Could not open the browser.'))); };

  return (
    <View style={{ flex: 1, padding: 10, gap: 8 }}>
      <Text variant="caption" muted>Start a dev server in the Terminal (background mode, bind to 0.0.0.0), then enter its port. The preview only loads after the backend confirms something is listening.</Text>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
        <View style={{ width: 110 }}><TextField label="Port" value={port} onChangeText={setPort} keyboardType="number-pad" maxLength={5} /></View>
        <Button title="Load preview" onPress={() => void load()} loading={busy} disabled={!ready} />
        {url ? <Button title="Reload" variant="outline" onPress={() => { setWebError(null); setReloadKey((k) => k + 1); }} /> : null}
        {url ? <Button title="Browser" variant="outline" onPress={external} /> : null}
      </View>
      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}
      {url ? (
        <View style={{ flex: 1, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff' }}>
          {webError ? (
            <EmptyState icon="alert-circle-outline" title="Preview could not be displayed here" message={webError} actionLabel="Open in browser" onAction={external} />
          ) : (
            <WebView key={reloadKey} source={{ uri: url }} originWhitelist={['https://*']} javaScriptEnabled domStorageEnabled setSupportMultipleWindows={false} startInLoadingState
              renderLoading={() => <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} /></View>}
              onError={(e) => setWebError(e.nativeEvent.description || 'The page failed to load.')} onHttpError={(e) => setWebError(`The server responded with HTTP ${e.nativeEvent.statusCode}.`)} />
          )}
        </View>
      ) : <View style={{ flex: 1, justifyContent: 'center' }}><EmptyState icon="eye-outline" title="No preview loaded" message="Run your app, then tap Load preview." /></View>}
    </View>
  );
}
