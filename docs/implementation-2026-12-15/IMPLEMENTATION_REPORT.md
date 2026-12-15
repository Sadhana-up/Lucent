# Lucent — Implementation Report (Audit Remediation)

**Date:** 2026-12-15
**Scope:** Security, feature completion, reliability, and regression fixes from the 2026-12-14 audit and the follow-up remediation request.
**Original audit reports:** kept unchanged under `docs/audit-2026-12-14/`.

---

## A. Executive summary

### Investigated
- Better Auth configuration (email/password, Google, account linking, sessions, rate limits, cookies, trusted origins), installed version `1.7.30`.
- Better Auth Expo client and mobile auth screens.
- Onboarding save/skip flow (web + mobile), Prisma `User` model, proxy gate.
- Server cart API, web cart page, mobile cart context.
- Wishlist, product listing, buyer orders, buyer dashboard, seller dashboard/orders/products error states.
- Seller product create/update/delete APIs and image replacement.
- Seller order detail/list APIs and fulfilment transitions.
- Review creation, geocoding, pagination/quantity parsing across APIs.
- Account deletion + outbox AI cleanup.
- FastAPI chat streaming, ADK/Gemini error propagation, Next.js chat proxy.
- Web auth forms, password controls, modal accessibility, mobile onboarding/auth.
- Test infrastructure, local Postgres/nginx environment, Next.js local production server.

### What was actually broken
- Better Auth relied on the default library gate for local-email verification during implicit linking and listed `credential` as a trusted provider; config was not explicit or regression-tested.
- No Apple sign-in provider, web buttons, or native iOS sign-in flow.
- Web onboarding ignored HTTP failures and still navigated; “Skip for now” marked `onboardingCompleted: true` with fabricated/default profile state instead of recording a skip.
- Web cart mutations ignored `res.ok`, had no rollback/error UI/stale-response protection; `PATCH /api/cart` accepted `NaN`/invalid quantities and did not re-check stock.
- Wishlist/product listing/orders/dashboard collapsed API failures into empty states; no Next.js `error.tsx`, `global-error.tsx`, or `not-found.tsx`.
- Seller product writes accepted arbitrary statuses/category IDs/image URLs and image replacement was outside the product update transaction.
- Seller `GET /api/orders/[id]` returned the entire order including buyer email and other sellers' items; `/api/seller/orders` allowed unverified sellers.
- Review and geocode rate limits were in-memory and trusted `x-forwarded-for`; review creation was a find-then-create race.
- AI account cleanup returned success/no-op when `CHAT_BACKEND_URL` was missing, so the outbox marked it DONE.
- Multiple APIs parsed pagination with `parseInt` (NaN → Prisma 500s) and cart quantity allowed malformed values.
- Concurrent COD cash collection by two sellers could leave the parent order unpaid.
- FastAPI chat forwarded/used provider-shaped errors with no stable codes, no stream idle timeout, debug `print()` calls, and non-structured HTTP errors; what Next chat proxy returned on upstream errors leaked backend detail.
- Security hardening: `docker-compose.yml` had a weak default DB password; ESLint scanned `server/` and `mobile/`; Better Auth trusted spoofable IP headers.

### What was already correct
- Checkout pricing/stock/idempotency/atomic stock claims and cancel stock release.
- Account deletion retention/anonymisation transaction and session/credential revocation.
- Upload magic-byte validation + sharp re-encode + safe serving.
- Admin `requireAdmin` guards and self/last-admin protection (except combined PATCH branch ordering, fixed).
- Outbox `FOR UPDATE SKIP LOCKED` claim/dedupe/backoff.
- Password show/hide controls already present on web sign-in/sign-up/reset and mobile `Field`.

