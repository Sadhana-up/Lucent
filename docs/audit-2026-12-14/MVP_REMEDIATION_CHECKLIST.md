# MVP Remediation Checklist

**Date:** 2026-12-14
**Purpose:** ordered, dependency-aware work plan for a safe MVP launch. Implement one batch at a time and verify each task before marking it done.
**Rule:** a task is only closed when its verification command/step has passed and its evidence is recorded.

Legend: **Priority** P0 (before any public release) · P1 (before store submission) · P2 (strongly recommended for MVP) · P3 (post-launch).
**Platform:** W = web, M = mobile, B = backend, I = infrastructure, S = store/process.

---

## Batch 0 — Establish a trustworthy verification baseline

Do these first: later fixes are unverifiable without them.

### R-01 [P1] Scope ESLint to the actual application and triage hooks errors
- **Platform:** I/W
- **Problem:** `eslint.config.mjs` ignores only `.next`, so `npm run lint` lints `server/.venv` and `mobile` (788 errors, 38,880 warnings). Scoped to `src tests` it still fails with 72 errors / 76 warnings, including `react-hooks/rules-of-hooks`.
- **Why:** lint is currently noise, so real defects (conditional hooks can crash at runtime) are hidden.
- **Files:** `eslint.config.mjs:9-15`; `src/**`; `tests/**`.
- **Current:** ignores `[".next/**","out/**","build/**","next-env.d.ts"]`.
- **Expected:** ignores `server/**`, `mobile/**`, `uploads/**`, generated Prisma output; app code lint errors triaged (fix hooks errors, decide on `no-explicit-any` policy).
- **Fix:** extend `globalIgnores`, then fix `rules-of-hooks` violations first.
- **Dependencies:** none.
- **Verify:** `npx eslint src tests` exits 0 (or the remaining rule is explicitly downgraded in config with a reason).
- **Blocks:** quality gate only, not launch.

### R-02 [P2] Add CI for web/backend checks
- **Platform:** I
- **Problem:** the only workflow builds an Android debug APK; nothing runs typecheck/tests/build on PRs.
- **Why:** regressions reach `main` unverified.
- **Files:** `.github/workflows/android-dev-build.yml` (exists); add `.github/workflows/ci.yml`.
- **Current:** no web/API CI.
- **Expected:** jobs for `npm ci`, `npx tsc --noEmit`, `npm run build`, `npm test`, `npx eslint src tests`; integration tests job with a Postgres service.
- **Fix:** add a workflow; cache npm; upload test logs.
- **Dependencies:** R-01 for lint to be meaningful.
- **Verify:** a failing typecheck/test on a throwaway branch turns the check red.
- **Blocks:** none.

### R-03 [P1] Execute a backup restore drill
- **Platform:** I
- **Problem:** `scripts/restore.sh` has never been exercised against a real backup on staging (`INF-22`).
- **Why:** an unrestored backup is not proof of recoverability; a failed restore during an incident loses the business.
- **Files:** `scripts/backup.sh`, `scripts/restore.sh`.
- **Current:** scripts syntax-checked only.
- **Expected:** create a backup from a seeded staging DB, restore into a clean stack, verify login, catalog images and one order.
- **Fix:** run the drill; record commands and output in this checklist.
- **Dependencies:** a staging host with Docker.
- **Verify:** `CONFIRM_RESTORE=yes ./scripts/restore.sh backups/<stamp>` completes and the three checks pass.
- **Blocks:** launch confidence (not a store gate).

### R-04 [P1] Confirm Android target API 36 and developer-account type
- **Platform:** S/M
- **Problem:** Google requires API 36 since 2026-08-31; the health-services organization-account rule may apply.
- **Why:** both can invalidate the whole submission timeline.
- **Files:** `mobile/app.json`, `mobile/package.json` (Expo SDK 58).
- **Current:** no explicit targetSdk; UNVERIFIED default.
- **Expected:** `targetSdkVersion 36` in the generated Gradle project; confirmed account type.
- **Fix:** `cd mobile && npx expo prebuild --platform android` then inspect `android/app/build.gradle`; set via `expo-build-properties` if needed. Ask Play support about the org-account requirement for a skin-advice app.
- **Dependencies:** none.
- **Verify:** gradle shows `targetSdkVersion 36`; written confirmation on account type.
- **Blocks:** Play only.

