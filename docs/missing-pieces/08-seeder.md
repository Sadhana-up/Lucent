# 08 — Seeder and seeding service

## A. File inventory and which entry actually runs

| File | Role | Reached by `prisma db seed` / `npm run db:seed`? |
|---|---|---|
| `prisma/seed.ts:1-129` | Orchestrator: 10 categories → images → 9 users → 13 products → admin | **YES** — `package.json:16` and `:10` |
| `prisma/seeders/image-seeder.ts:1-169` | Pexels download → `public/seed/{products,avatars}` | YES via `seed.ts:3`; also `db:seed:images` |
| `prisma/seeders/user-seeder.ts:1-152` | 4 sellers + 5 customers, SellerProfiles | YES via `seed.ts:4,82` |
| `prisma/seeders/product-seeder.ts:1-310` | 13-product `PRODUCTS` fixture | YES via `seed.ts:5,85`; also imported by `seed-catalog.ts:5` |
| `prisma/seed-catalog.ts:1-183` | Alternative single-seller loader (`--seller=`/`SELLER_EMAIL`) | **NO** — manual `db:seed:catalog` only |
| `scripts/set-admin-password.ts:1-70` | Sets password hash + credential Account; `--make-admin` | **NO** — manual `db:set-password` |
| `src/app/api/categories/route.ts:4-31` | Hidden third category seeder (6 defaults on empty GET) | Indirect/runtime |
| `docker-entrypoint.sh:4-5` | `prisma migrate deploy` only | No seed hook |
| `docker-compose*.yml`, `Dockerfile:77-86` | Ship `prisma/` for migrations | No seed hook/env (`PEXELS_API_KEY`, `SELLER_EMAIL` absent) |
| `.github/workflows/android-dev-build.yml:1-43` | Android APK build | No migrate+seed CI |
| `README.md:28-44` | Documents migrate + `db:seed`, Pexels requirement, restart caveat | Omits the other three commands and credentials |

**Real entry point:** `prisma/seed.ts`. `seed-catalog.ts` is an orphan second implementation; the categories API is a third.

## B. Coverage matrix

| Model | Seeded? | Detail |
|---|---|---|
| `User` (17-46) | Partial | 9 (`user-seeder.ts:20-98`) + 1 admin (`seed.ts:89-99`); all `emailVerified:true`, all `onboardingCompleted:true`; none banned; **no Account/password** |
| `Session`, `Verification` | No | Correct — created by login |
| `Account` (67-87) | **No** | Critical: no `credential` row, no password |
| `SellerProfile` (101-119) | Partial | 4 profiles, **all `isVerified:true`** (`user-seeder.ts:132`); no logo/banner/phone |
| `Category` (121-133) | Yes ×3 definitions | 10 in `seed.ts:15-66`, same 10 in `seed-catalog.ts:7-58`, different 6 in API (SEED-006) |
| `Product` (135-163) | Partial | 13 products, **all `status:"ACTIVE"`** (`product-seeder.ts:285`); no DRAFT/OOS |
| `ProductImage` (165-175) | Conditional | up to 3/category from Pexels; 30 product + 9 avatar files on disk |
| `Order` (177-213) | **No** | zero |
| `Address` (215-232) | **No** | zero |
| `OrderItem` (234-247) | **No** | zero; `stockReserved` never exercised |
| `Review` (249-264) | **No** | zero |
| `rateLimit` (266-274) | Auto | managed by Better Auth |

Enum/status coverage vs what UI/API expects: roles `admin/seller/customer` ✅ (no banned user); product status only ACTIVE (UI knows DRAFT/OUT_OF_STOCK); seller verification only verified (admin queue empty); onboarding only completed; order/payment/refund statuses **none**; review ratings **none**; stock min 60 (`product-seeder.ts:159`) so low-stock alert (`api/admin/stats/route.ts:34`) never fires. Realism positives: 13 believable SKUs across 4 stores/10 categories, plausible ingredients and usage instructions, lowercase `skinType` values matching the AI tool's canonical vocabulary, **real downloaded JPEGs** (`public/seed/`).

---

## C. Findings

