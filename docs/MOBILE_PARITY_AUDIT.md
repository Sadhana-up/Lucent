# Web ↔ Mobile Parity & Gap Audit

**Date:** 2026-11-27
**Method:** read-only static analysis of `git status`, `git diff`, the current working tree, and every route/file under `E:\Lucent\mobile\src`. No device, emulator, database or browser session was used for this document.
**Purpose:** record exactly what the current uncommitted web changes implemented, and what is still missing or broken in the Expo mobile app so the next work session has a single source of truth.

---

## 1. Executive summary

- The working tree contains a **large web-only implementation pass**: ~67 modified tracked files, 9 deleted mock files, ~60 untracked paths, ~5,385 insertions / ~5,082 deletions.
- **Zero files under `mobile/` or `server/` were changed.** Every new web feature is currently web-only.
- The mobile app has a convincing skin (17 routes, catalog, cart, chat, order detail, embedded seller/admin panels) but its data layer still assumes the **old API contracts**:
  - `GET /api/products`, `/api/orders`, `/api/seller/products`, `/api/admin/users`, `/api/admin/sellers` now return **envelopes** (`{products,…}`, `{orders,…}`, …) while mobile expects bare arrays → lists can crash or silently render empty.
  - Mobile order cancel sends `{status:'CANCELLED'}`; the live API requires `{action:'cancel'}` → cancel is a no-op/400.
  - Mobile review POST targets `/api/reviews`, which is now a **410 stub**; the real gated route is `/api/products/[slug]/reviews` → reviews silently fail.
- **Completely absent on mobile:** onboarding/skin-profile persistence, `/api/profile`, server cart, wishlist, the new daily routine builder, return/refund flows, Khalti return handling, push/in-app notifications, audit log, impersonation, admin order moderation, product editing, real image upload, legal/help pages, and error/not-found screens.
- **Explicitly mock/bullshit on mobile:** seller role at signup (`initialRole`, ignored by the server), local skin-type pills ("Combination") with a claim that they tailor the app, hardcoded `Rs.150` shipping that is never charged, fake "Verified Member" review authors, fabricated seller names, `stock || 99` fallbacks, hardcoded ban reason, 250 ms "simulate data load", 5.6 s artificial splash, and a welcome-screen pH ruler that writes nothing.

**One-line verdict:** mobile is roughly at the pre-audit state described in `docs/missing-pieces/06-mobile.md`; the new web backend has moved ahead of it, and the first mobile job is **contract repair + onboarding/profile + routine parity**, not new features.

---

## 2. What the git diff actually implemented (web)

### 2.1 Schema and migrations

Two new migrations exist and are recorded locally (9 total; `prisma migrate status` = up to date):

| Migration | Adds |
|---|---|
| `prisma/migrations/20261127120000_align_schema_with_current_models/migration.sql` | `Cart`, `CartItem`, `Wishlist`, `RecentlyViewed`, `AuditLog`, `OrderEvent`; decimal money; order subtotal/shipping/discount/currency and lifecycle/refund fields; `OrderItem` snapshots with backfill; `Product.deletedAt/publishedAt`; `ProductImage.sortOrder/altText`; `Review.orderItemId` + unique `(productId,userId)` after dedupe; `SellerProfile.verifiedAt`; `user.phoneVerified/skinConcerns`; drops `initialRole` and the unused `Role` enum; switches order/review/product FKs to `Restrict`. |
| `prisma/migrations/20261127130000_add_daily_routines/migration.sql` | `Routine`, `RoutineStep`, `RoutineCompletion` with unique `(routineId,productId,timeOfDay)` and `(stepId,day)`. |

`prisma/schema.prisma` is the source of truth; money is `Decimal @db.Decimal(12,2)`.

### 2.2 New and changed web endpoints

