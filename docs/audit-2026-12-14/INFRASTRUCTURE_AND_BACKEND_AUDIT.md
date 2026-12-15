# Infrastructure and Backend Audit

**Date:** 2026-12-14
**Components audited:** Next.js API/server, FastAPI AI service, PostgreSQL, uploads/artifacts volumes, Docker/compose, nginx, backup/restore, migrations, secrets, monitoring.

---

## 1. Architecture map

```
Web browser ──HTTPS──> nginx (TLS) ──> Next.js 16 (standalone, :3000) ──> PostgreSQL 16
                                              │
Mobile app (Expo) ──HTTPS──> same Next.js ─────┤
                                              └──/api/chat──> FastAPI (:8000) ──> Gemini (LLM)
                                                                     │
                                                                     └──> Postgres (ADK sessions) + artifacts volume

Uploads: /app/uploads volume   AI artifacts: /app/artifacts volume
Email: Resend    Geocoding: Nominatim (OSM)    Auth: Better Auth    ORM: Prisma 6
```

Entry points: `src/app` (web + API), `server/main.py` (FastAPI), `mobile/src/app` (Expo Router), `docker-entrypoint.sh` (migrate + start), `nginx/nginx.conf`.

---

## 2. Database and data integrity

### Strengths
- PostgreSQL with explicit FKs. Order history is deliberately `Restrict` (orders/order items/product), so account deletion anonymises instead of destroying accounting rows (`prisma/schema.prisma:190,353,378-379`).
- Unique constraints on the important natural keys: `User.email`, `SellerProfile.storeSlug`, `Product.slug`, `Order.orderNumber`, `OrderFulfillment(orderId,sellerId)`, `Notification.dedupeKey`, `OutboxEvent.dedupeKey`, `IdempotencyKey(userId,key)`, `Review(productId,userId)`, `RoutineStep(routineId,productId,timeOfDay)`, `RoutineCompletion(stepId,day)`.
- Indexes cover the common queries (`Product(status,categoryId,createdAt)`, `OutboxEvent(status,availableAt)`, `Notification(userId,readAt,createdAt)`, etc.).
- Critical order operations are transactional and use conditional `updateMany` claims + row locks (`src/lib/order-service.ts`).
- `npx prisma validate` passes.

### Findings
- **INF-01 [P2] Prisma major-version mismatch in dependencies.** `package.json:30-32,40` pairs `@prisma/client ^6.19.3` and `prisma ^6.19.3` with `@prisma/adapter-pg ^7.8.0`. Generate/build currently work, but this is a fragile combination and blocks the security fix for the `effect` advisory. Plan a coordinated Prisma 7 upgrade.
- **INF-02 [P2] Migration safety has not been re-reviewed against production data.** There are 12 migrations including backfills and column drops (`20261127120000_align_schema_with_current_models`, `20261212100000_add_fulfillments_outbox_idempotency`). `prisma migrate diff` was reported clean previously, but no dry-run against a production-like dump was performed here. Take a backup and run against a staging copy first.
- **INF-03 [P3] Malformed numeric query params become Prisma 500s** (`skip: NaN`). Root cause is repeated `parseInt` without `Number.isInteger` guards (see SEC-12).
- **INF-04 [P3] Product image replacement is outside the product update transaction** (SEC-10).
- **INF-05 [P3] Review create is a find-then-create race** against a unique index (SEC-13).

No data-loss defect was found in the checkout/cancel paths; they are the strongest part of the backend.

---

## 3. Backend APIs

### Strengths
- Durable DB-backed rate limiting on orders, chat, uploads and account deletion; object-level ownership checks on cart, addresses, wishlist, routines, notifications and orders.
- Admin routes consistently use `requireAdmin` (`src/lib/session.ts:25-45`).
- Checkout recomputes prices server-side, claims idempotency before the transaction, and completes it inside the transaction (`src/lib/order-service.ts:123-271`).
- Outbox dispatcher uses `FOR UPDATE SKIP LOCKED`, dedupe keys, exponential backoff and `DEAD` after 5 attempts (`src/lib/outbox.ts:357-425`).
- Upload route validates magic bytes, dimensions, re-encodes to WebP and strips metadata.
- Cron endpoint compares the secret in constant time and fails closed when unset.
- FastAPI requires `INTERNAL_API_KEY` in production, has CORS off by default, validates image magic bytes, caps message length and does not log prompts unless `ADK_DEBUG_LOGS=1`.

### Findings
- **INF-06 [P2] Seller order detail over-exposes PII** (SEC-04).
- **INF-07 [P2] AI cleanup no-ops silently on missing config** (SEC-03).
- **INF-08 [P2] FastAPI is single-process by design.** The sliding-window limiter (`server/main.py:53-79`) and `_pending_images` (`server/main.py:129`) are in process memory. Running multiple uvicorn workers would split limits and lose pending images between workers. Deployment currently uses one process (`docker-compose.yml`) so this is a scaling constraint, not a current outage. Document "one worker" or move state to Postgres/Redis before scaling.
- **INF-09 [P3] FastAPI logs debug `print()` statements in production** (`server/main.py:145-194`). They include session ids and artifact filenames, not prompt text. Remove or gate behind `ADK_DEBUG_LOGS`.
- **INF-10 [P3] Chat proxy forwards upstream error bodies** (SEC-08).
- **INF-11 [P3] Missing rate limits on cart/wishlist/addresses/routines writes** (authenticated, user-scoped, low severity).
- **INF-12 [P3] `seller/orders` accepts unverified sellers** (SEC-09).
- **INF-13 [P3] Seller can mark a refund complete without proof of money movement** (`src/lib/order-service.ts:694-725`). For an MVP with manual COD refunds this is a business-control risk; require admin confirmation or a refund reference.

