#!/usr/bin/env bash
# GitHub-hosted review only: run the exact unsigned release AAB on an isolated
# API 36 x86_64 emulator. The test APK is signed only with the generated Expo
# public debug keystore and never retained, uploaded or used to update Play.
set -Eeuo pipefail

fail() { printf 'ANDROID COLD START BLOCKED: %s\n' "$*" >&2; exit 1; }
[[ "${GITHUB_ACTIONS:-}" == true && "${CI:-}" == true ]] || fail 'CI-only script; never run on a user PC or production signing computer.'
[[ -n "${RUNNER_TEMP:-}" && -d "$RUNNER_TEMP" && -n "${ANDROID_HOME:-}" && -d "$ANDROID_HOME" ]] || fail 'Hosted runner SDK/temp unavailable.'
[[ "$(uname -m)" == x86_64 ]] || fail 'API 36 smoke requires an x86_64 Linux runner.'
[[ -c /dev/kvm ]] || fail 'Hosted runner lacks hardware virtualization (/dev/kvm).'
if [[ ! -r /dev/kvm || ! -w /dev/kvm ]]; then
  # Restrict the change to the current ephemeral runner identity. No broad
  # permission change or persistent udev rule, and no software emulation fallbacks.
  command -v setfacl >/dev/null && sudo setfacl -m "u:$(id -un):rw" /dev/kvm || fail 'Runner cannot access /dev/kvm.'
fi
[[ -r /dev/kvm && -w /dev/kvm ]] || fail 'Runner cannot access /dev/kvm.'
# Size checks before downloads, in KiB. Never silently skip if runner space is low.
(( $(df -Pk "$ANDROID_HOME" | awk 'END {print $4}') >= 5242880 )) || fail 'Android SDK disk has under 5 GiB available.'
(( $(df -Pk "$RUNNER_TEMP" | awk 'END {print $4}') >= 3145728 )) || fail 'Runner temp disk has under 3 GiB available.'
(( $(awk '/^MemAvailable:/ {print $2; exit}' /proc/meminfo) >= 2621440 )) || fail 'Runner has under 2.5 GiB memory available.'
for command in curl sha256sum jar java unzip timeout node; do command -v "$command" >/dev/null || fail "Missing $command."; done

aab="$PWD/android/app/build/outputs/bundle/release/app-release.aab"
debug_key="$PWD/android/app/debug.keystore"
[[ -s "$aab" && -f "$debug_key" ]] || fail 'Exact unsigned release bundle or generated CI-only debug keystore missing.'
# Exact byte match to the Expo SDK 58.1.0 public template debug keystore.
# Never use a different local keystore, even if its default password happens to work.
printf '%s  %s\n' 221e0a3106aa4c3ccc154e0a418b55020b3f9ea6e84f92e8749cd9e2f39f5e58 "$debug_key" | sha256sum -c - || fail 'Not the verified public Expo CI debug keystore.'
node scripts/verify-android-startup.cjs "$aab"
tmp="$(mktemp -d "$RUNNER_TEMP/ilmai-cold-start.XXXXXXXX")"
serial=emulator-5580
emulator_pid=
adb="$ANDROID_HOME/platform-tools/adb"
cleanup() {
  if [[ -n "$emulator_pid" ]]; then
    timeout 15 "$adb" -s "$serial" emu kill >/dev/null 2>&1 || kill "$emulator_pid" 2>/dev/null || true
    for _ in {1..8}; do kill -0 "$emulator_pid" 2>/dev/null || break; sleep 1; done
    if kill -0 "$emulator_pid" 2>/dev/null; then kill -KILL "$emulator_pid" 2>/dev/null || true; fi
    wait "$emulator_pid" 2>/dev/null || true
  fi
  rm -rf -- "$tmp"
}
trap cleanup EXIT
jar tf "$aab" > "$tmp/aab-entries.txt"
if grep -Eiq '^META-INF/([^/]+\.(SF|RSA|DSA|EC)|SIG-[^/]+)$' "$tmp/aab-entries.txt"; then fail 'Expected unsigned review AAB, not a production signed bundle.'; fi
sha256sum "$aab" > "$tmp/aab.sha256"