| Endpoint | Auth | Change |
|---|---|---|
| `GET/POST/PATCH/DELETE /api/cart` | session | New server-side cart, qty 1–20, price/stock revalidation. |
| `GET/POST /api/wishlist` | session | New paginated list + toggle. |
| `GET/POST /api/routines` | session | New routine list/create, with `template:true` starter routine. |
| `GET/PATCH/DELETE /api/routines/[id]` | session + owner | New. |
| `POST/PATCH /api/routines/[id]/steps` | session + owner | New add / bulk reorder. |
| `PATCH/DELETE /api/routines/[id]/steps/[stepId]` | session + owner | New. |
| `POST /api/routines/[id]/complete` | session + owner | New daily check-off toggle. |
| `GET /api/routines/[id]/suggestions` | session + owner | New profile-ranked product suggestions. |
| `GET /api/admin/audit` | admin | New. |
| `POST/DELETE /api/admin/impersonate` | admin / session | New Better Auth impersonation + audit + banner. |
| `GET/PATCH /api/admin/orders` | admin | New moderation queue with status/payment/refund/tracking. |
| `GET/POST/PATCH/DELETE /api/categories` | public GET, admin writes | New taxonomy CRUD and soft-disable. |
| `GET/PATCH /api/profile` | session | Adds `skinType`, `skinConcerns`, `onboardingCompleted`. |
| `GET /api/products` | public | `page/limit/sort/search/category/skinType/minPrice/maxPrice`; hides unverified sellers and archived products; lazy reservation sweep. |
| `POST /api/products` | verified seller/admin | Publication gate; no auto-created verified seller. |
| `GET/PUT/DELETE /api/products/[slug]` | public/session | Draft editing by id or slug, ownership check, soft archive, image `sortOrder`. |
| `POST /api/products/[slug]/reviews` | session + verified purchase | Now the live gated review path (rate limit + `orderItemId`). |
| `POST /api/reviews` | n/a | Now a 410 stub. |
| `GET/POST /api/orders` | session | Atomic stock decrement, effective (discount) price, snapshots, reservation TTL, Khalti/COD. |
| `GET/PATCH /api/orders/[id]` | owner/admin/seller-of-item | Reads `{action,reason}`; cancel/return/refund guards; stock release; `OrderEvent`. |
| `GET/PATCH /api/seller/orders` | seller | State machine, scoped stock release, buyer email. |
| `GET /api/seller/products` | seller | Pagination, status/stock filters. |
| `GET/POST /api/seller/profile` | session | Starts unverified; only promotes `customer`→`seller`. |
| `GET/PATCH /api/admin/users` | admin | Plugin ban/unban/setRole, allowlist, self/last-admin guards, audit. |
| `GET/PATCH /api/admin/sellers` | admin | Verification + `verifiedAt` + audit. |
| `GET /api/admin/stats` | admin | Pending refunds, revenue excluding cancelled/refunded. |

Unchanged: `/api/addresses*`, `/api/shops/[slug]`, `/api/upload`, `/api/chat`, `/api/auth/[...all]`, Khalti initiate.

### 2.3 New web pages/features

- **Auth/onboarding:** `proxy.ts` (Next 16 Node runtime) replaces `middleware.ts`; enforces session, role and onboarding for all app pages. Sign-in/sign-up route by role and `onboardingCompleted`; Google → `/onboarding`. Two-step `/onboarding` writes `/api/profile`.
- **Buyer:** `/shop/dashboard` (profile-ranked recommendations), `/shop/wishlist`, server cart everywhere, product filters/sorts, gated verified reviews, real rating or "No reviews yet", verified-seller badge, fake claims removed, checkout/success separation.
- **Routine:** `/shop/routine` with AM/PM timeline, create/switch/archive/delete, "Build it for me" from live catalog, notes, reorder, move between periods, daily check-off, progress ring, streak, ingredient-conflict audit, search/recommendation picker, add-all-to-cart.
- **Seller:** draft editing, soft archive, paginated product list, order state machine with tracking and stock release.
- **Admin:** URL-addressable tabs (overview/users/sellers/orders/categories/audit), order modal, impersonation + global banner, audit table, 403 page.
- **Data/infra:** seeded credential accounts (`password123`), commerce lifecycle seeder (`prisma/seeders/order-seeder.ts`), optional Pexels, verify scripts (`verify:onboarding|seller|reservations|routines`), `next.config.ts` no longer ignores TypeScript errors.

