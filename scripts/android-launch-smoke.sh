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
echo "Release APK reached login and remained active on two launches."
