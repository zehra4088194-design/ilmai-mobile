# Android AdMob banner

Android app package: `online.ilmai.app`.
AdMob Android app ID: `ca-app-pub-7129832902167595~2187704582`.
Banner unit: `ca-app-pub-7129832902167595/3876190774`.
The iOS app ID in app.json is Google's sample ID for native configuration only; iOS and web never load ads.

The new-chat screen contains a single clearly labelled inline adaptive banner in the scrollable header, separate from the composer and starter actions. It is mounted only for a signed-in free account verified by the existing server profile, never for Pro, Elite, admins, unknown profiles, active conversations, or unsupported platforms. No ad reload loop, interstitial, rewarded ad, or access/credit change. A failed ad disappears.

Development builds use the official adaptive test banner. EAS preview builds explicitly select test ads. Production ads are disabled by default until the publisher completes the release checklist; enable `EXPO_PUBLIC_ADMOB_LIVE_ADS=true` in the approved production build profile only after the checklist. Never click a live ad during development. Expo Go cannot load this native SDK; rebuild the APK/AAB.

## Release checklist

- Confirm AdMob app package, account/payment verification, app readiness review, and banner format.
- In AdMob Privacy & messaging, configure the necessary privacy notices and UMP settings. Check age/target audience, applicable child privacy rules, and Families self-certified native ad SDK version; keep third-party mediation disabled unless separately validated. The app has no reliable age signal, so every ad request uses child treatment, rating G, and non-personalized ads; the Android AAID permission is blocked. No consent or no fill means no ad.
- Update public privacy policy and Google Play Data safety, Contains ads, target audience and content declarations. Verify actual merged manifest and SDK data collection. A code change alone cannot certify compliance.
- Verify app-ads.txt using the exact authorized-seller line supplied by AdMob and the developer website associated with the store listing.
- Verify account plan transitions with real server-confirmed free, pro and elite test accounts. RevenueCat Test Store sandbox purchases deliberately do not change real plan access.
- Run npm ci, npm run typecheck, npm run lint, npm test -- --runInBand, Expo Android export/prebuild, and Android debug build. On a real device, verify only test ads before production, no ad in Pro/Elite, no blank block on network error, no overlapping UI, rotation, consent, and navigation away from the screen.
- Optionally connect AdMob in RevenueCat's AdMob integration via the account owner's Google OAuth authorization for analytics. Banner serving does not require that connection; do not configure rewarded-ad SSV for this banner.
- After approval, enable live ads and build/sign a fresh production Android app bundle. Keep the build-time switch off if any release requirement is unresolved.