### What was fixed
- Explicit secure Better Auth account-linking config + regression test; provider email verification; non-spoofable IP header; Apple provider and web/native sign-in UI.
- Onboarding failure handling, retry-preserving input, real skip state (`onboardingSkipped`) + migration, resume/complete later.
- Cart optimistic rollback, stale reconciliation, server quantity/stock validation, transaction safe add.
- Real loading/error/empty states + retry on wishlist, shop, orders, dashboard, seller dashboard/orders/products; Next error/not-found boundaries.
- Server-side product validation module, transactional image replacement, category/status/image checks.
- Seller order scoping projection (no buyer email/other seller items), verified-seller gate, conditional refund/fulfilment updates, concurrency locks.
- Durable DB rate limits for reviews/geocoding; atomic review upsert; strict numeric/pagination helpers across APIs.
- AI cleanup fails loudly and account response reports `aiCleanupPending`; missing config retries/dead-letters instead of false success.
- Cash-collection race fixed with order row locking; concurrent collection test passes.
- FastAPI safe error contract, stable codes, retryable metadata, stream idle timeout, cancellation handling, structured HTTP/validation handlers, gated debug logs; Next chat proxy maps upstream status safely without leaking provider bodies.
- Local `.env` updated to `https://localhost` behind nginx; Next.js production build running locally on port 3000, FastAPI on 8000, nginx/Postgres in Docker.

### What remains
See section H. Highlights: Apple end-to-end requires Apple Developer credentials and iOS build; ESLint still has pre-existing `any`/hooks issues; Prisma 7/dependency advisories and monitoring/backups were not migrated; several low-risk audit items remain deferred; legal/store items were intentionally out of scope per instructions.

---

## B. Finding-by-finding status