bundletool="$tmp/bundletool-all-1.18.3.jar"
curl --fail --silent --show-error --location --retry 2 --connect-timeout 15 --max-time 120 \
  https://github.com/google/bundletool/releases/download/1.18.3/bundletool-all-1.18.3.jar -o "$bundletool"
printf '%s  %s\n' a099cfa1543f55593bc2ed16a70a7c67fe54b1747bb7301f37fdfd6d91028e29 "$bundletool" | sha256sum -c -
timeout 90 java -jar "$bundletool" validate --bundle="$aab" > "$tmp/bundle-validation.txt"
timeout 30 java -jar "$bundletool" dump config --bundle="$aab" > "$tmp/bundle-config.txt"
grep -Fq 'PAGE_ALIGNMENT_16K' "$tmp/bundle-config.txt" || fail 'AAB packaging does not declare 16 KB page alignment.'
[[ "$(java -jar "$bundletool" dump manifest --bundle="$aab" --xpath=/manifest/@package)" == online.ilmai.app ]] || fail 'Wrong app bundle package.'
# Test APK only. These are the public Expo template debug keystore settings,
# not an account password, Play upload key, RevenueCat credential or EAS key.
timeout 180 java -jar "$bundletool" build-apks --bundle="$aab" --output="$tmp/review.apks" --mode=universal \
  --ks="$debug_key" --ks-pass=pass:android --ks-key-alias=androiddebugkey --key-pass=pass:android
unzip -p "$tmp/review.apks" universal.apk > "$tmp/review.apk"
[[ -s "$tmp/review.apk" ]] || fail 'No local test APK was produced.'
zipalign="$ANDROID_HOME/build-tools/37.0.0/zipalign"
[[ -x "$zipalign" ]] || fail 'Expected Android SDK 37.0.0 zipalign unavailable.'
"$zipalign" -c -P 16 4 "$tmp/review.apk" > "$tmp/zipalign.txt" || fail 'Generated test APK failed 16 KB zip alignment.'
sha256sum -c "$tmp/aab.sha256"

sdkmanager="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
avdmanager="$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager"
[[ -x "$sdkmanager" && -x "$avdmanager" ]] || fail 'Official Android SDK command-line tools unavailable.'
image='system-images;android-36;google_apis;x86_64'
timeout 480 "$sdkmanager" --install 'emulator' 'platform-tools' "$image" || fail 'SDK emulator/image installation blocked; check runner licenses/network/disk.'
emulator="$ANDROID_HOME/emulator/emulator"
[[ -x "$emulator" && -x "$adb" ]] || fail 'Android adb/emulator not installed.'
"$emulator" -accel-check > "$tmp/accel.txt" 2>&1 || fail 'Emulator hardware acceleration unavailable.'
if grep -Eiq 'not (installed|usable)|unavailable' "$tmp/accel.txt"; then fail 'Emulator cannot use hardware acceleration.'; fi
grep -Eiq 'KVM.*(installed and usable|operational|working)' "$tmp/accel.txt" || fail 'Cannot confirm KVM acceleration.'
"$adb" start-server
"$adb" devices > "$tmp/devices.txt"
! grep -q "^$serial[[:space:]]" "$tmp/devices.txt" || fail 'Dedicated emulator serial is already occupied.'
export ANDROID_AVD_HOME="$tmp/avd"
export ANDROID_USER_HOME="$tmp/android-user"
mkdir -p "$ANDROID_AVD_HOME" "$ANDROID_USER_HOME"
printf 'no\n' | timeout 60 "$avdmanager" create avd --force --name ilmai_ci_api36 --package "$image"
"$emulator" -avd ilmai_ci_api36 -port 5580 -no-window -no-audio -no-boot-anim -no-snapshot -gpu swiftshader -accel on -memory 2048 -cores 2 > "$tmp/emulator.log" 2>&1 &
emulator_pid=$!
timeout 180 "$adb" -s "$serial" wait-for-device || fail 'Emulator did not connect.'
boot_deadline=$((SECONDS+240))
until [[ "$("$adb" -s "$serial" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" == 1 ]]; do
  kill -0 "$emulator_pid" 2>/dev/null || fail 'Emulator stopped before boot completed.'
  (( SECONDS < boot_deadline )) || fail 'Emulator did not finish booting.'
  sleep 3
