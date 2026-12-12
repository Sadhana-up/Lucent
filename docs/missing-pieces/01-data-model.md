# 01 — Data model (`prisma/schema.prisma`)

Canonical IDs for the schema findings are `SCHEMA-01…24` (verdict table in the root report §4). This file expands them, adds new findings, records the Section-5 domain-data coverage audit, and gives the migration-ready Prisma snippets.

## A. Expanded schema findings (aliases from other workstreams in brackets)

### SCHEMA-01 — Three role vocabularies; role is self-assignable · P1 / M · Broken
- **Current state:** `enum Role { CUSTOMER SELLER ADMIN }` (`prisma/schema.prisma:11-15`) is never imported. `User.role String @default("customer")` (:23) and `initialRole String? @default("user")` (:37). Better Auth `additionalFields` declares both as free strings with `defaultValue:"user"` (`src/lib/auth.ts:140-150`); the create hook copies any non-`"user"` `initialRole` into `role` (`auth.ts:188-193`). Web signup toggles customer/seller (`src/app/(auth)/sign-up/page.tsx:29-67`); seller POST unconditionally sets `role:"seller"` (`src/app/api/seller/profile/route.ts:96-100`); admin PATCH accepts any string (`src/app/api/admin/users/route.ts:70`). Better Auth sign-up accepts arbitrary extra keys (`node_modules/better-auth/dist/api/routes/sign-up.mjs:13-22`) and `initialRole` is an input field (`node_modules/better-auth/dist/db/schema.mjs:110-114`), so a direct POST with `initialRole:"admin"` yields a working admin account (see ADMIN-001).
- **Gap:** no single source of truth; a user cannot be both buyer and seller; role changes have no audit. Breaks seller verification and admin authorization features.
- **Implementation:** canonical `Role` enum; `UPDATE "user" SET role='customer' WHERE role IN ('user','customer') OR role IS NULL`, then alter type; drop `initialRole` and the hook; whitelist role changes through Better Auth `setRole`; add `UserRoleChange` audit rows. Touch `prisma/schema.prisma`, a new migration, `src/lib/auth.ts`, `src/app/(auth)/sign-up`, `src/app/api/seller/profile`, `src/app/api/admin/users`, both mobile sign-up screens, all seeders.
- **Dependencies:** ADMIN-001, ADMIN-005, SEED-011. **Acceptance:** `SELECT DISTINCT role FROM "user"` returns only canonical values; no code path writes `role` except an admin/plugin action; a user with a seller profile can still buy.

### SCHEMA-02 — No buyer profile or skin history · P1 / L · Missing
- **Current state:** only `skinType`, `phone`, `onboardingCompleted` (`schema.prisma:38,40-41`). Seeder sets `onboardingCompleted:true` with no flow (`prisma/seeders/user-seeder.ts:115-116`). `PATCH /api/profile` writes only name/phone (`src/app/api/profile/route.ts:14-16`). Skin "analysis" is 3 hardcoded `SAMPLE_PROFILES` in a component with **zero imports** (`src/components/skin-analysis-modal.tsx:31-93`); mobile uses local state defaulting to "Combination" (`mobile/src/app/(app)/(tabs)/dashboard.tsx:42,393-414`).
- **Gap:** the core promise — personalized skincare — has no collected data and no persistence. No allergies/avoid-list means the agent cannot warn about conflicts.
- **Implementation:** `BuyerProfile`, `SkinProfile` (versioned), `SkinAnalysis`; onboarding quiz pages web + mobile; `PATCH /api/skin-profile` and history endpoint; agent tools (AI-003); seeder fixtures.
- **Dependencies:** AI-003, AI-004, BUY-007, MOB-003. **Acceptance:** a new user can complete a quiz, see the saved profile after reload on both surfaces, and the shop/chat use it for filtering.

