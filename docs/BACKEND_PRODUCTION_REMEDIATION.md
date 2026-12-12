# Backend Production Remediation — December 2026

This document records the backend/API changes made to Lucent and the operational
rules that now govern orders, payments, notifications, uploads and deployment.
It is the source of truth for the implementation, not a forward-looking design.

## 1. Scope and outcome

The backend was moved from a COD flow that could auto-cancel its own orders and
had no durable notification path, to a COD-only flow with:

- per-seller fulfilments and derived parent order status;
- COD cash-collection tracking and `PAID` transition;
- a transactional outbox for buyer/seller notifications and email;
- durable checkout idempotency and rate limiting;
- validated, re-encoded image uploads;
- patched Next.js and Better Auth versions;
- Docker runtime secrets separated from build args and persistent media;
- automated unit + database integration tests.

Khalti has been removed from the MVP. Historical `paymentProvider` values and
payment reference columns are retained so old orders remain readable.

## 2. Order lifecycle

### 2.1 Creation

`POST /api/orders` accepts **COD only**. Any other `paymentMethod` returns 400.

Required header:

```
Idempotency-Key: <8-128 chars: A-Z a-z 0-9 . _ : ->
```

The server:

1. authenticates the buyer;
2. validates address, Nepali phone, quantities and delivery coordinates;
3. applies a durable per-user limit (15 checkouts / 10 minutes);
4. computes a SHA-256 hash of the normalized checkout payload;
5. claims `(userId, key)` in `IdempotencyKey`;
6. validates every product is `ACTIVE`, its seller is verified and stock exists;
7. decrements stock atomically inside one transaction;
8. creates the parent `Order`, one `OrderFulfillment` per seller, order items,
   `OrderEvent`, outbox rows for buyer + each seller, clears the server cart and
   completes the idempotency key **in the same transaction**.

`reservationExpiresAt` is always `null` for COD. There is no payment deadline.

### 2.2 Fulfilment and parent status

- Each seller owns exactly one `OrderFulfillment` per order.
- Seller actions update only their fulfilment.
- `Order.status` is derived from all fulfilments:
  - all cancelled → `CANCELLED`
  - all delivered → `DELIVERED`
  - any shipped → `SHIPPED`
  - any processing → `PROCESSING`
  - any confirmed → `CONFIRMED`
  - otherwise `PENDING`
- `RETURN_REQUESTED`, `RETURNED` and `REFUNDED` are order-level and take
  precedence while active.
- Stock release is scoped to a seller's items and is idempotent through
  `OrderItem.stockReserved`.

### 2.3 Cancellation

- Buyer can cancel only while every fulfilment is `PENDING`, `CONFIRMED` or
  `PROCESSING`.
- Seller can cancel only their own fulfilment before dispatch.
- Admin cancellation is available through the admin order API.
- Every cancellation path releases stock inside the same transaction and writes
  a `stock_released` event exactly once.
- Repeating a cancellation returns the existing order without another release.

### 2.4 COD payment state

`Order.status` and `Order.paymentStatus` are independent.

- Delivery does **not** automatically mean cash was collected.
- Seller action `mark_cash_collected` is allowed only after that seller's
  fulfilment is `DELIVERED`.
- It records `OrderFulfillment.cashCollectedAt/cashCollectedBy`.
- When every non-cancelled fulfilment has collected cash, the parent order
  becomes `paymentStatus = PAID` with `paidAt`.
- Repeating the action is idempotent.
- Admin `paymentStatus: PAID` also records cash on delivered COD fulfilments.

Verified-purchase reviews now work for delivered-and-collected COD orders
(`src/lib/purchase.ts`).

### 2.5 Returns and refunds

- Buyer requests a return for a `DELIVERED` order; parent becomes
  `RETURN_REQUESTED`.
- For **single-seller** orders, the seller can approve/reject the return and
  process the refund.
- For **multi-seller** orders, seller return/refund actions are rejected with
  `MULTI_SELLER_RETURN`; an administrator coordinates the case. This avoids one
  seller deciding the fate of another seller's items.
- `mark_refunded` sets `refundStatus`, `refundedAt`, parent `REFUNDED`, and
  `paymentStatus = REFUNDED` when the order was paid.

## 3. Notifications and outbox

### 3.1 Model

