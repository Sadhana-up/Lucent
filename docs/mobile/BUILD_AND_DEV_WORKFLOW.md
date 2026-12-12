# Mobile app — build & development workflow

The native app lives in `E:\Lucent\mobile` (Expo SDK 58, Expo Router, New Architecture, Skia splash). The Next.js app at the repo root is a separate project and is untouched by this workflow.

## Two different things: dev client vs release build

| | Dev client | Release APK |
|---|---|---|
| What it is | Debug build with expo-dev-client | Standalone production build |
| JS source | Served by Metro from `E:\Lucent\mobile` | Bundled inside the APK |
| Change → see it | `r` in Metro (seconds) | Rebuild APK (~16 min cold) |
| DebugOverlay / scrubber | Yes (`__DEV__`) | No |
| Use it for | Iterating on the splash/UI | Final check of real behaviour and speed |

Install whichever you need with:

```powershell
adb install -r E:\Lucent\mobile\app-debug.apk      # dev client (120 MB)
adb install -r E:\Lucent\mobile\lucent-release.apk # release (44 MB)
```

`-r` replaces the other one — both use the same application ID and the same debug signing key. Keep copies of both APKs if you want to switch back and forth.

## Daily loop (dev client)

```powershell
cd E:\Lucent\mobile
npx expo start --dev-client
```

Press `a` to install/launch on the connected phone. Phone must be authorized for `adb` (`adb devices`) and on the same Wi‑Fi; use `--tunnel` if it isn't. While Metro is running:

- `r` — reload JS instantly.
- Shake → Reload — same thing on device.
- The debug overlay shows `t=<x>s · MOTION|STATIC` and Replay/Scrub/Exit.

No APK rebuild is needed for any JS/TS change.

## Connecting the app to the Next.js backend over USB

The Expo client reads `EXPO_PUBLIC_API_URL` from `mobile/.env` (git-ignored). For USB development it must be:

```
EXPO_PUBLIC_API_URL=http://localhost:3000
```

A phone's `localhost` is the phone itself, not this laptop. Forward both ports over USB every time the cable is reconnected:

```powershell
adb reverse tcp:3000 tcp:3000
adb reverse tcp:8081 tcp:8081
adb reverse --list   # should list both entries
```

- `8081` — Metro, started with `npx expo start --dev-client --localhost`.
- `3000` — the Next.js dev server, started in the repo root with `npm run dev -- -H 0.0.0.0`.

This also makes Google's OAuth callback (`http://localhost:3000/api/auth/callback/google`) reachable from the phone's browser. Keep the root `.env` in sync:

```
BETTER_AUTH_URL="http://localhost:3000"
TRUSTED_ORIGINS="http://localhost:3000"
```

and register that exact callback URL in Google Cloud. For a production release, replace `EXPO_PUBLIC_API_URL` and `BETTER_AUTH_URL` with the public HTTPS domain; release builds have no Metro connection and do not need the USB tunnels.

## Why builds happen in WSL, not Windows or the cloud

| Attempt | Result |
|---|---|
| `npx expo run:android` on Windows | Deterministic clang crash in Skia's `ViewProperty.cpp` — Windows toolchain problem, not app code |
| EAS free build | "Gradle build daemon disappeared" — free worker OOM |
| GitHub Actions free runner | Cancelled at ~14 min, twice |

WSL2 Ubuntu builds successfully because it uses the Linux NDK toolchain that React Native/Expo actually test against.

## One-time WSL setup

The WSL project is a **copy** at `~/lucent-mobile`, not a symlink:

```bash
# from Windows PowerShell
wsl -e bash -lc "cd /mnt/e/Lucent/mobile && tar --exclude=node_modules --exclude=android --exclude=.expo -cf - src app.json package.json plugins babel.config.js | (cd ~/lucent-mobile && tar -xf -)"
```

Requirements inside WSL:

- `ANDROID_HOME=/home/paurakh/Android/Sdk`
- `JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64`
- Android SDK platform 36/37, build tools 37, NDK 27.1.12297006

Memory settings already committed to the project:

- `app.json` → `expo-build-properties` → `buildArchs: ["arm64-v8a"]` (compile Skia/Hermes once instead of four times)
- `plugins/withLowMemoryGradle.js` → `org.gradle.workers.max=2`, `org.gradle.parallel=false`, `-Xmx2048m`

## Disk usage on C: (important)

The WSL project is a **copy inside WSL's own filesystem**, not on E:. Inside WSL, `/` is an ext4 volume backed by a Windows virtual disk:

```
C:\Users\V16\AppData\Local\wsl\{e79a2098-3cd4-469c-bb38-82ee3f77bbcf}\ext4.vhdx
```