| ID | Status | Evidence / files |
|---|---|---|
| SEC-01 Account linking | **FIXED** | Installed Better Auth `1.7.30` already defaults `requireLocalEmailVerified: true` in `node_modules/better-auth/dist/oauth2/link-account.mjs`; we made it explicit and removed `credential` from `trustedProviders`: `src/lib/auth.ts` now has `trustedProviders: ["google","apple"]`, `requireLocalEmailVerified: true`; Google/Apple `requireEmailVerification: true`. Regression test: `tests/unit/auth-config.test.ts`. |
| SEC-02 iOS login parity | **FIXED (implementation); external credentials required** | Apple provider in `src/lib/auth.ts`; web Apple buttons in sign-in/sign-up gated by `NEXT_PUBLIC_APPLE_ENABLED`; native iOS flow via `expo-apple-authentication` + `expo-crypto` in `mobile/src/lib/apple-auth.ts`, buttons in mobile sign-in/sign-up; `app.json` `usesAppleSignIn: true` + plugin. Not end-to-end tested without Apple credentials/device. |
| SEC-03 AI cleanup no-op | **FIXED** | `src/lib/outbox.ts` throws when `CHAT_BACKEND_URL` or `INTERNAL_API_KEY` missing; `src/app/api/account/route.ts` attempts cleanup and returns `aiCleanupPending` based on outbox status. Test: `tests/integration/account-deletion.test.ts` “AI cleanup is not marked DONE when the backend URL is missing”. |
| SEC-04 Seller order detail exposure | **FIXED** | `src/lib/seller-order.ts` seller-scoped projection; `src/app/api/orders/[id]/route.ts` returns projection for verified owning sellers; `src/app/api/seller/orders/route.ts` uses same projection and requires `isVerified`; removed buyer email from web/mobile seller UI and `SellerOrder` type. Test: `tests/integration/order-service.test.ts` projection test. |
| SEC-05 Weak default DB password | **FIXED** | `docker-compose.yml` now requires `POSTGRES_PASSWORD` (`:?`), local compose retains dev default intentionally. `docker compose config` passes. |
| SEC-06 Review/geocode in-memory limiter + XFF | **FIXED** | `src/lib/rate-limit.ts` deleted; review uses `rateLimitDb` keyed by authenticated user id (`src/app/api/products/[slug]/reviews/route.ts`); geocode uses `rateLimitDb` keyed by user id with 429 `Retry-After` (`src/app/api/geocode/route.ts`). |
| SEC-07 FastAPI internal trust | **VERIFIED / HARDENED** | Key remains server-only; constant-time compare (`hmac.compare_digest`); Next proxy always derives `user_id` from session. Per-user scoped tokens not implemented (documented remaining). |
| SEC-08 Chat proxy forwards upstream detail | **FIXED** | `src/app/api/chat/route.ts`, `sessions/route.ts`, `sessions/[id]/route.ts` return generic stable messages/codes and log bounded detail server-side. |
| SEC-09 Unverified seller order PII | **FIXED** | `authorizeSeller` in `src/app/api/seller/orders/route.ts` requires `isVerified`; `src/app/api/orders/[id]/route.ts` requires verified seller profile too. Seller dashboard treats 403 as verification-pending rather than crashing. |
| SEC-10 Non-transactional image update | **FIXED** | `src/app/api/products/[slug]/route.ts` validates before changes and wraps product update + image `deleteMany`/`createMany` + read in one `$transaction`. |
| SEC-11 Unvalidated product status/category/images | **FIXED** | `src/lib/product-validation.ts` shared create/update validation; status whitelist; category existence/active check; price/discount/stock bounds; image URL allowlist (`/uploads/<32hex>.webp`, `/seed/...`); rejects client `sellerId`; server route in `src/app/api/products/route.ts`. Unit tests in `tests/unit/validation.test.ts`. |
| SEC-12 Pagination/quantity parsing | **FIXED** | `parseInteger`, `parsePagination`, `parseQuantity`, `parsePrice` in `src/lib/utils.ts`; applied to products, orders, wishlist, seller products, notifications, admin users/orders/sellers/audit/stats, recommendations, cart; invalid values return 400. Unit tests added. |
| SEC-13 Review creation race | **FIXED** | `src/lib/reviews.ts` atomic `prisma.review.upsert` on `(productId,userId)`; route uses helper. Integration concurrency test passes. |
| SEC-14 Dependency advisories | **DEFERRED / DOCUMENTED** | Prisma 7 upgrade / `effect` chain not performed (breaking upgrade out of conservative scope); `npm audit` remediation remains. |
| SEC-15 Admin PATCH branch ordering | **FIXED** | `src/app/api/admin/users/route.ts` processes ban/unban and role independently; validates role/last-admin before mutating; `banned:false` no longer drops role change. |
| WEB-01 legal pages | **DEFERRED (explicitly excluded by task prompt §13)** | Not implemented. |
| WEB-02 error/404 boundaries | **FIXED** | Added `src/app/error.tsx`, `src/app/global-error.tsx`, `src/app/not-found.tsx`; verified `/definitely-missing-page` renders branded 404 in browser. |
| WEB-03 onboarding failure | **FIXED** | `src/app/onboarding/onboarding-client.tsx` checks status/JSON, preserves inputs, shows alert + retry; mobile `onboarding.tsx` validates and errors without navigation. |
| WEB-04 cart rollback | **FIXED** | `src/app/shop/cart/page.tsx` optimistic state snapshot rollback, error banner, retry, stale response sequencing, server-authoritative snapshot reconciliation; `mobile/src/lib/cart-context.tsx` versioned rollback/stale refresh protection. |
| WEB-05 metadata for commerce pages | **DEFERRED (not required by acceptance criteria; unchanged)** | `shop/page.tsx` etc remain client components. |
| WEB-06 errors collapsed to empty | **FIXED** | Wishlist, shop catalog, buyer orders/dashboard, seller dashboard/orders/products now distinguish error/empty/loading and expose retry. |
| WEB-07 missing assets | **DEFERRED (visual assets excluded)** | Placeholder/favicon references unchanged. |
| WEB-08 accessibility gaps | **PARTIALLY FIXED** | `user-profile-modal` has `role=dialog`, `aria-modal`, Escape, focus trap/restore, close aria-label; search/chat inputs got aria-labels; broader pass not exhaustive (documented). |
| WEB-11 seller layout role gate | **NOT CHANGED** | Existing APIs enforce seller/profile authorization; layout still renders for direct role access. |
| SEC-10/INF-04 etc | same as above | |
| INF-01 Prisma 7 mismatch | **DEFERRED** | Not upgraded. |
| INF-02 migration review | **PARTIAL** | New migration backward-compatible (`ADD COLUMN ... DEFAULT false`); applied locally and to test DB; no production dump dry-run. |
| INF-03 numeric params | **FIXED** | Shared helpers (SEC-12). |
| INF-05 review race | **FIXED** | SEC-13. |
| INF-06 seller PII | **FIXED** | SEC-04. |
| INF-07 AI cleanup | **FIXED** | SEC-03. |
| INF-08/09 FastAPI single worker/debug prints | **PARTIALLY FIXED** | Debug prints gated behind `ADK_DEBUG_LOGS`; in-memory limiter/pending images still single-process by design (documented). |
| INF-10 chat proxy errors | **FIXED** | SEC-08 + FastAPI error handlers. |
| INF-11 missing low-risk write limits | **NOT CHANGED** | Cart/wishlist/address/routine writes remain authenticated/user-scoped; durable limiter infrastructure exists. |
| INF-12 unverified seller orders | **FIXED** | SEC-09. |
| INF-13 seller refund confirmation | **NOT CHANGED (policy ambiguity)** | Seller single-seller refund flow retained; concurrency hardened. Business policy not invented. |
| INF-15 weak DB password | **FIXED** | SEC-05. |
| INF-17 CI | **NOT CHANGED** | No CI workflow added (not in acceptance criteria); checks run manually and recorded below. |
| Task A account deletion integration | **AUDITED / FIXED** | Required session, email + `DELETE` + password/fresh-session proof; revokes sessions/accounts; scrubs PII; retains orders; queues AI cleanup; repeated requests after deletion fail session revocation safely. Response now reports `aiCleanupPending`. |
| Task I lint gate | **CONFIG FIXED, lint still red** | `eslint.config.mjs` ignores `server/**`, `mobile/**`, `uploads/**`, `node_modules/**`; remaining 76 errors/77 warnings are pre-existing `no-explicit-any`, React Compiler `set-state-in-effect`, unescaped entity and `<img>` warnings in untouched areas; reported as known failure. |

