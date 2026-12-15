# Testing Strategy (MVP)

**Date:** 2026-12-14
**Goal:** enough evidence to trust an MVP release, not exhaustive coverage.
**Current automated baseline:** `npm test` 13/13 pass · root and mobile typecheck pass · `npm run build` passes · integration tests require `TEST_DATABASE_URL` (not set here) · mobile has no tests.

---

## 1. Test layers

| Layer | Tool | Command | What it must prove |
|---|---|---|---|
| Unit | node:test + tsx | `npm test` | order rules, idempotency, upload validation |
| Integration | node:test + disposable Postgres | `TEST_DATABASE_URL=... npm run test:integration` | checkout/stock/cancel/outbox/account deletion against a real DB |
| API contract | HTTP against a running app | see §4 | auth, ownership, status codes, no PII leakage |
| Web E2E smoke | browser (manual or Playwright) | §5 | the eight critical journeys |
| Mobile smoke | real Android + iPhone build | §6 | production binary works outside dev client |
| Store pre-submission | Play Console / TestFlight | §7 | reviewer can log in and use the app |
| Security regression | targeted scripts | §8 | IDOR, spoofed headers, rate limits |

## 2. Preconditions

- A seeded database (never the production DB).
- Demo accounts: buyer, seller (verified), admin.
- `TEST_DATABASE_URL` pointing at a throwaway Postgres.
- A production build with `EXPO_PUBLIC_API_URL` set to a reachable HTTPS origin.

## 3. Critical user journeys (must pass before launch)

**J1 Buyer purchase (COD)**
1. Sign up → onboarding → browse → add to cart → checkout with a pinned delivery location → place order.
2. Expected: order created once; cart cleared; stock decremented; buyer + seller notifications.
3. Re-submit with the same idempotency key → same order (`replay`), no duplicate.
4. Refresh/reopen → order persists.

**J2 Seller fulfilment**
1. Seller signs in → sees the order → confirm → ship with tracking → deliver.
2. Mark cash collected → parent order becomes `PAID`.
3. Expected: parent status derived correctly; buyer notified each step.

**J3 Cancellation**
1. Buyer cancels a pending order; repeat cancel.
2. Expected: stock restored exactly once; second call is a no-op.

**J4 Return/refund**
1. Delivered order → buyer requests return → seller/admin approves → refunded.
2. Multi-seller order → seller action rejected with `MULTI_SELLER_RETURN`.

**J5 Auth boundaries**
1. User A cannot read/patch user B's order, address, cart, routine, notification (change the id).
2. Buyer cannot call `/api/admin/*` or `/api/seller/*` (expect 401/403).
3. Logout then reopen → signed out; stale cookie redirects to sign-in.
4. Password reset invalidates old sessions.

**J6 Account deletion**
1. Delete with wrong password → 403 `INVALID_PASSWORD`.
2. Delete with active order → 409 `ACTIVE_ORDERS`.
3. Delete with correct password → 200, session cookies cleared, PII scrubbed, order retained, AI cleanup event queued.
4. Google-only account: stale session → 403 `SESSION_NOT_FRESH`; fresh → 200.

**J7 AI advisor**
1. Send text, send an image (JPEG/PNG/WebP), reject an oversized/unsupported file.
2. Restart the API → conversation history persists.
3. Delete a conversation → its artifacts are gone.

**J8 Uploads**
1. Valid JPEG/PNG/WebP → stored as WebP.
2. SVG/HTML/fake extension/oversized → rejected.
3. `GET /uploads/<random>.svg` → not served.

## 4. Backend / API checklist