---

## Batch 1 — Legal and compliance pages (P0)

### R-05 [P0] Add a privacy policy page
- **Platform:** W
- **Problem:** no privacy policy exists anywhere (`src` has no privacy route).
- **Why:** required by Apple 5.1.1(i), Google Play user-data policy, and basic law; blocks every store.
- **Files:** add `src/app/privacy/page.tsx`; link from `src/components/home-client.tsx:492-528`.
- **Current:** footer renders `<a href="#">`.
- **Expected:** published policy covering the data inventory in `INFRASTRUCTURE_AND_BACKEND_AUDIT.md` §9, retention, third parties (Google, Resend, Nominatim), deletion, contact.
- **Fix:** server-rendered static page; real content reviewed for the actual data practices.
- **Dependencies:** none.
- **Verify:** `GET /privacy` returns 200 and is linked in the footer and in-app settings.
- **Blocks:** W/M/S.

### R-06 [P0] Add a terms of service page
- **Platform:** W
- **Problem:** no terms page; footer link is dead.
- **Why:** commerce, refunds and AI advice need terms; stores expect a legal surface.
- **Files:** add `src/app/terms/page.tsx`; `home-client.tsx:492-528`.
- **Expected:** terms covering accounts, orders/COD, returns/refunds, seller obligations, AI-advice limitations, liability.
- **Verify:** `/terms` 200 and linked.
- **Blocks:** W/S.

### R-07 [P0] Add a public account-deletion web page
- **Platform:** W/S
- **Problem:** deletion exists only inside the app; Google Play requires a web resource.
- **Why:** blocks Play submission for any account-creating app.
- **Files:** add `src/app/account-deletion/page.tsx` (reachable without login); reuse/point at `DELETE /api/account` guidance.
- **Expected:** page titled with the app name, describing what is deleted/retained, with a request path that works without reinstalling.
- **Fix:** a form or clear instructions; if a request form is added, it must actually create a deletion request.
- **Dependencies:** R-05 for policy cross-link.
- **Verify:** page opens in an incognito browser; Play Console's deletion field accepts the URL.
- **Blocks:** M/S (Play).

### R-08 [P0] Link legal pages inside both apps
- **Platform:** W/M
- **Problem:** Apple requires the policy reachable inside the app; mobile has no legal links.
- **Files:** `src/components/home-client.tsx`, `src/app/shop/account/page.tsx`, `mobile/src/app/(app)/profile.tsx` (or a settings section).
- **Verify:** policy/terms/deletion reachable in ≤2 taps on web and mobile.

### R-09 [P1] Add a medical/AI disclaimer
- **Platform:** W/M
- **Problem:** the AI gives skin advice with no explicit "not medical care" statement.
- **Why:** Apple 5.1.3 / 1.4.1 and consumer-protection risk.
- **Files:** `src/app/chat/page.tsx`, `mobile/src/app/(app)/(tabs)/chat.tsx`, product/routine copy.
- **Fix:** short, visible disclaimer plus policy text.

---

## Batch 2 — Mobile release configuration (P0)

### R-10 [P0] Configure the production API URL and fail fast
- **Platform:** M
- **Problem:** `eas.json` production has no `env`; the client falls back to Metro/localhost.
- **Files:** `mobile/eas.json:1-16`, `mobile/src/lib/auth-client.ts:8-16`.
- **Current:** silent localhost fallback.
- **Expected:** `EXPO_PUBLIC_API_URL=https://lucentnepal.com` at build time; a release build without it shows a configuration error instead of pointing at localhost.
- **Fix:** add production `env`; make the fallback development-only (`__DEV__`).
- **Dependencies:** none.
- **Verify:** `eas build --profile production`; inspect the bundle/env; sign in on a device against HTTPS.
- **Blocks:** M (all of it).