---

## C. Architecture changes

- **Authentication:** `src/lib/auth.ts`
  - Explicit `accountLinking.requireLocalEmailVerified: true`; trusted OAuth providers `google`, `apple` only.
  - Google/Apple `requireEmailVerification: true`.
  - Apple provider built from env: `APPLE_CLIENT_ID` (Service ID, supports audience array with bundle ID), `APPLE_APP_BUNDLE_IDENTIFIER`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (PKCS8 `.p8`) or pre-generated `APPLE_CLIENT_SECRET`; client secret JWT generated with Node `crypto` ES256 (`ieee-p1363`), 180-day expiry.
  - Better Auth `ipAddressHeaders` restricted to `x-real-ip` (nginx overwrites it).
  - New user field `onboardingSkipped` exposed through Better Auth `additionalFields` and mobile `inferAdditionalFields`.
- **Database:** migration `prisma/migrations/20261215120000_add_onboarding_skipped/migration.sql` adds nullable `BOOLEAN DEFAULT false` column `"user"."onboardingSkipped"`. No other schema changes.
- **API:**
  - Added `src/lib/product-validation.ts`, `src/lib/reviews.ts`, `src/lib/seller-order.ts`.
  - Cart API returns authoritative `{ success, items, total }` snapshot from POST/PATCH/DELETE (backward compatible: existing callers ignore extra fields).
  - Strict numeric parsing in `src/lib/utils.ts`; applied across listing/pagination/quantity routes.
  - Order-service locking/concurrency hardening (order row locks, conditional refund/return transitions, cash collection serialization).
  - FastAPI error contract: `{ error: string, code: string, retryable?: boolean }`; SSE error frames include `code` and `retryable` while preserving `type: "error", text` contract used by web/mobile.
  - Chat streaming has `STREAM_IDLE_TIMEOUT_SECONDS` (default 60s), request IDs in logs, safe error classification.
