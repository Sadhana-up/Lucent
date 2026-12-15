# Security Audit

**Date:** 2026-12-14
**Method:** source review of auth, API routes, uploads, account deletion, chat proxy and server libraries; dependency audit; secret-handling inspection. No live exploitation was attempted.

No secret values are reproduced in this report.

---

## Findings

### SEC-01 [P1] Account linking can bind an attacker's credential account to a victim's Google identity
- **Files:** `src/lib/auth.ts:42-46` (`requireEmailVerification:false`), `src/lib/auth.ts:135-140` (`accountLinking.enabled`, `trustedProviders:["credential","google"]`)
- **Evidence:** New users are not required to verify their email. Account linking is enabled and trusts both the credential and Google providers, which are matched by email.
- **Attack scenario:** Attacker registers `victim@example.com` with a password (no verification needed). Later the victim uses "Continue with Google" with the same address; Better Auth links the Google identity into the pre-existing account. The attacker keeps password access to an account the victim now treats as theirs.
- **Fix (root cause):** Require email verification before linking (or before sign-in for password accounts), or restrict `trustedProviders` to providers whose email is verified and refuse linking into an unverified credential account.
- **Verify:** automated test: create unverified credential user, then Google sign-in with same email, assert link is refused or verification is demanded.

### SEC-02 [P1] iOS login-services parity (store policy, also a trust issue)
- **Files:** `mobile/src/app/(auth)/sign-in.tsx`, `mobile/src/lib/auth-client.ts`, `src/lib/auth.ts:75-85`
- **Evidence:** Google sign-in is implemented; there is no equivalent privacy-focused option (e.g. Sign in with Apple) on iOS.
- **Impact:** Apple Guideline 4.8 rejection when Google login is shipped.
- **Fix:** Add Sign in with Apple, or remove third-party login from the iOS build. Keep email login as the always-available path.

### SEC-03 [P2] Chat backend cleanup silently no-ops on misconfiguration
- **File:** `src/lib/outbox.ts:41-55`, `src/lib/outbox.ts:384-395`
- **Evidence:** `deleteAiUserData` returns early when `CHAT_BACKEND_URL` is unset; the outbox then marks the event `DONE`.
- **Impact:** Account deletion reports success while AI conversations and retained face/product photos remain in the AI service. Privacy promise broken silently.
- **Fix:** Throw when the backend/key is missing so the event retries and becomes `DEAD` (visible), or make cleanup synchronous with the deletion response.

### SEC-04 [P2] Seller order detail exposes the whole order, including customer email and other sellers' items
- **File:** `src/app/api/orders/[id]/route.ts:52-65`
- **Evidence:** A seller who owns one item passes the check, then receives the full order include (customer email, all items, fulfilments, events).
- **Impact:** Cross-tenant data exposure and unnecessary PII disclosure.
- **Fix:** Return a seller-scoped projection (as `serializeSellerOrder` does in `seller/orders`).

### SEC-05 [P2] Weak default database credential in deployment config
- **File:** `docker-compose.yml:8-9,52`
- **Evidence:** `POSTGRES_PASSWORD:-lucent_dev_password` is used when the environment does not define one.
- **Impact:** A production host missing `.env` values silently runs with a known password.
- **Fix:** Fail fast when `POSTGRES_PASSWORD` is unset in production instead of defaulting.

### SEC-06 [P2] Review/geocode rate limiting is in-memory and trusts `x-forwarded-for`
- **Files:** `src/lib/rate-limit.ts:10,42-61`, `src/app/api/products/[slug]/reviews/route.ts:78`, `src/app/api/geocode/route.ts:16`
- **Impact:** Limits reset on restart, do not span replicas, and the key can be spoofed. Review spam / geocode abuse is weakly constrained.
- **Fix:** Use the durable `rateLimitDb` already used by orders/chat/upload and a non-spoofable key.

### SEC-07 [P2] FastAPI internal endpoints trust a caller-supplied `user_id`
- **File:** `server/main.py:590-658,661-677`
- **Evidence:** `/sessions`, `/sessions/{id}` and `/chat/users/{user_id}` authenticate only with `INTERNAL_API_KEY` and accept `user_id` from the query string. The Next.js proxy supplies the authenticated id (`src/app/api/chat/sessions/[id]/route.ts:32,86`), but anyone holding the key can read/delete any user's chats.
- **Impact:** Cross-user access if the shared key leaks.
- **Fix:** Keep the key server-only (already the case), rotate it, and treat it as a full-trust secret. Optionally scope tokens per user.
- **Note:** Direct IDOR from the mobile/web client is *not* possible: ADK keys sessions by `(app_name, user_id, session_id)` and the Next layer always passes the session user's id.