### SCHEMA-03 — Admin plugin columns partially unused · P2 / S · Partial
- **Current state:** plugin enabled (`src/lib/auth.ts:248-253`), `banned`/`banReason` written by custom API (`src/app/api/admin/users/route.ts:63-72`), `banExpires` never set, `Session.impersonatedBy` never populated, zero `authClient.admin.*` call sites.
- **Gap:** bans never expire, existing sessions are not revoked by raw DB writes, impersonation cannot be audited.
- **Implementation:** wire the plugin's `banUser`/`unbanUser`/`impersonate`/`listUserSessions`/`revokeSessions` endpoints into the admin UI; keep schema columns as-is. **Dependencies:** ADMIN-003, ADMIN-006. **Acceptance:** a ban revokes the user's sessions and supports an expiry date; an impersonated session shows `impersonatedBy` in an audit view.

### SCHEMA-04 — Phone stored in four places, unverified · P2 / S · Partial
- **Current state:** `User.phone` :38, `SellerProfile.phone` :110, `Address.phone` :220, `Order.contactPhone` :184. Independent writes: `api/profile/route.ts:15-35`, `api/seller/profile/route.ts:43,82`, `api/addresses/route.ts:52-64`, `api/orders/route.ts:30-42,80`. Format-only validation (`validateNepaliPhone`), no OTP for phone, no unique constraint. Checkout re-enters phone instead of using the address book.
- **Implementation:** add `phoneVerified DateTime?`; designate `User.phone` as source of truth and offer address-phone autofill; optionally OTP via the existing emailOTP-style flow. **Acceptance:** checkout pre-fills from the default address; a verified flag exists and is displayed.

### SCHEMA-05 — Seller verification is one boolean · P1 / M · Missing
- **Current state:** `isVerified Boolean @default(false)` (`schema.prisma:111`); admin flips it with no evidence (`src/app/api/admin/sellers/route.ts:35-47`); seeders pre-verify all sellers (`user-seeder.ts:132`); public badge (`src/components/product-card.tsx:120-122`); verification is not a publish gate (`src/app/api/products/route.ts:92-107`).
- **Implementation:** `SellerVerification` lifecycle (draft/submitted/in review/needs info/approved/rejected/suspended), `SellerDocument`, expiry, reviewer, rejection reason, audit trail; gate product publication on `APPROVED`; seller application UI + admin review queue. **Dependencies:** ADMIN-002, SELL-007. **Acceptance:** a new seller cannot publish until approved; rejection reason is visible to the seller; badge expires with certification.

### SCHEMA-06 — No Brand; flat Category · P2 / M · Missing
- **Current state:** `Category` has only id/name/slug/description/image/timestamps (`schema.prisma:121-133`); `storeName` is the de-facto brand (`product-card.tsx:116-123`); three divergent category fixture sets (`prisma/seed.ts:15-66`, `prisma/seed-catalog.ts:7-58`, `src/app/api/categories/route.ts:4-11`).
- **Implementation:** `Brand` (seller-owned), `Category.parentId/sortOrder/isActive`, a single shared reference fixture used by seeder and API, admin taxonomy CRUD. **Dependencies:** SEED-006, ADMIN-011. **Acceptance:** nested categories display in shop filter; brand is a facet in search and product detail.

### SCHEMA-07 — skinType/skinConcerns are unstructured strings · P1 / M · Broken
- **Current state:** `String?` (:145-146); seller form writes free text (`seller/products/new/page.tsx:383-412`); API passes through (`api/products/route.ts:117-118,162-163`); filter uses `contains` (:19-33); UI splits on comma (`product-card.tsx:55-57`); AI builds four `ILIKE` patterns (`server/tools/product_search.py:64-93,185-207`). Seed values `all`, `combination,oily` vs form default `"All Skin Types"` — inconsistent casing/vocabulary.
- **Implementation:** enums + join tables `ProductSkinType`, `ProductConcern`; canonical vocabulary table; migration splits on `,`, trims/lowercases, maps `all → ALL_TYPES`, keeps raw legacy values; update seller form, buyer filters, AI tool and seeder together. **Dependencies:** API-015, SELL-004, BUY-010. **Acceptance:** a product can have several types/concerns; filtering is exact and case-insensitive; no `ILIKE '%...%'` remains for these fields.

