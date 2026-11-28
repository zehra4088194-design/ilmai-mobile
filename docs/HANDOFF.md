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
**Implemented (against real endpoints, untested on a device/emulator here — no Android runtime in the build sandbox):**
email/password sign-in and sign-up / Google OAuth / email confirmation and password-reset deep links / secure session restore / sign out · Auto + individual model picker with plan locks and search/filters · streaming chat · thinking effort · attachments (camera, photos, documents; 3-step upload) · copy / share / "regenerate" (re-sends the prompt as a new turn) · follow-up suggestions · multi-model compare (swipe cards portrait, columns landscape), select all/clear, summary of all/selected · history with search, pin, rename, delete, folders · library list/open/share · projects list/create + detail (add/remove files from Library, rename, archive, delete) · **Photo Studio** (model list, only the options each model supports, reference images, same-`requestId` retry) · **Video Studio** (model list, duration/aspect/resolution/audio/first frame, async job + 5 s polling, past jobs) · account, credits, theme, plans (read-only).

**Verification in this handoff:** this review environment could not complete `npm ci` because the npm registry DNS request failed (`EAI_AGAIN`). Consequently, TypeScript, lint, Jest and Android export have **not been independently verified in this pass**. A GitHub Actions workflow now runs those checks on every push/PR. Device/emulator testing and EAS APK/AAB builds have not been performed.

## Pending / needs decisions (do not fake)
1. **CAPTCHA**: if Supabase Auth CAPTCHA is enabled, native email sign-in/sign-up needs a native challenge token; the app does not yet implement a native Turnstile widget. Check the Supabase Auth CAPTCHA setting before enabling account creation.
2. **Native redirect allow-list**: add `ilmai://auth/callback` and `ilmai://auth/reset-password` in Supabase Auth > URL Configuration > Redirect URLs to test Google OAuth, email confirmation and password reset.
3. **Backend deployment**: deploy the two backward-compatible Bearer-auth commits on `ilmai.online` before testing mobile APIs.
4. **Payments**: read-only; checkout opens the website. Play Billing policy is a business decision.
5. **Presentation Builder, Test Studio, Website builder, quiz cards**: APIs exist; native screens not built (`studios.tsx` links Education tools to the web and honours feature flags). Photo/Video Studio are native but **untested against the live backend**; their per-credit prices are not exposed by the API so only an estimate (video: credits/second x duration) is shown.
6. **Message edit** — no backend endpoint. **Voice input**, **web search toggle** — not built. **KaTeX math** in answers is shown as raw text (needs a native math renderer). **Push notifications** — not added (no permission requested).
7. Folder rename/colour edit, archived chats, "Education" hub, onboarding screens, Urdu font (Noto Nastaliq) — not built.
8. Tablet/iOS: code is platform-neutral; only Android was configured/tested conceptually.

## Suggested next tasks (in order)
1. Apply the backend patch on a staging deploy, point `.env` at it, run on an emulator, fix runtime issues.
2. Resolve CAPTCHA + Google OAuth + deep links.
3. Detox/Maestro smoke test: sign-in → chat → compare → summary.
4. Presentation Builder / Test Studio screens.
5. Math rendering, onboarding, Urdu font, push notifications for finished video jobs.


## Production connection completed

- The native app defaults to the existing production API at `https://ilmai.online` and the connected Supabase project `prtnydbdvenckavliwwr.supabase.co` using its public publishable key. EAS development, preview and production profiles all include these public build-time values.
- The web API has a backward-compatible Bearer-auth patch on `main`: `src/lib/supabase/server.ts` reads and forwards the JWT, and `src/lib/auth.ts` verifies it with `supabase.auth.getUser(token)`. Existing browser cookie sessions remain supported.
- The mobile app restores encrypted Supabase sessions, refreshes tokens while foregrounded, signs in with email/password or Google, and handles email confirmation and password reset deep links.
- Before native OAuth/email-link testing, add `ilmai://auth/callback` and `ilmai://auth/reset-password` to Supabase Auth > URL Configuration > Redirect URLs. Deploy the latest `ilmai.online` main branch before connecting to production APIs.
- The app never bundles a Supabase service-role key, provider API key, AI Router secret, or storage credential.
