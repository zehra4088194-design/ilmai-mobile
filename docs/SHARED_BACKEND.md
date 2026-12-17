# Shared backend migration (Android)
The native client uses the same Supabase Auth project as ilmai.study and ilmai.online: `bvbipddsowwivuynuuuu`. Its authenticated AI API remains `https://ilmai.online`. The public publishable key is intentionally client-visible. Never bundle a service-role or secret API key. No new database or wallet was created.

## Release checks
- Supabase Authentication URL Configuration: allow `ilmai://auth/callback` and `ilmai://auth/reset-password` without removing the existing website URLs. Google OAuth must be enabled in the shared project, with the shared project's Supabase callback configured at Google.
- Rebuild Android after updating defaults or EAS profiles. A previous installation using the old project needs a fresh sign-in; do not transfer old access/refresh tokens between projects. Check local .env and EAS environment overrides for the retired project.
- Verify the same existing user's email/Google login and server-returned account ID on mobile and the web. Confirm /api/me and /api/usage show the shared wallet, and that a generation on one client changes the balance on the other.
- Mobile billing reads the central public_plans view and owner-scoped subscriptions and wallet.payments using existing Supabase RLS. Old /api/billing/* routes are not used. No new billing mutation path, production purchase, entitlement grant, or webhook is enabled.
- The account snapshot refreshes every 60 seconds in the foreground (every 5 seconds only while the account is ad-eligible) and after each chat reply, with no overlapping requests. This is polling, not cross-platform push; network latency and outages can delay updates. Verify the same balance on all devices and real sign-in before release.
- AdMob stays test-only on development/preview and disabled in production until release checks pass.