### 2.4 Web items that are still partial (do not assume parity)

- AI/chat: `src/app/api/chat/route.ts` and `server/main.py` untouched — `USER_ID="web-client"`, trusted `session_id`, in-memory runner, no chat models.
- Payments: no Khalti refund call or webhook; DB-only refunds; COD does not notify seller; gateway failure silently becomes COD; no shipping/tax charged.
- Reservation expiry has a lazy 60 s sweep, no cron; low-traffic DBs can leak stock.
- Statuses/roles remain free strings; no enums/checks.
- Legal/help/FAQ/privacy/cookie consent and per-product SEO are still missing; footer links remain `#`.
- Storefront pagination is API-only; UI does not page.
- Impersonation UI calls `authClient.admin.impersonateUser` directly, bypassing the new route's audit.

---

## 3. Mobile app current state

### 3.1 Route inventory (`mobile/src/app`, 17 files)

| Route | Purpose | Notes |
|---|---|---|
| `_layout.tsx` | Providers, fonts, CartProvider, splash, root Stack | Splash has artificial 250 ms + 5.6 s delays. |
| `index.tsx` | Welcome + pH ruler | pH ruler local-only. |
| `(auth)/sign-in.tsx`, `sign-up.tsx`, `forgot-password.tsx` | Email/password, Google, OTP reset | All navigate unconditionally to `/(app)/home`. |
| `(app)/_layout.tsx` | Session guard + Stack | Only guard in the app; no role/onboarding/ban checks. |
| `(app)/home.tsx` | Redirect to tabs | Stub. |
| `(app)/(tabs)/_layout.tsx` | 5 tabs: Shop, Brands, AI Skin, Cart, Account | No drawer. |
| `(tabs)/index.tsx` | Catalog + filters | API-backed but broken against envelope response. |
| `(tabs)/shops.tsx`, `shop/[slug].tsx` | Shops directory/detail | API-backed. |
| `(tabs)/chat.tsx` | SSE chat, reasoning, photos, product sheet | Session id is React state only. |
| `(tabs)/cart.tsx` | Cart + COD/Khalti checkout modal | SecureStore cart, local shipping. |
| `(tabs)/dashboard.tsx` | Account: profile card, orders, seller hub, admin hub | Skin profile local state; all panels in one file. |
| `product/[slug].tsx` | Product detail + reviews | Review POST targets dead endpoint. |
| `order/[id].tsx` | Status tracker + cancel | Cancel payload wrong; no return/refund. |
| `seller/new-product.tsx` | Create product with raw image URL | No edit, no upload. |

No `onboarding`, `account`, `profile`, `wishlist`, `routine`, `admin`, `checkout`, `address`, `payment-return`, `notifications`, `+not-found` or `+error` routes exist.

### 3.2 What mobile actually has (real code)

- Better Auth expo client + SecureStore cookies + email OTP (`mobile/src/lib/auth-client.ts:25-44`); session guard (`(app)/_layout.tsx:8-12`).
- API helper with cookie forwarding (`mobile/src/lib/api.ts:25-43`) for catalog, shops, reviews, orders, seller/admin actions and chat streaming (`:84-340`).
- Catalog/detail/shops screens with search, category/skin/price filters and local sorting (`(tabs)/index.tsx:42-468`, `product/[slug].tsx:25-468`).
- SecureStore cart with effective discount price and quantity caps (`cart-context.tsx:27-111`).
- In-modal checkout with address/phone/notes, COD/Khalti choice, `POST /api/orders` (`cart.tsx:238-369`).
- Order history/detail + PENDING-only cancel (`dashboard.tsx:416-468`, `order/[id].tsx:22-272`).
- Seller panel: store creation, product create, product list/delete, order status advance (`dashboard.tsx:494-681`, `seller/new-product.tsx:23-95`).
- Admin panel: stats, live feed, seller verification toggle, user role/ban, category create (`dashboard.tsx:688-939`).
- Chat: SSE streaming, reasoning block, photo attach, product sheet, local session id (`chat.tsx:55-432`).
- Camera permission handling (`:106-128`); haptics.

