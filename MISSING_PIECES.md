# Lucent — Product-Gap Audit (MISSING PIECES)

**Audit date:** 2026-11-27 · **Mode:** read-only static analysis; no source file was modified.
**Scope:** feature/product completeness (missing, partial, broken, mock, inconsistent). Architecture and deep security review are out of scope except where they directly block a feature (see Appendix).
**Evidence rules used:** every finding cites a file path + line range or symbol; "Missing" claims list the search terms/paths checked; unverified claims are marked Unverified. Classification: **Missing / Partial / Broken / Mock-Hardcoded**. Severity: **P0** blocks launch · **P1** needed for credible MVP · **P2** important · **P3** differentiator. Effort: **S / M / L**.

> **Reading guide.** This file is the index and the cross-cutting views. Full findings for each area live in [`docs/missing-pieces/`](docs/missing-pieces/README.md). Follow the links in §5.

---

## 1. Executive summary — top 10 blockers to being a usable e-commerce product

| # | Blocker | Status / Severity | Hard evidence (start here) |
|---|---|---|---|
| 1 | **Any logged-in user can rewrite any order; the buyer's cancel/return/refund buttons are silent no-ops.** | Broken · **P0** | `src/app/api/orders/[id]/route.ts:93-112` (ownership check only applies to the owner); `src/app/shop/orders/[id]/order-detail-client.tsx:107-117` sends `{action,reason}` but the API reads `{status,paymentStatus}` → empty `updateData` and a fake success. See `API-001`, `API-002`. |
| 2 | **Inventory is never reserved or decremented; the reservation code is dead.** | Broken · **P0** | `src/app/api/orders/route.ts:49-66` has no stock check and no decrement; `src/lib/inventory.ts:15-57` (`releaseOrderStock`, `releaseExpiredReservations`) has no caller; `OrderItem.stockReserved` / `Order.reservationExpiresAt` are never written at order creation (`prisma/schema.prisma:200,240`). Unlimited overselling. See `API-009`. |
| 3 | **The AI chat is single-tenant and ephemeral: all users share `USER_ID = "web-client"`, and client-supplied `session_id` is trusted.** Face-photo conversations are not isolated and vanish on restart. | Broken · **P0** | `src/app/api/chat/route.ts:29-84` authenticates then discards the user id; `server/main.py:184-186,254-257,304-310,361-367`; `InMemoryRunner` at `server/main.py:234`. No chat models in `prisma/schema.prisma`. See `AI-001`, `AI-002`. |
| 4 | **The seller verification and role system is self-service and cosmetic.** Anyone can sign up as a seller, and the sign-up hook can be fed `initialRole: "admin"`; unverified sellers publish straight to the shop. | Broken · **P0** | `src/lib/auth.ts:140-150,185-197,248-253`; `src/app/(auth)/sign-up/page.tsx:40-67`; `src/app/api/seller/profile/route.ts:74-100`; `src/app/api/products/route.ts:92-107` (never checks `isVerified`); Better Auth sign-up accepts arbitrary extra keys (`node_modules/better-auth/dist/api/routes/sign-up.mjs:13-22`, `db/schema.mjs:110-114`). See `ADMIN-001`, `SELL-007`. |
| 5 | **Seeded users cannot log in and the seeder aborts without a Pexels key.** Fresh installs have no credentials and, without `PEXELS_API_KEY`, no seed at all. | Broken · **P0** | `prisma/seeders/user-seeder.ts:106-118` / `prisma/seed.ts:89-99` create users but no `Account`/password; `prisma/seeders/image-seeder.ts:9-17` calls `process.exit(1)` at module import, and `prisma/seed.ts:3` imports it. See `SEED-001`, `SEED-002`. |
| 6 | **There is no order/payment/refund/return lifecycle data at all — not even in the seeder.** Checkout, tracking, refunds and seller orders cannot be demonstrated end to end. | Missing · **P0** | No `Order`, `OrderItem`, `Review`, `Address`, `Payment`, `Refund` or `Return` writes anywhere in `prisma/`; no such models beyond `Order`/`OrderItem`/`Review` in `prisma/schema.prisma:177-264`. See `SEED-004`, `SCHEMA-18`. |
| 7 | **Deleting a product destroys order history and reviews; draft/out-of-stock products cannot be edited.** | Broken · **P0** | `src/app/api/products/[slug]/route.ts:154-186` hard-deletes; `prisma/schema.prisma:243,259-260` cascade `OrderItem`/`Review`. Edit loads via `GET /api/products/[slug]` which hard-filters `status:"ACTIVE"` (`src/app/api/products/[slug]/route.ts:13-14`; `src/app/seller/products/[id]/edit/page.tsx:57-90`). See `SELL-001`, `SELL-002`. |
| 8 | **The live review flow bypasses verified purchase; the correct implementation is dead code.** "Verified" claims and a fake 5.0 default rating are shown to buyers. | Broken · **P0 (trust)** | `src/app/api/reviews/route.ts:31-82` (no purchase check / rate limit / `isVerified`) is what `src/app/shop/[slug]/page.tsx:66-85` calls; the gated `src/app/api/products/[slug]/reviews/route.ts:8-20,84-153` + `src/components/product-reviews.tsx:43-107` are unreferenced. Fake rating at `shop/[slug]/page.tsx:260-266`. See `API-004`, `XCUT-011`. |
| 9 | **No legal/help/support pages, cookie consent, or per-product SEO.** Every footer link is `href="#"`. A payments/addresses marketplace cannot launch like this. | Missing · **P0 (compliance)** | `src/components/home-client.tsx:543-595`; no privacy/terms/returns/shipping/FAQ route in `src/app/**`; zero `generateMetadata` in `src/**`. See `XCUT-022`, `XCUT-023`, `XCUT-017`. |
| 10 | **Displayed price is not the amount charged, on web and mobile.** Discounts and shipping shown in the cart are ignored by the order API. | Broken · **P1 (launch-blocking UX)** | Cart uses `discountPrice` (`src/app/shop/cart/page.tsx:84,159`; `mobile/src/lib/cart-context.tsx:63,76`) but `src/app/api/orders/route.ts:58,64` charges `product.price`; shipping is "Free" in UI (`shop/cart/page.tsx:218-220`) while mobile adds NPR 150 (`mobile/src/app/(app)/(tabs)/cart.tsx:38-39`) that the API never charges. See `BUY-001`, `MOB-001`. |

**One-line verdict:** the repo has a convincing storefront *skin* over a thin transactional core. Catalog, cart, checkout, seller onboarding, admin operations, AI chat persistence and seeding are each partially built, and several paths that look finished are no-ops. The single most valuable sequence is: **fix role/order trust boundaries → extend schema → rewrite seeder → wire the already-written catalog/order/review code → then personalization.**

---

## 2. Repo map (where things live)