### R-11 [P1] Remove `expo-dev-client` from the release build
- **Platform:** M/S
- **Problem:** the plugin and dependency are in the production config.
- **Files:** `mobile/app.json:30`, `mobile/package.json:17`.
- **Fix:** keep dev client only in the `development` profile (conditional config or a separate app config for dev).
- **Verify:** release manifest has no dev menu; `expo-doctor` clean.
- **Blocks:** M/S.

### R-12 [P1] Disable cleartext HTTP in production
- **Platform:** M
- **Problem:** `usesCleartextTraffic: true`.
- **Files:** `mobile/app.json:43-48`.
- **Fix:** `false` in production; local HTTP only via a dev variant.
- **Verify:** release build cannot load `http://` (Android network security config); all API calls use HTTPS.
- **Blocks:** M/S security.

### R-13 [P1] Complete EAS submit/versioning configuration
- **Platform:** M/S
- **Problem:** `submit.production` is empty and versioning is manual.
- **Files:** `mobile/eas.json:13-15`.
- **Fix:** configure `appVersionSource`, `autoIncrement`, and the Play service account / Apple credentials.
- **Verify:** `eas submit --profile production --platform android` (dry run where possible).
- **Blocks:** M/S.

### R-14 [P3] Remove or implement the missing mobile admin screen
- **Platform:** M
- **Problem:** `<Stack.Screen name="admin/index">` references a nonexistent route.
- **Files:** `mobile/src/app/(app)/_layout.tsx:64`.
- **Fix:** remove the registration (admin stays web-only) or build the screen.
- **Verify:** no Expo Router warning on startup.

### R-15 [P2] Add mobile tests
- **Platform:** M
- **Problem:** no test suite in `mobile/`.
- **Why:** the mobile app has the most unverified logic (`api.ts` normalisers, cart, auth gate).
- **Fix:** minimal Jest + React Native Testing Library setup covering API normalisers, auth gate and cart flows.
- **Verify:** `cd mobile && npm test`.

---

## Batch 3 — Security and data-handling fixes (P1/P2)

### R-16 [P1] Close the account-linking / unverified-email risk
- **Platform:** B
- **Problem:** unverified credential accounts can be linked to a later Google sign-in by email.
- **Files:** `src/lib/auth.ts:42-46,135-140`.
- **Fix:** require email verification before linking/sign-in for password accounts, or only trust verified emails for linking.
- **Verify:** automated test: unverified credential user + Google sign-in with the same email is refused or requires verification.
- **Blocks:** launch security (not a store gate).

### R-17 [P1] Add Sign in with Apple on iOS
- **Platform:** M/B/S
- **Problem:** Google login without an equivalent privacy-focused option violates Guideline 4.8.
- **Files:** `src/lib/auth.ts:75-85`, `mobile/src/app/(auth)/sign-in.tsx`.
- **Fix:** add the Apple provider (Expo) and button, or remove Google login from iOS.
- **Verify:** TestFlight build shows both options; reviewer can sign in.
- **Blocks:** iOS only.

### R-18 [P1] Add AI-content reporting
- **Platform:** W/M/B
- **Problem:** Google Play's AI-generated content policy requires in-app reporting/flagging; none exists.
- **Files:** `server/main.py` (stream), `src/app/api/chat/*`, chat screens.
- **Fix:** a "report response" action that persists the flagged content and an operator review path.
- **Verify:** report an AI message and see it stored/queued.
- **Blocks:** Play (AI policy).

### R-19 [P2] Add review reporting/moderation (UGC)
- **Platform:** W/M/B
- **Problem:** public product reviews are user-generated content with no report/block/moderation path (Apple 1.2, Play UGC).
- **Files:** `src/app/api/products/[slug]/reviews/route.ts`, product page, admin tools.
- **Fix:** report action + admin moderation + contact info.
- **Verify:** report a review; admin can hide it.

### R-20 [P2] Return a seller-scoped order projection
- **Platform:** B
- **Problem:** seller order detail exposes customer email and other sellers' items.
- **Files:** `src/app/api/orders/[id]/route.ts:52-65`.
- **Fix:** return only the seller's items/fulfilment and the minimum buyer contact needed for delivery.
- **Verify:** integration test asserting the response has no other-seller items or customer email.

