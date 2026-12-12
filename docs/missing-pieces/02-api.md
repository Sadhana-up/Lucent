# 02 — Backend APIs

Read-only inventory of every route handler under `src/app/api/**` plus the two FastAPI endpoints. Auth key: **Public** = no session check · **Sess** = any authenticated user · **Seller** = role `seller|admin` + existing SellerProfile · **Admin** = `requireAdmin` · **Key** = optional internal API key. Callers: **W** = `src/` · **M** = `mobile/src/` · **indirect** = redirect/URL rather than explicit fetch.

## A. Endpoint inventory (39 endpoints)

| # | Method / path | Handler (file:line) | Auth | Request → response | Error handling | Callers |
|---|---|---|---|---|---|---|
| 1 | GET+POST `/api/auth/[...all]` | `src/app/api/auth/[...all]/route.ts:4` | Better Auth | plugin shapes | plugin | W `auth-client`, M `auth-client.ts:25-46` |
| 2 | GET `/api/categories` | `api/categories/route.ts:13` | Public | → `Category[]`; auto-seeds 6 defaults (:4-11,19-31) | 500 | W admin:163, seller/new:54, seller/edit:61, shop:42; M |
| 3 | POST `/api/categories` | `api/categories/route.ts:40` | **NONE** | `{name,description?,image?}` → 201 | 400 name, 500 | W admin:239; M dashboard:255 |
| 4 | GET `/api/shops` | `api/shops/route.ts:4` | Public | `?search&verified` → shops + counts/3 products | 500 | W shops/page:34; M |
| 5 | GET `/api/shops/[slug]` | `api/shops/[slug]/route.ts:4` | Public | slug → shop + products + ratings | 404/500 | W shops/[slug]:33; M |
| 6 | GET `/api/products` | `api/products/route.ts:6` | Public | `?search&category&skinType&minPrice&maxPrice` → products + avgRating (:41-75) | 500 | W shop/page:41, shop-client:75; M |
| 7 | POST `/api/products` | `api/products/route.ts:82` | Sess + role seller/admin + profile (:88-107) | 12 fields + images[] → 201 | 400/403/500 | W seller/new:91; M new-product |
| 8 | GET `/api/products/[slug]` | `api/products/[slug]/route.ts:6` | Public | slug → product + reviews + avgRating; **hard-filters ACTIVE** (:13-14) | 404/500 | W shop/[slug]:96, seller/edit:62; M |
| 9 | PUT `/api/products/[slug]` | `api/products/[slug]/route.ts:54` | Sess + owner-by-seller.userId or admin (:77-80) | partial; images[] replace (:113-124) | 400/401/403/500 | W seller/edit:104; M |
| 10 | DELETE `/api/products/[slug]` | `api/products/[slug]/route.ts:154` | Sess + owner/admin (:177-180) | slug → `{success}`, hard delete | 401/403/404/500 | W seller/products:57; M |
| 11 | GET `/api/products/[slug]/reviews` | `api/products/[slug]/reviews/route.ts:22` | Public (session optional) | → `{reviews,avgRating,reviewCount,eligibility}` | 404/500 | W `product-reviews.tsx:55` (**dead component**) |
| 12 | POST `/api/products/[slug]/reviews` | `api/products/[slug]/reviews/route.ts:84` | Sess + rate limit + verified purchase (:91-132) | `{rating,comment}` → Review (upsert) | 400/401/403/429/500 | **No client calls POST here** |
| 13 | GET `/api/reviews` | `api/reviews/route.ts:5` | Public | `?productId` → `Review[]` | 400/500 | M `getReviews` (unused); W uses #8 |
| 14 | POST `/api/reviews` | `api/reviews/route.ts:31` | Sess only | `{productId,rating,comment}` → Review | 400/401/500 | W `shop/[slug]/page.tsx:66`; M `submitReview` |
| 15 | GET `/api/orders` | `api/orders/route.ts:159` | Sess, own | → own `Order[]` + items + images | 401/500 | W orders:37, checkout/success:39; M |
| 16 | POST `/api/orders` | `api/orders/route.ts:13` | Sess | `{items,shippingAddress,contactPhone,notes?,paymentMethod?}` → order + paymentUrl | 400/401/500 | W checkout:93; M cart:67 |
| 17 | GET `/api/orders/[id]` | `api/orders/[id]/route.ts:5` | Sess + owner **or** admin **or** seller-of-item (:44-59) | id → Order + items + seller | 401/403/404/500 | M only; W server component reads Prisma directly (`shop/orders/[id]/page.tsx:20-34`) |
| 18 | PATCH `/api/orders/[id]` | `api/orders/[id]/route.ts:68` | Sess; **non-owner has no check** (:93-104) | expects `{status,paymentStatus}` → Order | 400/401/403/404/500 | W orders:52 `{status}`, detail:113 `{action}`; M cancelOrder |
| 19 | GET `/api/seller/orders` | `api/seller/orders/route.ts:46` | Seller | → seller-scoped orders (:56-74) | 401/403/500 | W dashboard:58, seller/orders:72; M |
| 20 | PATCH `/api/seller/orders` | `api/seller/orders/route.ts:125` | Seller | `{orderId,action,status?,reason?,trackingNumber?,carrier?}` | 400/401/403/404/500 | W seller/orders:102; M `:155` (defaults to set_status) |
| 21 | GET `/api/seller/products` | `api/seller/products/route.ts:5` | Sess (no explicit role) | → own products (:15-33) | 401/500 | W dashboard:59, seller/products:41; M |
| 22 | GET `/api/seller/profile` | `api/seller/profile/route.ts:6` | Sess | → own SellerProfile + `_count` | 401/500 | W dashboard:60, profile:48; M |
| 23 | POST `/api/seller/profile` | `api/seller/profile/route.ts:32` | Sess; **any user self-promotes** (:96-100) | 6 store fields → SellerProfile upsert | 400/401/500 | W seller/profile:92; M |
| 24 | GET `/api/addresses` | `api/addresses/route.ts:6` | Sess, own | → `Address[]` | 401/500 | W account:92; **M none** |
| 25 | POST `/api/addresses` | `api/addresses/route.ts:25` | Sess, own | validated fields → 201; first/default resets others (:39-65) | 400/401/500 | W account:161; **M none** |
| 26 | PATCH `/api/addresses/[id]` | `api/addresses/[id]/route.ts:8` | Sess + owner (:16-21) | partial → Address | 400/401/404/500 | W account:162,187 |
| 27 | DELETE `/api/addresses/[id]` | `api/addresses/[id]/route.ts:52` | Sess + owner | id → `{success}`; reassigns default | 401/404/500 | W account:182 |
| 28 | PATCH `/api/profile` | `api/profile/route.ts:6` | Sess, own | `{name,phone}` only → subset user | 400/401/500 | W account:113; **M none** |
| 29 | POST `/api/upload` | `api/upload/route.ts:6` | Sess (no role) | multipart `file`×N → `{urls:"/uploads/..."}`; writes `cwd()/uploads` | 400/401/500 | W `image-upload.tsx:48`; **M none** |
| 30 | GET `/uploads/[filename]` | `api/uploads/[filename]/route.ts:5` | Public | file bytes, guessed MIME, immutable cache | 404/500 | indirect via #29 URLs; M `resolveImageUrl` (api.ts:18-23) |
| 31 | GET `/api/payment/khalti/return` | `api/payment/khalti/return/route.ts:16` | Public; verifies pidx via lookup (:58-64) | `?pidx&purchase_order_id` → 302 success/failed | redirects | indirect (`return_url` in #16:111) |
| 32 | POST `/api/chat` | `api/chat/route.ts:10` | Sess + IP rate limit (:11-45) | `{session_id?,message,images?}` → SSE passthrough (:104-115) | 400/401/429/502 | W chat/page:523; M `streamChatMessage` (api.ts:289) |
| 33 | GET `/api/admin/stats` | `api/admin/stats/route.ts:5` | Admin | counts + revenue + recent 8 | 401/403/500 | W admin:116; M |
| 34 | GET `/api/admin/users` | `api/admin/users/route.ts:5` | Admin | `?search&role` → `User[]` | 401/403/500 | W admin:150; M |
| 35 | PATCH `/api/admin/users` | `api/admin/users/route.ts:57` | Admin | `{userId,role?,banned?,banReason?}` → user | 400/401/403/500 | W admin:194,213; M |
| 36 | GET `/api/admin/sellers` | `api/admin/sellers/route.ts:5` | Admin | → `SellerProfile[]` | 401/403/500 | W admin:136; M |
| 37 | PATCH `/api/admin/sellers` | `api/admin/sellers/route.ts:29` | Admin | `{sellerId,isVerified}` → seller | 400/401/403/500 | W admin:175; M |
| 38 | POST `/chat/stream` (FastAPI) | `server/main.py:341` | optional `X-API-Key` (disabled when env empty, :80-86) + per-IP limit | `ChatRequest` → SSE frames | 401/429/inline error | indirect via #32 |
| 39 | GET `/health` (FastAPI) | `server/main.py:382` | Public | `{status:"ok"}` | none | none in repo |

**Unmatched calls:** no client call targets a nonexistent route. Unused endpoints: #12 (gated review POST), #17 (web uses direct Prisma), #39. `POST /api/categories` is authenticated only by convention. Next.js 16 dynamic params are handled correctly (`params: Promise<...>` + `await`, e.g. `products/[slug]/route.ts:8,11`).

---

## B. Findings

### API-001 — Order PATCH has no ownership check for non-owners · P0 / S · Broken (verified by lead agent)
- **Current state:** `src/app/api/orders/[id]/route.ts:93-104` wraps the customer restriction in `if (isOwner && userRole !== "admin" && userRole !== "seller")`. A logged-in non-owner skips the block and `:106-112` writes any `status`/`paymentStatus` to any order id.
- **Gap:** any account can mark another user's order PAID/REFUNDED/DELIVERED; breaks order tracking, refund oversight and trust.
- **Implementation:** require owner/admin/seller-of-item before any update; use `lib/orders.ts` transition guards; combine with API-002 rewrite. Touch `api/orders/[id]/route.ts`, `src/lib/orders.ts`. **Dependencies:** SCHEMA-17, API-002. **Acceptance:** a non-owner PATCH returns 403 and writes nothing; role/seller claims are re-verified server-side.

### API-002 — Order PATCH ignores `{action,reason}`; cancel/return/refund are no-ops · P1 / S · Broken (verified)
- **Current state:** `order-detail-client.tsx:107-127` POSTs `{action:"request_return"|"request_refund"|..., reason}`; `api/orders/[id]/route.ts:83` destructures only `status`/`paymentStatus` → empty `updateData` → Prisma no-op with 200. UI refreshes and shows success. `orders/page.tsx:52-56` uses `{status:"CANCELLED"}` correctly (only detail page broken). Seller-side cancel does create a refund request (`api/seller/orders/route.ts:172-180`).
- **Gap:** buyers cannot actually cancel/return/refund from order detail; `returnRequestedAt`/`refundRequestedAt` are never set from the client.
- **Implementation:** action-based handler + `canCancelOrder`/`canRequestReturn`/`canRequestRefund` (`src/lib/orders.ts:26-48`) + notifications; mobile parity. **Dependencies:** API-001, SCHEMA-17. **Acceptance:** each action writes the corresponding field + an `OrderEvent` and sends mail; negative cases return 400.

### API-003 — Category creation unauthenticated; GET mutates the DB · P1 / S · Broken (verified)
- **Current state:** `api/categories/route.ts:40-68` has no session/role check; GET auto-seeds 6 defaults when empty (:19-31); duplicate slug/name yields an unhandled 500 (:54-61).
- **Implementation:** `requireAdmin` on POST; add PATCH/DELETE; retire the built-in fixture in favour of the shared seed reference fixture. **Dependencies:** SEED-006, ADMIN-004/011. **Acceptance:** anonymous POST returns 401; GET is side-effect free on a seeded DB.

### API-004 — Live review route bypasses purchase verification and rate limiting · P1 / S · Broken
- **Current state:** `api/reviews/route.ts:31-82` needs only a session; `Math.round(rating)` rounds 4.6→5 (:44,60,74); never sets `isVerified`; no rate limit. Correct route `api/products/[slug]/reviews/route.ts:8-20,84-153` has purchase check + rate limit but no writer. UI claims "verification review published" (`shop/[slug]/page.tsx:77`).
- **Implementation:** delete the ungated POST or delegate to the gated handler; wire `product-reviews.tsx` into the live page; mobile switch to the gated route. **Dependencies:** SCHEMA-21, XCUT-011. **Acceptance:** every `isVerified` row joins an OrderItem; duplicate submissions are rejected; no client can review an unpurchased product.

### API-005 — Role/ban fields written raw, bypassing admin plugin · P1 / S · Broken
- **Current state:** `api/admin/users/route.ts:69-76` copies arbitrary role strings and booleans into Prisma; plugin configured at `auth.ts:248-253` exposes ban/unban/impersonate/setRole; no `authClient.admin.*` call sites; `banExpires` never set; raw writes skip session revocation.
- **Implementation:** call plugin endpoints from the admin UI; whitelist roles; keep direct DB access for read-only lists. **Dependencies:** SCHEMA-01/03, ADMIN-003/005/006. **Acceptance:** ban revokes sessions and supports expiry; role changes are validated and audited.

### API-006 — Chat sessions cross-user; FastAPI can be called directly · P1 / M · Broken
- **Current state:** `api/chat/route.ts:79-84` forwards no user id; `server/main.py:186` hardcodes `web-client`; client `session_id` unvalidated (:254-257, :361); `_verify_api_key` no-ops when env unset (:82-83); CORS `allow_origins=["*"]` (:241-246); `InMemoryRunner` (:234).
- **Implementation:** forward authenticated `session.user.id` as `user_id`; derive/validate session ownership server-side; require the internal key; restrict CORS; DB-backed session service. **Dependencies:** AI-001/002, SCHEMA-24. **Acceptance:** a foreign `session_id` returns 403; port 8000 rejects unauthenticated calls; history survives restart.

### API-007 — Any authenticated user can become a seller · P1 / S · Broken
- **Current state:** `api/seller/profile/route.ts:74-100` upserts a profile then sets `role:"seller"`; `api/products/route.ts:92-107` checks role + profile, not `isVerified`.
- **Implementation:** seller application → admin approval (SCHEMA-05); separate `BuyerProfile` from seller role so a user can be both. **Dependencies:** ADMIN-002, SELL-007, DATA-029. **Acceptance:** publishing requires approved verification.

### API-009 — Stock never reserved/decremented; expiry sweep has no caller · P0 / M · Broken (verified)
- **Current state:** schema fields `Order.reservationExpiresAt` (:200), `OrderItem.stockReserved` (:240); helpers `src/lib/inventory.ts:15-57` (`RESERVATION_TTL_MS`, `InventoryError`, `releaseOrderStock`, `releaseExpiredReservations`). `POST /api/orders` (:71-95) sets neither field and never decrements stock; `khalti/return/route.ts:88` only nulls the expiry; `releaseOrderStock()` selects `stockReserved:true` → zero rows. No caller of `releaseExpiredReservations`, no cron (`vercel.json` absent), no `decrement` in `src/`.
- **Implementation:** atomic claim in the order transaction; set TTL; job or lazy expiry sweep; concurrency test. **Dependencies:** SCHEMA-12/19. **Acceptance:** stock cannot go negative under concurrent checkout; abandoned carts release stock within TTL.

### API-010 — COD path skips seller notification; gateway failure silently downgrades · P1 / M · Partial
- **Current state:** `api/orders/route.ts:68,97-102` returns 201 immediately for COD/unconfigured Khalti; `notifySellersForOrder` is called only in `khalti/return/route.ts:96-99`; initiation failure is caught and rewritten to COD with `fallback:true` (:132-151).
- **Implementation:** notify sellers on both paths; surface gateway failure to the buyer with a retry option. **Dependencies:** API-009. **Acceptance:** COD orders appear in seller UI; Khalti failures are explicit.

### API-011 — Refunds are DB-only; no Khalti refund call or webhook · P1 / M · Missing
- **Current state:** `src/lib/khalti.ts` exports only `initiateKhaltiPayment` (:108) and `lookupKhaltiPayment` (:117); `KhaltiLookupResponse.refunded` field declared (:50) but unused. Seller `mark_refunded` sets flags only (`api/seller/orders/route.ts:240-249`); buyer request is inert (API-002).
- **Implementation:** `POST /api/payment/khalti/refund`, gateway webhook, `Refund` model, partial refunds. **Dependencies:** SCHEMA-18, API-002. **Acceptance:** no paid Khalti order becomes REFUNDED without a gateway reference.

### API-012 — Order placement has no quantity/stock/duplicate validation · P1 / S · Missing
- **Current state:** `api/orders/route.ts:49-66` loops client items unvalidated; negative/fractional/huge quantities accepted; `MAX_QUANTITY_PER_PRODUCT` in `src/lib/orders.ts:1` never imported; ignores `product.status` and `discountPrice`; no duplicate productId check; orderNumber is `Date.now()` tail + 3 random digits (:69) → unique collision = generic 500.
- **Implementation:** zod validation + integer range + duplicate merge + status/stock check + UUID-based order number. **Acceptance:** invalid payloads return field-level 400; collisions impossible.

### API-013 — Product DELETE cascades order lines and reviews · P1 / S · Broken
- **Current state:** `api/products/[slug]/route.ts:182-184` hard-deletes; schema cascades `OrderItem`/`Review` (`schema.prisma:243,259-260`); status is unvalidated so "ARCHIVED" is accepted but not honored by list filters.
- **Implementation:** archive-only endpoint + `Restrict` cascades + snapshots. **Dependencies:** SCHEMA-10/20, SELL-002. **Acceptance:** order totals still reconcile after a product is archived.

### API-014 — `/api/seller/products` is GET-only, no explicit role check · P2 / S · Partial
- **Current state:** `api/seller/products/route.ts:7-33` derives ownership from `sellerProfile.findUnique({userId})`; create/update/delete live on `/api/products` and `/api/products/[slug]`, which do enforce owner/admin.
- **Implementation:** add explicit seller role guard and server-side cart/inventory endpoints. **Acceptance:** a customer with stale profile data cannot list seller products.

### API-015 — skinType/skinConcerns raw strings; arrays rejected with generic 500 · P2 / M · Partial
- **Current state:** `String?` fields passed straight to Prisma (`api/products/route.ts:162-163`, `[slug]/route.ts:135-136`); array value → generic `500 {error:"Failed to create product"}` (:181-183). No dedicated `skinConcerns` filter param (only free-text `search` :23).
- **Implementation:** normalized join tables + explicit filter params; typed validation. **Dependencies:** SCHEMA-07. **Acceptance:** an array of concerns is accepted and filters exactly.

### API-016 — Upload has no storage abstraction and no delete · P2 / M · Partial
- **Current state:** `api/upload/route.ts:23-53` writes raw buffers to `cwd()/uploads`, trusts client `file.type`, returns local URLs; `output:"standalone"` + local disk = files lost across deploys; no DELETE route; orphan files on product delete; no size cap/compression/magic-byte check.
- **Implementation:** object storage key in `ProductImage.storageKey`; signed upload + delete endpoints; MIME/size validation. **Dependencies:** SCHEMA-13, SELL-003. **Acceptance:** deleting a product removes its files; images survive redeploy.

### API-017 — No pagination/sorting on any list endpoint · P1 / M · Missing
- **Current state:** `GET /api/products` returns the whole active catalog with fixed `createdAt desc` (:41-61); no `skip/take/page/sort` tokens anywhere under `src/app/api`; only hardcoded `take:8` (`admin/stats:45,57`) and `take:3` (`shops:29,31`); web/mobile render all rows.
- **Implementation:** `page/limit/sort` params + `{items,total,page}` envelope on products, shops, orders, reviews, admin lists; `onEndReached` on mobile. **Acceptance:** a 10k-product catalog pages without transferring everything.

### API-018 — Cart/wishlist client-only · P2 / M · Missing
- **Current state:** web `localStorage["lucent_cart"]` (`shop/cart/page.tsx:48,71,79`; `checkout/page.tsx:62,118`); mobile SecureStore (`cart-context.tsx:28-55`); no `/api/cart` or `/api/wishlist` (grep: zero matches); no models.
- **Implementation:** server cart + wishlist endpoints; merge guest cart on sign-in; revalidate price/stock. **Dependencies:** SCHEMA-23, BUY-004. **Acceptance:** cart survives device change; stale price cannot be checked out.

### API-019 — Skin profile storage but no write API · P2 / S · Missing
- **Current state:** `User.skinType`/`onboardingCompleted` exist (`schema.prisma:40-41`, `auth.ts:151-163`), seeded true, but `PATCH /api/profile` accepts only name/phone (`api/profile/route.ts:13-16`); no `/api/skin-profile`.
- **Implementation:** `PATCH /api/skin-profile` + history; agent tool calls it. **Dependencies:** SCHEMA-02, AI-003. **Acceptance:** profile persists and is returned to the agent.

### API-020 — Notifications are email-only · P2 / M · Missing
- **Current state:** `lib/order-notifications.ts:118-193` and `lib/email.ts:174-345` send mail; no Notification model/endpoint (grep across `src/app/api` = 0).
- **Implementation:** notification model + endpoints + web inbox + Expo push. **Dependencies:** SCHEMA-23, MOB-012, XCUT-021. **Acceptance:** order status changes create an in-app row and push.

### API-021 — Seller analytics/payout endpoints absent · P2 / M-L · Missing
- **Current state:** only global admin aggregates (`api/admin/stats/route.ts:13-104`); no `/api/seller/analytics`, `/api/seller/payouts`; grep `payout|analytics` in API/schema/mobile = 0.
- **Implementation:** per-seller revenue/orders/refunds/payout status endpoints; commission rules. **Dependencies:** SCHEMA-16, SELL-011. **Acceptance:** seller can see net earnings per order.

### API-022 — Buyer return/refund endpoints missing or inert · P2 / M · Missing
- **Current state:** helpers `canCancelOrder`/`canRequestReturn`/`canRequestRefund` (`lib/orders.ts:26-48`) used only client-side (`order-detail-client.tsx:103-105`); seller approval path exists (`seller/orders/route.ts:199-249`); no admin moderation.
- **Implementation:** action endpoints (API-002) + return entity + admin review. **Dependencies:** API-002, SCHEMA-18. **Acceptance:** full return lifecycle from request to refund with timestamps.

### API-023 — Coupons and CSV import/export absent · P2 / M · Missing
- **Current state:** grep `coupon|csv|import|export` across `src/app/api`, schema, `server/main.py` = 0 endpoints/models; only `Product.discountPrice` exists.
- **Implementation:** coupon CRUD + validation at checkout; seller CSV import/export using the same typed fixture schema as the seeder. **Dependencies:** SCHEMA-23, SEED-011. **Acceptance:** a 500-row CSV imports with per-row validation and a downloadable template.

### API-024 — Admin impersonation missing at app layer · P2 / S · Missing
- **Current state:** `Session.impersonatedBy` in schema (:60) and plugin mounted (`auth.ts:248-253`), but grep `impersonat` / `authClient.admin` in `src/app/api` and clients = 0.
- **Implementation:** wire plugin endpoints + audit UI. **Dependencies:** SCHEMA-03, ADMIN-006. **Acceptance:** impersonation is visible and revocable.

### API-025 — Chat image inputs unbounded · P3 / S · Partial
- **Current state:** comment says "up to 3 images" (`server/main.py:257`) but no count/size/mime check; base64 decoded at :276 before the `try` at :304; artifacts use client `session_id` in the path (:275).
- **Implementation:** validate count/bytes/MIME; move decode inside the guarded stream; private object keys. **Dependencies:** AI-005, AI-001. **Acceptance:** malformed images produce an SSE error frame, not a broken stream.

### API-026 — Rate limiting shared-bucket and in-memory · P3 / S · Partial
- **Current state:** `lib/rate-limit.ts:53-57` falls back to key `"local"` when `x-forwarded-for` is absent; `server/main.py:73-77` falls back to `"unknown"`; both stores process-local; Prisma `rateLimit` table used only by Better Auth, not by these limiters; chat headers hardcode `15` (`api/chat/route.ts:22,112`).
- **Implementation:** shared persistent store; per-user quotas; separate limits for image turns. **Acceptance:** limits survive restart and are per user, not per process.

### API-027 — Inconsistent, unhelpful error contract · P3 / S · Partial
- **Current state:** mix of `NextResponse.json`, `Response.json` (`admin/stats:79,107`), raw `Response` (`chat:15-26,34-44`); all failures `{error:string}` with no code/field details (duplicate slug → generic 500 at `products/route.ts:148`).
- **Implementation:** shared error helper `{code,message,fields?}`; map Prisma unique violations to 409. **Acceptance:** clients can distinguish validation/auth/conflict without parsing strings.

---

## C. Searched-and-absent list

Terms checked with no matching route/handler: `cart`, `wishlist` (API/schema), `coupon`, `csv`, `import`, `export`, `notification`, `payout`, `analytics`, `impersonat`, `skin-profile`, `sort`, `sortBy`, `page=`, `limit=`, `skip:`, `archive`, `reserveStock`, `decrement`, `releaseExpiredReservations` call sites, `authClient.admin`, `admin.ban|unban|impersonate|setRole`, `vercel.json`/cron config, `src/pages/api/**`. Only `/chat/stream` and `/health` exist in `server/main.py`. No client call resolves to a nonexistent handler.