- **Frontend web:** onboarding skip/error handling; cart optimistic rollback; error/empty/loading states; error boundaries; Apple buttons; autocomplete/aria improvements; modal accessibility.
- **Mobile:** onboarding skip + validation; skip-aware onboarding gate; Apple native sign-in helper/screens; cart context stale-response/rollback versioning; removed seller customer email display; added `expo-apple-authentication` and `expo-crypto`.
- **AI service:** `server/main.py` handlers, classification, timeout, cancellation, debug logging gate; idempotent session delete.
- **Shared utilities:** validation helpers in `src/lib/utils.ts`; removed dead in-memory `src/lib/rate-limit.ts`.

---

## D. Security report

- **Account linking:** official Better Auth `1.7.30` implementation (`packages/better-auth/src/oauth2/link-account.ts` / compiled `dist/oauth2/link-account.mjs`) refuses implicit linking when the local user email is unverified (`requireLocalEmailVerified` defaults `true`). We set it explicitly, removed `credential` from trusted providers, and require provider email verification. Attack scenario (unverified credential account with victim email + later Google/Apple sign-in) now returns `account not linked`/email-not-verified rather than attaching the provider or granting a session. UX: users with unverified local credential accounts cannot auto-link social login; they must use the original login method (or verify email when verification flow is later enabled). No custom account-row writes were added.
- **Broader auth:** secure cookies in production unchanged; database-backed auth rate limits unchanged; fresh-session/password checks in account deletion audited; `x-real-ip` trust boundary documented; Expo deep links unchanged.
- **Seller data exposure:** verified seller-only order access; projection strips buyer email/id and other sellers' items; test proves serialized payload excludes buyer email and seller B item. Seller UI updated to match.
- **Rate limits:** review (10/min/user) and geocode (40/min/user) use PostgreSQL durable limiter; malformed limits return 429 + `Retry-After`.
- **Race conditions fixed:** review upsert; cart add transaction + quantity validation; seller refund/return conditional transitions under parent-order lock; cancel vs dispatch serialized; concurrent COD cash collection serialized so parent flips `PAID`; product update/image replacement transactional.
- **AI cleanup:** missing config throws; outbox retries/backoff/dead-letters; account response reports pending state; no false completion.
- **Error disclosure:** chat proxy no longer forwards FastAPI validation/provider bodies; FastAPI maps HTTP/validation errors and stream failures to stable codes with generic user text; debug prints gated; logs contain request ID/exception class, not prompts/keys/provider bodies.
- **Config:** production compose fails fast without `POSTGRES_PASSWORD`; upload/product image allowlist prevents arbitrary external image URLs.
- **Not fixed:** SEC-07 per-user FastAPI tokens, dependency advisories (SEC-14), broader Web auth hardening beyond verified findings.

---

## E. Feature completion report

