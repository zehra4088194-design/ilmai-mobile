# Shared backend migration (Android)
The native client uses the same Supabase Auth project as ilmai.study and ilmai.online: `bvbipddsowwivuynuuuu`. Its authenticated AI API remains `https://ilmai.online`. The public publishable key is intentionally client-visible. Never bundle a service-role or secret API key. No new database or wallet was created.

## Release checks
- Supabase Authentication URL Configuration: allow `ilmai://auth/callback` and `ilmai://auth/reset-password` without removing the existing website URLs. Google OAuth must be enabled in the shared project, with the shared project's Supabase callback configured at Google.
- Rebuild Android after updating defaults or EAS profiles. A previous installation using the old project needs a fresh sign-in; do not transfer old access/refresh tokens between projects. Check local .env and EAS environment overrides for the retired project.
- Verify the same existing user's email/Google login and server-returned account ID on mobile and the web. Confirm /api/me and /api/usage show the shared wallet, and that a generation on one client changes the balance on the other.
- Central billing read endpoints and UI migration still need to be completed: old /api/billing/* routes on ilmai.online are retired. No production purchase, entitlement grant, or webhook is enabled by this change.
- AdMob stays test-only on development/preview and disabled in production until release checks pass.