`OutboxEvent` is written in the same transaction as the business change.
`Notification` is the in-app inbox row, unique by `dedupeKey`.

Delivery is at-least-once with deduplication:

- unique event key prevents duplicate notifications;
- email uses the event key as the Resend `Idempotency-Key`;
- retries back off up to 5 attempts, then `DEAD`;
- a failed email never rolls back an order;
- in production, a missing `RESEND_API_KEY` throws instead of silently marking
  the event delivered, so the outbox retries until mail is configured.

### 3.2 Events

- `order.created.buyer`
- `order.created.seller` (one per seller, scoped items)
- `order.status.buyer`
- `order.status.seller`
- `order.cash_collected.buyer`

### 3.3 Delivery triggers

- Immediately after order/status changes (`processOutboxSafely`, throttled).
- On `GET /api/notifications`.
- Optionally by external cron: `POST /api/cron/maintenance` with
  `X-Cron-Secret` or `Authorization: Bearer <CRON_SECRET>`.

There is no WebSocket or push worker in this release. The backend exposes
durable notification rows and both clients consume them through the REST inbox.

### 3.4 Inbox UI

- Web: `/shop/notifications` plus a bell/unread badge in `StoreNavbar`.
- Mobile: `/notifications` plus a bell/unread badge on the Shop home header and
  Account dashboard.
- Both support refresh, unread styling, mark-one-read on open and mark-all-read.
- Web dispatches a `notifications-updated` event so the navbar badge refreshes
  without a socket; mobile refreshes on screen focus and every 60 seconds.
- Order notifications deep-link to the buyer order or seller orders screen.
- `GET /api/notifications` exposes only the fields the inbox needs (no internal
  user ID or dedupe key).
- `PATCH /api/notifications` marks all of the user's notifications read.

## 4. Checkout idempotency and rate limiting

### Idempotency

- Table: `IdempotencyKey`, unique `(userId, key)`, 24-hour expiry.
- Same key + same payload → original order (201, `replay: true`).
- Same key + different payload → 409 `IDEMPOTENCY_CONFLICT`.
- Concurrent request → 409 `IDEMPOTENCY_IN_PROGRESS` (or replay once complete).
- A failed transaction marks the key `FAILED`, allowing a safe retry.
- Completion is committed atomically with the order.

Web checkout and mobile cart generate an `Idempotency-Key` per checkout attempt
and reuse it across network retries.

### Rate limiting

`ApiRateLimit` is a PostgreSQL fixed-window table. Order creation allows 15
checkouts per user per 10 minutes and returns `429` with `Retry-After`.
The same durable limiter is used for chat (15/min) and uploads (30/min).

## 5. Upload and image handling

`POST /api/upload` (authenticated, 30/min):

- max 5 files, 8 MB each;
- only JPEG, PNG or WebP;
- validates magic bytes, not filename or client MIME;
- decodes with `sharp`, rejects invalid/oversized dimensions (6000×6000 max,
  25 MP input limit);
- auto-rotates, resizes to 2400 px max, re-encodes to WebP;
- writes a random server-generated filename to `UPLOAD_DIR` (default
  `/app/uploads` in Docker);
- returns `{ urls, url }` (both shapes supported for mobile/web).

SVG, GIF, HTML and unknown formats are rejected. `GET /uploads/[filename]` only
serves `.jpg/.jpeg/.png/.webp`, with `nosniff`, a sandbox CSP and no active
content execution.

AI chat images are validated again in `src/lib/ai-images.ts` (max 3, 5 MB,
JPEG/PNG/WebP magic bytes) before forwarding to FastAPI. The Python service
revalidates and now deletes session image artifacts when the session is deleted.

## 6. Database changes

Migration: `prisma/migrations/20261212100000_add_fulfillments_outbox_idempotency`.

New models:

- `OrderFulfillment` (unique `orderId + sellerId`)
- `Notification` (unique `dedupeKey`)
- `OutboxEvent` (unique `dedupeKey`)
- `IdempotencyKey` (unique `userId + key`)
- `ApiRateLimit` (keyed fixed window)

Backfill:

- one fulfilment per existing `(order, seller)`;
- parent return/refund statuses map to `DELIVERED`;
- single-seller tracking is copied;
- already-paid COD orders receive `cashCollectedAt`;
- historical `paymentProvider` values are not rewritten.

