import { useMemo, useState } from 'react';
import { Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import { useTheme } from '@/theme/ThemeProvider';
import { mathDocument } from '@/utils/mathHtml';

const REPORT_HEIGHT = `(function(){var el=document.getElementById('root');
var send=function(){window.ReactNativeWebView.postMessage(String(Math.ceil(el.getBoundingClientRect().height)))};
new ResizeObserver(send).observe(el);send();})();true;`;

/** A finished answer that contains formulas, typeset with KaTeX like the website. */
export function MathMarkdown({ children }: { children: string }) {
  const { colors, appearance } = useTheme();
  const [height, setHeight] = useState(40);
  const html = useMemo(() => mathDocument(children, {
    text: colors.foreground, link: colors.primary, muted: colors.muted, border: colors.border,
    heading: appearance.headingColor === 'auto' ? colors.primary : appearance.headingColor,
  }), [children, colors, appearance]);
  return (
    <WebView
      originWhitelist={['*']}
      source={{ html }}
      style={{ height, width: '100%', backgroundColor: 'transparent', opacity: 0.99 }}
      scrollEnabled={false}
      injectedJavaScript={REPORT_HEIGHT}
      onMessage={(e) => { const h = Number(e.nativeEvent.data); if (h > 0) setHeight(h + 2); }}
      // The page is static; anything the user taps opens in the browser instead.
      onShouldStartLoadWithRequest={(request) => {
        if (request.url === 'about:blank' || request.url.startsWith('data:')) return true;
        if (/^https?:\/\//i.test(request.url)) void Linking.openURL(request.url);
        return false;
      }}
    />
  );
}