| Concern | Location | Notes |
|---|---|---|
| Monorepo shape | Single root package + `mobile/` + `server/` | Not a Turborepo. Root `package.json` is the web app. |
| Web app | Next.js **16.2.9** App Router, React 19.2.4 — `src/app/**`, `src/components/**`, `src/lib/**` | `src/app/(auth)`, `/shop`, `/shops`, `/seller`, `/admin`, `/chat`, `/api`. Tailwind 4 + shadcn/base-ui + framer-motion. |
| API | Next.js route handlers — `src/app/api/**/route.ts` (≈31 handlers) + `src/app/uploads/[filename]/route.ts` | Full method/path/handler/auth/caller inventory in [`02-api.md`](docs/missing-pieces/02-api.md). |
| Auth | Better auth 1.6.22 — `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/lib/session.ts`, `src/app/api/auth/[...all]/route.ts`, `middleware.ts` | Plugins: `emailOTP`, `admin`, `expo`, `nextCookies`. Rate limiting uses the DB `rateLimit` table. |
| Database | PostgreSQL + Prisma 6.19.3 — `prisma/schema.prisma`, 7 migrations under `prisma/migrations/` | 13 models + 1 enum (`Role`, unused). `@prisma/adapter-pg` ^7.8.0 (version skew with client 6.19.3). |
| Mobile | Expo Router app — `mobile/src/app/**`, `mobile/src/lib/**`, `mobile/src/components/**`, `mobile/app.json`, `mobile/eas.json` | 17 route files; SecureStore cart; `@better-auth/expo` client. Skia splash under `mobile/src/features/splash/`. |
| AI service | Python FastAPI + Google ADK — `server/main.py`, `server/system_instruction.py`, `server/tools/product_search.py`, `server/skills/{skin-analysis,product-search}/SKILL.md` | Proxied by `src/app/api/chat/route.ts` via `CHAT_BACKEND_URL`; Gemini model; read-only psycopg catalog tool. |
| Seeders | `prisma/seed.ts` (real entry), `prisma/seed-catalog.ts` (orphan), `prisma/seeders/{user,product,image}-seeder.ts`, `scripts/set-admin-password.ts` | Three contradictory category fixture sets; Pexels downloads into `public/seed/` (gitignored). |
| Payments/email | Khalti — `src/lib/khalti.ts`, `src/app/api/payment/khalti/return/route.ts`; Resend — `src/lib/email.ts`, `src/lib/order-notifications.ts` | COD fallback; no refund API call; no webhook (browser return only). |
| Uploads | Local disk `process.cwd()/uploads` — `src/app/api/upload/route.ts`, `src/app/uploads/[filename]/route.ts` | No object storage, no delete, no volume in `docker-compose.yml`. |
| Storage/jobs | **No object storage and no background job runner.** No cron config (`vercel.json` absent); no Redis (README:90). | Reservation release helper exists but has no scheduler. |
| Infra | `Dockerfile`, `docker-compose.yml`, `docker-compose.local.yml`, `nginx/`, `.github/workflows/android-dev-build.yml` | CI builds an Android APK only; no migrate+seed CI. |
| Docs | Root `README.md` (local HTTPS setup), `docs/mobile-app-discovery/*.md` (detailed mobile product spec — use as leads, verify against source), `server/README.md` (**empty**) | No API docs, no product requirements doc beyond the discovery docs. |

**Commands:** `npm run dev|build|start|lint`, `npm run db:seed` (= `npx tsx prisma/seed.ts`), `db:seed:catalog`, `db:seed:images`, `db:set-password`. No `seed:reset`, no `seed:minimal`, no CI seed check.

---

## 3. Feature inventory matrix

Legend: ✅ done · ⚠️ partial · ❌ missing · 💀 broken/no-op · 🧊 mock/hardcoded. References point to the primary code location; full evidence is in the area docs.

| Feature | DB | API | Web | Mobile |
|---|---|---|---|---|
| Sign-up / sign-in / reset | ✅ `User/Account/Session` | ✅ Better Auth catch-all | ✅ `(auth)/*` | ✅ `(auth)/*` (OTP reset) |
| Email verification | ⚠️ `emailVerified` | ⚠️ OTP plugin, verification disabled (`auth.ts:41`) | ❌ | ❌ |
| Buyer onboarding / skin profile | ⚠️ `User.skinType`, `onboardingCompleted` | ❌ `PATCH /api/profile` only name/phone | ❌ modal is dead mock | 🧊 local `useState` only |
| Seller onboarding + verification | ⚠️ `isVerified` boolean only | ⚠️ self-service POST, admin toggle | ❌ no application/docs | ⚠️ create-only modal |
| Browse shops / products | ✅ `SellerProfile/Product` | ✅ `/api/shops`, `/api/products` | ✅ | ✅ |
| Search | ❌ no FTS/trigram | ⚠️ `contains` `search` param | ⚠️ client-side `includes` | ⚠️ client-side |
| Filters (skin type, concern, ingredient, brand, price, rating, cert, free-from) | ⚠️ 2 free-text strings | ⚠️ only skinType+min/max price | ⚠️ category + skinType chips | ⚠️ skin-type/price sort modal |
| Sort / pagination | ❌ | ❌ no `skip/take/sort` | ❌ loads all | ❌ loads all |
| Product detail | ✅ | ✅ GET (ACTIVE only) | ✅ but fake rating/claims | ✅ |
| Multi-image + primary | ⚠️ `url,isPrimary` | ⚠️ upload to local disk, no delete | ⚠️ ≤5 images, index-0 primary | ❌ raw URL string |
| Variants / SKU / structured INCI | ❌ | ❌ | ❌ | ❌ |
| Reviews (basic) | ⚠️ no unique/constraint | 💀 live route ungated; gated route dead | 💀 fake 5.0 default | ⚠️ uses ungated route |
| Reviews with photos / helpful / seller reply | ❌ | ❌ | ❌ | ❌ |
| Cart | ❌ no model | ❌ no endpoint | ⚠️ `localStorage` | ⚠️ SecureStore |
| Wishlist / recently viewed | ❌ | ❌ | ❌ | ❌ |
| Checkout + addresses | ⚠️ `Address`, free-text snapshot | ⚠️ POST order; saved addresses ignored | ⚠️ | ⚠️ no address book |
| Payment | ⚠️ fields on Order | ⚠️ Khalti + COD fallback | ⚠️ success page misreports | 💀 no in-app return |
| Order list / tracking | ✅ | ✅ GET | ✅ | ✅ |
| Cancel / return / refund | ⚠️ flags only | 💀 no-op payload; seller DB-only refunds | 💀 buttons do nothing | ❌ cancel only |
| Seller product catalog CRUD | ⚠️ | ⚠️ create/update/hard-delete | 💀 draft cannot be edited | ❌ create only |
| Seller orders / fulfillment | ⚠️ one shared Order status | ✅ scoped GET/PATCH with state machine | ✅ | ⚠️ status advance only |
| Seller analytics / payouts | ❌ | ❌ | ⚠️ 4 client-side cards | ❌ |
| Admin users/sellers/stats | ✅ fields | ✅ 3 route folders | ⚠️ single page, 4 tabs | ⚠️ embedded in dashboard |
| Admin verification workflow | ❌ | ⚠️ boolean toggle | ⚠️ badge flip only | ⚠️ badge flip only |
| Admin ban/impersonation/session UI | ⚠️ columns + plugin | ⚠️ raw DB writes, plugin unused | ❌ | ❌ |
| Product/review moderation, disputes, payouts, audit log | ❌ | ❌ | ❌ | ❌ |
| Chat streaming | n/a | ✅ SSE proxy | ✅ | ✅ |
| Chat history / resume / delete | ❌ | ❌ | ❌ ref-only session id | ❌ state-only session id |
| Skin-profile capture tool / hydration | ❌ | ❌ | ❌ | ❌ |
| Image analysis consent/retention/confidence | ❌ | ❌ | ❌ modal is mock | ⚠️ camera no consent |
| Recommendations from real catalog | ⚠️ string fields | ✅ `search_products` tool in chat only | ❌ storefront not personalized | ❌ |
| Routine builder / progress photos | ❌ | ❌ | 🧊 hardcoded demo | ❌ |
| Notifications (email / in-app / push) | ❌ | ⚠️ email only | ❌ | ❌ |
| SEO (per-product metadata/OG) | n/a | n/a | ⚠️ site-level only | n/a |
| Legal/help/FAQ/cookie consent | n/a | n/a | ❌ | ❌ |
| Analytics instrumentation | ❌ | ❌ | ❌ admin KPIs only | ❌ |
| i18n / currency | ❌ | ❌ | 🧊 hardcoded NPR / `en` | 🧊 hardcoded |
| Seeder (coverage/auth/idempotency) | ⚠️ 7/13 models | n/a | n/a | n/a |