### SCHEMA-08 — Ingredients is one free-text blob · P1 / M · Missing
- **Current state:** `ingredients String? @db.Text` (:147); one seller textarea; AI `ILIKE` scan (`product_search.py:118-128,185+`); "science" content is hardcoded mock (`src/components/concerns-matrix.tsx:101,129-131`). No INCI model, actives, concentrations or allergen flags.
- **Implementation:** `Ingredient` (INCI unique), `Active`, `ProductIngredient` (with concentration), `Product.allergens`/`freeFrom`; seller multi-select + free-text fallback; buyer include/exclude filters and conflict checking; glossary. **Dependencies:** SCHEMA-07, AI-007, XCUT-024. **Acceptance:** buyer can filter "niacinamide, no fragrance" and get correct results; agent can flag a conflict against a saved allergy.

### SCHEMA-09 — Essential product fields absent · P1 / L · Missing
- **Current state:** `Product` has 15 scalars (:135-163); creation carries 12 form fields (`seller/products/new/page.tsx:36-49`); `avgRating`/`reviewCount` recomputed per request (`api/products/route.ts:63-73`); sold count only `_count.orderItems` (`api/seller/products/route.ts:28-30`). Missing: brand, SKU/barcode, variants, volume/unit, SPF/PA, routine step, AM/PM, texture, PAO/shelf-life, batch/expiry, free-from, certifications, origin, tags, SEO, sold count, stored aggregates.
- **Implementation:** add fields in the consolidated snippet (root report §6), seller form sections, buyer display/facets, AI tool filters, seeder fixtures. **Dependencies:** SELL-004, BUY-010, XCUT-017. **Acceptance:** a seller can enter every skincare attribute and each is displayed or filtered on the buyer side.

### SCHEMA-10 — Product.status is a free string · P1 / M · Partial
- **Current state:** `status String @default("ACTIVE")` (:149); API accepts arbitrary strings (`api/products/route.ts:122,166`, `[slug]/route.ts:95,139`); UI knows ACTIVE/DRAFT/OUT_OF_STOCK (`seller/products/new/page.tsx:265-276`); public reads hardcode ACTIVE (`api/products/route.ts:16`, `[slug]/route.ts:14`); hard delete only. No PENDING_REVIEW/REJECTED/ARCHIVED, `publishedAt`, soft delete or admin queue.
- **Implementation:** `ProductStatus` enum, `publishedAt`, `deletedAt`, moderation fields; archive-only seller action; admin product queue; update all public queries to exclude archived. **Dependencies:** SCHEMA-05, SELL-001, SELL-002, ADMIN-011. **Acceptance:** draft/out-of-stock products are editable via seller API and invisible to buyers; archived products retain order history.

### SCHEMA-11 — Float money with no currency · P1 / M · Partial
- **Current state:** `Product.price/discountPrice`, `Order.totalAmount`, `OrderItem.price` are `Float` (:142-143,182,239); NPR hardcoded (`src/lib/utils.ts:8-9`); Khalti `Math.round(amount*100)` (`khalti.ts:57-60`); `discountPrice > price` accepted; no schedule/compare-at/commission.
- **Implementation:** `Decimal @db.Decimal(12,2)` + `currency` fields; migration `USING round(col::numeric,2)`; replace `parseFloat` in `api/products/route.ts:159-160`, `[slug]/route.ts:131-132`, `api/orders/route.ts:58,64`; add `Discount` schedule model. **Dependencies:** BUY-001, MOB-001, API-012. **Acceptance:** order total equals cart total to the paisa; a discount schedule applies automatically; currency is stored, not assumed.

