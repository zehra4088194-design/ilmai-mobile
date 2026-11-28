# Ilm AI — Existing Web App Audit (for the native Android app)

Source audited: `zehra4088194-design/ilmai.online` @ `cf24171` (read-only clone; **not modified**).
Everything below was read from source. Nothing is assumed; items I could not verify are marked **UNVERIFIED**.

## 1. Existing functionality and where it lives

| Capability | Implementation (web repo) |
|---|---|
| Stack | Next.js 15 (App Router, `standalone` Docker on Coolify), React 19, Tailwind 3, Supabase, Zod. |
| Auth | Supabase Auth, **cookie session** via `@supabase/ssr` (`lib/supabase/server.ts`, `middleware.ts`, `lib/auth.ts`). Email+password, Google OAuth, password reset, optional Cloudflare Turnstile (`components/AuthForm.tsx`). |
| Chat | Two-step: store user message, then stream each model: `POST /api/conversations[/:id/messages]` → `POST /api/chat` (one call per model, parallel). |
| Streaming | `/api/chat` returns **plain `text/plain` chunks** (not SSE). Headers `x-ilm-model`, `x-ilm-provider`. Server persists the assistant row in `finalize()` *before* closing the stream. Errors mid-stream are appended as `\n\n⚠️ message`. |
| Auto routing | `model: "auto"`. Candidates = enabled models allowed for the user's plan; Worker routes. Listed first in `GET /api/models` as `Ilm AI Auto` (`provider: "ilmai"`). |
| Thinking | `thinking: "low" \| "medium" \| "high"` body field (omit = auto). |
| Compare | N parallel `/api/chat` calls with `multi: true` (needs `compare_models` feature; `maxParallel` from `/api/models`). Answers are grouped by `messages.meta.turn === userMessageId` (`components/chat/types.ts#groupMessages`). |
| Compare summary | `POST /api/compare/summary {conversationId, userMessageId, answerIds[1..25]}`. |
| Follow-ups | `POST /api/suggest {user, assistant}` → `{suggestions: string[]}` (free utility models, rate-limited, may return `[]`). |
| Edit / regenerate | No dedicated endpoint. Regenerate = call `/api/chat` again for the same `userMessageId`. No message-edit endpoint was found. |
| Attachments | `GET /api/media/upload-url` (limits) → `POST /api/media/upload-url {mime,size,name}` → `{assetId}` → `POST /api/media/:id/upload` (raw bytes, `Content-Type` must equal declared mime, exact `Content-Length`) → `PATCH /api/media/:id` (verify/publish). Then pass `attachmentIds` to conversation/message create. Stored in Backblaze B2 behind signed URLs (`lib/media.ts`, `lib/storage/b2.ts`). |
| History | `GET /api/conversations` (own rows via RLS, max 200, pinned first), `GET/PATCH/DELETE /api/conversations/:id` (PATCH: `title`, `pinned`, `archived`, `folderId`). |
| Folders | `GET/POST /api/chat-folders`, `/api/chat-folders/:id` (max 30; colour enum). |
| Projects | `GET/POST /api/projects`, `/api/projects/:id`, `/api/projects/:id/assets`. |
| Library | `GET /api/library?kind=&q=&projectId=` (signed URLs for media). |
| Plans / wallet | `GET /api/billing/plans`, `/api/billing/subscription`, `/api/billing/payments`; Paddle (USD) and PayPro (PKR) checkout routes; `GET /api/me` returns `credits`. Credits charged server-side per answer from actual provider cost. |
| Feature flags | `GET /api/features` → per-feature `state`: `active \| locked_plan \| coming_soon`. Keys: `text_chat, compare_models, image_generation, video_generation, presentations, teacher_tests, file_upload, web_search, voice_input, quiz, suggestions`. |
| Studios | Image `POST /api/generate/image` (`requestId` uuid, `prompt`, `model?`, `aspectRatio?`…), Video `POST /api/generate/video` (async job, poll `GET /api/generate/video/:id`), Presentations, Test Studio, Website builder. |
| Education page | Hub linking to Presentation Builder + Test Studio only. |
| Modes (Student/Teacher) | `modes` table, injected into system prompt server-side. |

## 2. API endpoints and auth requirements

Every route above uses `handle()` + `requireUserApi()` which calls `getAuth()`. The website continues to use its cookie session; native clients are now supported through a verified `Authorization: Bearer <access_token>` header. Errors are JSON `{error, code?}` with status 400/401/402/403/404/429/503. Notable codes: `unauthenticated`, `banned`, `plan_required` (403), `out_of_credits` (402), `maintenance`, `model_unavailable`.

