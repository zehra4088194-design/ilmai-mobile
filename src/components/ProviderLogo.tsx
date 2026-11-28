import { useState } from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { PROVIDER_LOGOS } from '@/theme/providerLogos';
import { useTheme } from '@/theme/ThemeProvider';
import { providerKey } from '@/utils/provider';
import { Logo } from './Logo';

/** Provider mark for the active theme. Missing or unreachable logos fall back to the Ilm AI mark. */
export function ProviderLogo({ provider, size = 28 }: { provider: string | null | undefined; size?: number }) {
  const { scheme, colors } = useTheme();
  const key = providerKey(provider);
  const source = PROVIDER_LOGOS[key]?.[scheme];

  return (
    <View style={{ width: size, height: size, borderRadius: size / 3.2, backgroundColor: colors.muted, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {key === 'ilmai' || key === 'ai router' || !source
        ? <Logo size={size * 0.8} />
        : <ProviderRemoteLogo key={`${key}-${scheme}-${source}`} source={source} label={`${key} logo`} size={size} />}
    </View>
  );
}

function ProviderRemoteLogo({ source, label, size }: { source: string; label: string; size: number }) {
  const [failed, setFailed] = useState(false);
  return failed
    ? <Logo size={size * 0.8} />
    : <Image source={{ uri: source }} style={{ width: size * 0.62, height: size * 0.62 }} contentFit="contain" onError={() => setFailed(true)} accessibilityLabel={label} />;
}
