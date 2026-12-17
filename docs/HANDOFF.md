# Handoff — for the next developer / AI

## Ground rules
- Source of truth for behaviour: the web repo `zehra4088194-design/ilmai.online`. Make only backward-compatible API changes there when native support requires them; preserve all website behaviour.
- Do not invent endpoints/fields. Add types in `src/types/api.ts` only after reading the route handler.
- No fake data, no simulated payments/credits/AI replies. Unbuilt features are listed below and shown honestly in the UI.
- Only `EXPO_PUBLIC_*` public config in the bundle (`src/config/env.ts`).
- Use `npx expo install <pkg>` (SDK-compatible versions). Read `AGENTS.md` (Expo template notes).

## Architecture map
```
src/app/                 Expo Router routes. (auth)/ sign-in, sign-up, forgot-password. (app)/(tabs)/ chat, history, library, projects, account. (app)/chat/[id], project/[id], photo, video, plans, studios.
src/components/          Design-system primitives mirroring the web: Text, Screen, Button, IconButton, TextField, Card, Badge, Chip, Logo, ProviderLogo, Sheet,
                         LoadingDots, EmptyState, ErrorBanner, ListRow, Markdown, MessageBubble, ModelPicker, Composer. Import from '@/components'.
src/features/            auth (AuthProvider, AuthForm) · studio (useVideoJob) · chat (useChatSession, ChatScreen, pickFile) · compare (CompareTurn) · history (HistoryScreen)
src/services/            supabase.ts, secureStorage.ts, api/{client,errors,index}.ts  <- ALL network access goes through api/index.ts
src/theme/               tokens.ts (HSL tokens from web globals.css), ThemeProvider (system/light/dark), providerLogos.ts (public website asset URLs)
src/hooks/ utils/ types/ useModels, useAsync · history.groupMessages, provider helpers · API types
```
Chat flow (matches web): `POST /api/conversations[/:id/messages]` → one `POST /api/chat` stream per selected model (plain-text chunks, headers `x-ilm-model`) → reload conversation for persisted ids → optional `/api/suggest`. Compare = >1 selected model (`multi: true`), grouped by `meta.turn`; summaries via `/api/compare/summary`.

## Status

**Implemented against the real `ilmai.online` API** (GitHub Actions validation and Android device testing are still being completed):
- Authentication: email/password, Google OAuth, email confirmation/password-reset deep links, encrypted session restore, sign-out.
- Chat: streamed answers, Ilm AI Auto + individual models, plan-aware picker, thinking effort, attachment upload, follow-up suggestions, comparison, and summary of all/selected responses.
- User content: history, pin/rename/delete, folders, Library, Projects, account, credits and theme.
- Photo Studio and Video Studio: native model lists, supported generation options, async video jobs and polling.
- **Presentation Builder (native):** Ilm AI Auto and available Claude/Anthropic model selection, English/Urdu/Roman Urdu, Gamma generation/polling when configured, slide editing, PPTX export and PDF export when the backend renderer is configured.
- **Test Studio (native):** question-paper generation from topics/instructions or uploaded source files, saved-paper history, question editing, answer-key review/editing, full/category/single-question regeneration, and question-paper/answer-key/teacher-copy PDF export.
- **Website Builder (native):** supported code-model selection, structured website brief, multi-page/features options, SSE generation, source-file listing, native ZIP packaging/sharing and separate backend build verification.
- **Quiz Studio (native):** generate MCQ/true-false/mixed quizzes, answer them, submit to the API for server-side scoring, see explanations and restore the most recent quiz/attempt.
- Binary file sharing utilities and a GitHub Actions workflow for TypeScript, lint, unit tests and Android export.