### 3.3 Mock / hardcoded / "bullshit" on mobile

| Item | Evidence | Why it is misleading |
|---|---|---|
| `initialRole` at signup | `(auth)/sign-up.tsx:106` | Server removed the field and forces `customer` (`src/lib/auth.ts:140-159,182-186`). |
| Skin type `useState('Combination')` with claim it "tailors formulation suggestions across the app" | `dashboard.tsx:42,393-413` | Never persisted, never sent to API, never read by catalog. |
| "pH 5.5 Optimal" / "certified" / "biocompatible" claims | `dashboard.tsx:388-390`, `index.tsx:341-345`, `cart.tsx:168-169` | Static marketing presented as product data. |
| `Rs.150` shipping, free over `Rs.2000` | `cart.tsx:38-39,194-221` | Server charges `totalAmount = subtotal`; displayed total ≠ charged amount (`api/orders/route.ts:138`). |
| `"Verified Member"` review author | `product/[slug].tsx:337` | Cosmetic label; no verified-purchase check. |
| Seller fallbacks `"Lucent Partner"` / `"Lucent Formulator"` | `cart-context.tsx:80`, `cart.tsx:126`, `index.tsx:169` | Fabricated when API omits seller. |
| `stock || 99` / `stock || 10` | `cart-context.tsx:66,79,81,99`, `product/[slug].tsx:386` | Invents stock; server caps qty at 20. |
| Hardcoded ban reason `"Violated apothecary standards"` | `dashboard.tsx:239` | No reason input, no expiry. |
| `setTimeout(250)` "Simulate session/data load", `minDuration=5600` | `src/app/_layout.tsx:42-44,74` | Artificial delay presented as loading. |
| Welcome pH ruler | `index.tsx:262-264` | Local animation only. |

---

## 4. Feature parity matrix

Legend: **✅ implemented both** · **⚠️ web only / partial** · **❌ missing on mobile** · **💀 broken on mobile**.