---

## 4. Schema findings status (SCHEMA-xx, verified against code)

All 24 hypotheses from the brief are **Confirmed** except where noted. Keep these IDs; they are the canonical data-model finding IDs. Evidence summary below; full analysis, domain-data coverage table and Prisma snippets are in [`01-data-model.md`](docs/missing-pieces/01-data-model.md).

| ID | Verdict | Key evidence (what the code actually does) | Severity / Effort |
|---|---|---|---|
| SCHEMA-01 Roles inconsistent | **Confirmed** | `enum Role` at `prisma/schema.prisma:11-15` never imported; `role String @default("customer")` :23; `initialRole @default("user")` :37; hook copies any non-`"user"` value into `role` (`src/lib/auth.ts:188-193`); signup sends `"customer"\|"seller"`; seller self-promotion at `src/app/api/seller/profile/route.ts:96-100`; admin PATCH accepts any string (`src/app/api/admin/users/route.ts:70`). Three vocabularies + one user cannot be both buyer and seller. | P1 / M |
| SCHEMA-02 Buyer data minimal | **Confirmed** | Only `skinType`, `phone`, nullable `onboardingCompleted` (`schema.prisma:38,40-41`). Seeder sets `onboardingCompleted: true` with no flow (`user-seeder.ts:115-116`). No write API (`api/profile/route.ts:14-16`). "Analysis" UI is 3 hardcoded profiles (`components/skin-analysis-modal.tsx:31-93`). | P1 / L |
| SCHEMA-03 Admin columns unused | **Confirmed (partial)** | Plugin enabled (`auth.ts:248-253`); `banned`/`banReason` written by custom admin API (`api/admin/users/route.ts:63-72`); `banExpires` never set; `Session.impersonatedBy` (`schema.prisma:60`) never populated; no `authClient.admin.*` call anywhere. | P2 / S |
| SCHEMA-04 Phone in 4 places | **Confirmed** | `User.phone` :38, `SellerProfile.phone` :110, `Address.phone` :220, `Order.contactPhone` :184; independent writes (`api/profile`, `api/seller/profile`, `api/addresses`, `api/orders`); no verification field; no unique/source of truth. | P2 / S |
| SCHEMA-05 Seller verification boolean | **Confirmed** | `SellerProfile.isVerified` only (`schema.prisma:111`); admin flips it without evidence (`api/admin/sellers/route.ts:35-47`); no lifecycle/docs/business/legal/payout fields; badge shown to buyers but not a publish gate. | P1 / M |
| SCHEMA-06 No Brand; flat Category | **Confirmed** | `Category` only id/name/slug/description/image/timestamps (`schema.prisma:121-133`); `storeName` acts as brand; 3 divergent hardcoded category sets (`seed.ts:15-66`, `seed-catalog.ts:7-58`, `api/categories/route.ts:4-11`). | P2 / M |
| SCHEMA-07 skinType/skinConcerns strings | **Confirmed** | Free text in seller form (`seller/products/new/page.tsx:383-412`), pass-through API (`api/products/route.ts:117-118,162-163`), `contains` filter (:19-33), 4-way `ILIKE` in AI (`server/tools/product_search.py:64-93,185-207`). Seed `"all"`/`"combination,oily"` vs form `"All Skin Types"` — values diverge. | P1 / M |
| SCHEMA-08 ingredients blob | **Confirmed** | One `@db.Text` field (`schema.prisma:147`); single form input; AI `ILIKE` matching; no INCI/actives/allergen model. | P1 / M |
| SCHEMA-09 missing product fields | **Confirmed** | `Product` has 15 scalars (:135-163); form writes 12 fields; no brand/SKU/variants/volume/SPF/PA/routine step/texture/PAO/free-from/certifications/origin/tags/SEO/aggregates. `avgRating`/`reviewCount` recomputed per request (`api/products/route.ts:63-73`). | P1 / L |
| SCHEMA-10 status free string | **Confirmed** | `status String @default("ACTIVE")` :149; arbitrary body value accepted (`api/products/route.ts:122,166`); UI knows ACTIVE/DRAFT/OUT_OF_STOCK; public reads hardcode `"ACTIVE"`; hard delete, no moderation/soft delete. | P1 / M |
| SCHEMA-11 money Float | **Confirmed** | Float price/discount/total (`schema.prisma:142-143,182,239`); NPR hardcoded (`src/lib/utils.ts:8-9`); `Math.round(amount*100)` for Khalti (`khalti.ts:57-60`); no discount schedule or compare-at price. | P1 / M |
| SCHEMA-12 inventory bare | **Confirmed (broken)** | `stock Int` :144; order creation never checks/decrements (`api/orders/route.ts:49-66`); client cap only (`shop/cart/page.tsx:59-63`); no variant/threshold/ledger. | P0 / M |
| SCHEMA-13 ProductImage thin | **Confirmed** | `url,isPrimary` only (:165-175); local upload path stored as URL (`api/upload/route.ts:23-54`); primary = array index; no storage key/alt/sort/dimensions/mime/size; no unique primary. | P2 / S |
| SCHEMA-14 no search indexes | **Confirmed** | All indexes are plain btree; no `GIN`/`pg_trgm`/`tsvector` in migrations; leading-wildcard `contains`/`ILIKE` cannot use them. | P2 / S |
| SCHEMA-15 multi-seller fulfillment | **Confirmed** | One `status/trackingNumber/carrier` for the whole order (:181-199); seller GET projects own items but returns shared status (`api/seller/orders/route.ts:56-113`); any participating seller can mutate the whole order (:144-171). | P1 / L |
| SCHEMA-16 single total | **Confirmed** | Only `totalAmount` :182; computed `price*quantity` with no discount/shipping/tax (`api/orders/route.ts:58`); `sellerSubtotal` is read-only projection; no commission data. | P1 / M |
| SCHEMA-17 statuses free strings | **Confirmed (broken)** | Strings :181,187,195; vocabulary only in `src/lib/orders.ts:3-22,54-73`; buyer sends `{action,reason}` but API reads `{status,paymentStatus}` → no-op; no timeline model. | P0 / S |
| SCHEMA-18 payment/refund/return embedded | **Confirmed** | Fields on `Order` (:186-199); Khalti integrated (`khalti.ts`, payment return route) + COD fallback; no Payment/Refund/Return model, no refund API call, no webhook. | P1 / L |
| SCHEMA-19 reservation half-visible | **Confirmed (dead code)** | `reservationExpiresAt` :200 / `stockReserved` :240; helpers in `src/lib/inventory.ts:15-57` have no caller; order creation writes neither; no atomic decrement. | P0 / M |
| SCHEMA-20 history destroyable | **Confirmed** | `Order.customer` and `OrderItem.product` cascade (:204,243); hard DELETE exposed (`api/products/[slug]/route.ts:182-184`); Better Auth `deleteUser.enabled` (`auth.ts:137-139`); snapshot only `price`+`quantity` (:238-239). | P0 / S |
| SCHEMA-21 review shallow | **Confirmed** | No unique/rating CHECK (:249-264); `isVerified` unlinked to purchase; `updatedAt @default(now()) @updatedAt` :257; guarded route dead, ungated route live. | P1 / M |
| SCHEMA-22 address gaps | **Confirmed** | No country/area/geo (:215-232); checkout flattens free text and ignores saved addresses (`checkout/page.tsx:72-77,93-105`). | P2 / M |
| SCHEMA-23 missing marketplace models | **Confirmed** | Zero hits for `Brand/SKU/Variant/Ingredient/Coupon/Wishlist/Notification/Payout/AuditLog/Report/Q&A/Banner/Return/StockMovement/RecentlyViewed/SellerFollow/Subscription/Loyalty` in schema/API. Cart exists only as `localStorage["lucent_cart"]` / SecureStore. | P1 / M |
| SCHEMA-24 no AI models | **Confirmed** | No chat/skin models; proxy drops the authenticated user (`api/chat/route.ts:79-84`); FastAPI hardcodes `USER_ID = "web-client"` (`server/main.py:186`) and trusts client `session_id`; `InMemoryRunner` (:234). | P0 / M |
| Housekeeping | **Confirmed** | Redundant unique+index pairs (`email`, `token`, `slug`, `orderNumber`, `storeSlug`, `Category.slug`); `@@map` only on auth tables; raw SQL hardcodes `"Product"/"ProductImage"` (`product_search.py:276-280`). Migration hygiene issues in `DATA-028`. | P2 / S |