| Case | Expected |
|---|---|
| `POST /api/orders` without `Idempotency-Key` | 400 |
| Same key, different payload | 409 `IDEMPOTENCY_CONFLICT` |
| Concurrent same key | one order; other 409 in-progress or replay |
| Non-COD `paymentMethod` | 400 |
| Out-of-stock item | 409, no partial order, no stock change |
| Client-supplied price | ignored/recomputed |
| `?page=abc` | 400 (after R-39) not 500 |
| Cart PATCH `quantity:"abc"` | 400 (after R-39) not 500 |
| Cron without secret | 401; with wrong secret | 401 |
| Upload without session | 401 |
| Review without purchase | 403 |
| Notifications response | no `userId`/`dedupeKey` |
| Seller GET order | only own items/fulfilment (after R-20) |

## 5. Web smoke matrix

Browsers: Chrome, Firefox, Safari (macOS/iOS), Android Chrome. Widths: 360, 768, 1280, 1440.

- Landing page, shop list, product page, store page, cart, checkout, success, orders, order detail, wishlist, routine, notifications, account, AI chat, seller dashboard, admin tabs.
- Each: loads, no console error, empty state, loading state, and a forced API failure shows an error (after R-35).
- Keyboard-only pass on checkout and account dialogs; visible focus.
- Refresh on a nested route (e.g. `/shop/orders/<id>`) does not 404.

## 6. Mobile smoke matrix

Devices: one small Android (≤5.5"), one modern Android, one small iPhone (SE-class), one large iPhone. OS versions at the app's declared minimum and latest.

| Case | Expected |
|---|---|
| Cold start | splash → welcome or session-based redirect |
| Sign up / in / out | session in SecureStore; logout returns to auth |
| Onboarding gate | customer without onboarding is redirected |
| Catalog, product, cart, checkout | works against HTTPS API |
| Order list/detail/cancel/return | works |
| Notifications | unread badge; mark read |
| AI chat | streams; history; image attach |
| Permissions | deny location/photos → clear message, no crash |
| Offline / airplane mode | error message, retry works, no duplicate order |
| Background/foreground | state restored; no duplicate requests |
| Android back button | correct navigation |
| Deep link `lucent://` | opens the right screen |
| Large font / small screen | no clipped primary buttons |
| Release build | no dev menu, no cleartext, API is HTTPS |

## 7. Store pre-submission smoke

- Fresh install from the internal testing track / TestFlight.
- Reviewer demo account signs in and reaches the main value (browse → cart → order; AI chat).
- Privacy policy, terms and account-deletion pages open from the app and from a logged-out browser.
- Permissions prompts show the intended text.
- No crash on cold start, rotation, or backgrounding.
- Screenshots match the shipped build.

## 8. Security regression cases

- IDOR sweep with two accounts on every `[id]` route (orders, routines, notifications, addresses, cart items, chat sessions).
- `x-forwarded-for` spoofing does not bypass the durable limiter.
- `/api/admin/*` with a customer session → 403.
- Session cookie flags: `HttpOnly`, `Secure`, `SameSite` in production.
- Upload polyglot and path traversal (`../`, absolute paths, `.svg`, `.html`).
- Account linking scenario from R-16.
- No secret in the mobile/web bundle (`grep` for key names in build output).

## 9. Network failure scenarios

Simulate with browser devtools (offline, slow 3G) and a proxy:
- Checkout request times out → retry with the same idempotency key creates one order.
- AI stream drops mid-answer → error bubble, retry works.
- Image upload interrupted → no partial DB row.
- Session expires mid-action → redirect to sign-in, no data loss beyond the unsaved form.

## 10. Regression suites to run on every change

1. `npx tsc --noEmit` (root) and `cd mobile && npx tsc --noEmit`.
2. `npm test`.
3. `TEST_DATABASE_URL=... npm run test:integration`.
4. `npm run build`.
5. `npx eslint src tests` (once R-01 lands).
6. Manual J1 + J5 + J6 on a staging build for auth/order changes.

## 11. Entry/exit criteria

**Entry:** staging deployed, demo accounts seeded, test DB available, production build installed.
**Exit:** J1–J8 pass on web; §6 passes on Android and iOS release builds; no open P0/P1; known issues documented in the runbook.