| Feature | Status | Notes |
|---|---|---|
| Onboarding | **COMPLETE (web+mobile)** | Failure-safe submit, retry preserves selections, loading/disabled, real Skip state (`onboardingSkipped`) without fabricated data; proxy and mobile gate allow skipped users; dashboard/account/profile allow completing/updating later; completing clears skip. |
| Cart | **COMPLETE** | Optimistic updates with snapshot rollback, error banner, retry, request sequencing/stale reconciliation, server snapshot; server rejects non-integer/out-of-range/stock-insufficient quantities and validates product availability; mobile rollback/stale-refresh protection. |
| Wishlist | **COMPLETE (web error states)** | Loading/sign-in/error/retry/real empty; mutation errors surfaced and auth redirect; server validates product and tolerates toggle races. |
| Product browsing | **COMPLETE (error handling)** | Distinct load error + retry; filters/sort preserved; invalid records filtered; no false “no products” on outage. Metadata still client-only (deferred). |
| Orders (buyer) | **COMPLETE** | Loading/error/retry vs empty; cancel checks response and shows error. |
| Buyer dashboard | **COMPLETE** | Partial-load banner + retry; order section distinguishes failure from empty; profile/cart/product errors reported. |
| Seller product management | **COMPLETE (server validation/transaction)** | Ownership checks, category/status/price/stock/image validation, transactional image replacement, safe archive; UI error states/retry. |
| Seller fulfilment | **COMPLETE (hardening)** | Verified seller only; scoped PII; transition validation preserved; conditional refund/return updates; idempotent COD; parent sync; notifications only enqueued inside successful transaction. |
| Apple sign-in | **IMPLEMENTED; BLOCKED ON EXTERNAL CONFIG** | Web provider/buttons and native iOS flow coded; needs Apple Developer credentials, Service ID return URL, iOS capability/device/EAS build. |
| AI chat error handling | **COMPLETE (implementation + tests)** | Stable error codes/retryable, timeout/cancellation, safe client messages, no infinite loading (web/mobile finally resets), non-leaky proxy; live Gemini not exercised in tests. |

---

## F. Testing report

### Commands executed

| Command | Result | Notes |
|---|---|---|
| `npx prisma generate` | **PASS** | Generated Prisma Client 6.19.3 after schema update. |
| `DATABASE_URL=...lucent_test npx prisma migrate deploy` | **PASS** | All 13 migrations applied to disposable test DB. |
| `npx prisma migrate deploy` | **PASS** | New migration applied to local `lucent_db`. |
| `npx prisma validate` | **PASS** | Schema valid. |
| `npx tsc --noEmit` (root) | **PASS** | No errors. |
| `cd mobile && npx tsc --noEmit` | **PASS** | No errors. |
| `npm test` | **PASS** | 22/22 unit tests (13 pre-existing + 9 validation/auth tests). |
| `TEST_DATABASE_URL=postgresql://lucent:lucent_dev_password@localhost:5432/lucent_test npm run test:integration` | **PASS** | 18/18 tests including new AI cleanup failure, seller projection, concurrent cash collection, concurrent review upsert; background outbox P2025 log noise observed from test cleanup race but no failure. |
| `cd server && .venv/Scripts/python.exe -m unittest discover -s tests` | **PASS** | 7/7 AI error classification/stream timeout/error tests. |
| `cd server && .venv/Scripts/python.exe -m py_compile main.py` | **PASS** | Syntax valid. |
| `npm run build` | **PASS** | Next 16.5.1 production build all 57 routes compiled. |
| `npx eslint src tests` | **FAIL** | 76 errors, 77 warnings — mostly pre-existing `@typescript-eslint/no-explicit-any`, `react-hooks/set-state-in-effect`/purity, unescaped entities, raw `<img>` warnings; scope config fixed. |
| `docker compose -f docker-compose.yml config` | **PASS (warning)** | Config valid; warns `CRON_SECRET` not set in shell env. |
| `docker compose -f docker-compose.local.yml config` | **PASS** | Local compose valid. |
| Browser (browse tool) against `https://localhost` | **PASS** | Loaded sign-in, signed in seeded buyer `sophie@example.com`, loaded `/shop`, `/shop/wishlist`, `/shop/cart`, and unknown route branded 404. |
| Local runtime | **RUNNING** | `npm run start` (Next production) on host port 3000 behind Docker nginx `https://localhost`; FastAPI `.venv` uvicorn on host port 8000; Postgres/nginx in Docker. |

### Tests added
- `tests/unit/validation.test.ts` — strict integer/pagination/quantity/price/image validation, product create/update validation.
- `tests/unit/auth-config.test.ts` — account linking cannot implicitly link unverified local accounts; trusted providers; provider email verification; non-spoofable IP header.
- `tests/integration/account-deletion.test.ts` — AI cleanup missing URL stays FAILED, not DONE.
- `tests/integration/order-service.test.ts` — seller-scoped projection hides buyer email/other seller items; concurrent multi-seller COD collection reaches PAID; concurrent review upsert yields one row.
- `server/tests/test_error_handling.py` — provider error mapping, no secret leakage, stream error event contract, idle timeout, done frame.