**New schema findings raised by the audits** (not in the original brief): `DATA-028` migration hygiene/table-naming risk; `DATA-029` unverified sellers can publish; `DATA-030` marketing promises vs shipped mock components; `SEED-006` three contradictory category fixtures; `XCUT-027` duplicated mobile types and casing drift. All are in the area docs.

---

## 5. Findings by area — index

Full detail (current state, gap, proposed implementation, dependencies, acceptance criteria) is in the linked files. Duplicate findings from multiple agents are merged; aliases are noted there.

### [01 — Data model](docs/missing-pieces/01-data-model.md)
`SCHEMA-01…24` (above) · `DATA-028` migration hygiene · `DATA-029` unverified sellers publish · `DATA-030` marketing vs implementation · Section-5 domain-data coverage table · Prisma snippets + migration notes.

### [02 — Backend APIs](docs/missing-pieces/02-api.md)
| ID | Title | Sev/Eff | Status |
|---|---|---|---|
| API-001 | Order PATCH has no ownership check for non-owners | P0/S | Broken |
| API-002 | Order PATCH ignores `{action,reason}`; cancel/return/refund no-ops | P1/S | Broken |
| API-003 | `POST /api/categories` unauthenticated; GET mutates DB | P1/S | Broken |
| API-004 | Live review route bypasses purchase verification/rate limit | P1/S | Broken |
| API-005 | Role/ban fields written raw, bypassing Better Auth admin plugin | P1/S | Broken |
| API-006 | Chat sessions cross-user; FastAPI reachable without auth/rate-limit | P1/M | Broken |
| API-007 | Any authenticated user can become a seller | P1/S | Broken |
| API-009 | Stock never reserved/decremented; expiry sweep has no caller | P0/M | Broken |
| API-010 | COD path skips seller notification; gateway failure silently → COD | P1/M | Partial |
| API-011 | Refunds are DB-only; no Khalti refund call/webhook | P1/M | Missing |
| API-012 | Order placement has no quantity/stock/duplicate validation | P1/S | Missing |
| API-013 | Product DELETE cascades order lines and reviews | P1/S | Broken |
| API-014 | `/api/seller/products` GET-only, no explicit role check | P2/S | Partial |
| API-015 | skinType/skinConcerns raw strings; arrays rejected with generic 500 | P2/M | Partial |
| API-016 | Upload has no storage abstraction/no delete | P2/M | Partial |
| API-017 | No pagination/sorting on any list endpoint | P1/M | Missing |
| API-018 | Cart/wishlist client-only | P2/M | Missing |
| API-019 | Skin profile storage but no write API | P2/S | Missing |
| API-020 | Notifications email-only | P2/M | Missing |
| API-021 | Seller analytics/payout endpoints absent | P2/M-L | Missing |
| API-022 | Buyer return/refund endpoints missing or inert | P2/M | Missing |
| API-023 | Coupons/CSV import-export absent | P2/M | Missing |
| API-024 | Admin impersonation unused at app layer | P2/S | Missing |
| API-025 | Chat image inputs unbounded | P3/S | Partial |
| API-026 | Rate limiting shared in-memory bucket | P3/S | Partial |
| API-027 | Inconsistent, uninformative error contract | P3/S | Partial |

### [03 — Web buyer](docs/missing-pieces/03-web-buyer.md)
`BUY-001…020` — price mismatch, broken order actions, review bypass, client-only cart, cart cleared before payment, false success page, no onboarding, no stock validation, SEO, filters, wishlist, saved-address disconnect, account self-service, notifications, chat persistence, dead links/components, hardcoded claims, consent, swallowed errors, checkout UX.

### [04 — Web seller](docs/missing-pieces/04-web-seller.md)
`SELL-001…012` — draft cannot be edited (P0), hard-delete data loss (P0), image lifecycle, narrow catalog fields, cosmetic status, unverified publishing, partial profile, bookkeeping-only refunds, thin orders UI, thin dashboard/error states, mobile parity.

### [05 — Web admin](docs/missing-pieces/05-web-admin.md)
`ADMIN-001…012` — self-assigned admin at signup (P0), verification boolean not workflow, ban bypass, unauthenticated category POST, unsafe role management, all Better Auth admin endpoints unwired, thin analytics, page collapses on stats error, user directory gaps, seeded admin cannot log in, no moderation/payout/audit surfaces, 403 UX.