## 3. Database tables relevant to mobile

`profiles` (plan, credits, preferred_model, language, audience, grade, preferences), `conversations` (title, model, mode, pinned, archived, folder_id), `messages` (role, content, model, attachments, meta.turn, tokens, cost), `chat_folders`, `media_assets`, `projects`, `project_assets`, `feature_flags`, `model_settings`, `billing_plans`, `subscriptions`, `payments`, `plan_credit_buckets`, `usage_events`, `credit_transactions`, `quizzes`, `quiz_attempts`, `test_*`, `video_jobs`. RLS is on; browser can only update a narrow column set of `profiles`.

## 4. Reusable services

Supabase project (Auth + Postgres), the Next.js API (all business rules, credits, plan gating), Cloudflare AI Router (server-side only; **never called from the app**), Backblaze B2 (only via the API's upload proxy and signed URLs), provider logos are served from `public/providers/<provider>-{light,dark}.{svg,png}`; mobile loads these public assets from the configured website origin and falls back to its bundled Ilm AI mark if a logo cannot load.

## 5. What cannot work natively without backend changes

1. **Authentication (backend patch committed; deployment required).** The website API now accepts both the existing cookie session and a native Supabase `Authorization: Bearer <access_token>` header. The token is verified through `supabase.auth.getUser(token)` and forwarded to the SSR Supabase client so requests retain user context. This backward-compatible implementation is committed in `ilmai.online` (`bc31eeb` and `9213958`). It must be deployed before the mobile app is used against production.
2. **Turnstile / Supabase CAPTCHA.** The site key is optional (`NEXT_PUBLIC_TURNSTILE_SITE_KEY`). **UNVERIFIED** whether CAPTCHA protection is enabled in the Supabase Auth dashboard. If it is, native `signInWithPassword/signUp` fail without a `captchaToken`, and Turnstile has no native widget (a WebView is prohibited here). Options: disable CAPTCHA for mobile via a server-side attestation endpoint (Play Integrity) or use a mobile-specific Supabase project setting. Needs an owner decision.
3. **Google OAuth.** Native Google OAuth uses the system browser and the `ilmai://auth/callback` deep link. Add `ilmai://auth/callback` to Supabase Auth > URL Configuration > Redirect URLs before testing OAuth on a built app.
4. **Email confirmation and password-reset emails now request native redirects to `ilmai://auth/callback` and `ilmai://auth/reset-password`. Add both URLs to Supabase Auth > URL Configuration > Redirect URLs so the links return to the installed app.
5. **Payments.** Checkout is Paddle overlay (web JS) / PayPro redirect. Native in-app purchase is **not** implemented and not simulated. Google Play policy may require Play Billing for digital goods — business/legal decision. The app shows plan/credit state read-only and opens the website for purchase.
6. **Message edit** — no endpoint exists. **Voice input**, **web search**, **quiz cards**, **Presentation Builder**, **Test Studio**, **Website builder** — API exists but large UI surface; not built (see README feature table).
7. Streaming: `fetch` streaming in RN requires `expo/fetch` (used). Works with the plain-text stream as-is.

## 6. Security considerations

- Mobile bundle contains only public `EXPO_PUBLIC_*` values: API base URL, Supabase URL + **publishable** key. No service-role key, Cloudflare/OpenRouter/B2 secrets (none are needed client-side).
- Tokens stored with `expo-secure-store` (chunked adapter because sessions exceed SecureStore's per-item guidance).
- Bearer patch trusts the JWT only after `supabase.auth.getUser(token)` (server-side verification), never by decoding locally.
- Recommend: Android App Links, per-IP rate limiting for sign-up (already a known gap in `docs/ARCHITECTURE.md`), certificate pinning is not added (trade-off: Coolify cert rotation).
- CORS is irrelevant to native HTTP clients.

## 7. Branding / design reference captured

Tokens from `globals.css` (HSL): light bg `140 33% 97%`, card white, fg `156 35% 9%`, border `140 24% 87%`, muted-fg `152 10% 38%`; dark bg `0 0% 4%`, card `0 0% 7%`, fg `0 0% 94%`, border `0 0% 17%`; primary default `142 71% 45%`; danger `0 72% 51%`; radii 16/20/28 px; font Plus Jakarta Sans (+ Noto Nastaliq Urdu for RTL). Model picker: Auto pinned first, search, chips (All/Free/Vision), tier badges, lock icon for plan-locked models. Mobile comparison = swipeable columns (web `groupMessages`).
