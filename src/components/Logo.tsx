import { Image } from 'expo-image';

/** Ilm AI brand mark used when a provider logo is missing or unavailable. */
export function Logo({ size = 36 }: { size?: number }) {
  return <Image source={require('../../assets/brand/icon.png')} style={{ width: size, height: size }} contentFit="contain" accessibilityLabel="Ilm AI" />;
}