### [06 — Mobile](docs/missing-pieces/06-mobile.md)
`MOB-001…019` — price mismatch, Khalti handoff with no in-app return, local-only skin profile, no return/refund, no address book, no seller edit, URL-only seller images, errors as empty states, invalid cookie fallback, social sign-in nav race, photo permissions/payload, no push, no account deletion, no biometric, store-readiness, 6s splash, premature seller/admin panels, no pagination, dead API/nav path.

### [07 — AI / chat](docs/missing-pieces/07-ai-chat.md)
`AI-001…012` — shared identity + trusted session id (P0), no persistence/history (P0), no skin-profile tool, no hydration, unguarded image pipeline, catalog search but no commerce tools, error/fallback gaps, duplicated rate limits, no feedback/handoff/i18n, cosmetic personalization, doc drift. **Includes the full AI agent spec (§8 of this report).**

### [08 — Seeder](docs/missing-pieces/08-seeder.md)
`SEED-001…016` — no login credentials, Pexels `process.exit` at import, images gitignored, no commerce lifecycle data, no negative states, 3 category fixtures, `seed-catalog` reassigns sellers, no reset/production guard, env/dotenv issues, silent image failures, untyped fixtures, no drift protection, no AI data, stale comments/version skew, doc gaps. **Includes the seeder redesign spec (§9).**

### [09 — Cross-cutting & competitive](docs/missing-pieces/09-cross-cutting.md)
`XCUT-001…027` — mock components, fake claims, review trust, search/personalization gaps, SEO, i18n, accessibility, notifications, legal consent, loyalty/Q&A/try-on, analytics, dead code, type drift. **Includes the benchmark and differentiators (§11).**

---

## 6. Proposed schema additions (consolidated; full version + migrations in [`01-data-model.md`](docs/missing-pieces/01-data-model.md))

```prisma
// Canonical vocabularies — replace all free-form strings
enum Role { CUSTOMER SELLER ADMIN }
enum ProductStatus { DRAFT PENDING_REVIEW ACTIVE REJECTED ARCHIVED }
enum OrderStatus { PENDING CONFIRMED PROCESSING SHIPPED DELIVERED CANCELLED RETURN_REQUESTED RETURNED REFUNDED }
enum PaymentStatus { UNPAID PAID FAILED REFUNDED }
enum RefundStatus { NONE REQUESTED APPROVED PROCESSING REFUNDED REJECTED }
enum SkinType { DRY OILY COMBINATION NORMAL SENSITIVE ALL_TYPES }
enum ProfileSource { SELF_REPORTED IMAGE_ANALYSIS QUIZ AGENT_INFERRED }
enum VerificationStatus { DRAFT SUBMITTED IN_REVIEW NEEDS_INFO APPROVED REJECTED SUSPENDED }

model User {
  role Role @default(CUSTOMER)          // was String "customer"/"user"; drop initialRole after backfill
  profile BuyerProfile?
  // Order.customer and OrderItem.product must become onDelete: Restrict
}

// Buyer profile + versioned skin history + chat (SCHEMA-02/24, AI-001..004)
model BuyerProfile {
  id String @id @default(cuid()); userId String @unique
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  skinType SkinType?; fitzpatrick Int?
  concerns String[]; allergies String[]; sensitivities String[]; avoidIngredients String[]
  fragranceSensitivity Boolean?; pregnancy Boolean?; prescriptions String[]
  dateOfBirth DateTime?; gender String?; routine String?; climate String?
  budget String?; routineComplexity String?; ethicalPrefs String[]; goals String[]
  locale String @default("en"); currency String @default("NPR")
  consentAt DateTime?; onboardingCompleted Boolean @default(false)
}
model SkinProfile {
  id String @id @default(cuid()); userId String; version Int
  skinType SkinType?; concerns String[]; sensitivities String[]; allergies String[]
  avoidList String[]; confidence Float?; source ProfileSource
  confirmedByUser Boolean @default(false); notes String?; createdAt DateTime @default(now())
  @@unique([userId, version])
}
model SkinAnalysis { id String @id @default(cuid()); userId String; profileId String?; sessionId String?; findings Json; disclaimerShown Boolean @default(false); createdAt DateTime @default(now()); @@index([userId, createdAt]) }
model ChatSession { id String @id @default(cuid()); userId String; title String?; summary String? @db.Text; user User @relation(fields: [userId], references: [id], onDelete: Cascade); messages ChatMessage[]; @@index([userId, updatedAt]) }
model ChatMessage { id String @id @default(cuid()); sessionId String; role String; content String @db.Text; reasoning String? @db.Text; toolCalls Json?; feedback String?; createdAt DateTime @default(now()); session ChatSession @relation(fields: [sessionId], references: [id], onDelete: Cascade); attachments ChatAttachment[]; @@index([sessionId, createdAt]) }
model ChatAttachment { id String @id @default(cuid()); messageId String; objectKey String; mimeType String; bytes Int; consentAt DateTime; expiresAt DateTime?; message ChatMessage @relation(fields: [messageId], references: [id], onDelete: Cascade) }

// Catalog (SCHEMA-06..14)
model Brand { id String @id @default(cuid()); name String @unique; sellerId String }
model Ingredient { id String @id @default(cuid()); inci String @unique; name String; isAllergen Boolean @default(false) }
model ProductIngredient { productId String; ingredientId String; concentration String?; @@id([productId, ingredientId]) }
model ProductVariant { id String @id @default(cuid()); productId String; name String; sku String @unique; price Decimal @db.Decimal(12,2); discountPrice Decimal?; stock Int @default(0); reserved Int @default(0); reorderLevel Int @default(0) }
model ProductCertification { id String @id @default(cuid()); productId String; name String; issuedAt DateTime?; expiresAt DateTime?; documentKey String? }
model Category { parentId String?; sortOrder Int @default(0); isActive Boolean @default(true); parent Category? @relation("Tree", fields: [parentId], references: [id], onDelete: SetNull); children Category[] @relation("Tree") }
model Product {
  brandId String?; status ProductStatus @default(DRAFT); publishedAt DateTime?; deletedAt DateTime?
  sku String?; volume String?; unit String?; spf Int?; pa String?; texture String?
  routineStep String?; timeOfDay String?; paoMonths Int?; batch String?; expiryDate DateTime?
  origin String?; freeFrom String[]; tags String[]; metaTitle String?; metaDescription String?
  avgRating Decimal? @db.Decimal(3,2); reviewCount Int @default(0); soldCount Int @default(0)
  variants ProductVariant[]; ingredients ProductIngredient[]; certifications ProductCertification[]
  @@unique([sellerId, sku]); @@index([status, categoryId, createdAt]); @@index([status, sellerId, price])
}
model ProductImage { storageKey String?; sortOrder Int @default(0); alt String?; mimeType String?; width Int?; height Int?; sizeBytes Int? }
// + partial unique index: one primary per product

// Commerce lifecycle (SCHEMA-15..23)
model SellerVerification { id String @id @default(cuid()); sellerId String @unique; status VerificationStatus @default(DRAFT); businessType String?; legalName String?; registrationNo String?; taxId String?; documents SellerDocument[]; reviewedBy String?; reviewedAt DateTime?; rejectionReason String? }
model SellerDocument { id String @id @default(cuid()); verificationId String; kind String; storageKey String; expiresAt DateTime? }
model PayoutAccount { id String @id @default(cuid()); sellerId String @unique; method String; accountRef String }
model Payout { id String @id @default(cuid()); sellerId String; orderId String?; amount Decimal @db.Decimal(12,2); status String }
model Order {
  status OrderStatus @default(PENDING); paymentStatus PaymentStatus @default(UNPAID); refundStatus RefundStatus @default(NONE)
  currency String @default("NPR"); subtotal Decimal @db.Decimal(12,2); shippingFee Decimal @default(0); tax Decimal @default(0); discount Decimal @default(0)
  totalAmount Decimal @db.Decimal(12,2); customer User @relation(..., onDelete: Restrict)
  shipments Shipment[]; events OrderEvent[]; payments Payment[]
}
model Shipment { id String @id @default(cuid()); orderId String; sellerId String; items String[]; carrier String?; trackingNumber String?; status String }
model OrderItem { product Product @relation(..., onDelete: Restrict); variantId String?; titleSnapshot String; sellerId String; skuSnapshot String?; imageUrl String?; price Decimal @db.Decimal(12,2); stockReserved Boolean @default(false) }
model OrderEvent { id String @id @default(cuid()); orderId String; from String?; to String; actorId String?; reason String?; at DateTime @default(now()) }
model Payment { id String @id @default(cuid()); orderId String; provider String; ref String?; txnId String?; amount Decimal @db.Decimal(12,2); status String; paidAt DateTime?; @@unique([provider, ref]) }
model Refund { id String @id @default(cuid()); paymentId String; amount Decimal @db.Decimal(12,2); status String; reason String?; providerRef String? }
model ReturnRequest { id String @id @default(cuid()); orderItemId String; reason String; status String }
model StockMovement { id String @id @default(cuid()); productId String; variantId String?; delta Int; reason String; orderId String?; at DateTime @default(now()) }
model Address { country String @default("NP"); area String?; latitude Decimal?; longitude Decimal? }
model Review { rating Int; orderItemId String? @unique; title String?; images String[]; helpfulCount Int @default(0); sellerReply String?; moderatedAt DateTime?; skinSnapshot Json?; updatedAt DateTime @updatedAt; @@unique([productId, userId]) }
// Also add: Cart, CartItem, Wishlist, Coupon/Redemption, Notification, Conversation/Message,
// AuditLog, Report, Question/Answer, Banner, RecentlyViewed, SellerFollow, Subscription, LoyaltyAccount.
```

