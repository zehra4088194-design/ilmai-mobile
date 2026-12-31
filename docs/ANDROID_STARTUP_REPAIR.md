# Online Android startup repair (review only)

## Verified fault in the already released binary

The owner-reported app closes immediately. Google Play Android vitals for package
`online.ilmai.app` reports versionCode **4** / versionName **1.0.0**, with two affected
users, nine crash events, and examples on Android 10 and Android 16. The startup
stack is `ActivityThread.installProvider → androidx.startup.InitializationProvider
→ androidx.work.WorkManagerInitializer → Room.getGeneratedImplementation` with
`Failed to create an instance of androidx.work.impl.WorkDatabase`. It fails natively
before any Expo Router, React Native JavaScript, login, or API request.

The owner-supplied version 4 EAS AAB (Expo build
`66f32f25-aea8-4791-aac6-56d02a2fc2ed`, reported source commit
`1b32eddf95986e4508bd2870713b10082a67cb06`) was inspected directly. SHA-256:
`a7afea390a4dd4813972657d3975ee644fb9798c7f5a24d92d23d3ad6373d310`.
Its native R8 map and base DEX contain
`androidx.work.impl.WorkDatabase_Impl` but no direct methods at all: the public
zero-argument constructor needed for Room's reflective instantiation is absent.
This matches the observed startup stack. The older unrelated crash cluster on
versionCode 2 is not evidence about version 4.

## Direct confirmation against the currently active version 8

Play release readback shows versionCode **8** (versionName 1.0.0) uploaded
28 December 2026 and available on closed testing Alpha. Version 4 is inactive.
Version 8's App Bundle Explorer reports R8 full mode and 80% optimization,
shrinking, and obfuscation, with 16 KB page-size support.

The original **version 8** AAB was downloaded read-only from the Play Console
for this diagnosis (no new upload or release action). SHA-256:
`faa2d0ba962f546e8635fccf5fdc388290559135e3211241e722b534fb640375`.
The gate again rejects the exact binary: no public no-argument constructor.
The native DEX files and R8 mapping are byte-for-byte identical to v4:

- base/dex/classes.dex: `0c776cf275eb2a57634fd133bed85ab49ecd3597429172991398519e589d2a84`
- base/dex/classes2.dex: `6621f4ede05361a828f84dff08f4b93d328c812aad376bb422568a0d4625b5ca`
- R8 mapping: `80b303e103bde16bffee9b58ad6b5bdc304bddd6b17e05e42b7dd5c7d84b72e9`

Its JavaScript bundle differs, confirming why a JavaScript-only update from
version 4 to version 8 did not repair the native initialization defect. The
same missing-constructor problem is present in the active binary even though
Play crash telemetry is still showing version 4 occurrences. Both old
bundles have 27 arm64-v8a and 27 x86_64 ELF libraries passing 16 KB LOAD
alignment. The current highest uploaded version is 8; the next build must
use versionCode **9 or higher**, subject to a fresh all-track readback before
the final build. The existing original signing credential is still required.

The current main source at `30e70cd26c99539ac8cc4d49c8ef9df8ce0d0a28` uses Expo
58.1.0. Its installed Expo native template explicitly sets
`android.enableMinifyInReleaseBuilds=true` and the application had no override.

## Scoped repair

`plugins/withAndroidStartupSafety.js` is applied during native prebuild and
sets both release minification and resource shrinking to false. The actual
generated release Gradle block uses literal false values, so an accidental
Gradle property override cannot silently reactivate the offending shrinker.
The plugin rejects an unreviewed template change instead of guessing.

Targeted ProGuard keep rules also preserve the WorkDatabase classes and public
Room constructors if future work deliberately reintroduces optimization after
testing. The WorkManager initializer is not removed, WorkManager is not
disabled, and no other application feature or dependency is changed.
The application ID, EAS project, versionCode preflight, RevenueCat keys,
server API, and existing signing credential procedure remain unchanged.

The binary release gate in `scripts/verify-android-startup.cjs` inspects the
AAB's real base DEX class definitions and requires one concrete public
WorkDatabase_Impl with an executable public no-arg constructor. It blocks
the exact old version 4 AAB, passes a real D8-compiled constructor fixture,
and refuses missing/hidden/truncated/invalid structures. Both the existing
CI release bundle step (explicitly unsigned, no release credentials) and Windows `scripts/Verify-Aab.ps1` now run it.
No signing key is shipped or generated. The CI-only preparation removes the template debug signer solely from the generated release build; the existing CI debug APK still uses its disposable test key, and the review bundle is checked for absence of JAR signature entries.

## Review status

- Offline release guard tests: 13/13 (including cold-start evidence parser fixtures).
- Mobile Jest tests: 125/125; TypeScript, ESLint, and Android Hermes export passed.
- Actual native Expo prebuild passed; generated Gradle properties and release
  block show both optimizers disabled. Keep rules are present.
- Both actual version 4 and active version 8 AABs rejected by the new DEX guard; real D8 positive fixture passed.
- Both existing AABs have 16 KB ELF LOAD segment alignment for all 27 arm64-v8a and
  27 x86_64 libraries. This does not prove the layout of a newly built AAB.
- Full native release compilation and a real phone/emulator cold start are
  separate release verification steps, not proven by the JS and prebuild
  results alone. The local environment lacks hardware virtualization and
  Java wrapper dependency downloads failed with network-unreachable, and the
  checksum-verified local Gradle 9.4.1 daemon then disappeared without completing
  the compile. No new signed release was created.

The source is a local review copy, not an uploaded/released build. Do not run a
new signed production build repeatedly. First finish native release validation,
including the constructor scanner, package ID, AAB signature certificate match
to the original Play upload key, strictly increasing versionCode, bundletool
validation and 16 KB native compatibility. Verify cold launch on Android 10 and
16 and licensed internal-track login/chat/device billing before publication.
Do not replace the upload key, register another app, or upload automatically.

## Optional CI-only actual cold-start gate (review pending)

After compiling and verifying the unsigned release, the existing hosted Linux
job can run scripts/ci-android-cold-start.sh. It installs only the disposable
API 36 x86_64 emulator, uses Google's official bundletool 1.18.3 with the
release asset SHA-256 pin, validates package and unchanged AAB bytes, creates a
test APK using only the byte-pinned public Expo debug keystore, verifies
AAB 16 KB packaging and APK zip alignment, checks two cold
launches for a live foreground MainActivity and the actual native sign-in UI,
and fails if the app has a crash-buffer entry. Its 20 minute step timeout,
KVM, memory and disk checks fail explicitly if infrastructure cannot run it.
No credentials, sign-ins, paid jobs, Play operations, or additional artifact
uploads are invoked. The unsigned AAB remains unchanged; the disposable test
APK and AVD are removed. This gate is not yet executed remotely; API 29 and
physical-device/role workflows remain separate validation.