### SCHEMA-12 — Bare stock integer · P0 / M · Broken
- **Current state:** `stock Int @default(0)` (:144); order creation checks nothing (`api/orders/route.ts:49-66`); client-side cap only (`shop/cart/page.tsx:59-63`); no variant stock, threshold, ledger. See API-009 for the dead reservation code.
- **Implementation:** `ProductVariant.stock/reserved/reorderLevel`, `StockMovement`, atomic claim `UPDATE ... SET stock=stock-q, reserved=reserved+q WHERE stock-q >= 0` inside the order transaction. **Dependencies:** API-009, SCHEMA-19. **Acceptance:** concurrent orders cannot oversell; stock decrements at order creation and is released on expiry/cancellation.

### SCHEMA-13 — Thin ProductImage · P2 / S · Partial
- **Current state:** `url`, `isPrimary`, `createdAt` only (:165-175); upload writes local disk and stores `/uploads/<name>` (`api/upload/route.ts:23-54`); primary = array index (`api/products/route.ts:168-171`, `[slug]/route.ts:113-124`); no sortOrder/alt/mime/dimensions/storageKey; no unique primary; no deletion.
- **Implementation:** add metadata fields + partial unique index on primary; object storage key; upload/delete endpoints; client alt-text and reorder form. **Dependencies:** SELL-003, API-016. **Acceptance:** images survive redeploy, can be deleted from storage, have alt text, and exactly one primary is enforced by the DB.

### SCHEMA-14 — No search indexes · P2 / S · Confirmed
- **Current state:** all indexes are btree (`schema.prisma:43,62-63,85,97,118,132,159-162,174,207-212,231,245-246,262-263,272`); migrations contain no `GIN/pg_trgm/tsvector`; searches use leading-wildcard `contains`/`ILIKE` (`api/products/route.ts:19-33`, `product_search.py:162-207`).
- **Implementation:** normalize facets (SCHEMA-07/08) first; where text search remains, add `pg_trgm` GIN indexes; add composite `(status, categoryId, createdAt)` and `(status, sellerId, price)`. **Acceptance:** query plan uses an index for the storefront's default search path.

### SCHEMA-15 — Multi-seller orders have no per-seller fulfillment · P1 / L · Partial
- **Current state:** one `status/trackingNumber/carrier/cancel/refund` for the entire order (`schema.prisma:181-199`); seller GET projects own items but returns shared status (`api/seller/orders/route.ts:56-113`); any participating seller can move the whole order (:144-171,254-260).
- **Implementation:** `Shipment` per seller with its own status/tracking; order status becomes derived/aggregate; seller PATCH operates on shipments. **Dependencies:** SCHEMA-16, SELL-010. **Acceptance:** a 2-seller cart produces 2 independently trackable shipments.

### SCHEMA-16 — Single total, no breakdown · P1 / M · Partial
- **Current state:** only `totalAmount` (:182); computed `price*quantity` (`api/orders/route.ts:58`); `sellerSubtotal` is an in-memory projection (`api/seller/orders/route.ts:83-86`); admin revenue sums all orders including unpaid/cancelled (`api/admin/stats/route.ts:36,98`).
- **Implementation:** `subtotal/shippingFee/tax/discount/currency` on Order; commission per order item; persisted `sellerSubtotal`. **Acceptance:** seller payout report reconciles with order financials.

### SCHEMA-17 — Statuses are free strings with no history · P0 / S · Broken
- **Current state:** `status/paymentStatus/refundStatus` strings (:181,187,195); vocabulary only in `src/lib/orders.ts:3-22,54-73`; buyer `{action,reason}` request is ignored by `api/orders/[id]/route.ts:83,106-112`; no timeline model.
- **Implementation:** enums + `OrderEvent`; rewrite `PATCH /api/orders/[id]` (API-002); migrate existing values after `SELECT DISTINCT`; show a timeline in web/mobile order detail. **Dependencies:** API-001, API-002, BUY-002, MOB-004. **Acceptance:** every status change writes an event; request-return sets `returnRequestedAt`; no arbitrary status is accepted from a client.

