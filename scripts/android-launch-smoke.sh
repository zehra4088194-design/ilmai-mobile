#!/usr/bin/env bash
set -Eeuo pipefail
pkg=online.ilmai.app
out=artifacts/android-smoke
mkdir -p "$out"
apk=android/app/build/outputs/apk/release/app-release.apk
capture() {
  adb logcat -b crash -d > "$out/crash.log" || true
  adb logcat -d -s AndroidRuntime ReactNativeJS ExpoModulesCore > "$out/runtime.log" || true
  adb exec-out screencap -p > "$out/last-screen.png" || true
  adb shell dumpsys activity activities > "$out/activities.txt" || true
  cat "$out/crash.log" "$out/runtime.log" || true
}
trap capture EXIT
adb install -r "$apk"
adb logcat -c
for run in 1 2; do
  adb shell am force-stop "$pkg"
  adb shell am start -W -n "$pkg/.MainActivity"
  ready=0
  for attempt in $(seq 1 18); do
    sleep 3
    if adb shell uiautomator dump /sdcard/ilmai-window.xml >/dev/null 2>&1; then
      adb pull /sdcard/ilmai-window.xml "$out/window-$run.xml" >/dev/null
      if grep -q 'Welcome back' "$out/window-$run.xml" && grep -q 'Continue with Google' "$out/window-$run.xml"; then
        ready=1
        break
      fi
    fi
  done
  test "$ready" = 1 || { echo "Login screen not reached on launch $run"; exit 1; }
  sleep 8
  adb shell pidof "$pkg" | grep -E '[0-9]+'
  adb shell dumpsys activity activities | grep -E "(mResumedActivity|topResumedActivity).*online[.]ilmai[.]app"
  adb exec-out screencap -p > "$out/launch-$run.png"
done
wait_for() {
  local expected="$1" target="$2"
  for attempt in $(seq 1 15); do
    sleep 2
    if adb shell uiautomator dump /sdcard/ilmai-window.xml >/dev/null 2>&1; then
      adb pull /sdcard/ilmai-window.xml "$out/$target.xml" >/dev/null
      if grep -Fq "$expected" "$out/$target.xml"; then return 0; fi
    fi
  done
  echo "Expected $expected on $target"
  return 1
}
# Navigate using the same scheme as confirmation and recovery links.
adb shell am start -W -a android.intent.action.VIEW -d ilmai://sign-up -p "$pkg"
wait_for 'Create your account' signup
adb exec-out screencap -p > "$out/signup.png"
adb shell am start -W -a android.intent.action.VIEW -d ilmai://forgot-password -p "$pkg"
wait_for 'Reset password' forgot
adb exec-out screencap -p > "$out/forgot-password.png"
# A malformed callback must show a safe failure, not crash or create a session.
adb shell am start -W -a android.intent.action.VIEW -d ilmai://auth/callback -p "$pkg"
wait_for 'Confirmation failed' invalid-callback
adb shell am start -W -a android.intent.action.VIEW -d ilmai://sign-in -p "$pkg"
wait_for 'Welcome back' final-login
adb shell pidof "$pkg" | grep -E '[0-9]+'
echo "Release APK verified: two launches, signup, password recovery and invalid callback."