### SEC-08 [P3] Chat proxy forwards upstream error detail to the client
- **Files:** `src/app/api/chat/sessions/route.ts:45-51`, `src/app/api/chat/sessions/[id]/route.ts:57-63,104-110`
- **Fix:** Log detail server-side; return a generic message.

### SEC-09 [P3] Unverified seller profile can read order PII
- **File:** `src/app/api/seller/orders/route.ts:18-23`
- **Evidence:** `authorizeSeller` only checks that a `SellerProfile` row exists, not `isVerified`.
- **Fix:** Require verification for order data access.

### SEC-10 [P3] Product image replacement is not transactional
- **File:** `src/app/api/products/[slug]/route.ts:153-200`
- **Impact:** A failed product update leaves the old images deleted.
- **Fix:** Wrap image delete/create and the product update in one transaction.

### SEC-11 [P3] Unvalidated status/category/images on product writes
- **Files:** `src/app/api/products/[slug]/route.ts:166-193`, `src/app/api/products/route.ts:252-257`
- **Impact:** Invalid enum or dangling FK → 500; arbitrary image URLs stored.
- **Fix:** Whitelist status values, verify `categoryId`, validate the image array.

### SEC-12 [P3] Pagination and cart quantity parsing can 500
- **Files:** `src/app/api/orders/route.ts:196-198` and the same pattern in admin/users, admin/orders, products, seller/products, notifications, wishlist, admin/audit, admin/stats; `src/app/api/cart/route.ts:145-151`
- **Fix:** Central `toInt` helper with `Number.isInteger` guards.

### SEC-13 [P3] Review creation is racy
- **File:** `src/app/api/products/[slug]/reviews/route.ts:128-146`
- **Fix:** `prisma.review.upsert` on `productId_userId`.

### SEC-14 [P3] Dependency advisories
- **Evidence:** `npm audit --omit=dev` → 6 vulnerabilities (5 high, 1 moderate): `effect` (Prisma config chain), `source-map-js` (ReDoS), and related. Fixing `effect` requires Prisma 7 (breaking).
- **Impact:** Mostly build/config-time; no direct runtime exploit path identified for the MVP.
- **Fix:** Plan the Prisma 7 upgrade; `npm audit fix` for non-breaking ones.

### SEC-15 [P3] Admin user PATCH: `banned === false` short-circuits role change
- **File:** `src/app/api/admin/users/route.ts:105-117`
- **Impact:** A combined request silently drops the role update.

---

## Secrets and configuration review

- `.env` files are **not** committed. `git ls-files` shows only `.env.example`, `.env.docker.example`, `server/.env.example`, `mobile/.env.example`. Local `.env` and `server/.env` exist on disk but are gitignored.
- TLS certificates/keys under `nginx/certs/` are gitignored and untracked.
- Docker build args carry only `NEXT_PUBLIC_APP_URL`; secrets are runtime-injected (`Dockerfile:19-27,44-46`, `docker-compose.yml:44-67`).
- **Action required:** rotate any secret that ever passed through image build args (documented in `docs/BACKEND_PRODUCTION_REMEDIATION.md:243`), and confirm the production `.env` is not copied into the image (`.dockerignore` covers it).
- Development seed accounts use trivial passwords; never run seeders against production.

## What is correctly hardened

- Upload magic-byte validation + sharp re-encode + safe serving (`src/lib/uploads.ts`, `src/app/uploads/[filename]/route.ts`).
- Admin routes guarded by `requireAdmin`; self-demotion/last-admin protections.
- Checkout: server-side pricing, atomic stock claim, idempotency, durable rate limit.
- Account deletion: password or fresh-session proof, session/credential revocation, PII scrubbing.
- Cron endpoint: timing-safe secret comparison, fails closed when unset.
- FastAPI: `INTERNAL_API_KEY` required in production, CORS off by default, prompts not logged unless `ADK_DEBUG_LOGS=1`, generic chat error messages.
- Basic security headers are set (`next.config.ts`).