| Feature | Web (current diff) | Mobile | Gap / priority | Evidence |
|---|---|---|---|---|
| Session guard, roles, onboarding redirect | ✅ `proxy.ts` | ⚠️ session only | Add role/ban/onboarding guards — **P0** | `proxy.ts:67-116` vs `(app)/_layout.tsx:8-12` |
| Sign-up role selection | ✅ removed `initialRole` | 💀 still sent | Remove mock choice — **P1** | `auth.ts:182-186` vs `sign-up.tsx:106` |
| Google social callback | ✅ `/onboarding`, role-aware | ⚠️ `callbackURL:'/'`, unconditional nav | Add native callback handling — **P1** | `sign-in/page.tsx:70-73` vs `sign-in.tsx:40-55` |
| Onboarding wizard | ✅ 2-step + persistence | ❌ none | Build `/onboarding` route + `/api/profile` — **P0** | `onboarding/onboarding-client.tsx:55-82`; grep mobile = 0 |
| Skin profile persisted | ✅ `PATCH /api/profile` | 💀 local `useState` only | Persist skinType/concerns — **P0** | `api/profile/route.ts:72-84` vs `dashboard.tsx:42` |
| Catalog list | ✅ filtered, paginated, envelope | 💀 expects array → grid fails | **P0 contract fix** | `api/products/route.ts:99` vs `api.ts:86-101`, `index.tsx:74-75` |
| Product detail / images | ✅ real images, verified seller | ✅ implemented | Minor: image sort/alt — **P2** | `product/[slug].tsx:25-468` |
| Reviews (verified purchase) | ✅ gated route live | 💀 POSTs to 410 stub | **P0** | `api/reviews/route.ts:32-39`, `api.ts:170-175` |
| Filters / sort | ✅ server + UI | ⚠️ client-side only | Wire `sort/page/limit` — **P1** | `api/products/route.ts:14-18` vs `index.tsx:75-83` |
| Server cart | ✅ `/api/cart` CRUD | 💀 SecureStore only | Migrate to API + guest merge — **P0** | `api/cart/route.ts:7-186` vs `cart-context.tsx:27-57` |
| Wishlist | ✅ API + cards + page | ❌ none | Build UI + API client — **P1** | `api/wishlist/route.ts`, `shop/wishlist/page.tsx` |
| Checkout / addresses | ✅ saved-address prefill (partial) | 💀 one free-text address | Address book — **P2** | `checkout/page.tsx:88-115` vs `cart.tsx:259-268` |
| Khalti return verification | ⚠️ web return route | 💀 no deep link/polling | In-app return handling — **P0** | `payment/khalti/return/route.ts` vs `cart.tsx:80-85` |
| Order list | ✅ `{orders,…}` paginated | 💀 expects array → crash | **P0 contract fix** | `api/orders/route.ts:288` vs `api.ts:178-180` |
| Order cancel | ✅ `{action:'cancel'}` + guards | 💀 sends `{status:'CANCELLED'}` | **P0** | `api/orders/[id]/route.ts:99-161` vs `api.ts:199-204` |
| Return / refund flows | ✅ request/approve/mark-refunded | ❌ none | Full UI — **P1** | `api/orders/[id]/route.ts:121-152`, `seller/orders/route.ts:207-257` |
| Tracking number / carrier | ✅ stored + seller API | ❌ not displayed | **P2** |
| Daily routine builder | ✅ full feature | ❌ absent | **P0 for feature parity** — see §6 | `shop/routine/page.tsx`, `api/routines/**` |
| Profile-driven recommendations | ✅ dashboard re-ranks | 💀 local skin pill | Wire after profile persisted — **P1** | `dashboard/page.tsx:106-120` |
| Recently viewed | ✅ seeded/model + API surface | ❌ none | **P3** |
| Seller product edit | ✅ any status by owner | ❌ only create/delete | Add edit route + wire `updateProduct` — **P1** | `api/products/[slug]/route.ts:77-197` vs `api.ts:127-132` (no callers) |
| Seller image upload | ✅ `/api/upload` | 💀 raw URL string | `expo-image-picker` → multipart — **P1** | `new-product.tsx:38,179-186` |
| Seller publish gate | ✅ verified-only | 💀 sends `status:'ACTIVE'` | Reflect verification — **P1** | `api/products/route.ts:126-131` vs `new-product.tsx:74` |
| Seller order state machine | ✅ set_status/tracking/returns/refund | ⚠️ only 2 transitions | Align allowed statuses — **P1** | `lib/orders.ts:54-76` vs `dashboard.tsx:131-137` |
| Admin dashboard | ✅ 6 tabs + order modal | ⚠️ single embedded panel | Split routes — **P2** |
| Admin impersonation + banner | ✅ API + banner | ❌ none | **P1** | `api/admin/impersonate/route.ts`, `components/impersonation-banner.tsx` |
| Admin audit log | ✅ API + tab | ❌ none | **P2** | `api/admin/audit/route.ts` |
| Admin order moderation | ✅ GET/PATCH | ❌ none | **P1** | `api/admin/orders/route.ts` |
| Category CRUD | ✅ admin PATCH/DELETE | ⚠️ create only | **P2** |
| Role/ban via Better Auth plugin | ✅ plugin + audit | ⚠️ raw DB writes, hardcoded reason | **P1** | `api/admin/users/route.ts:68-152` vs `dashboard.tsx:219-249` |
| AI chat identity/persistence | ⚠️ shared gap (both) | ⚠️ same gap | Backend change first — **P0 shared** | `server/main.py:186`, `api/chat/route.ts:79-83` |
| Chat UX | ✅ GFM, copy, thought time | ⚠️ subset | **P3** |
| Push / in-app notifications | ❌ web too | ❌ no `expo-notifications` | **P2** |
| Legal/help/FAQ/cookie consent | ❌ web too | ❌ static terms text | **P1 compliance** |
| i18n / currency | ❌ NPR/`en` hardcoded | ❌ `Rs.` vs `NPR` | **P2** |
| Error/not-found/offline screens | ⚠️ partial web | ❌ `console.error` only | **P1** |
| Pagination / infinite scroll | ⚠️ API-only web | ❌ none | **P2** |
| Deep links / payment return | n/a | 💀 declared but unused | **P0** |