### SCHEMA-18 — Payment/refund/return data embedded in Order · P1 / L · Missing
- **Current state:** fields on Order (:186-199); Khalti integrated (`src/lib/khalti.ts`, `api/payment/khalti/return/route.ts:58-101`) + COD; no `Payment`/`Refund`/`Return`; no refund call (`khalti.ts` exports only initiate + lookup); seller `mark_refunded` only flips flags (`api/seller/orders/route.ts:240-249`).
- **Implementation:** `Payment`, `Refund`, `ReturnRequest`; webhook + refund endpoint; partial refunds; audit. **Dependencies:** API-011, SELL-009, SCHEMA-17. **Acceptance:** a refund has an amount, gateway reference and status history; no order is marked REFUNDED without a gateway call (COD excepted with an explicit manual-approval flow).

### SCHEMA-19 — Reservation plumbing is dead · P0 / M · Broken
- **Current state:** `reservationExpiresAt` (:200), `stockReserved` (:240), helpers `src/lib/inventory.ts:15-57`; `releaseExpiredReservations()` has no caller; order creation writes neither field; `releaseOrderStock()` matches zero rows; no atomic conditional decrement; no cron.
- **Implementation:** claim stock in `POST /api/orders` transaction; set TTL; scheduled sweep or lazy sweep; unit/concurrency test. **Dependencies:** SCHEMA-12, API-009. **Acceptance:** an abandoned unpaid order returns stock to the shelf within the TTL; two concurrent buyers cannot both get the last unit.

### SCHEMA-20 — Cascades destroy history · P0 / S · Broken
- **Current state:** `Order.customer` Cascade (:204), `OrderItem.product` Cascade (:243); product DELETE exposed (`api/products/[slug]/route.ts:182-184`); Better Auth `deleteUser.enabled` (`auth.ts:137-139`); snapshot is only `price`+`quantity` (:238-239); order detail resolves through live product (`api/orders/[id]/route.ts:25-36`).
- **Implementation:** `onDelete: Restrict` + backfill `titleSnapshot/sellerId/skuSnapshot/imageUrl`; soft-delete/archive path; gate user deletion on no orders or anonymize. **Dependencies:** SELL-002, API-013, BUY-013. **Acceptance:** deleting/archiving a product leaves every historical order line intact with title and image.

### SCHEMA-21 — Review model is shallow · P1 / M · Partial
- **Current state:** no `@@unique([productId,userId])`, no rating CHECK, `isVerified` unlinked to an order item, no title/images/helpful/seller reply/moderation/skin snapshot, `updatedAt @default(now()) @updatedAt` (:257). Guarded route checks purchase (`api/products/[slug]/reviews/route.ts:8-20,123-151`); ungated route (`api/reviews/route.ts:31-82`) is the live one.
- **Implementation:** add unique + CHECK + snapshot fields; dedupe before adding unique; wire the guarded route; add photo upload/moderation. **Dependencies:** API-004, XCUT-011/012. **Acceptance:** one review per user/product, all "verified" badges backed by an OrderItem, rating constrained in DB.

### SCHEMA-22 — Address gaps · P2 / M · Partial
- **Current state:** no country/area/geo (:215-232); validator mirrors those fields (`src/lib/address.ts:3-12,29-79`); checkout flattens to a string and ignores saved addresses (`checkout/page.tsx:72-77,93-105`).
- **Implementation:** add `country @default("NP")`, area/landmark, coordinates; address picker in checkout; `addressId` in `POST /api/orders`. **Dependencies:** BUY-012, MOB-005. **Acceptance:** saved address pre-fills checkout and is linked to the order.

### SCHEMA-23 — Missing marketplace models · P1 / M · Missing
- **Current state:** zero hits for `Brand`, `SKU`, `Variant`, `Ingredient`, `Allergen`, `Certification`, `Coupon`, `Wishlist`, `Notification`, `Payout`, `AuditLog`, `Report`, `Q&A`, `Banner`, `Return`, `StockMovement`, `RecentlyViewed`, `SellerFollow`, `Subscription`, `Loyalty` in schema/API. Cart = `localStorage["lucent_cart"]` (`shop/cart/page.tsx:48-79`) and SecureStore (`mobile/src/lib/cart-context.tsx:28-55`).
- **Implementation:** add the models listed in root §6 and endpoints in §7; move cart/wishlist server-side. **Dependencies:** API-018, BUY-004, BUY-011, XCUT-021/024. **Acceptance:** a cart survives logout/device change and is revalidated server-side at checkout.

