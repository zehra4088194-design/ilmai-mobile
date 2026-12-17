import { useCallback, useState } from 'react';
import { Alert, Platform, View } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { Button, Text } from '@/components';
import { useAuth } from '@/features/auth/AuthProvider';
import { androidBannerUnitId, isAdEligible } from './adPolicy';

type AdsSdk = typeof import('react-native-google-mobile-ads');
const unitId = androidBannerUnitId({
  platform: Platform.OS,
  expoGo: Constants.executionEnvironment === ExecutionEnvironment.StoreClient,
  debug: __DEV__,
  testAds: process.env.EXPO_PUBLIC_ADMOB_TEST_ADS === 'true',
  liveAds: process.env.EXPO_PUBLIC_ADMOB_LIVE_ADS === 'true',
});
const requestOptions = { requestNonPersonalizedAdsOnly: true };

// No age verification exists in the account API. Treat all unknown-age requests
// conservatively as child-directed; never send AAID or personalized ad requests.
let sdkPromise: Promise<AdsSdk> | null = null;
let consentPromise: Promise<boolean> | null = null;
let initialization: Promise<unknown> | null = null;
function getSdk(): Promise<AdsSdk> {
  if (!sdkPromise) {
    sdkPromise = import('react-native-google-mobile-ads').catch((error: unknown) => {
      sdkPromise = null;
      throw error;
    });
  }
  return sdkPromise;
}

async function prepareAds(): Promise<AdsSdk | null> {
  if (!unitId) return null;
  try {
    const sdk = await getSdk();
    if (!consentPromise) {
      consentPromise = (async () => {
        await sdk.default().setRequestConfiguration({
          ageRestrictedTreatment: sdk.AgeRestrictedTreatment.CHILD,
          maxAdContentRating: sdk.MaxAdContentRating.G,
          publisherPrivacyPersonalizationState: 'disabled',
        });
        const consent = await sdk.AdsConsent.gatherConsent({ tagForUnderAgeOfConsent: true });
        return consent.canRequestAds;
      })().catch(() => {
        consentPromise = null;
        return false;
      });
    }
    if (!await consentPromise) {
      consentPromise = null;
      return null;
    }
    if (!(await sdk.AdsConsent.getConsentInfo()).canRequestAds) return null;
    if (!initialization) {
      initialization = sdk.default().initialize().catch((error: unknown) => {
        initialization = null;
        throw error;
      });
    }
    await initialization;
    return sdk;
  } catch {
    // Missing native module, consent error, and network failures must not break chat.
    return null;
  }
}

function LoadedBanner({ sdk, width }: { sdk: AdsSdk; width: number }) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed || !unitId) return null;
  const Banner = sdk.BannerAd;
  return (
    <View pointerEvents={loaded ? 'auto' : 'none'} style={{ alignItems: 'center', opacity: loaded ? 1 : 0, marginBottom: loaded ? 24 : 0 }}>
      {loaded ? <Text variant="caption" muted style={{ textAlign: 'center', marginBottom: 6 }}>Advertisement</Text> : null}
      <Banner unitId={unitId} size={sdk.BannerAdSize.INLINE_ADAPTIVE_BANNER} width={width} maxHeight={100}
        requestOptions={requestOptions}
        onAdLoaded={() => setLoaded(true)} onAdFailedToLoad={() => setFailed(true)} />
    </View>
  );
}

function EligibleBanner({ width }: { width: number }) {
  const [sdk, setSdk] = useState<AdsSdk | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    void prepareAds().then((value) => { if (active) setSdk(value); });
    return () => { active = false; setSdk(null); };
  }, []));
  if (!sdk) return null;
  return <LoadedBanner key={width} sdk={sdk} width={width} />;
}

export function AdvertisementBanner({ width }: { width: number }) {
  const { me, session } = useAuth();
  const usableWidth = Math.floor(Math.min(width, 640));
  if (!unitId || usableWidth < 250 || !isAdEligible(me?.plan, !!session && session.user.id === me?.id, me?.isAdmin === true)) return null;
  return <EligibleBanner key={me!.id} width={usableWidth} />;
}

/** Expose UMP privacy choices only if required; never initialize ads on Settings. */
export function AdsPrivacyOptions() {
  const [sdk, setSdk] = useState<AdsSdk | null>(null);
  useFocusEffect(useCallback(() => {
    let active = true;
    if (sdkPromise) {
      void sdkPromise.then(async (value) => {
        const info = await value.AdsConsent.getConsentInfo();
        if (active) setSdk(info.privacyOptionsRequirementStatus === value.AdsConsentPrivacyOptionsRequirementStatus.REQUIRED ? value : null);
      }).catch(() => undefined);
    }
    return () => { active = false; };
  }, []));
  if (!sdk) return null;
  return <Button title="Ad privacy options" variant="outline" onPress={() => {
    void sdk.AdsConsent.showPrivacyOptionsForm().then(() => { consentPromise = null; }).catch(() => Alert.alert('Ad privacy options', 'Could not open privacy options. Please try again.'));
  }} />;
}