---

## 5. Critical runtime breakages to fix first

These are not "missing features" — they are things that will fail against the current backend.

1. **Envelope vs array (catalog, orders, seller products, admin users, admin sellers).**
   Mobile `api.ts` types bare arrays and screens call `.map`/spread on them. Web now returns `{items|products|orders|users|sellers, total, page, …}`. Fix centrally in `mobile/src/lib/api.ts` with a normalizer, then update the five callers.
   Evidence: `api.ts:86-101,178-180,225-227,245-251,265-267` vs `api/products/route.ts:99`, `api/orders/route.ts:288`, `api/seller/products/route.ts:52`, `api/admin/users/route.ts:61`, `api/admin/sellers/route.ts:42`.
2. **Cancel order payload.** `{status:'CANCELLED'}` → 400. Use `{action:'cancel', reason}`.
3. **Review POST endpoint.** `/api/reviews` → 410. Use `/api/products/[slug]/reviews` and surface eligibility/errors.
4. **Seller status transitions.** Mobile's `PENDING→PROCESSING` is rejected; allowed first step is `PENDING→CONFIRMED`.
5. **Seller product creation.** `status:'ACTIVE'` is rejected for unverified sellers; submit `DRAFT` and reflect verification.
6. **Khalti handoff.** Cart is cleared before payment is confirmed; no return listener/polling → false "order placed" state.
7. **Cookie fallback.** `SecureStore.getItemAsync('lucent_cookie')` sends raw stored text as a `Cookie` header; use `authClient.getCookie()` formatting or remove the fallback.
8. **Chat route typo.** `chat.tsx:427` pushes `/product/${slug}`; the real route is `/(app)/product/${slug}`.

---

## 6. Mobile implementation plan (dependency order)

### Phase 0 — Contract repair (must be first)
- Central API response normalizer in `mobile/src/lib/api.ts`; update catalog, orders, seller products, admin users/sellers.
- Fix cancel payload, review endpoint, seller status transition, seller create status, cookie fallback, chat route path.
- Add `+error.tsx` / `+not-found.tsx` and visible error states (replace `console.error`).
- Acceptance: catalog, orders, seller and admin lists render seeded data; cancel/review/seller actions succeed against the current API.

### Phase 1 — Onboarding + profile + server cart
- New `mobile/src/app/(app)/onboarding.tsx` (or `(auth)/onboarding.tsx`) mirroring the 2-step web wizard; call `PATCH /api/profile`.
- Read `onboardingCompleted` in `(app)/_layout.tsx` and redirect un-onboarded customers; mirror role/ban guards.
- Add `getProfile`/`updateProfile` to `api.ts`; replace the local skin pill with persisted values; hydrate catalog filter defaults.
- Replace SecureStore cart with `/api/cart`; migrate local cart on login; show server-stock/price.
- Acceptance: a newly signed-up mobile user lands in onboarding, completes it, sees profile-driven catalog ordering, and cart works across devices.

### Phase 2 — Routine builder parity (the big one)
- Prisma models/API already exist; mobile only needs clients.
- Add `mobile/src/app/(app)/routine.tsx` (Stack route) + components:
  - routine list/create (blank or `template:true`), switch/archive/delete;
  - AM/PM step timeline with image, price, notes, reorder, move period, remove;
  - daily check-off calling `POST /api/routines/[id]/complete`, progress ring, streak from `completions`;
  - ingredient-conflict audit using the same rule set (port `src/lib/routine.ts` or expose it via API);
  - search + recommendation picker calling `/api/products` and `/api/routines/[id]/suggestions`;
  - "Add all to cart" via `/api/cart`.
- Add tab/navigation entry point (e.g. Account → Daily Routine, or a 6th tab).
- Acceptance: create a routine on web, open it on mobile, check off a step, and see the same progress on both.