### R-21 [P2] Make AI account cleanup fail loudly
- **Platform:** B
- **Problem:** cleanup is marked DONE when `CHAT_BACKEND_URL` is unset.
- **Files:** `src/lib/outbox.ts:41-55`, `384-395`.
- **Fix:** throw on missing config so the event retries and dead-letters visibly.
- **Verify:** unset the URL, delete an account, confirm the outbox event is not DONE.

### R-22 [P2] Move review/geocode limits to the durable limiter
- **Platform:** B
- **Files:** `src/lib/rate-limit.ts`, `src/app/api/products/[slug]/reviews/route.ts:78`, `src/app/api/geocode/route.ts:16`.
- **Fix:** use `rateLimitDb` with a user/session key instead of the spoofable IP.

### R-23 [P2] Remove the weak default database password
- **Platform:** I
- **Files:** `docker-compose.yml:8-9,52`.
- **Fix:** require `POSTGRES_PASSWORD` in production (fail fast), keep the default only for the local compose file.

---

## Batch 4 — Store submission readiness (P1, process-heavy)

### R-24 [P1] Apple privacy manifest and App Privacy answers
- **Platform:** M/S
- **Problem:** no privacy manifest and no App Privacy disclosures.
- **Fix:** add `PrivacyInfo.xcprivacy` (via config plugin/prebuild), verify third-party SDK manifests for Expo pods, complete App Store Connect privacy answers from the data inventory.
- **Verify:** `expo-doctor`/Xcode archive shows the manifest; App Store Connect privacy form complete.

### R-25 [P1] Google Play Data safety form
- **Platform:** S
- **Fix:** declare location, personal info, photos, app activity, messages, files, security practices, deletion. Use `INFRASTRUCTURE_AND_BACKEND_AUDIT.md` §9.

### R-26 [P1] Content rating, target audience and ads declaration
- **Platform:** S
- **Fix:** complete Play questionnaires and App Store age rating; declare no ads.

### R-27 [P1] Permissions declarations
- **Platform:** S/M
- **Fix:** declare CAMERA, fine/coarse location and photo access with accurate purpose strings; remove any permission not needed.

### R-28 [P1] Store listing assets and metadata
- **Platform:** S
- **Problem:** no screenshots, feature graphic, descriptions, keywords, support URL.
- **Fix:** produce assets and copy for both stores; include a support email/URL.

### R-29 [P1] Reviewer demo access
- **Platform:** S
- **Problem:** the app is fully auth-gated.
- **Fix:** create a seeded demo buyer (and seller/admin if reviewer needs them) and enter credentials in Play Console / App Store Connect notes.

### R-30 [P1] Run Google Play closed testing (12 testers, 14 continuous days)
- **Platform:** S
- **Dependency:** R-04, R-10..R-13, R-24..R-29 and a working production build.
- **Verify:** Play Console shows 12 opted-in testers for 14 continuous days, then production access is granted.

### R-31 [P1] Produce and test real production builds
- **Platform:** M
- **Problem:** no EAS production build or device test has ever been verified.
- **Fix:** build AAB and IPA, install on real devices, run the smoke journey in `TESTING_STRATEGY.md`.
- **Verify:** build IDs recorded; smoke tests pass.
- **Blocks:** M/S.

---

## Batch 5 — Web reliability and UX (P2)

### R-32 [P2] Add `not-found.tsx`, `error.tsx`, `global-error.tsx`
- **Files:** none exist under `src/app`; `shop/orders/[id]/page.tsx:36` calls `notFound()`.
- **Verify:** force a throw and an unknown URL; branded recovery UI appears.

### R-33 [P2] Handle onboarding save failure
- **File:** `src/app/onboarding/onboarding-client.tsx:56-83`.
- **Fix:** check `res.ok`; only navigate on success; show an error.

### R-34 [P2] Roll back optimistic cart updates
- **File:** `src/app/shop/cart/page.tsx:92-101,116-119`.

### R-35 [P2] Add real error states
- **Files:** `shop/wishlist/page.tsx:20-52`, `shop/page.tsx:102-421`, `shop/orders/page.tsx:39-67`, `shop/dashboard/page.tsx:122-123`.