### SEED-001 — Seeded users cannot log in · Broken · P0 / S
- **Current state:** `user-seeder.ts:106-118` and `seed.ts:89-99` call `prisma.user.upsert` directly; never create an `Account`. `seed.ts:118` tells users to use Forgot Password, which depends on Resend email (`auth.ts:44-65`); only deterministic path is uncalled `scripts/set-admin-password.ts:41-54` (`hashPassword` + `providerId:"credential"`).
- **Gap:** all 10 seeded accounts (including admin) cannot sign in out of the box.
- **Implementation:** user factory using `auth.api.signUpEmail` or the same `hashPassword`+Account upsert; documented dev password; vary email verification. **Dependencies:** ADMIN-010, SCHEMA-01. **Acceptance:** `seed && signInEmail(admin@lucent.dev, devPassword)` succeeds with no email provider.

### SEED-002 — Missing `PEXELS_API_KEY` aborts the whole seed at import time · Broken · P0 / S
- **Current state:** `image-seeder.ts:9-17` calls `process.exit(1)` at module top level; `seed.ts:3` imports it.
- **Gap:** `npm run db:seed` exits before seeding a single category if the key is unset, even when all 39 images exist on disk; offline/CI seeding impossible.
- **Implementation:** require the key only when the cache is incomplete; skip downloads cleanly and log; never `process.exit` in a library module. **Acceptance:** `npm run db:seed` succeeds offline with cached images.

### SEED-003 — Seed images are not committed · Missing · P1 / S
- **Current state:** `.gitignore:54` ignores `/public/seed/*`; 39 files exist only in this working copy; `getImagesFor()` returns `[]` on a fresh clone.
- **Implementation:** commit small compressed placeholder images or a tiny fallback map; keep Pexels as an enhancement. **Acceptance:** fresh clone + seed yields products with non-broken primary images.

### SEED-004 — Entire commerce lifecycle has no demo data · Missing · P0 / M
- **Current state:** no `order.create`, `orderItem.create`, `review.create`, `address.create` anywhere under `prisma/` (grep verified).
- **Gap:** admin orders/revenue/low-stock/reviews all zero; order timeline/refund screens, seller transitions and verified-buyer reviews cannot be demonstrated.
- **Implementation:** order/review factories covering every status combination. **Acceptance:** after seed, admin and seller dashboards show realistic non-zero metrics across all statuses.

### SEED-005 — No negative/variant states · Missing · P1 / M
- **Current state:** all users onboarded (`user-seeder.ts:116`), all sellers verified (:132), all products ACTIVE (`product-seeder.ts:285`), no banned users, min stock 60. UI has controls for every one of these states.
- **Implementation:** fixture matrix: at least one of each status/role/verification/onboarding/stock state, including low stock and banned user. **Acceptance:** a CI assertion enumerates every enum value and fails if absent.

### SEED-006 — Three contradictory category fixtures · Broken · P1 / S
- **Current state:** `seed.ts:15-66` and `seed-catalog.ts:7-58` define the same 10 slugs; `api/categories/route.ts:4-11` defines a different 6 (`toners` → "Toners & Essences", `masks-exfoliants`, no eye/lip/body). All upsert with `update:{}` (`seed.ts:69-73`, `seed-catalog.ts:107-113`, API `:21-27`) so whoever runs first wins the name. Products with `categorySlug:"exfoliants"/"masks"` get `categoryId:null` (`product-seeder.ts:264,274`).
- **Implementation:** one shared reference fixture imported by seeder and API; `update:{name,description}` with stable slugs. **Acceptance:** all product fixtures resolve to a category regardless of which command ran first.

### SEED-007 — `seed-catalog.ts` reassigns every product to one seller · Broken · P1 / S
- **Current state:** `seed-catalog.ts:122-148` forces `data.sellerId = seller.id` for all 13 products and uses `update:data`; `seed.ts`/`product-seeder.ts:269-287` use `update:{}`.
- **Gap:** running the documented command collapses the deliberate 3/3/3/4 multi-seller distribution and overwrites seller edits.
- **Implementation:** delete the orphan script or make it a thin wrapper around the product factory that never changes `sellerId`. **Acceptance:** seed commands are commutative and preserve seller assignments.

