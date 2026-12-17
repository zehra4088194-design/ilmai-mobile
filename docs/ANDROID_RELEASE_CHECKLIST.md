# Android release gate — Ilm AI Online

Target: `online.ilmai.app`, Expo project `ilmais-team/ilmai-ai`. The remote EAS versionCode must exceed the current Play version (reported 3). Preserve the same upload signing key; do not generate a replacement. No change to Play listing, web backend, Supabase schema or user data.

## Why this exists
The previous internal test AAB compiled but closed after its splash. A build/export pass is not a launch test. The release emulator workflow installs a release-mode APK with a **CI test signature only**, checks two launches and logged-out routes, and captures Android crash/runtime logs and screenshots. Never upload that APK to Play. A passing emulator test does not establish real-device ARM64 compatibility or successful authenticated production flows.

## Changes
- Safe splash handling for font-loading errors and a root render recovery screen.
- Explicit signed-out sign-in fallback; callback / password reset stay reachable.
- Warm deep links and concurrent callback exchanges; no new client-side token store.
- Debug-only RevenueCat SDK lazy loading; no changes to production purchase policy.
- Online profile/settings access corrected to `online.profiles`; existing own-row RLS and grants verified in live database metadata; account-scoped debounce prevents stale account preference writes.
- Library filters match the actual backend enum; opening/sharing refreshes signed download URLs; explicit confirmed file deletion uses the existing owner-checked API. Upload tickets must match the existing transport protocol and size is declared before bytes are allocated.
- Password-change email request in account settings; sign-out error handling and duplicate submit guard.

## Must pass before new internal testing release
1. Existing CI: locked install, TypeScript, ESLint, Jest, export and debug build.
2. Android release launch workflow (including screenshots/crash evidence). Investigate actual native or JS crashes rather than assuming the root cause.
3. Merge and deploy the matching Online website PR #16 first; verify /auth/native-verification and /delete-account are live. The hosted Turnstile flow preserves the web security checks without shipping secrets. Then build the existing EAS production profile, using current credentials and remote auto-incremented versionCode. Check package, version and Play upload certificate. Internal testing only initially.
4. Install through Play on an actual ARM64 Android device and test cold launch/relaunch, sleep/resume, back gesture, rotation and login.
5. Test email/password, Google OAuth, verification and password reset on a dedicated account. Confirm allowed Supabase redirect URLs, CAPTCHA requirements, no account crossover and secure session restore.
6. Test shared wallet, chat/streaming/compare, history/folders, library/files, projects, photo/video, presentation/test/website/quiz, workspace, settings, usage, logout and deletion request using the same backend. Verify errors/offline without fake data or granting credits locally.
7. Verify privacy/account deletion links and Play declarations. Live AdMob and billing require separately verified production eligibility, consent, Play setup and server-side settlement; retain account-only billing and no live ads until authorized.
