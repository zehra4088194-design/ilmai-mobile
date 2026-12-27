# Ilm AI — native Android app (Expo / React Native)

Native client for the existing Ilm AI product (`zehra4088194-design/ilmai.online`). It reuses the same Supabase project and `/api/*` backend; it is **not** a WebView/TWA/Capacitor/PWA wrapper.

> **Read first:** `docs/EXISTING_APP_AUDIT.md` (what the backend actually does) and `docs/HANDOFF.md` (status, conventions, next tasks).

## Production API and authentication
The mobile app sends its Supabase access token as `Authorization: Bearer <token>`. The `ilmai.online` main branch now verifies this token with Supabase Auth while retaining the existing cookie session for the website. Deploy that backend change before testing native chat, comparison, history or uploads. See the audit §5 for OAuth redirect and CAPTCHA caveats.

## Stack
Expo SDK 58 · React Native · TypeScript (strict) · Expo Router · `@supabase/supabase-js` · `expo-secure-store` (chunked adapter) · `expo/fetch` streaming · expo-image-picker / document-picker / file-system / sharing / clipboard.

## Setup
```bash
cp .env.example .env      # production values are already prefilled
npm ci
npx expo start --android  # use a development build for native OAuth and SecureStore
```
### Environment variables (public only)
| Name | Meaning |
|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | Deployed web app origin serving `/api/*` (no trailing slash) |
| `EXPO_PUBLIC_SUPABASE_URL` | Same Supabase project as the website |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase **publishable** key |
| `EXPO_PUBLIC_SITE_URL` | Optional; website origin for "open on web" links |

Never add service-role, Cloudflare, provider or Backblaze secrets — none are needed on the client.

## Builds (EAS)
```bash
npm i -g eas-cli && eas login
eas build:configure                                   # first time only (links the project)
eas build --profile development --platform android    # dev client (APK)
eas build --profile preview     --platform android    # installable test APK
eas build --profile production  --platform android    # Play Store AAB
eas submit --profile production --platform android    # upload to Play (internal track, draft)
```
For an existing Windows E: drive install, use the [signed release workflow](docs/ANDROID_RELEASE.md) rather than relinking the app. The development, preview and production EAS profiles already include the public production API/Supabase values. Override them only when building against staging. Android package: `online.ilmai.app`.

## Continuous integration

Every push to `main` and every pull request runs the GitHub Actions workflow in `.github/workflows/ci.yml`: dependency install, TypeScript typecheck, lint, Jest tests, and an Android bundle export.

## Native Studios and Education

The mobile app includes native screens for Presentation Builder, Test Studio, Website Builder and Quiz Studio. These tools call the existing authenticated `ilmai.online` API; model availability, feature access, credits, generation limits and persistence remain enforced by the backend.

- Presentation Builder: Ilm AI Auto, available Claude models, optional Gamma generation, slide editing, PPTX export and backend-dependent PDF export.
- Test Studio: source-file upload, question-paper generation, editing, answer-key review, regeneration and PDF exports.
- Website Builder: supported code-model picker, website brief, generated source listing, ZIP share and separate backend build verification.
- Quiz Studio: MCQ/true-false/mixed generation, answer submission and server-computed scores.

These are source-code features, not a claim of successful production/device testing. Gamma API credentials, the PDF renderer, website sandbox service and deployed backend Bearer-auth support must be configured server-side as described in `docs/HANDOFF.md`.

## AI Workspace

Native Workspace (AI / Terminal / Files / Editor / Preview) over the backend's persistent E2B sandbox: see `docs/AI_WORKSPACE_MOBILE.md`.

## Quality gates
```bash
npm run typecheck   # tsc --noEmit
npm test -- --runInBand # jest-expo
npm run lint        # expo lint
npx expo export --platform android   # verifies the JS bundle compiles
```


## Production connection

The app is preconfigured for the production `ilmai.online` API and its existing Supabase project. Public values can be overridden with `.env` for staging. Never place a service-role key or provider credentials in Expo variables.

For native Google OAuth, email confirmation and password recovery, add these exact redirects in Supabase Dashboard → Authentication → URL Configuration → Redirect URLs:

- `ilmai://auth/callback`
- `ilmai://auth/reset-password`

The `ilmai.online` API must be deployed from the latest `main` branch because the mobile client authenticates API requests using the Supabase access token in an Authorization Bearer header.

## Android payment distribution

Admin stays on the website. All Android builds consume the same verified account, plans, balances and payment history through the existing API. No new database or client-side credit grants.

- `development` / `preview` EAS APKs: direct distribution only; website billing link enabled. Users sign into the same account in their browser, complete the existing Paddle or PayPro checkout (if configured), and return to the app. The app refreshes account details on resume and offers manual refresh.
- `production` EAS AAB: Play mode, direct checkout links and website plan prices are not presented. The native Google Play purchase flow is fail-closed unless the existing Online RevenueCat Android public key, authenticated central catalog, verified package/base plan, and regional price are all present. Existing subscriptions remain usable. See [Online Play billing](docs/ONLINE_PLAY_BILLING.md). This is not a claim of Google Play approval or verified live purchases.
- If building a direct APK locally, set `EXPO_PUBLIC_BILLING_MODE=direct` before bundling. Never upload that direct-purchase build to Google Play without confirming eligibility and program requirements.

Reference: https://support.google.com/googleplay/android-developer/answer/9858738 and https://support.google.com/googleplay/android-developer/answer/10281818

## RevenueCat Test Store preparation

See [docs/REVENUECAT_TEST.md](docs/REVENUECAT_TEST.md) for the isolated debug Test Store flow. The SDK is included in the lockfile. Production checkout remains gated by the separate authenticated Play catalog, never by debug credentials.

### RevenueCat SDK is now committed

Run `npm ci` directly; the previous optional installer is superseded. See [RevenueCat Test Store setup](docs/REVENUECAT_TEST.md). The exact native dependency lock was generated and validated in CI. Production purchases fail closed until the verified server settlement and Play credentials are available.