**Data-migration notes (order matters):** canonicalise roles (`user`/`customer` → `customer`) before altering to enum; `OUT_OF_STOCK → ACTIVE` + `stock=0` and `publishedAt=now()` for existing ACTIVE; split `skinType`/`skinConcerns` on `,`, trim/lowercase, retain raw legacy column; `ALTER ... TYPE numeric(12,2) USING round(...)` for money and replace `parseFloat` calls; build `OrderEvent` rows from existing timestamps before dropping them; dedupe reviews on `(productId,userId)` then add unique + rating CHECK; switch cascades to `Restrict` **after** backfilling `titleSnapshot/sellerId/imageUrl`; add `reserved` and the atomic `UPDATE ... WHERE stock - qty >= 0` claim before wiring the expiry sweep; pass real user id through the chat proxy before persisting sessions. Add `pg_trgm` GIN indexes only where string fields survive normalization.

---

## 7. Proposed API additions

Full inventory of the 39 existing endpoints (including FastAPI) and per-handler evidence: [`02-api.md`](docs/missing-pieces/02-api.md).

| Method / path | Purpose | Auth | Priority |
|---|---|---|---|
| `PATCH /api/orders/[id]` **rewrite** | Accept `{action:"cancel"\|"request_return"\|"request_refund", reason}`; enforce owner + `lib/orders.ts` guards; notify; drop arbitrary `status`/`paymentStatus` writes | Session + owner | P0 |
| `POST /api/orders` **fix** | Atomic stock claim/decrement, `stockReserved`, `reservationExpiresAt`, validate quantity, use effective price + shipping/tax breakdown, accept `addressId` | Session | P0 |
| `GET /api/cron/release-expired-reservations` (or job) | Call `releaseExpiredReservations()` | internal key/cron | P0 |
| `POST /api/payment/khalti/refund` | Real gateway refund; only mark REFUNDED on success; webhook handler | Admin/Seller | P1 |
| `GET /api/products` **extend** | `page,limit,sort,skinConcerns,brand,inStock,minRating,excludeIngredients`; return `{items,total,page}` | Public | P1 |
| `PATCH/DELETE /api/categories/[id]` | Admin taxonomy edit; add auth to existing POST | Admin | P1 |
| `DELETE /api/products/[slug]/reviews`, `PATCH …/moderate` | Buyer delete own review; admin hide/approve | Owner / Admin | P1 |
| `GET/DELETE /api/chat/sessions[/:id]`, `PATCH /api/chat/messages/:id/feedback` | Persist, list, resume, delete, rate chat | Session + owner | P1 |
| `PATCH /api/skin-profile`, `GET /api/skin-profile/history` | Buyer profile write + version history (and the FastAPI tool calls these) | Session + owner | P1 |
| `GET /api/notifications`, `PATCH /api/notifications/:id` | In-app order/refund inbox | Session + owner | P2 |
| `POST/GET/PATCH/DELETE /api/cart`, `/api/wishlist` | Server-side cart/wishlist with price/stock revalidation | Session | P2 |
| `POST/GET/PATCH/DELETE /api/coupons` | Coupons + checkout validation | Admin | P2 |
| `DELETE /api/upload/[filename]` | Remove image/orphan cleanup | Owner/Admin | P2 |
| `GET /api/seller/analytics`, `/api/seller/payouts` | Per-seller revenue, orders, payouts | Seller | P2 |
| `POST /api/admin/returns/:id/review`, `POST /api/admin/products/:id/moderate` | Admin dispute/product moderation queue | Admin | P2 |
| `POST /api/admin/products/import`, `GET /api/products/export` | CSV bulk catalog | Seller/Admin | P2 |
| Better Auth admin wiring (`banUser`, `unbanUser`, `setRole`, `impersonate`, `listUserSessions`, `revokeSessions`) | Use plugin endpoints from UI instead of raw Prisma writes | Admin | P1 |

---

## 8. AI agent spec (summary; full spec with tool schemas in [`07-ai-chat.md`](docs/missing-pieces/07-ai-chat.md))

**Today:** Next.js authenticates the request (`src/app/api/chat/route.ts:32-45`) but forwards only `{session_id,message,images}` (:79-83); FastAPI hardcodes `USER_ID = "web-client"` (`server/main.py:186`), trusts client `session_id` (:254-257, :361), runs `InMemoryRunner` (:234) and saves images to in-memory artifacts (:269-290). Registered capabilities are only `search_products` (`server/tools/product_search.py:118-330`), a 2-skill `SkillToolset`, and an image-injection callback (`main.py:116-178`). No profile, history, cart, wishlist, feedback or handoff tools exist.