### Phase 3 — Wishlist / commerce completion
- Wishlist heart on catalog + detail, `/wishlist` screen, wire `/api/wishlist`.
- Saved addresses (`/api/addresses`) + checkout selection.
- Return/refund actions and correct status vocabulary; tracking display.
- Khalti return deep link (`react-native-app-link`/`expo-linking` listener) + status polling + success/failure screen.
- Remove hardcoded shipping/claims/fake fallbacks; show real prices and stock.

### Phase 4 — Seller/admin parity
- Product edit route + image upload; DRAFT/OUT_OF_STOCK/ARCHIVED states; verification-aware publishing.
- Seller order actions matching `lib/orders.ts` state machine; tracking fields.
- Split admin into real screens; add impersonation start/stop + global banner (add `impersonatedBy` to inferred fields), audit log table, admin order moderation modal, pagination and real ban reason/expiry.

### Phase 5 — Platform/infra
- `expo-notifications` permission/token/inbox; map web email events to push later.
- Deep-link handlers for password reset, payment return, product/order links.
- Legal/help/FAQ screens and consent; localized currency formatting; offline/error states; remove artificial splash delays; drop mock components and unused dependencies.

---

## 7. Definition of done for the next mobile PR

- `npx expo start` + device/emulator: all five tabs load real seeded data without console errors.
- Sign-up → onboarding → profile persisted → catalog reflects skin type.
- Routine created on web is visible and editable on mobile; check-off persists across reload and devices.
- Cart/wishlist are server-backed; no `lucent_cart_items`-only state remains for signed-in users.
- Cancel, review, seller publish, seller status advance and admin role/ban each return 2xx and show updated UI.
- No `initialRole`, fake `Rs.150`, "Verified Member", fabricated seller names, or local-only skin pills remain.
- TypeScript passes (`npx tsc -p mobile/tsconfig.json --noEmit`) and an EAS/dev build succeeds.

---

## 8. Appendix — evidence index

**Web (working tree, uncommitted):**
- `proxy.ts`, `src/lib/auth.ts`, `src/app/(auth)/sign-in/page.tsx`, `src/app/(auth)/sign-up/page.tsx`, `src/app/onboarding/{page,onboarding-client}.tsx`, `src/app/api/profile/route.ts`
- `src/app/api/{cart,wishlist,routines}/route.ts`, `src/app/api/routines/[id]/**`, `src/app/shop/{dashboard,wishlist,routine}/page.tsx`
- `src/app/api/orders/route.ts`, `src/app/api/orders/[id]/route.ts`, `src/lib/inventory.ts`, `src/lib/orders.ts`
- `src/app/api/products/route.ts`, `src/app/api/products/[slug]/route.ts`, `src/app/api/products/[slug]/reviews/route.ts`, `src/app/api/reviews/route.ts`
- `src/app/api/admin/{audit,impersonate,orders,users,sellers,stats}/route.ts`, `src/app/admin/page.tsx`, `src/components/admin-order-modal.tsx`, `src/components/impersonation-banner.tsx`
- `prisma/schema.prisma`, `prisma/migrations/20261127120000_*`, `prisma/migrations/20261127130000_*`, `prisma/seeders/order-seeder.ts`, `scripts/verify-*.ts`, `docs/missing-pieces/README.md`

**Mobile (unchanged):**
- `mobile/src/app/**` (17 routes), `mobile/src/lib/{api,auth-client,cart-context,types,orders,markdown}.ts`, `mobile/src/components/**`, `mobile/src/features/splash/**`
- `mobile/app.json`, `mobile/eas.json`, `mobile/package.json`, `mobile/.env*`

**Prior audit for context:** `docs/missing-pieces/06-mobile.md` (`MOB-001…019`) and `MISSING_PIECES.md` §3/§5.

Skipped: no runtime/device verification, no API calls, no build of the mobile app. Risk: the envelope/action mismatches in §5 are static conclusions but are strong enough to explain empty lists and dead buttons; verify them on a device before estimating fix sizes.