### R-36 [P3] Fix missing assets
- **Files:** `shop/cart/page.tsx:184` (`/placeholder-product.png`), `src/app/layout.tsx:38` (`/lucene.ico`).

### R-37 [P2] Add metadata to product/store pages
- **Files:** `src/app/shop/[slug]/page.tsx`, `shops/[slug]/page.tsx` (server wrapper + `generateMetadata`).

### R-38 [P3] Accessibility fixes
- **Files:** `src/components/user-profile-modal.tsx:51-78` (dialog semantics, Escape, focus trap, labels); search/composer inputs (aria-label).

---

## Batch 6 — Backend hardening (P2/P3)

### R-39 [P2] Central numeric-param helper
- **Files:** `src/app/api/orders/route.ts:196-198` + admin/users, admin/orders, products, seller/products, notifications, wishlist, admin/audit, admin/stats; `src/app/api/cart/route.ts:145-151`.
- **Fix:** `toInt` with `Number.isInteger`; apply to page/limit/quantity.

### R-40 [P2] Transactional, validated product image update
- **File:** `src/app/api/products/[slug]/route.ts:153-200`.
- **Fix:** one `$transaction`; whitelist status; verify `categoryId`; validate images array.

### R-41 [P2] Upsert reviews
- **File:** `src/app/api/products/[slug]/reviews/route.ts:128-146`.

### R-42 [P2] Add production monitoring
- **Platform:** I
- **Problem:** no crash reporting, metrics or alerts.
- **Fix:** Sentry (or equivalent) for Next.js and FastAPI, uptime checks on `/` and `/health`, alert on outbox `DEAD` and 5xx. Never log secrets, tokens or images.

### R-43 [P2] Operational hygiene: log rotation, TLS renewal, scheduled backups
- **Files:** `docker-compose.yml`, host cron.
- **Fix:** compose logging limits; verify certbot renewal; schedule `scripts/backup.sh` and copy off-host.

### R-44 [P3] Remove FastAPI debug prints / document single worker
- **File:** `server/main.py:145-194` and the in-memory limiter/pending images.

### R-45 [P2] Plan the Prisma 7 upgrade
- **Files:** `package.json:30-32,40`.
- **Why:** clears the `effect` advisory and the 6/7 version mismatch.

---

## Batch 7 — P3 polish (post-launch acceptable)

- R-46 `next/image` migration for product/store images.
- R-47 robots/sitemap coverage (`src/app/robots.ts:10-22`, `src/app/sitemap.ts:10-23`).
- R-48 Seller layout role gate (`src/app/seller/layout.tsx:16-31`).
- R-49 Chat stop-generation button (web `src/app/chat/page.tsx`, mobile chat).
- R-50 Admin user PATCH branch ordering (`src/app/api/admin/users/route.ts:105-117`).
- R-51 Generic chat proxy error messages (SEC-08).
- R-52 Upload orphan cleanup job.
- R-53 Mobile pull-to-refresh/accessibility pass.

---

## Suggested implementation order

1. Batch 0 (R-01..R-04) — establish gates and confirm external constraints.
2. Batch 1 (R-05..R-09) — legal pages; unblocks store declarations.
3. Batch 2 (R-10..R-13) + R-31 — make a real, installable production build.
4. Batch 3 (R-16..R-23) security/data fixes.
5. Batch 4 (R-24..R-30) declarations, assets, demo access, closed testing.
6. Batch 5/6 reliability hardening in parallel with the 14-day Play test.
7. Batch 7 after launch.

## Definition of done for MVP

- All P0 and P1 tasks closed with recorded evidence.
- `npx tsc --noEmit` (root and mobile), `npm test`, `npm run build` and `npx eslint src tests` pass.
- Integration tests pass against a disposable Postgres.
- A production Android and iOS build has been installed and smoke-tested on a real device.
- Privacy/terms/deletion pages are public; Data safety and App Privacy forms are submitted.
- Play closed testing gate satisfied; Apple reviewer demo account works.
- One restore drill completed.