**Target:** derive `user_id` server-side from the Better Auth session; `ChatSession`/`ChatMessage`/`ChatAttachment`/`SkinProfile`/`SkinAnalysis` in Postgres (Redis only for rate limits / pending uploads); two-phase tools with confirmation before persisting sensitive fields:

- `get_skin_profile(user_id)` → current version + recent analyses + avoid-list.
- `update_skin_profile({user_id, skin_type, concerns[], sensitivities[], allergies[], avoid_list[], confidence, source: self_reported|image_analysis|quiz|agent_inferred, notes, confirmation_token})` → two-phase propose/confirm; append a new version. `user_id` injected by the server, never accepted from the client/model.
- `record_skin_analysis({user_id, session_id, attachment_ids[], findings[], confidence_by_finding{}, disclaimer_shown, escalation_advice})`.
- `search_products` extended with `exclude_ingredients`, `certifications`, `fit_reasons`, `sort_by`; `build_routine`, `add_to_cart`, `add_to_wishlist`, `handoff_to_dermatologist`.
- **Hydration:** at session creation and after any profile mutation, load profile, allergies/avoid-list first, last N analyses, wishlist ids, recent purchase product ids and a rolling summary into the model context; never put raw PII in tool arguments.
- **Image flow:** signed multipart upload → private object key → explicit face-photo consent → quality/lighting check → structured JSON findings with confidence + disclaimer + escalation → retention TTL and per-photo deletion.
- **Clients:** web history sidebar and mobile history list with New/Delete/Clear, replacing the React-ref/React-state-only session ids (`src/app/chat/page.tsx:397`; `mobile/src/app/(app)/(tabs)/chat.tsx:74`).

---

## 9. Seeder redesign spec (summary; full spec in [`08-seeder.md`](docs/missing-pieces/08-seeder.md))

**Today:** `prisma.seed` → `prisma/seed.ts` (categories → images → 9 users → 13 products → admin). `seed-catalog.ts` is an orphan with opposite update semantics; `src/app/api/categories/route.ts` is a third category seeder. Seeded users have no password; the whole seed exits if `PEXELS_API_KEY` is unset; no orders/reviews/addresses/negative states exist; images are gitignored; no reset, no production guard, no CI check.

**Target (land in the same PR as the schema extension):**
1. **Reference layer:** categories, brands, INCI ingredients, skin-type/concern vocabularies, certifications, reason catalogs — deterministic slugs, `createMany({skipDuplicates:true})`, no PII.
2. **Demo layer:** users created via `auth.api.signUpEmail` or `hashPassword()` + `credential` Account (as in `scripts/set-admin-password.ts:41-54`); varied roles/`emailVerified`/`onboardingCompleted`/bans; sellers in every verification state; products in every status; orders in every status/payment/refund/return combination; reviews 1–5; payments/refunds; skin profiles/analyses; chat sessions; notifications.
3. **Commands:** `seed` (= minimal + demo), `seed:minimal`, `seed:demo`, `seed:reset` (`--force`), `seed:images` (requires key only when cache incomplete), `db:set-password`. Production guard in one config module.
4. **Factories/typed fixtures** typed against generated Prisma inputs so new enum values fail compilation; stable natural keys; no `Date.now()`/`Math.random()` in fixtures.
5. **Definition of done:** every schema-migration PR updates fixtures/factories; CI runs fresh Postgres → `migrate deploy` → `seed:minimal` → `seed:demo` → asserts every enum value present, one seeded account signs in, image URLs resolve; two reset+seed cycles produce identical keys/counts; README documents all commands and credentials.

---

## 10. Inconsistencies list (schema vs API vs UI vs mobile vs seed)

| # | Mismatch | Evidence |
|---|---|---|
| 1 | Buyer sends `{action,reason}`; API reads `{status,paymentStatus}` → silent no-op | `order-detail-client.tsx:113-117` vs `api/orders/[id]/route.ts:83,106-112` |
| 2 | Cart shows `discountPrice`; checkout charges `price` | `shop/cart/page.tsx:84,159` vs `api/orders/route.ts:58,64`; mobile `cart-context.tsx:63,76` vs same |
| 3 | Mobile shows NPR 150 shipping; API charges 0; web says "Free" | `mobile/.../cart.tsx:38-39`, `shop/cart/page.tsx:218-220`, `api/orders/route.ts:44-66` |
| 4 | Three role vocabularies (`CUSTOMER`/`customer`/`user`); enum unused | `schema.prisma:11-15,23,37`; `auth.ts:141-150,188-193` |
| 5 | Skin-type values: seed lowercase (`all`, `combination,oily`), form `"All Skin Types"`, UI capitalised chips | `user-seeder.ts:26-95`, `seller/products/new/page.tsx:41-49`, `shop/page.tsx:162-167` |
| 6 | Guarded review API dead; ungated API live; UI calls the ungated one | `api/products/[slug]/reviews/route.ts:84` vs `api/reviews/route.ts:31` vs `shop/[slug]/page.tsx:66` |
| 7 | Strong product-detail component (stock cap, gated reviews) dead; weak page live | `product-detail-client.tsx:22,69-70,339` vs `shop/[slug]/page.tsx:1,314-330` |
| 8 | Saved addresses fully CRUD-able but checkout ignores them | `shop/account/page.tsx:304-499` vs `checkout/page.tsx:72-77,93-105` |
| 9 | Three contradictory category fixtures | `seed.ts:15-66`, `seed-catalog.ts:7-58`, `api/categories/route.ts:4-11` |
| 10 | `seed-catalog.ts` reassigns all products to one seller; `seed.ts` does not | `seed-catalog.ts:122-148` vs `product-seeder.ts:269-287` |
| 11 | Mobile `Order` type union omits statuses in `lib/orders.ts` | `mobile/src/lib/types.ts:103` vs `src/lib/orders.ts:3-13` |
| 12 | Mobile `Review` type lacks `isVerified` returned by APIs | `mobile/src/lib/types.ts:42-54` |
| 13 | `SKILL.md` claims relevance ranking; tool sorts by price | `server/skills/product-search/SKILL.md:68` vs `product_search.py:284-289` |
| 14 | Admin "REALTIME" label but data fetched once | `admin/page.tsx:380-389` vs `:113-129` |
| 15 | Seller "Store Status: Active" hardcoded regardless of verification | `seller/dashboard/page.tsx:148` |
| 16 | Fake 5.0 rating + unconditional "Dermatologist Approved" claims | `shop/[slug]/page.tsx:260-266,350-359` |
| 17 | `skin-analysis-modal.tsx` labels mock output "AI diagnosis" (contradicts safety prompt) | `skin-analysis-modal.tsx:177,201,318` vs `server/system_instruction.py:63-94` |
| 18 | `Review.updatedAt @default(now()) @updatedAt` inconsistent with other models | `schema.prisma:257` |
| 19 | `next.config.ts:7-9` sets `typescript.ignoreBuildErrors: true`, masking type drift | `next.config.ts` |
| 20 | Comment says Picsum, code uses Pexels | `prisma/seed.ts:78` vs `image-seeder.ts:9-10` |
| 21 | `releaseExpiredReservations()` defined, no caller; `stockReserved` never set | `src/lib/inventory.ts:44` vs `api/orders/route.ts:71-95` |
| 22 | `banExpires` and `Session.impersonatedBy` never populated | `schema.prisma:26,60`; no `authClient.admin.*` call sites |
| 23 | Mobile seller create sends one raw image URL; web uploads files | `mobile/.../seller/new-product.tsx:38,179-186` vs `components/image-upload.tsx:26-89` |
| 24 | Dead modules: `shop-client.tsx`, `product-detail-client.tsx`, `product-reviews.tsx`, `LandingPage.tsx`, `daily-checklist.tsx`, `skin-analysis-modal.tsx`, `skin-journey-slider.tsx` | zero imports (grep verified) |
| 25 | TODO/FIXME: **none found** in `src/**` (skill docs and placeholders only) | grep `TODO\|FIXME` across source |