### SEED-008 — Partial idempotency; no reset; no production guard · Partial · P1 / M
- **Current state:** upserts use `update:{}` so fixture edits never refresh rows; `seed-catalog.ts` does the opposite. Grep over `prisma/`: no `deleteMany`, `reset`, `wipe`, `NODE_ENV` or `production` check. `npm run db:seed` against prod would inject an admin-role user with no password.
- **Implementation:** upsert with explicit seeded-field updates + `seedVersion` marker; `seed:reset --force`; centralized production guard. **Acceptance:** two reset+seed cycles produce identical natural keys/counts; demo seed refuses in production.

### SEED-009 — `seed-catalog.ts` cannot load `.env` · Broken · P2 / S
- **Current state:** no `import "dotenv/config"` and hard validation of `DATABASE_URL` at `:87-90`; `tsx` doesn't auto-load `.env`. `seed.ts` works only because `image-seeder.ts:1` imports dotenv first. `dotenv` is only a transitive dependency.
- **Implementation:** import dotenv in every entry point; declare the dependency. **Acceptance:** `npm run db:seed:catalog` works on a fresh clone.

### SEED-010 — Silent image failures; dead fallback · Broken · P2 / S
- **Current state:** `image-seeder.ts:96-110,130-144` catch errors and return empty arrays; `product-seeder.ts:266-267` computes `primaryImage` from `/seed/products/cleanser-1.jpg` but never uses it (:290-304).
- **Gap:** partial Pexels outage yields products with zero images and no failure signal.
- **Implementation:** fall back to committed placeholder; fail loudly after N errors; log per-image results. **Acceptance:** no product is created without a valid primary image.

### SEED-011 — Untyped fixtures vs enum drift · Partial · P2 / S
- **Current state:** `product-seeder.ts:4-18` (`skinType:string`, no status type) and `user-seeder.ts:3-12` (`role:string`); schema enum unused; seeders correctly use lowercase but a future enum migration breaks them silently.
- **Implementation:** fixtures typed as `Prisma.UserCreateInput`, `Prisma.OrderCreateInput`, generated enums. **Acceptance:** adding a new enum value fails `tsc` until fixtures are updated.

### SEED-012 — Row-by-row writes · Partial · P3 / S
- **Current state:** `seed.ts:68-75`, `user-seeder.ts:102-148`, `product-seeder.ts:257-307` sequential upserts/`findFirst`/`create` (~100+ round trips).
- **Implementation:** `createMany({skipDuplicates:true})` for reference data; factories own FK lookups for demo data. **Acceptance:** full seed under 10s locally.

### SEED-013 — No drift protection · Missing · P1 / M
- **Current state:** no tests/specs under `prisma/`; sole workflow is `android-dev-build.yml`; no migrate+seed CI.
- **Implementation:** CI job described in the definition of done below. **Acceptance:** CI fails on a schema change whose seeder was not updated.

### SEED-014 — No AI sample data · Missing · P2 now / P1 after schema · M
- **Current state:** no SkinProfile/SkinAnalysis/ChatSession/ChatMessage models; UI analysis modal is hardcoded mock (`docs/mobile-app-discovery/EXISTING_CODEBASE_AUDIT.md:155-160`); no seeder touches AI data.
- **Implementation:** sample profiles with every `source` enum value, several analyses with disclaimers, chat sessions with tool calls and attachments, one feedback sample. **Acceptance:** a seeded user can open a history list with realistic chats.

### SEED-015 — Stale comment and dependency version skew · Mock · P3 / S
- **Current state:** `seed.ts:78` says "download from Picsum"; code uses Pexels (`image-seeder.ts:9-10`). `package.json:22-23` pins `@prisma/adapter-pg ^7.8.0` with `@prisma/client ^6.19.3`; v7 adapter constructed at `seed.ts:7`, `seed-catalog.ts:92`, `set-admin-password.ts:30`. A read-only smoke test accepted the API (only `ECONNREFUSED` because no DB) — latent risk, not proven breakage.
- **Implementation:** fix the comment; align versions in the schema migration PR. **Acceptance:** `npm ci && prisma generate && seed` works cleanly.

