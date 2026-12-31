# Online Android release from Windows Command Prompt

Use the existing EAS project `ilmais-team/ilmai-ai` and Play app `online.ilmai.app`. Do not initialize a replacement Expo project or create/reset its upload key. EAS production uses remote credentials, remote auto-incremented Android versionCode, and Play billing mode. This process creates the AAB; it never uploads to Google Play.

## Existing E: drive checkout (recommended)

Install Node.js 22 LTS and an existing Expo login. Git is optional if using the repository ZIP. For a Git checkout, in CMD:

```bat
cd /d E:\ilmai-mobile
git status --short
git switch main
git pull --ff-only origin main
npx --yes eas-cli@latest login
build-online-aab-E.bat
```

If the working tree has changes, preserve them before switching/pulling; do not use hard reset. For a ZIP checkout, back up the old folder, extract the latest repository into a clean `E:\\ilmai-mobile` (with `package.json` directly inside), and run `build-online-aab-E.bat` from that folder; the wrapper uses no-VCS mode without initializing Git/Expo. Never copy old local credential or build files into the new checkout. The login command is only needed if not already signed in. Use the existing team account. The wrapper keeps npm and temp on E:, offers optional cache cleanup (choose N unless specifically needed), installs locked dependencies, verifies cloud prerequisites, then runs TypeScript, lint, Jest, and Android export.

Before proceeding, have Play Console → App integrity → **Upload key certificate SHA-256** and the highest versionCode already uploaded in **any** track. From the EAS credentials menu, select Android production and inspect the existing keystore, compare its fingerprint to the Upload key certificate (not the App signing certificate). Exit the menu without changing it. If it is missing or different, stop; use the old approved upload key through the normal Expo credentials process. Never generate a new one.

The wrapper asks for the highest Play versionCode, verifies the remote EAS value, and offers to set the remote floor **in the same session** when absent or behind. Confirm the prompt, enter the actual highest Play code (for example 6; the next production build will be at least 7), and let the wrapper re-read it before it runs release checks. Never reduce a higher remote counter. A malformed response or exhausted versionCode stops safely. Once the production upload certificate and checks pass, the non-interactive production build uses `--freeze-credentials`, so it cannot update signing credentials. No Play upload occurs.

The completed EAS build page has the signed `.aab` download. Save it to E:, then verify it before upload.

## Verify the downloaded AAB

Install JDK 17+ with `java`, `jarsigner`, and `keytool` on PATH. Obtain the official [Android bundletool release JAR](https://github.com/google/bundletool/releases). Use the actual downloaded paths, the original Play Upload key SHA-256 and actual highest uploaded versionCode, not these example values:

```bat
powershell -NoProfile -File scripts\Verify-Aab.ps1 -Aab "E:\ilmAI-Build\online.aab" -UploadSha256 "YOUR_PLAY_UPLOAD_CERT_SHA256" -LatestPlayVersionCode 123 -BundletoolJar "E:\ilmAI-Build\bundletool-all.jar"
```

This checks the bundle's JAR signature, original upload certificate, application package, versionCode and the actual DEX Room WorkDatabase constructor needed for Android startup. See the [version 4 native crash repair](ANDROID_STARTUP_REPAIR.md). Do not upload unless it reports VERIFIED. Review internal-track device testing and Play's current requirements before release.

## Production features and shared backend

- Both native and web consume https://ilmai.study/api/public/plans?audience=online and the shared wallet. Online web must be deployed at commit e4b9957 or later for matching current credits and account entitlements.
- The verified Online Android public SDK key is now set in the `production` EAS profile; there is no separate EAS key variable to add. It belongs to the Online app within the shared `ilm AI` RevenueCat project, not the Study Android app. The EAS worker checks the effective exact key and Google Play billing mode before install; conflicting overrides stop the build. Native checkout still fails closed without the backend's [verified Play configuration](ONLINE_PLAY_BILLING.md). Never set a secret service key in Expo.
- Native Android chat, single/compare, history, folders, projects, library, quizzes, presentations, teacher test studio, website builder, video studio, settings, usage and account screen use the same API. Admin remains web-only. Image generation is intentionally unavailable; backend-hidden or coming-soon tools are not enabled by this release. Payments depend on validated server/store configuration.
- No paid/login/device flow is proven by a successful compile alone. Use licensed internal testing for real Play payments; do not submit a test purchase from an ordinary live account.

## Web/native parity audit against Online web main e4b9957

| Surface | Android behavior / verification boundary |
|---|---|
| Chat & model choice | Native streaming, prompt enhancement, attachments, history, comparison summaries, explicit single/compare opt-in; active backend modes and model tier limits respected. Single/compare selection tested. |
| History & projects | Native conversation/folder management and project/file linking, archive/rename/delete; same authenticated endpoints. |
| Library | Current exact web filter enum, fresh private 5-minute link, explicit delete confirmation. Previous invalid `document` filter repaired. |
| Learning tools | Quiz generation, chat-linked context, attempts, presentations with export, teacher papers and answer keys, website builder. Server-side model/worker credentials remain necessary. |
| Video | Native video studio uses job status and backend model controls; paid tier/server feature gate retained. |
| Settings | Shared profile and appearance, voice read-aloud, verified-email password change, usage, membership/payment history, deletion and legal links. Browser verification can be required for password recovery. |
| Wallet and pricing | Same Study public feed and authenticated shared wallet. Native production does not expose web checkout; verified regional Play purchase options only. |
| Image generator | Deliberately unavailable in Online Android; existing Library images remain accessible. |
| AI workspace, voice input, web search | Admin-controlled hidden/coming-soon surfaces remain off. Native workspace is implemented behind the feature gate; device voice dictation exists, but continuous web-style voice calls and web-search UI are not enabled. |
| Public pages/admin | Public pricing/landing/legal and admin controls remain web surfaces. Native has its own mobile navigation; not a pixel-identical website wrapper. |

CI compilation and feature contract tests do not exercise an authenticated real Android device. Verify sign-in, attachment upload/download, question generation, presentation/PDF exports, video jobs and licensed Play purchase/restore for the supported plan on an internal test build before broad release.