### SCHEMA-24 — No AI models / no per-user identity · P0 / M · Missing
- **Current state:** no chat/skin models; proxy authenticates but forwards only `session_id/message/images` (`src/app/api/chat/route.ts:29-84`); FastAPI hardcodes `USER_ID="web-client"` (`server/main.py:186`), trusts client session id (:254-257, :361) and uses `InMemoryRunner` (:234); images are artifacts under the shared user key (:278-284).
- **Implementation:** `ChatSession/ChatMessage/ChatAttachment/SkinProfile/SkinAnalysis`; derive `user_id` from the Better Auth session; DB-backed ADK session service; retention/exports. **Dependencies:** AI-001…005. **Acceptance:** user A cannot read user B's conversation or images; history survives restart and can be deleted.

### DATA-028 — Migration hygiene and table-naming risk · P2 / S · Partial
- **Current state:** `20260731163647_add_admin_plugin_and_initialrole/migration.sql:4-35` drops and recreates auth tables; `20260801071926...` (same descriptive name) actually adds `onboardingCompleted/skinType`; `20261011000000_add_payment_fields/migration.sql:11-13` backfills **all** existing orders to `paymentStatus='PAID'`; `@@map` only on auth tables; raw SQL hardcodes `"Product"/"ProductImage"` (`product_search.py:276-280`).
- **Gap:** data loss during migrations, false paid statuses, and any future table rename silently breaks AI search.
- **Implementation:** audit production distinct values before enum conversions; stop renaming tables or parameterize table names; consolidate migration descriptions. **Acceptance:** a staging copy of production migrates with zero row loss and no unintended `PAID` backfill.

### DATA-029 — Unverified sellers publish · P1 / S · Broken
- **Current state:** `POST /api/products` checks role + profile existence, never `isVerified` (`api/products/route.ts:92-107`); public GET filters only `status:"ACTIVE"` (:16); `/api/shops?verified=` offers an optional filter (`api/shops/route.ts:11,38`). Badge is trust signal only.
- **Implementation:** gate publication on `SellerVerification.status = APPROVED`; allow unverified sellers to save DRAFT. **Dependencies:** SCHEMA-05, ADMIN-002, SELL-007. **Acceptance:** no product from an unverified seller is visible in the public catalog.

### DATA-030 — Marketing promises vs shipped mocks · P2 / S · Mock-Hardcoded
- **Current state:** root `LandingPage.tsx:85,94-95` promises selfie analysis of tone/texture/pores/hydration and a "living profile" with environment/hormones/goals; shipped analyzer is 3 hardcoded profiles (`skin-analysis-modal.tsx:31-93`), routine builder (`routine-builder.tsx:39-61`) and daily checklist (`daily-checklist.tsx:43-44`) are static. None is connected to catalog or user data.
- **Implementation:** either wire these components to the real AI/profile pipeline (AI-003, XCUT-002) or delete them; remove unbacked claims from landing copy. **Acceptance:** no buyer-facing claim is supported only by a hardcoded array.

---

## B. Domain-data coverage (Section 5 brief vs schema / API / seller form / buyer display)

Legend: **S** schema · **A** API · **F** seller form · **D** buyer display/filter. "n/a" = not applicable to that column.

### Buyer onboarding

