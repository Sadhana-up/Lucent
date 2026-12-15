# Mobile Production Audit (Expo / React Native)

**Date:** 2026-12-14
**App:** `mobile/` — Expo SDK `~58.1.3`, React Native `0.88.2`, React `19.3.0`, TypeScript `~6.0.3`
**Verification:** `npx tsc --noEmit` in `mobile/` **PASSES**. No EAS build, prebuild, emulator or device was available in this environment, so build and runtime behaviour below is marked UNVERIFIED where it was not inspected statically.

---

## 1. Expo configuration review

`mobile/app.json`:

- `name: "Lucent"`, `slug: "lucent"`, `scheme: "lucent"`, `orientation: "default"`.
- iOS `bundleIdentifier: com.lucentnepal.app`, `supportsTablet: true`.
- Android `package: com.lucentnepal.app`, adaptive icon assets present.
- Icons/splash assets all exist under `mobile/assets/` (icon, adaptive foreground/background/monochrome, splash logo, favicon).
- Plugins include **`expo-dev-client`**, `expo-build-properties`, `expo-location`, `expo-secure-store`, `expo-web-browser`, `expo-image-picker`, `expo-splash-screen`, `expo-status-bar`, `expo-router`, and a local `plugins/withLowMemoryGradle.js`.
- `expo-build-properties` sets `android.buildArchs: ["arm64-v8a"]` and **`usesCleartextTraffic: true`**.
- No `runtimeVersion`, no `updates` config, no associated domains / Android App Links, no privacy manifest configuration.

## 2. Launch blockers

### MOB-01 [P0] Production build has no API URL
- **Files:** `mobile/eas.json:1-16`, `mobile/src/lib/auth-client.ts:8-16`, `mobile/.env.example:1-5`
- **Evidence:** the `production` profile is `{}` with no `env`. `resolveBaseURL()` then uses `Constants.expoConfig?.hostUri` or `http://10.0.2.2:3000` / `http://localhost:3000`.
- **Impact:** a release APK/IPA cannot reach the backend: sign-in, catalog, cart and orders all fail on a real device.
- **Fix:** set `EXPO_PUBLIC_API_URL=https://lucentnepal.com` (or the real API origin) in the EAS production profile/environment, and make the resolver **throw or show a configuration error** instead of silently falling back to localhost in release builds.
- **Verify:** `eas build --profile production`, install, confirm the app talks to the HTTPS origin (network inspector / server logs).

### MOB-02 [P1] `expo-dev-client` ships in the production configuration
- **File:** `mobile/app.json:30`, `mobile/package.json:17`
- **Impact:** a developer menu / dev-only surface is present in the release binary; Apple commonly rejects dev-only functionality, and it widens the attack surface.
- **Fix:** remove the plugin/dependency from the release build (keep it in the `development` profile only; use `expo-dev-client` only when `developmentClient` is true).

### MOB-03 [P1] Cleartext HTTP allowed in the Android release
- **File:** `mobile/app.json:43-48`
- **Impact:** permits plaintext traffic and downgrade to HTTP for auth cookies and personal data; also masks MOB-01 (the app "works" against a local HTTP server but not in production).
- **Fix:** set `usesCleartextTraffic: false` for production; use HTTPS only (iOS ATS already blocks HTTP).

### MOB-04 [P1] No store-submission metadata or signing in EAS config
- **File:** `mobile/eas.json:13-15`
- **Evidence:** `submit.production` is empty; no `appVersionSource`, `autoIncrement`, service-account or Apple credentials.
- **Fix:** configure `eas submit` credentials and versioning before release.

### MOB-05 [P1] iOS third-party login parity
- See `SECURITY_AUDIT.md` SEC-02 (Guideline 4.8).

### MOB-06 [P1] Referenced admin screen does not exist
- **File:** `mobile/src/app/(app)/_layout.tsx:64`
- **Evidence:** `<Stack.Screen name="admin/index" ... />` but `mobile/src/app/(app)/admin/` contains no files.
- **Impact:** Expo Router warns/errors about an unknown route; admins have no mobile admin surface while the web does.
- **Fix:** remove the registration, or add the screen (feature gap, see `FEATURE_AUDIT.md`).

## 3. Android / iOS differences

| Area | Android | iOS |
|---|---|---|
| Cleartext | Allowed by config (should be disabled) | Blocked by ATS — HTTP backend URL would fail |
| Login | Google + email | Google + email; Apple requires an equivalent option |
| Location | `expo-location`, when-in-use | Same, Info.plist string supplied by plugin |
| Photos/camera | Photo picker/camera | PHPicker/camera, strings supplied by plugin |
| Build host | Local/CI Gradle debug APK workflow exists | Requires macOS or EAS cloud; never built here (UNVERIFIED) |
| Architecture | Only `arm64-v8a` built | n/a |

## 4. Native dependencies

- Skia (`@shopify/react-native-skia`), reanimated 4.7.1 + worklets, gesture-handler, safe-area-context, svg, webview, expo modules.
- These are dev-build modules: the app cannot run in Expo Go. That is expected, but means every device test needs a dev/production build.
- `expo.dev` config mismatch was not checked (`npx expo-doctor` not run) → UNVERIFIED.

## 5. Lifecycle and navigation

- Root layout loads fonts, keeps the native splash until ready, plays a custom splash once per cold start, and wraps the app in gesture/safe-area/cart providers (`mobile/src/app/_layout.tsx`).
- `(app)` layout enforces: signed-in session, banned-user sign-out, onboarding for customers (`mobile/src/app/(app)/_layout.tsx:13-38`).
- Session storage uses `expo-secure-store` through the Better Auth Expo client (`mobile/src/lib/auth-client.ts:20-39`) — correct for tokens.
- Android hardware back, deep-link handling, background/foreground restoration and keyboard behaviour were not exercised → UNVERIFIED.
- Network error handling in `mobile/src/lib/api.ts` returns structured `{data,error,status}` and callers generally surface errors; chat streaming handles SSE errors.

## 6. Device compatibility

- `buildArchs: ["arm64-v8a"]` excludes 32-bit Android devices and x86_64 emulators. Acceptable for modern phones, but it means the debug APK from CI will not install on an x86 emulator.
- `supportsTablet: true` on iOS without tablet-specific layout verification (safe-area and max-width handling only sampled).
- Safe areas are used in the sampled screens; overflow on large font sizes was not tested → UNVERIFIED.

## 7. Permissions

Declared/used: location (when in use), camera, photo library. Microphone is explicitly disabled. No background location, contacts, or notifications permissions.
- Android release must declare these in Play Console (Data safety + permission declarations) and must justify camera/location use.
- Denial paths: sampled cart/location code handles failed permission requests by showing an error, but this was not exhaustively checked → UNVERIFIED.

## 8. Missing mobile capabilities

- Push notifications (no `expo-notifications` dependency) — not required for MVP.
- Mobile admin panel (web only) — registered route is broken.
- No mobile test suite at all (no unit, component or E2E tests).
- No `expo-updates`/OTA (acceptable; requires store builds per release).

## 9. Verdict for mobile

**Not releasable.** MOB-01 alone makes the production binary non-functional; MOB-02/03 are security/store risks; MOB-05 is an Apple rejection. The UI itself is substantial and typechecks.