`prisma migrate diff` reports no drift between the migrations and
`prisma/schema.prisma`.

## 7. Docker, secrets and persistence

### Build vs runtime

The Dockerfile no longer accepts secrets as build args. Only
`NEXT_PUBLIC_APP_URL` is a build argument. `LUCENT_BUILD=1` lets module-level
auth initialisation use a non-secret build placeholder; the runner stage has no
build env and fails at startup if runtime secrets are missing.

Runtime environment (from `docker-compose.yml` / orchestrator):

```
DATABASE_URL
BETTER_AUTH_URL
BETTER_AUTH_SECRET
GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET (optional)
RESEND_API_KEY / EMAIL_FROM
CHAT_BACKEND_URL
INTERNAL_API_KEY
NEXT_PUBLIC_APP_URL
UPLOAD_DIR=/app/uploads
CRON_SECRET (optional but required for /api/cron/maintenance)
```

Removed: `KHALTI_SECRET_KEY`, `KHALTI_BASE_URL`.

**Rotate any secrets that were previously exposed through image build args.**

### Persistent media

`uploads_data:/app/uploads` is mounted on the `nextjs` service. A container
recreation test confirmed the file survives. `server/artifacts` remains on
`artifacts_data` for deliberately retained AI artifacts.

## 8. Backup and restore

Scripts:

```bash
./scripts/backup.sh [output-directory]
CONFIRM_RESTORE=yes ./scripts/restore.sh backups/<stamp>
```

The backup contains:

- `database.dump` (`pg_dump -Fc`)
- `uploads.tar.gz`
- `artifacts.tar.gz` (when present)
- `SHA256SUMS`

Restore stops `nextjs`/`fastapi`, restores Postgres with `pg_restore --clean`,
restores media, and starts the services. Test on staging before production.
The backup scripts were syntax-checked; a full restore drill was not executed
against a staging host in this environment.

## 9. API contract changes

### `POST /api/orders`

- `paymentMethod` must be `cod` (or omitted).
- `Idempotency-Key` header required.
- Error codes: `IDEMPOTENCY_CONFLICT`, `IDEMPOTENCY_IN_PROGRESS`.
- Response includes `paymentMethod: "cod"`, `replay`, and the order with
  `fulfillments`.
- Cart is cleared server-side; clients no longer need a separate clear call.

### `GET /api/orders/[id]`

- Includes `fulfillments` with seller summary.
- Buyer, participating seller and admin only.

### `PATCH /api/orders/[id]`

- `cancel`, `request_return`, `request_refund` only.
- Admin arbitrary status writes removed from this endpoint (admin API owns them).

### `GET/PATCH /api/seller/orders`

- Seller-only (admin must use admin tools).
- `status` is the seller's fulfilment status; `orderStatus` is the parent.
- New fields: `fulfillmentId`, `cashCollectedAt`, `canMarkCashCollected`,
  `isMultiSeller`.
- New action: `mark_cash_collected`.
- Multi-seller return actions return 403 `MULTI_SELLER_RETURN`.

### `PATCH /api/admin/orders`

- Validates status/payment/refund values.
- Synchronises fulfilments and derives parent status.
- Cancellation goes through the same stock-safe cancellation service.
- Refund amount is bounded by the order total.

### `POST /api/upload`

- Returns `{ urls, url }`; only validated raster images.
- `GET /uploads/*` sets `nosniff` + sandbox CSP.

### `GET /api/notifications`, `PATCH /api/notifications/[id]`, `PATCH /api/notifications`

- Paginated inbox; `unread` count; mark read/unread.
- Bulk `PATCH /api/notifications { read: true }` marks all of the user's notices read.
- Responses omit `userId` and `dedupeKey`.

### `POST /api/cron/maintenance`

- Requires `CRON_SECRET`.
- Expires legacy gateway reservations, processes outbox, cleans idempotency keys.

### `DELETE /api/account`

Account deletion is implemented as retention-safe anonymisation, not a raw row
delete (the order history relations are deliberately `Restrict`).

- Requires `confirm: "DELETE"` and the account email.
- Email/password accounts require the current password; verification uses
  `auth.api.verifyPassword`.
- Google/OAuth-only accounts require a session created within the last 15
  minutes, matching Better Auth's fresh-session rule.