---

## 4. Storage

- Uploaded media: `uploads_data:/app/uploads` (persistent, verified by a container-recreation probe per the remediation doc). Served by `src/app/uploads/[filename]/route.ts` with `nosniff` + sandbox CSP, only raster extensions.
- AI artifacts: `artifacts_data:/app/artifacts` on the FastAPI service; deleted per session/account.
- **INF-14 [P3] No owner table for uploads** → orphaned files require manual cleanup (acknowledged in the remediation doc).
- Backups include both volumes.

---

## 5. Deployment

- `Dockerfile` is multi-stage, runs as non-root `nextjs`, uses `output: "standalone"` and injects secrets only at runtime (build arg limited to `NEXT_PUBLIC_APP_URL`).
- `docker-entrypoint.sh` runs `prisma migrate deploy` then `node server.js`. With a single `nextjs` container this is fine; do not scale to multiple replicas without a migration lock story.
- `docker-compose.yml`: db healthcheck present; app services have `restart: unless-stopped` but **no healthchecks**.
- nginx terminates TLS with Let's Encrypt certs mounted read-only; HTTP redirects to HTTPS; 20 MB body limit; long proxy read timeout for SSE.

### Findings
- **INF-15 [P2] Weak default DB password** (SEC-05) and production config can silently fall back to it.
- **INF-16 [P2] TLS certificate renewal is not automated in this compose stack.** Certs are mounted from the host; if certbot renewal is not scheduled externally the site expires. Verify a host cron/systemd timer exists.
- **INF-17 [P2] No CI for web/backend.** The only workflow builds an Android debug APK (`.github/workflows/android-dev-build.yml`). Nothing runs typecheck, unit tests, integration tests, lint or the Next build before merge.
- **INF-18 [P3] No healthchecks for `nextjs`/`fastapi`** in compose (FastAPI exposes `/health`; Next has no dedicated health route).
- **INF-19 [P3] No container log rotation** → unbounded JSON logs can fill the disk.
- **INF-20 [P3] Image size:** the runner copies the full `node_modules` (needed for the Prisma CLI at runtime), which is acceptable but heavy.
- **INF-21 [P3] Node 20 base image:** confirm Next 16's supported Node range; `node:20-alpine` is used while CI mobile uses Node 22.

---

## 6. Secrets

- No `.env` is committed; only examples. Local `.env`/`server/.env` are gitignored.
- Certificates under `nginx/certs` are untracked.
- Runtime secrets come from the orchestrator (`docker-compose.yml:50-67`).
- **Actions:** rotate any secret previously exposed as a Docker build arg; ensure `CRON_SECRET`, `RESEND_API_KEY`, `INTERNAL_API_KEY`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_SECRET` and DB credentials are strong and unique per environment.

---

## 7. Backups and restore

- `scripts/backup.sh` dumps Postgres (`pg_dump -Fc`), uploads and AI artifacts with checksums.
- `scripts/restore.sh` verifies checksums, stops the app, restores with `--clean --if-exists`, restores media, restarts.
- **INF-22 [P1] No restore drill has been executed** (documented as not done). A backup that has never been restored is not evidence of recoverability. Run a restore into a staging stack and verify login, images and one order before launch.
- **INF-23 [P2] No scheduled/off-host backup automation.** Scripts exist but nothing schedules them or copies them off the host.

---

## 8. Monitoring and observability

- **INF-24 [P2] No crash/error reporting or alerting.** No Sentry, no metrics, no alerting. Logs are stdout only. For an MVP, add at minimum: Sentry (or equivalent) for Next.js and FastAPI, uptime checks on `/` and `/health`, and an alert on container restart/5xx rate. Do not log passwords, tokens or image payloads.
- Outbox `DEAD` events are the only durable failure signal and nobody is alerted when they occur.

---

## 9. Privacy data inventory (for Play Data safety and App Privacy)

| Data | Collected | Shared with | Purpose | Retention |
|---|---|---|---|---|
| Name, email, password hash / OAuth tokens | Yes | Google (OAuth) | Account/auth | Until deletion |
| Phone, delivery address, coordinates | Yes (orders/addresses) | Courier/seller (fulfilment) | Delivery | Orders retained, PII scrubbed on deletion |
| Skin type, concerns, onboarding answers | Yes | AI backend | Personalisation | Until deletion |
| Face/product photos sent to AI | Yes | FastAPI + Gemini | Skin analysis | Session artifacts, deleted on session/account deletion |
| Chat messages | Yes | FastAPI + Gemini | AI advisor | Session, deleted on session/account deletion |
| Order history, payment status (COD) | Yes | Sellers/admins | Commerce | Retained for accounting |
| Uploaded product/avatar images | Yes | Public (product images) | Storefront | Manual cleanup |
| IP address, user agent, session | Yes | None | Auth/rate limiting | Session lifetime / logs |
| Location (device) | On request | Nominatim (coordinates/query) | Delivery pin | Not stored unless saved |
| Push token | No | — | — | — |
| Analytics/tracking | No SDK | — | — | — |

Third parties to disclose: Google (OAuth, Gemini), Resend (email), OpenStreetMap/Nominatim (geocoding), Pexels (seed images only). No ad or analytics SDK is present.

---

## 10. Verification evidence

- `npx prisma validate` PASS.
- `npx tsc --noEmit` PASS.
- `npm run build` PASS.
- `npm test` 13/13 PASS.
- `npm audit --omit=dev`: 6 vulns (5 high, 1 moderate).
- Integration tests, Docker build, restore drill: **UNVERIFIED in this environment**.