| Field | S | A | F | D | Evidence / current behavior |
|---|---|---|---|---|---|
| Skin type | Partial | Partial | n/a | Partial | `User.skinType` (`schema.prisma:40`) + auth field (`auth.ts:151-154`); seeded only (`user-seeder.ts:115`); no write endpoint; mobile local state (`dashboard.tsx:42`); product filter `contains` (`api/products/route.ts:31-33`) |
| Onboarding complete | Partial | No | n/a | No | flag :41, seeded true, no flow writes it |
| Fitzpatrick tone | Missing | Missing | n/a | Marketing only | `LandingPage.tsx:85,95` |
| Concerns | Missing | Missing | n/a | Hardcoded only | `concerns-matrix.tsx:101,129-131`; `skin-analysis-modal.tsx:53,68,83` |
| Allergies/sensitivities/avoid ingredients | Missing | Missing | n/a | Hardcoded only | `concerns-matrix.tsx:101,129` — no input or column |
| Fragrance sensitivity | Missing | Missing | n/a | Sample text only | `skin-analysis-modal.tsx:83,88` |
| Pregnancy / prescriptions | Missing | Missing | n/a | Guardrail text only | `server/system_instruction.py:68,91` refuses prescription advice; no data captured |
| Age / DOB / gender | Missing | Missing | n/a | Missing | zero hits for `birthDate`, `dob`, `gender` in source |
| Routine / sunscreen habits | Missing | Missing | n/a | Hardcoded demo | `routine-builder.tsx:39-61`, `daily-checklist.tsx:43-44` |
| Climate/location | Missing | Missing | n/a | Chat text only | `mobile/.../chat.tsx:68` |
| Budget / complexity / ethical prefs / goals | Missing | Missing | n/a | Marketing only | `LandingPage.tsx:95` |
| Locale / currency | Missing | Missing | n/a | Hardcoded NPR / `en` | `src/lib/utils.ts:8-9`, `layout.tsx:45` |
| Consent | Missing | Missing | n/a | Terms text only | `mobile/src/app/(auth)/sign-up.tsx:172` |
| Phone | Partial | Partial | n/a | Partial | format-only update (`api/profile/route.ts:15-35`) |

### Seller onboarding

| Field | S | A | F | D | Evidence |
|---|---|---|---|---|---|
| Business type / legal name / registration / tax | Missing | Missing | Missing | n/a | `SellerProfile` 10 fields (`schema.prisma:101-119`); API accepts 6 (`api/seller/profile/route.ts:43`) |
| Certifications + docs/expiry | Missing | Missing | Missing | n/a | no `certification/document/expiry` symbols |
| Categories sold | Missing | Missing | Per-product only | Partial | single `categoryId` (`new/page.tsx:243-259`) |
| Manufacture vs resell / sourcing / origin | Missing | Missing | Missing | Missing | zero hits |
| Pickup address / shipping regions / return policy | Missing | Missing | Missing | Partial | only order-level return flags (`schema.prisma:195-199`) |
| Brand story | Partial (`bio`) | Partial | Partial | Partial | `seller/profile/page.tsx:177-188` |
| Social / support | Partial (`contactEmail`) | Partial | Partial | Partial | `seller/profile/page.tsx:192-203` |
| Payout details | Missing | Missing | Missing | Missing | zero `payout|bank|account` hits |
| Verification docs / lifecycle | Missing | Missing | Missing | Badge only | `api/admin/sellers/route.ts:35-47`; `product-card.tsx:120-122` |

### Product data