### SEED-016 — Documentation gaps · Missing · P2 / S
- **Current state:** `README.md:39` is the only seed instruction; missing `db:seed:catalog --seller=...` and its precondition, `db:seed:images`, `db:set-password` (required to log in), seeded account list, `PEXELS_API_KEY` (absent from both env examples).
- **Implementation:** document all commands, credentials and the migrate→seed→start order including the `public/` snapshot caveat (`README.md:42-44`). **Acceptance:** a new engineer can seed and log in following the README alone.

---

## D. Seeder redesign spec (keyed to the workstream-A schema additions)

**Sequence:** land schema migration + `prisma generate` → land seeder changes **in the same PR** → CI job → README.

### Layers
1. **Reference data** (deterministic, no PII): `Category`, `Brand`, `Ingredient`/`Active`, canonical skin types/concerns, certifications, role catalog, payment/refund/return reasons, notification types. Stable slugs/codes; `createMany({skipDuplicates:true})`; FK-safe order: categories/brands/ingredients → vocabularies → everything else.
2. **Demo data** (non-production only): users + sellers (created via Better Auth API or identical password path), `SellerVerification` in every state, products in every `ProductStatus` with real images, carts/wishlists, orders in every `status × paymentStatus × refundStatus` combination (including returns, cancellations, reservations with `reservationExpiresAt`/`stockReserved`), reviews 1–5 with skin snapshots, `OrderEvent` timelines, `Payment`/`Refund`/`Return`, `SkinProfile`/`SkinAnalysis`, `ChatSession`/`ChatMessage`, `Notification`.
3. **Credentials:** `prisma/seed/factories/user.factory.ts` creates users through `auth.api.signUpEmail` or `hashPassword()` + `account.upsert` exactly as `scripts/set-admin-password.ts:41-54`; set `initialRole` so the existing hook assigns the role (or drop the hook per SCHEMA-01); bake a documented dev password; deliberately vary `emailVerified` and `onboardingCompleted`.

### Commands (`package.json`)
- `seed` — `seed:minimal` + `seed:demo`; keep `prisma.seed = prisma/seed.ts` as a thin wrapper so existing docs/CI still work.
- `seed:minimal` — reference data only; idempotent; safe in any environment.
- `seed:demo` — full dataset; refuses in production unless `ALLOW_SEED_IN_PROD=true`.
- `seed:reset` — FK-safe reverse-order wipe + `seed:demo`; requires `--force`; hard-refuses in production.
- `seed:images` — requires `PEXELS_API_KEY` only when the cache is incomplete; skips cleanly offline.
- `db:set-password` — unchanged recovery tool.

### Factories and typed fixtures
`prisma/seed/fixtures/types.ts` types fixtures against generated Prisma enums/inputs so a new enum value is a compile error until fixtures are updated. One factory per aggregate (`user`, `seller`, `product`, `order`, `review`, `analysis`, `chat`) owning defaults, natural keys and FK lookups. Deterministic keys (`LUC-DEMO-0001`, stable emails/slugs); no `Math.random()`/`Date.now()` in fixtures. Delete or wrap `seed-catalog.ts` (SEED-007); retire the third category list in `api/categories/route.ts`.

### Idempotency and operations
Upsert on unique natural keys with explicit seeded-field updates (no `update:{}` staleness, no blind overwrite of user edits — add a `seedVersion` marker if needed); `createMany({skipDuplicates:true})` where FKs allow; one production guard module; structured per-layer logging with a final "missing enum values" report; non-zero exit on failed download/validation.

### Definition of done
1. Every schema-migration PR updates `prisma/seed/fixtures` + factories in the same PR; CI fails if a new required model/enum value has no seeding entry.
2. CI job: fresh Postgres service → `prisma migrate deploy` → `npm run seed:minimal` → `npm run seed:demo` → assertions: expected row counts > 0, **every** enum/status value present, one seeded account signs in via Better Auth `signInEmail`, seeded image URLs resolve.
3. `seed:reset && seed:demo` twice produces identical row counts and natural keys.
4. README documents all five commands, default dev credentials, `PEXELS_API_KEY` being optional with cache, and the migrate→seed→start order (including the existing `public/` snapshot caveat).
