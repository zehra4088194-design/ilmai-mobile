# RevenueCat Test Store — Android development only

The owner has created a RevenueCat project and provided a public Test Store SDK key. No live Google Play billing is enabled. The existing website and server remain the only authority for real plans, credits and payments.

## Enable the prepared native integration

From the mobile repository, on the native parity branch:

```bash
npm ci
node scripts/enable-revenuecat-test.mjs
npm run typecheck
npm run lint
npm test -- --runInBand
```

The script installs the verified SDK version 11.0.0 using Expo's installer, installs the compatible development client, updates the real npm lockfile, and adds the prepared native test purchase panel to Plans. The version retains the existing iOS CocoaPods path; the panel is Android-only. No unverified lockfile or dependency is checked in by this preparation commit.

Create or update the ignored `.env.local` file with `EXPO_PUBLIC_REVENUECAT_TEST_KEY=<your test_ SDK key>`. Use only the public SDK key, never a RevenueCat secret or server API key. Do not commit the local file. Rebuild and test with `npx expo run:android` (Android SDK required). Expo Go is intentionally excluded from the panel because it can simulate SDK operations.

Sign into a dedicated ILMAI test account. Open Account → Plans & credits. The native panel loads the current RevenueCat offering and displays its actual packages, supports the Test Store success/failure/cancellation flow, and refreshes sandbox entitlement status. It uses the signed-in Supabase UUID as the RevenueCat App User ID. SDK calls are serialized across account changes. No anonymous purchases, no client-side entitlement or credit grants.

## Dashboard

Check Product catalog → Test Store, the current offering and its packages. Use matching `pro` and `elite` entitlements and confirmed plan durations when setting up real products. Default offerings from new RevenueCat projects may have other IDs. Avoid transferring receipts between ILMAI accounts without a deliberate restore policy.

## Before live launch (not implemented)

- Connect Google Play Console for Android package `online.ilmai.app` and configure the real subscription products/base plans.
- Use the Android platform-specific public SDK key in a production configuration; never the `test_` key. The test panel is disabled in release builds.
- Implement authenticated, idempotent server-side webhook processing and reconcile RevenueCat verified purchases with the existing subscription, payment and credit ledger. Reject sandbox events for the production database. Review plan precedence across Paddle, PayPro and Play, refunds, expiration, renewal and transfer behavior.
- Test account switches, restore behavior and purchase events on actual Android builds, then verify policy compliance and internal testing before release.

References: https://www.revenuecat.com/docs/getting-started/installation/expo
https://www.revenuecat.com/docs/test-and-launch/sandbox/test-store
https://www.revenuecat.com/docs/customers/identifying-customers

## Catalog confirmed by owner

The `default` offering must contain exactly the two supported packages `pro_monthly` → `ilmai_pro_monthly` and `elite_monthly` → `ilmai_elite_monthly`, with entitlements `pro` and `elite`. The debug panel filters out legacy demo products and entitlements. A separate CI job installs the real SDK, validates its generated lockfile, runs the full suite and attempts an Android debug APK build. No SDK key or real purchase is needed for compile validation; device purchases still need the Test Store key and a signed-in test account.