| Field | S | A | F | D | Evidence |
|---|---|---|---|---|---|
| Brand | Missing | Missing | Missing | Partial (`storeName`) | `product-card.tsx:116-123` |
| Full INCI list | Partial (blob) | Partial | Partial | Partial | `schema.prisma:147`; `new/page.tsx:415-428` |
| Actives + concentrations | Missing | Partial (prose) | Partial (prose) | Partial (prose) | `product-seeder.ts:81,97`; AI `ILIKE` |
| Target types / concerns | Partial | Partial | Partial | Partial | comma strings; `api/products/route.ts:31-33`; `product-card.tsx:55-57` |
| Usage directions | Partial | Partial | Partial | Partial | `usageInstructions` :148 |
| Routine step / AM-PM | Missing | Missing | Missing | Hardcoded demo only | `routine-builder.tsx:39-51` |
| SPF / PA | Missing | Partial (description text) | Missing | Partial (title text) | `product-seeder.ts:170-182` |
| Texture / volume / unit | Missing | Missing | Missing | Missing | prose only |
| PAO / shelf life / batch / expiry | Missing | Missing | Missing | Missing | zero hits |
| Free-from / allergens | Missing | Missing | Missing | Missing | hardcoded `concerns-matrix.tsx` only |
| Certifications / origin | Missing | Missing | Missing | Missing | zero hits |
| Variants / shades / sizes | Missing | Missing | Missing | Missing | single price/stock (:142-144) |
| Images / video | Partial | Partial | Partial (URLs) | Partial | `ProductImage` :165-175; local upload; no video |
| Tags | Missing | Missing | Missing | Partial | skinConcerns used as chips (`product-card.tsx:140-151`) |
| SEO metadata | Missing | Missing | Missing | Partial | `sitemap.ts:27`; no meta fields |
| avgRating / reviewCount | Missing (computed) | Partial | n/a | Partial | `api/products/route.ts:63-73` |
| Sold count | Missing | Partial (`_count`) | n/a | Missing | `api/seller/products/route.ts:28-30` |

---

## C. Full Prisma additions and migration notes

The consolidated snippet is in root report §6. Additional detail worth carrying into the migration PR:

```prisma
// Search support (where strings survive normalisation)
// SQL in the migration:
//   CREATE EXTENSION IF NOT EXISTS pg_trgm;
//   CREATE INDEX product_search_trgm ON "Product" USING gin ((title || ' ' || description) gin_trgm_ops);
//   CREATE UNIQUE INDEX product_image_one_primary ON "ProductImage"("productId") WHERE "isPrimary";

model Cart { id String @id @default(cuid()); userId String @unique; items CartItem[]; updatedAt DateTime @updatedAt }
model CartItem { id String @id @default(cuid()); cartId String; productId String; variantId String?; quantity Int; @@unique([cartId, productId, variantId]) }
model Wishlist { id String @id @default(cuid()); userId String; productId String; @@unique([userId, productId]) }
model Coupon { id String @id @default(cuid()); code String @unique; type String; value Decimal @db.Decimal(12,2); expiresAt DateTime?; usageLimit Int?; redemptions CouponRedemption[] }
model Notification { id String @id @default(cuid()); userId String; type String; title String; body String?; readAt DateTime?; createdAt DateTime @default(now()); @@index([userId, readAt]) }
model AuditLog { id String @id @default(cuid()); actorId String?; action String; target String; metadata Json?; createdAt DateTime @default(now()); @@index([action, createdAt]) }
model Report { id String @id @default(cuid()); reporterId String; reason String; targetType String; targetId String; status String; @@index([targetType, targetId]) }
model Question { id String @id @default(cuid()); productId String; userId String; body String; createdAt DateTime @default(now()) }
model Answer { id String @id @default(cuid()); questionId String; sellerId String; body String; createdAt DateTime @default(now()) }
model Banner { id String @id @default(cuid()); title String; imageKey String; link String?; startsAt DateTime?; endsAt DateTime?; isActive Boolean @default(true) }
model RecentlyViewed { id String @id @default(cuid()); userId String; productId String; viewedAt DateTime @default(now()); @@unique([userId, productId]) }
model SellerFollow { userId String; sellerId String; @@unique([userId, sellerId]) }
model Subscription { id String @id @default(cuid()); userId String; productId String; intervalDays Int; nextAt DateTime; status String }
model LoyaltyAccount { userId String @unique; points Int @default(0) }
```

**Migration order (repeat of the critical points):** roles → product status → skin strings → money → order statuses/events → reviews → history safety (`Restrict` + snapshots) → reservations → AI identity and tables → table naming decision. Remove the redundant indexes in the same migration that drops their `@@index` declarations. After every schema change, update `prisma/seed/fixtures` in the same PR (SEED-013).
