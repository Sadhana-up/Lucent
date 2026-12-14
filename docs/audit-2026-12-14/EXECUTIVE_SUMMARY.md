# Executive Summary — Production Readiness & MVP Store Launch Audit

**Repository:** `E:\Lucent`
**Audit date:** 2026-12-14
**Auditor role:** Principal architect / full-stack / mobile / security / QA / DevOps / store-compliance review
**Mode:** Investigation only. No application code was changed. Only this audit directory was created.

---

## Verdict

## NOT READY FOR PRODUCTION (app-store release)
## CONDITIONALLY READY for a web-only MVP once the P0 legal/privacy items are done

The backend and web application are in materially better shape than a typical
"vibe-coded" MVP: orders are transactional and idempotent, stock is claimed
atomically, uploads are validated and re-encoded, admin routes are guarded, and
account deletion is retention-safe. The gaps that block a *store* launch are
mostly configuration, legal/compliance pages and mobile release packaging, not a
broken core.

---

## Evidence actually executed in this audit

| Check | Command | Result |
|---|---|---|
| Root typecheck | `npx tsc --noEmit` | **PASS** (exit 0) |
| Mobile typecheck | `cd mobile && npx tsc --noEmit` | **PASS** (exit 0) |
| Prisma schema | `npx prisma validate` | **PASS** (schema valid) |
| Web production build | `npm run build` | **PASS** (exit 0, Next 16.5.1) |
| Unit tests | `npm test` | **PASS** (13/13) |
| Integration tests | `npm run test:integration` | **NOT RUN** — `TEST_DATABASE_URL` is not set in this environment |
| Lint (app code) | `npx eslint src tests` | **FAIL** — 72 errors, 76 warnings |
| Lint (repo script) | `npm run lint` | **FAIL** — 788 errors, 38,880 warnings, because `eslint.config.mjs` ignores only `.next` and therefore lints `server/.venv` and `mobile` |
| Production dependency audit | `npm audit --omit=dev` | **6 vulnerabilities** (5 high, 1 moderate) — Prisma/effect chain and `source-map-js` |
| Docker image build | not run | **UNVERIFIED** (documented as passing in `docs/BACKEND_PRODUCTION_REMEDIATION.md`) |
| EAS Android/iOS build | not run | **UNVERIFIED** (no EAS/Apple credentials in this environment) |
| Real device / emulator testing | not run | **UNVERIFIED** |

---

## Critical launch blockers (P0)

1. **No privacy policy, terms of service, or public account-deletion page.**
   The footer legal links are `href="#"`, and no `privacy`, `terms` or
   `account-deletion` route exists (`src/components/home-client.tsx:492-528`).
   Both Apple (5.1.1(i)) and Google Play require a hosted privacy policy URL,
   and Google Play requires a *web* account-deletion resource for any app that
   lets users create accounts.
2. **The mobile production build has no backend URL.**
   `mobile/eas.json` `production` has no `env`, so `EXPO_PUBLIC_API_URL` is unset;
   `mobile/src/lib/auth-client.ts:8-16` then falls back to the Metro host or
   `http://localhost:3000`. A release build would be unable to sign in or load
   data on a real phone.
3. **Legal/compliance pages are absent from the app itself** (Apple requires the
   policy to be reachable inside the app, not only in the store metadata).

## Major risks (P1)

- `expo-dev-client` is bundled in the production config and
  `usesCleartextTraffic: true` is set (`mobile/app.json:30-49`).
- iOS has Google sign-in but no equivalent privacy-focused login option, which
  Guideline 4.8 requires when a third-party login is offered.
- No Apple privacy manifest, App Privacy answers, Google Play Data Safety form,
  content rating, store listing, screenshots, or reviewer demo account.
- Google Play production access for a new personal developer account needs
  **12 testers opted in for 14 continuous days** of closed testing.
- The AI-generated-content policy requires in-app reporting/flagging of
  offensive AI output; none exists.
- Account creation is allowed without email verification, while account linking
  trusts `credential` and `google` by email (`src/lib/auth.ts:42-46,135-140`) —
  a credential account registered with someone else's email can be linked to
  that person's later Google sign-in.
- `npm run lint` is unusable as a gate until the ESLint ignores are fixed; real
  `react-hooks/rules-of-hooks` errors remain in app code.
- Integration tests cannot be run here (`TEST_DATABASE_URL` unset), so the
  order/COD regression suite is currently unverified in this environment.

## What is already good

- **Checkout/orders:** server-side price recomputation, atomic stock claim,
  durable idempotency, rate limiting, per-seller fulfilment derivation and
  stock-safe cancellation (`src/lib/order-service.ts`).
- **Uploads:** magic-byte validation, sharp re-encode, traversal-safe serving
  with `nosniff` and sandbox CSP (`src/lib/uploads.ts`, `src/app/uploads/[filename]/route.ts`).
- **Account deletion:** anonymisation that keeps accounting rows, revokes
  sessions/credentials, and scrubs PII (`src/lib/account-deletion.ts`).
- **Admin surface:** `requireAdmin` on every admin route; self-demotion and
  last-admin guards.
- **Auth:** Better Auth with database-backed rate limiting and secure cookies in
  production.
- **Outbox:** `FOR UPDATE SKIP LOCKED`, dedupe keys, backoff and dead-lettering.
- **Web build health:** typecheck and production build pass.

## Store rejection risk summary

| Store | Most likely rejection/block reason |
|---|---|
| Google Play | No privacy policy URL, no public web deletion page, Data Safety form absent, AI-content reporting absent, new-account closed-testing gate, possibly an organization-account requirement for a health-adjacent app |
| Apple | No privacy policy URL/in-app link, privacy manifest + App Privacy answers, Guideline 4.8 login-services, dev-client/cleartext release configuration, no reviewer demo account, no screenshots/metadata |

## Scope of remaining work

Approximately **2 P0 items, 12-16 P1 items, ~20 P2 items, and a long P3 tail**.
The backend needs no rewrite; the work is concentrated in: legal pages,
mobile release configuration, iOS login parity, store-account/declaration
process, a small number of security/data-exposure fixes, and test/CI gating.
See `MVP_REMEDIATION_CHECKLIST.md` for the ordered plan.
