---
name: android-verify
description: Run the Android app on the emulator and look at it before calling a change done. Covers building and installing the debug APK, opening the changed screen, taking screenshots in light, dark, large text, and offline, and reading logcat for crashes. Use after any change to a screen or flow, and when asked to run, check, or screenshot the app.
---

# Android verify

Tests prove the logic. This proves the screen. A change to a screen is not done
until you have looked at it running, and the report shows what you saw.

## 1. Device

```bash
adb devices                      # one "device" line, or start one:
emulator -list-avds
emulator -avd <name> -no-snapshot-save &   # run in the background
adb wait-for-device
```

No emulator and none can start (no SDK, no AVD): say so in the report. Don't
mark the change verified.

## 2. Backend

The `dev` flavor calls `http://10.0.2.2:<port>`, the host's localhost seen
from the emulator. The port is the API's; the project's CLAUDE.md names it. Check the API is listening before blaming the app (the emulator
has no `curl`, and the pack denies it on the host anyway):

```bash
lsof -nP -iTCP:<port> -sTCP:LISTEN  # nothing printed: start the API first
```

## 3. Build, install, launch

```bash
./gradlew :app:installDevDebug          # or installDebug when there are no flavors
adb logcat -c                           # clear, so the log below is this run only
adb shell am start -n <applicationId>/.MainActivity
```

If the REA MCP server is connected, its adb tools do the same and return the
screenshot inline: `install_adb_package`, `start_adb_app`, `capture_adb_screen`,
`read_adb_logcat`. Prefer them; the image lands in the conversation where you
can look at it.

## 4. Look, in four conditions

Navigate to the changed screen, then capture each:

| Condition | How |
|---|---|
| Light | default |
| Dark | `adb shell cmd uimode night yes` (back: `no`) |
| Large text | `adb shell settings put system font_scale 2.0` (back: `1.0`) |
| Offline | `adb shell svc wifi disable && adb shell svc data disable`, kill and reopen the app (back: `enable`) |

```bash
adb exec-out screencap -p > /tmp/<screen>-<condition>.png
```

Open each screenshot and check: nothing clipped or overlapping, text readable,
the right state shown (offline shows cached data or an offline message, never a
spinner forever), no raw server error text. Put the conditions back afterwards.

## 5. Logs

```bash
adb logcat -d -v brief '*:E' | grep -iE '<applicationId>|AndroidRuntime|FATAL' | tail -40
```

Any `FATAL EXCEPTION` or `AndroidRuntime` error is a failure, even if the
screen looked fine.

## Report

```
Verified on: Pixel 8 API 36 emulator, dev flavor, API at 10.0.2.2:<port>
Screen: Car details (feature/cars)
Light ✓  Dark ✓  200% text ✓ (title wraps, fine)  Offline ✓ (cached car, "updated 2h ago")
Logcat: no errors
Screenshots: /tmp/car-details-*.png
```

Anything you could not check, say which and why.
