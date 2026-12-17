# RevenueCat Test Store — Android development only

The native SDK is now installed in the committed package manifest and npm-generated lockfile, and the test purchase panel is included in Plans. The exact dependency metadata was generated and verified in GitHub Actions run 47862381185. No live Google Play billing is enabled. The existing website/server remain the only authority for real plans, credits and payments.

## Local setup and device test

```bash
npm ci
npm run typecheck
npm run lint
npm test -- --runInBand
npx expo run:android
```

Before starting the development server, create an ignored `.env.local` with the public `EXPO_PUBLIC_REVENUECAT_TEST_KEY=test_...` value already supplied by the owner. Use the same verified production API URL and public Supabase URL/key as the website, or a dedicated staging environment. The mobile repo's older default Supabase reference is not independently confirmed against the currently deployed web configuration; do not replace it with an arbitrary connected project. Never put service-role keys or provider secrets in mobile configuration.

The panel is Android debug only (not Expo Go or release). Sign in to a dedicated test account, go to Account → Plans & credits and test Pro and Elite purchase success, cancellation and failure. The default offering must contain pro_monthly → ilmai_pro_monthly and elite_monthly → ilmai_elite_monthly, entitlements pro and elite. Demo packages and entitlements are ignored. Test purchase never grants real ILMAI access or credits. Test Store requires device/Metro testing with the supplied SDK key. A CI debug APK validates native compilation but does not itself establish a working purchase session.

## Production gates

Connect the verified Play Console app (online.ilmai.app), real monthly products/base plans, production public SDK key, server-only webhook authorization and production settlement in the confirmed database. Test receipt ownership, cross-provider subscription precedence, renewal, cancellation, refund, expiry, restore and transfers before enabling live payment UI. Test and production events must remain separated. Never put the test key in release.