done
"$adb" -s "$serial" shell input keyevent 82
"$adb" -s "$serial" shell settings put global window_animation_scale 0
"$adb" -s "$serial" shell settings put global transition_animation_scale 0
"$adb" -s "$serial" shell settings put global animator_duration_scale 0
timeout 120 "$adb" -s "$serial" install "$tmp/review.apk" || fail 'Could not install local test APK.'
package=online.ilmai.app
component=online.ilmai.app/.MainActivity

for attempt in 1 2; do
  "$adb" -s "$serial" shell am force-stop "$package"
  "$adb" -s "$serial" logcat -b crash -c
  timeout 45 "$adb" -s "$serial" shell am start -W -a android.intent.action.MAIN -c android.intent.category.LAUNCHER -n "$component" > "$tmp/start.txt"
  grep -q '^Status: ok' "$tmp/start.txt" || fail "Activity start failed (attempt $attempt)."
  launch_deadline=$((SECONDS+60))
  while :; do
    "$adb" -s "$serial" shell pidof "$package" > "$tmp/pid.txt" 2>/dev/null || :
    "$adb" -s "$serial" shell dumpsys activity activities > "$tmp/activity.txt"
    "$adb" -s "$serial" logcat -b crash -d > "$tmp/crashes.txt"
    : > "$tmp/ui.xml"
    "$adb" -s "$serial" shell rm -f /sdcard/ilmai-ci-window.xml
    if timeout 12 "$adb" -s "$serial" shell uiautomator dump /sdcard/ilmai-ci-window.xml >/dev/null 2>&1; then
      "$adb" -s "$serial" exec-out cat /sdcard/ilmai-ci-window.xml > "$tmp/ui.xml"
    fi
    status=0
    node scripts/check-android-cold-start.cjs "$tmp/pid.txt" "$tmp/activity.txt" "$tmp/ui.xml" "$tmp/crashes.txt" > "$tmp/check.txt" || status=$?
    if (( status == 0 )); then break; fi
    if (( status == 2 )); then fail "$(cat "$tmp/check.txt")"; fi
    (( SECONDS < launch_deadline )) || fail "$(cat "$tmp/check.txt") (attempt $attempt)."
    sleep 3
  done
  # Require stable foreground and process after a short dwell, not only a
  # transient frame. No account signs in; no message, purchase, or upload.
  sleep 8
  "$adb" -s "$serial" shell pidof "$package" > "$tmp/pid.txt" 2>/dev/null || :
  "$adb" -s "$serial" shell dumpsys activity activities > "$tmp/activity.txt"
  "$adb" -s "$serial" logcat -b crash -d > "$tmp/crashes.txt"
  "$adb" -s "$serial" shell rm -f /sdcard/ilmai-ci-window.xml
  timeout 12 "$adb" -s "$serial" shell uiautomator dump /sdcard/ilmai-ci-window.xml >/dev/null
  "$adb" -s "$serial" exec-out cat /sdcard/ilmai-ci-window.xml > "$tmp/ui.xml"
  node scripts/check-android-cold-start.cjs "$tmp/pid.txt" "$tmp/activity.txt" "$tmp/ui.xml" "$tmp/crashes.txt"
  printf 'API 36 cold-start attempt %s/2 passed.\n' "$attempt"
done
sha256sum -c "$tmp/aab.sha256"
echo 'Verified two production-shaped Online Android cold starts on disposable API 36 emulator; no production signing or account flow.'