- Admins cannot delete through this endpoint.
- Active orders (including delivered-but-unpaid COD and open refunds) block
  deletion with 409 `ACTIVE_ORDERS`.
- Revokes all sessions and credentials, deletes addresses/cart/wishlist/reviews/
  routines/activity/notifications/idempotency records, and anonymises the user
  row.
- Retains orders for accounting/disputes but scrubs shipping address, phone,
  coordinates, notes and free-text reasons.
- Seller accounts archive and scrub products and the store profile while keeping
  order-item references valid.
- Deletes uploaded avatar/product/seller images from `UPLOAD_DIR` after commit.
- Queues `account.ai_cleanup` in the outbox; the dispatcher calls FastAPI
  `DELETE /chat/users/{user_id}` to remove every AI conversation and retained
  face/product photo, with retries if the AI service is unavailable.
- Clears both secure and non-secure Better Auth session cookies.
- Web: `/shop/account` danger zone. Mobile: `/delete-account` screen linked from
  Edit Profile.
- Better Auth's built-in `deleteUser` handler is disabled because it would hit
  the retention foreign keys.

## 10. Security upgrades

- Next.js `16.2.9` → `16.5.1` (all current applicable critical advisories).
- Better Auth / `@better-auth/expo` / Prisma adapter `1.6.22` → `1.7.30`.
- Mobile `getCookie()` is now awaited (1.7 async API).
- Public product/shop APIs no longer expose seller account email.
- Security headers added in `next.config.ts` (`nosniff`, frame deny, referrer,
  permissions policy, HSTS).
- FastAPI CORS disabled by default, `INTERNAL_API_KEY` required in production,
  prompt/LLM logging disabled unless `ADK_DEBUG_LOGS=1`.
- Chat error responses no longer leak backend/exception details.

## 11. Known remaining work

These are intentionally **not** claimed as fixed:

1. Push/WebSocket delivery is not implemented. In-app notifications + email are.
2. Multi-seller returns/refunds are admin-only by design; no per-seller return
   objects exist yet.
3. Legacy Khalti columns/values remain for historical orders. No gateway code
   is active.
4. Prisma 7 upgrade (remaining `@prisma/config`/`effect` advisories) was not
   performed; it is a separate migration project.
5. Mobile release configuration (API URL, dev-client removal, cleartext) and
   all store/legal documents remain outside this backend remediation.
6. A backup restore drill has not been run on staging.
7. HEIC chat images are rejected (only JPEG/PNG/WebP accepted).
8. Uploaded media is not tied to an owner table, so orphan cleanup is manual.
9. `CRON_SECRET` should be configured and `POST /api/cron/maintenance` scheduled
   every minute for prompt retries.
10. Seller accounts with open orders must finish them before deletion; this is
    intentional, not a defect.

## 12. Verification summary

| Check | Result |
|---|---|
| `npx tsc --noEmit` (root) | Pass |
| `npx tsc --noEmit` (mobile) | Pass |
| `npx prisma validate` | Pass |
| `npx prisma migrate diff ...` | No difference |
| `npm run build` | Pass (Next 16.5.1) |
| `npm test` | 13 unit tests pass |
| `npm run test:integration` | 14 tests pass against disposable Postgres |
| Docker image build | Pass |
| Container startup + migrations | Pass |
| `GET /api/products` / `/` in container | 200 |
| Upload valid JPEG / reject SVG | Pass |
| HTTP COD checkout / replay / conflict | 201 / 201 replay / 409 |
| HTTP cancel twice | 200 / 200, stock restored once |
| Concurrent cancel vs dispatch | Exactly one succeeds; state/stock consistent |
| HTTP account deletion (password) | 200, session cookies cleared, PII scrubbed |
| HTTP account deletion (wrong password) | 403 `INVALID_PASSWORD` |
| HTTP OAuth deletion (stale / fresh) | 403 `SESSION_NOT_FRESH` / 200 |
| AI cleanup outbox | Calls `DELETE /chat/users/{id}` and marks DONE |
| Persistent volume probe | Pass |
| Production dependency audit | 0 critical; 5 high (Prisma 7 / postcss) |
| Mobile audit | 1 critical in `cross-spawn` (Expo CLI build tooling, not runtime) |