**Validation status (2026-11-28):** GitHub Actions run [46156342772](https://github.com/zehra4088194-design/ilmai-mobile./actions/runs/46156342772) passed on commit `c0fa68ad090ca5bb65eee75eb5b828727ea130ba`: npm install, TypeScript, ESLint, Jest unit tests and `npx expo export --platform android`. This verifies the app source and Android JavaScript bundle compile. It does **not** verify a real device/emulator session or create an installable APK/AAB. No EAS build or Play Store submission has been performed.

## Pending / external setup (do not fake)
1. **Backend deployment:** deploy the latest `ilmai.online` Bearer-auth changes to production before exercising native API calls. Website browser cookie behaviour remains unchanged by the backend patch.
2. **Supabase redirects:** add `ilmai://auth/callback` and `ilmai://auth/reset-password` in Supabase Auth → URL Configuration → Redirect URLs before testing Google OAuth, email confirmation or password reset in the installed app.
3. **CAPTCHA:** if Supabase Auth CAPTCHA is enabled, native email sign-in/sign-up needs a native challenge-token flow. The app does not include a native Turnstile widget; confirm the Supabase CAPTCHA setting before enabling public sign-up.
4. **Presentation PDF:** requires `PDF_RENDERER_URL` and `PDF_RENDERER_SECRET` on the backend. PPTX export does not depend on that PDF renderer. Gamma also needs its backend-side Gamma API credentials and available Gamma plan quota.
5. **Test Studio PDF:** requires the backend PDF renderer and configured storage; export endpoints report their real configuration errors.
6. **Website verification:** source ZIP generation is separate from production build verification. The verification service (E2B sandbox) may report unavailable; the generated website files can still be shared when the API returns them.
7. **Payments:** account and plan state are read-only; checkout opens the website. Google Play Billing / policy treatment of digital goods is a product/legal decision and is not simulated.
8. **Message editing:** there is no message-edit endpoint. Native voice dictation is not implemented; the browser's Web Speech API is not a native Android API.
9. **Web search:** the backend currently exposes a `web_search` feature flag but its chat API has no native request field/contract to invoke search. The mobile app does not show a fake no-op switch.
10. **Math rendering:** finished answers with formulas are typeset with KaTeX in a WebView (`MathMarkdown`); the stylesheet loads from jsDelivr. Needs a device test.
11. **Push notifications:** not configured; no notification permission is requested.
12. Folder rename/colour editing, archived-chat view, onboarding screens and Noto Nastaliq Urdu font remain future UX work.

## Suggested next tasks
1. Wait for a green GitHub Actions run and fix any remaining compile/lint/test/export errors.
2. Deploy the latest backend auth patch, configure Supabase redirects/CAPTCHA, and run a real Android development/preview build.
3. Run an Android smoke test: sign in → Auto/Claude chat → compare/summary → photo/video → presentation → test → website ZIP → quiz → Library/history.
4. Configure required backend services (Gamma, PDF renderer, website sandbox) and test their success/error paths with real account entitlements.
5. Decide on Play Billing, native voice input and native web-search API before implementing those features.

## Production connection completed

- The native app defaults to the existing production API at `https://ilmai.online` and the connected Supabase project `prtnydbdvenckavliwwr.supabase.co` using its public publishable key. EAS development, preview and production profiles all include these public build-time values.
- The web API has a backward-compatible Bearer-auth patch on `main`: `src/lib/supabase/server.ts` reads and forwards the JWT, and `src/lib/auth.ts` verifies it with `supabase.auth.getUser(token)`. Existing browser cookie sessions remain supported.
- The mobile app restores encrypted Supabase sessions, refreshes tokens while foregrounded, signs in with email/password or Google, and handles email confirmation and password reset deep links.
- Before native OAuth/email-link testing, add `ilmai://auth/callback` and `ilmai://auth/reset-password` to Supabase Auth > URL Configuration > Redirect URLs. Deploy the latest `ilmai.online` main branch before connecting to production APIs.
- The app never bundles a Supabase service-role key, provider API key, AI Router secret, or storage credential.

## Web parity update (branch `claude/web-parity`)
Added: Settings (profile name, appearance synced to `profiles.preferences.appearance`, voice, legal links), Usage, Payment history, prompt enhance, read-aloud, voice typing, Urdu Nastaliq font, six loader styles, folder rename/recolour/delete, `.gitignore`/`.env.example`.
Backend: apply `docs/backend-patches/web-usage-api.patch` to the web repo (`git am`) and deploy before using the Usage screen.
Needs a native rebuild (new modules: expo-speech, expo-speech-recognition; RECORD_AUDIO is now allowed in app.json).
Not built: admin panel, KaTeX math rendering, in-app checkout, native Turnstile CAPTCHA, push notifications, realtime voice-call mode.

## Current native parity changes

Compared current website main and mobile main, not the original audit snapshot. This change adds the four website Photo Studio templates, live admin image/video templates from the existing public /api/creatives contract, feature visibility in Studios, custom accent/heading colours, monochrome/reset/preview controls, current website heading presets, and Settings credit balances/recent activity using the existing authenticated /api/usage route. The usage route and Bearer auth are already present on website main; production deployment and credentials still need device validation. No schema, auth policy, backend or dependency changes.

The existing green CI is for the previous mobile main commit; this change needs its own CI and real Android smoke test. Remaining gaps include native admin screens, full math rendering, billing integration subject to Play policy, native CAPTCHA if required, production OAuth/reset redirect configuration, and a signed Android build. Do not claim complete feature/visual parity until the outstanding items and device tests are verified.

## Owner scope and billing update

Owner explicitly keeps the admin panel web-only; it is not a mobile parity requirement. Direct-distribution APK profiles keep web checkout; production AAB defaults to account access only until Play Billing or an approved alternative is implemented. The same server-verified entitlements, subscriptions and payment history are displayed in all builds. Added account refresh on foreground, billing/usage/settings refresh on focus/foreground, manual refresh, same-account browser guidance, and an account-ID guard for the displayed profile. No changes to payment settlement, provider settings, Supabase schema, or backend authorization. Actual payment, OAuth and Android testing still require a test account/device and configured live services.

## RevenueCat test preparation

Owner supplied a Test Store public SDK key; kept out of the public repo. Prepared a native test panel and one-command installer (docs/REVENUECAT_TEST.md). The installer must run where npm is reachable, then validate typecheck, ESLint and Android build; SDK is not installed by this preparation commit. Test Store cannot change production plans/credits. Fixed the previous account-refresh ESLint error by keeping initial profile state updates inside a promise callback. New CI pending. No backend or database changes.

## Permanent SDK integration

Installed the real RevenueCat dependency and compatible Expo development client via GitHub Actions run 47862381185. Committed the actual generated package/lock delta and moved the tested panel into the normal app source tree. The optional installer has been removed; npm ci now installs the SDK. Debug Test Store uses only the two owner-defined package/product pairs. No live credits are granted. Native debug compilation and actual device/RevenueCat test still need verification. The original mobile default Supabase project reference is not among the two currently connected Supabase projects; verify the deployed website's public configuration before claiming same-account production compatibility. No database configuration was changed based on this discrepancy.