`E:\Lucent\mobile` is mounted as `/mnt/e/Lucent/mobile` — that is the real E: drive, where you edit source and where the APKs are saved. It does **not** grow C:.

The first builds created the WSL copy and its caches from scratch, which grew the VHDX on C: by roughly **15–17 GB**:

| WSL folder (inside the VHDX on C:) | Size |
|---|---|
| `~/lucent-mobile/node_modules` (npm install) | ~6 GB |
| `~/.gradle` (Gradle caches) | ~5.4 GB |
| `~/Android` (SDK, NDK, build-tools) | ~2.5 GB |
| `~/lucent-mobile/android` (native build output) | ~1.1 GB |
| `~/.npm` cache | ~0.4 GB |

The VHDX is ~26 GB total (Ubuntu base ~9 GB + the above). C: free space dropped from ~36–38 GB to ~19–21 GB.

**WSL virtual disks do not shrink when files are deleted inside them.** Deleting the WSL caches frees space for future builds but does not return space to C:. To actually reclaim it:

1. `wsl --shutdown` (PowerShell, closes all WSL distros)
2. In an **Administrator** PowerShell, compact the VHDX:
   ```
   diskpart
   select vdisk file="C:\Users\V16\AppData\Local\wsl\{e79a2098-3cd4-469c-bb38-82ee3f77bbcf}\ext4.vhdx"
   attach vdisk readonly
   compact vdisk
   detach vdisk
   exit
   ```
3. `wsl` to start Ubuntu again.

Never compact while WSL is running — it can corrupt the distro. A more permanent alternative is exporting the distro and re-importing it onto E: (156 GB free), which frees ~26 GB on C:.

## Building the release APK

Run this **in the foreground** with a long timeout (>20 min). Background shells have been observed being killed mid native-compile, which corrupts Gradle/ninja caches and produces a silent exit code 1 with no Gradle error:

```bash
wsl -e bash -lc "export ANDROID_HOME=/home/paurakh/Android/Sdk; export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64; export CMAKE_BUILD_PARALLEL_LEVEL=1; cd ~/lucent-mobile/android && ./gradlew assembleRelease --no-daemon --max-workers=1 -PreactNativeArchitectures=arm64-v8a 2>&1 | tee ~/release-build.log; rc=\${PIPESTATUS[0]}; echo GRADLE_EXIT=\$rc; if [ \$rc -eq 0 ]; then cp app/build/outputs/apk/release/app-release.apk /mnt/e/Lucent/mobile/lucent-release.apk; fi"
```

A cold build took **16 minutes** (854 tasks) with native parallelism capped at 1. Native outputs are cached, so later source-only changes are much faster — the native tasks show `UP-TO-DATE` and only the JS bundle is regenerated. Changes to `app.json` plugins, `package.json` deps or Gradle files trigger the full native rebuild again.

Output: `E:\Lucent\mobile\lucent-release.apk`

## Installing on the phone

```powershell
adb install -r E:\Lucent\mobile\lucent-release.apk
```

If `adb` isn't on the Windows PATH, use Android SDK `platform-tools\adb.exe`. From WSL the phone needs a fresh USB authorization:

```bash
export PATH=$ANDROID_HOME/platform-tools:$PATH
adb install -r /mnt/e/Lucent/mobile/lucent-release.apk
```

## Gotchas

- **Metro uses the Windows source** (`E:\Lucent\mobile`, on E:). The WSL copy lives inside the VHDX on **C:** and only matters for native builds — re-sync it before every release build or you'll ship stale JS.
- **`adb reverse` resets** when the cable is unplugged, adb is restarted, or the phone reboots. Re-run both `adb reverse` commands before debugging again.
- **C: disk space** — see the disk usage section above; the WSL build copy added ~15–17 GB to C: and requires VHDX compaction to reclaim.
- **arm64 only.** The APK won't install on x86 emulators.
- **Debug signing.** Fine for a personal device, not for Play Store. Production needs a real upload keystore.
- **Release has no debug overlay.** Judge the splash by watching a cold start.
- **Reduce motion.** If Android "Remove animations" (or animation scale 0) is on, the splash shows the static final composition. It's resolved before mount in `src/app/_layout.tsx`, so there's no flash.

## If a build dies silently

Symptom: exit code 1, log ends mid-task with no `FAILURE:` block, sometimes `executionHistory.bin is corrupt` or `ninja: warning: bad deps log signature`. The process was killed, not the build failing. Steps:

1. Re-run in the foreground with a long timeout (do not use background).
2. Keep `CMAKE_BUILD_PARALLEL_LEVEL=1 --max-workers=1`.
3. The corrupt cache files are discarded automatically on the next run.