---

## 11. Competitive differentiators (summary; full benchmark with URLs in [`09-cross-cutting.md`](docs/missing-pieces/09-cross-cutting.md))

Directly verified during this audit: **Nykaa Skin Scan** (selfie → up to 15 scored parameters, visual map, scores tracked over time, trained on 70k medically graded images — [CNBC TV18, 2025-11-18](https://www.cnbctv18.com/business/nykaa-launches-ai-based-skin-scan-feature-for-personalised-skincare-picks-19765404.htm)); **Dermstore** ("Build Your Routine by Skin Type", "Shop By Ingredient", "Shop By Concern", dermatologist-approved collection, ingredient index, auto-replenishment, rewards, full legal/help footer — [dermstore.com](https://www.dermstore.com/c/build-your-own-routine/skin-type/)); **Ulta** (skin-care quiz, foundation quiz, dermatologist-recommended, rewards, wishlist, gift cards — [ulta.com](https://www.ulta.com/company/quazi)). Additional sources for Sephora Beauty Insider/Shade Finder/Virtual Artist, Skinsort match scores/conflict checks, Yuka barcode scanning and INCIDecoder ingredient encyclopedia were collected in the cross-cutting workstream and are listed with links in the detail doc; those specific claims were not re-fetched by the lead agent and are marked accordingly there.

Ranked opportunities (value/effort): ① wire the existing gated review flow + add review photos and similar-skin filtering; ② make the routine builder real (catalog-backed, persisted, progress photos); ③ onboarding quiz → skin profile → shop/chat filtering (fields already exist); ④ ingredient-aware search + conflict checking (Lucent's `search_products` tool already does a primitive version); ⑤ legal/help/consent + per-product SEO; ⑥ notification triad (email + in-app + push); ⑦ ingredient glossary with sourced evidence; ⑧ analytics instrumentation; ⑨ loyalty/replenishment/gift cards; ⑩ community Q&A; ⑪ SPF/sun tracking; virtual try-on only if color cosmetics are added.

---

## 12. Suggested roadmap

**Phase 1 — Make it functional.** Dependency order matters: schema first, seeder immediately after, then flows.
- 1a Schema + migrations: `SCHEMA-01…24`, `DATA-028…030`.
- 1b Seeder rewrite (same PR as schema): `SEED-001…016`.
- 1c Trust/order core: `API-001`, `API-002`, `API-009`, `API-010`, `API-012`, `ADMIN-001`, `ADMIN-004`, `SELL-001`, `SELL-002`, `BUY-001`, `BUY-002`, `BUY-005`, `BUY-006`, `MOB-001`, `MOB-002`.
- 1d Catalog/review basics: `API-003`, `API-004`, `API-013`…`API-017`, `SELL-003`…`SELL-008`, `BUY-003`, `BUY-007`…`BUY-012`, `XCUT-011`, `XCUT-022`, `XCUT-023`.

**Phase 2 — Launch-ready.** `ADMIN-002`…`ADMIN-010`, `API-005`…`API-008`, `API-011`, `API-018`…`API-024`, `BUY-004`, `BUY-013`…`BUY-020`, `SELL-009`…`SELL-011`, `MOB-003`…`MOB-015`, `AI-001`…`AI-005`, `XCUT-012`…`XCUT-021`, `XCUT-025`…`XCUT-027`.

**Phase 3 — Stand out.** `AI-006`…`AI-012`, `XCUT-024`, competitive differentiators ②, ④, ⑦, ⑨, ⑩, ⑪ and the advanced endpoints in §7.

---

## 13. Appendix

### Out-of-scope observations (not part of the feature audit)
- **Security/architecture** were not reviewed deeply, but these directly block features and are already counted above: self-assigned admin role (`ADMIN-001`), order PATCH authorization (`API-001`), cross-user chat sessions (`AI-001`), unauthenticated category POST (`API-003`), raw file upload to local disk with no size/magic-byte check (`SELL-003`), CORS `*` + optional API key on FastAPI (`AI-001`). Deployment uses `output: "standalone"` with local disk uploads and no volume (`SELL-003`); `next.config.ts` disables TypeScript build errors.
- **Schema housekeeping (low priority):** redundant indexes on already-unique fields; `@@map` only on auth tables; raw SQL in `server/tools/product_search.py:276-280` hardcodes table names, so renaming tables silently breaks AI search; migration `20260731163647` drops/recreates auth tables; `20261011000000` backfills all pre-existing orders to `paymentStatus='PAID'`; `@prisma/adapter-pg` ^7.8.0 vs `@prisma/client` ^6.19.3 version skew.
- **Domain choice:** the platform is de facto Nepal-only (NPR hardcoded, Nepali phone validation, `en_US`) — a product decision to confirm before i18n work.

### Areas / files not assessed
- Runtime behavior: no app, database, Khalti sandbox, Gemini key or device simulator was run; all findings are static. Claims that depend on installed library behavior (Better Auth sign-up accepting `initialRole`, expo social sign-in navigation) were checked against `node_modules` source and are marked accordingly in the detail docs.
- Live database contents: exact stored free-form values for role/status fields are inferred from code paths, not queried; a production DB may contain additional legacy values needing mapping.
- Binary assets, `Acne.ipynb`, `splashscreen_refrence/`, image contents, and the internals of the Skia splash animation were not reviewed beyond their wiring.
- `server/README.md` is empty; there are no API docs, no product PRD outside `docs/mobile-app-discovery/`, and no test suite outside `node_modules`/`.venv` — so no test coverage could be assessed.

### Verification notes for the next engineer
Every P0 in §1 was re-read against source by the lead agent after the sub-agent audits: order PATCH (`api/orders/[id]/route.ts:68-129`), order creation (`api/orders/route.ts:13-157`), product GET/PUT/DELETE (`api/products/[slug]/route.ts:6-191`), auth role hook and admin plugin (`src/lib/auth.ts:140-197,248-253`), sign-up body schema (`node_modules/better-auth/dist/api/routes/sign-up.mjs:13-22`), categories POST (`api/categories/route.ts:40-68`), admin users PATCH (`api/admin/users/route.ts:57-93`), seller edit loader (`seller/products/[id]/edit/page.tsx:57-90`) and image seeder import-time exit (`prisma/seeders/image-seeder.ts:9-17`). All P0 claims are confirmed at code level.
