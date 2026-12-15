# Web Production Audit (Next.js)

**Date:** 2026-12-14
**Stack:** Next.js `16.5.1` (App Router, standalone output), React `19.2.4`, TypeScript 5, Tailwind 4, Better Auth, Prisma 6 + PostgreSQL.

## Verification performed

| Check | Result |
|---|---|
| `npx tsc --noEmit` | PASS |
| `npm run build` | PASS (all routes compiled; static + dynamic as expected) |
| `npm test` (unit) | PASS 13/13 |
| `npx eslint src tests` | FAIL: 72 errors, 76 warnings |
| Browser matrix | UNVERIFIED — no browser automation was connected in this environment |

The production build succeeds, so the web app is deployable today. The findings
below are about polish, reliability and compliance, not a broken build.

---

## Findings

### WEB-01 [P0/P1] No legal pages; footer legal links are dead
- **File:** `src/components/home-client.tsx:492-528`
- **Evidence:** Privacy Policy / Terms / Disclaimer render as `<a href="#">`. A search of `src` finds no privacy, terms or public account-deletion route.
- **Impact:** Legal exposure for a commerce app collecting skin/photos/health-adjacent data; Apple and Google Play both require a hosted privacy policy URL, and Play requires a public account-deletion web resource.
- **Fix:** add `/privacy`, `/terms`, `/account-deletion` (server-rendered static pages), link them in the footer and in-app settings, and point store metadata at them.

### WEB-02 [P2] No error or 404 boundaries
- **Evidence:** no `error.tsx`, `global-error.tsx` or `not-found.tsx` anywhere under `src/app`.
- **Impact:** unbranded framework error screens; `notFound()` in order detail has no custom page.
- **Fix:** add the three files at the app root (and optionally a shop-scoped `error.tsx`).

### WEB-03 [P2] Onboarding ignores save failure and always navigates
- **File:** `src/app/onboarding/onboarding-client.tsx:56-83`
- **Impact:** lost skin profile with a success-looking transition.
- **Fix:** check `res.ok`, surface an error, navigate only on success.

### WEB-04 [P2] Cart mutations update UI optimistically without rollback
- **File:** `src/app/shop/cart/page.tsx:92-101,116-119`
- **Impact:** UI can show a quantity the server rejected (stock/limit).
- **Fix:** check `res.ok`; restore the previous state and show a message on failure.

### WEB-05 [P2] Client-only commerce pages have no metadata
- **Files:** `src/app/shop/page.tsx`, `shop/[slug]/page.tsx`, `shops/page.tsx`, `shops/[slug]/page.tsx` (all `"use client"`)
- **Impact:** sitemap-advertised product pages have no server-rendered title/description/OG tags.
- **Fix:** split into a server page with `generateMetadata` + a client component.

### WEB-06 [P3] Error states collapse into empty states
- **Files:** `shop/wishlist/page.tsx:20-52`, `shop/page.tsx:102-421`, `shop/orders/page.tsx:39-67`, `shop/dashboard/page.tsx:122-123`
- **Impact:** an API outage looks like "nothing here".
- **Fix:** explicit error state with retry.

### WEB-07 [P3] Missing asset references
- **Files:** `shop/cart/page.tsx:184` (`/placeholder-product.png` does not exist), `src/app/layout.tsx:38` (`/lucene.ico` is not in `public/`).
- **Fix:** add the assets or use an icon/fallback component.

### WEB-08 [P3] Accessibility gaps
- **Files:** `src/components/user-profile-modal.tsx:51-78` (no `role="dialog"`, no Escape, no focus trap, unlabeled close); search/composer inputs across `shop`, `shops`, `chat`, seller pages, `delivery-map.tsx` (placeholder-only, no label).
- **Note:** the routine and account dialogs already do this correctly and can be reused.

### WEB-09 [P3] No `next/image` usage
- **Evidence:** `grep` finds 0 imports of `next/image`; many raw `<img>` with eslint disables.
- **Impact:** slower LCP and higher bandwidth on an image-heavy shop.
- **Fix:** migrate primary product/store images with correct `sizes`; not a launch blocker.

### WEB-10 [P3] robots/sitemap gaps
- **Files:** `src/app/robots.ts:10-22`, `src/app/sitemap.ts:10-23`
- **Impact:** account/notification/wishlist/routine/dashboard/onboarding may be indexed; `/shops` and shop pages are omitted from the sitemap.

### WEB-11 [P3] Seller layout does not gate on seller role
- **File:** `src/app/seller/layout.tsx:16-31`
- **Impact:** a buyer sees seller chrome then gets 403s from APIs (no data leak).

### WEB-12 [P3] Chat has no stop/cancel control
- **File:** `src/app/chat/page.tsx:590-718`
- **Impact:** a long stream cannot be aborted.

### WEB-13 [P2] Lint is not a usable gate
- **File:** `eslint.config.mjs:9-15`
- **Evidence:** only `.next`, `out`, `build`, `next-env.d.ts` are ignored, so `npm run lint` lints `server/.venv` and `mobile` as well (788 errors / 38,880 warnings). Scoped to `src tests`: 72 errors / 76 warnings, including `react-hooks/rules-of-hooks`.
- **Fix:** add ignores for `server/**`, `mobile/**`, `uploads/**`, generated Prisma output; then triage the remaining hooks errors (they can indicate real conditional-hook crashes).

## Verified-good web areas

- Auth pages use real Better Auth flows; protected navigation is enforced in `proxy.ts`.
- Checkout validates address/phone/map pin, prevents duplicate submits, handles idempotency 409s and displays errors.
- Admin area uses `requireAdmin` and renders a 403 page; seller APIs require a seller profile.
- Routine builder and notifications use real APIs with toasts, empty states and focus-trapped dialogs.
- Account page covers profile, addresses and retention-safe deletion with confirmation.
- Leaflet is dynamically imported with `ssr:false`; no hydration hazards were found in sampled pages.
- `robots.ts`, `sitemap.ts`, `opengraph-image.tsx` and root metadata exist.

## Browser compatibility

Chrome/Safari/Firefox/mobile browsers were **not** exercised. Static review found standard React/Tailwind usage and a dynamically imported Leaflet map; no known engine-specific APIs in sampled code. Treat as UNVERIFIED until the smoke matrix in `TESTING_STRATEGY.md` is run.

## Verdict for web

The web app is **functionally deployable** and passes build/typecheck. Before public launch it needs the legal pages (WEB-01), error states (WEB-02..06), and a working lint gate. It is the closest platform to "ready".