### Not verified end-to-end
- Apple web/native login (missing credentials/device).
- Live Gemini/ADK provider calls (mocked classifier/fake runner only).
- Real mobile build/device keyboard/Apple flow.
- UI failure simulation in browser for every page (state code + typecheck/build verified; not each network failure clicked through).
- Route-level HTTP authorization test for seller orders (serializer/service tested; route code reviewed).
- Onboarding skip clicked through in browser (typechecked/built; DB migration applied).
- Password reset email delivery.

---

## G. Database migration report

- **New migration:** `prisma/migrations/20261215120000_add_onboarding_skipped/migration.sql`
  - `ALTER TABLE "user" ADD COLUMN "onboardingSkipped" BOOLEAN DEFAULT false;`
- **Schema:** `User.onboardingSkipped Boolean? @default(false)`.
- **Backfill:** none required; existing rows get `NULL`/false semantics and remain treated as completed only when `onboardingCompleted = true`.
- **Compatibility:** additive nullable column; old application versions ignore it. Rollback: drop the column if reverting code (no data loss for existing columns).
- **Indexes:** none added.
- Applied locally to `lucent_db` and disposable `lucent_test`. No production/staging backup or dry-run performed.

---

## H. Remaining issues

1. **Apple end-to-end external configuration** not supplied/tested (Service ID, Team ID, Key ID, `.p8`, bundle ID capability; `NEXT_PUBLIC_APPLE_ENABLED`/`EXPO_PUBLIC_APPLE_ENABLED`; EAS/device test).
2. **ESLint still fails** (76 errors/77 warnings) on pre-existing `any`/hooks/entity/img issues; not all were in touched scope. CI workflow not added.
3. **Prisma 7 / dependency advisories** (`effect`, `source-map-js`, Prisma/client version mismatch) not upgraded.
4. **FastAPI scaling limits:** in-memory rate limiter and `_pending_images` require a single uvicorn worker; per-user scoped internal tokens (SEC-07) not implemented.
5. **Monitoring/backup automation/restore drill/healthchecks/log rotation** not implemented.
6. **Legal/privacy/store/visual assets/mobile release config/AI reporting** intentionally excluded per prompt §13.
7. **Seller refund policy ambiguity** (single-seller self-approve/mark refunded) unchanged; only concurrency hardened.
8. **Client-only commerce page metadata / next/image migration / robots-sitemap tweaks / seller layout gate** unchanged (lower-priority audit items).
9. **Mobile test framework** still absent; only TypeScript checks were run.
10. **Cart/review/account route integration** tested through service/helper layers; HTTP-layer auth tests were not added due existing session harness constraints.
11. Background outbox test noise (`P2025` when a test deletes rows while a background sweep runs) is test-only; production event rows are not deleted concurrently.
12. Local `.env` uses the existing placeholder `BETTER_AUTH_SECRET`; generate a strong secret before any shared/production use (local `.env` is gitignored).

---

## I. Recommended next steps

1. Supply Apple Developer credentials and run web + TestFlight iOS Sign in with Apple verification (including cancel/private relay/repeat-login cases).
2. Add CI (typecheck, unit, integration Postgres service, server unittest, build) and burn down ESLint errors; add route-level auth/integration tests for seller orders and cart/onboarding.
3. Upgrade Prisma client/CLI coherently to Prisma 7 and address `npm audit` advisories.
4. Add observability/alerts (outbox DEAD, 5xx, `/health`), scheduled off-host backups, and run a restore drill.
5. Decide/document seller refund policy and low-risk write rate limits; add mobile test setup and device smoke pass.
6. Keep outbox `DEAD` review runbook and rotate any secrets that may have been shared in local/dev configs.
