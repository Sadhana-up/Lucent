# 03 — Web app: buyer experience

Journey matrix is in root report §3. All findings are static-analysis results; no browser session was run.

### BUY-001 — Displayed price ≠ amount charged · P1 / S · Broken
- **Current state:** cart stores `discountPrice` when >0 (`src/app/shop/[slug]/page.tsx:126`; dead twin `product-detail-client.tsx:91`), displays it (`cart/page.tsx:84,159`, `checkout/page.tsx:66`). `POST /api/orders` recomputes from `product.price` and ignores `discountPrice` (`api/orders/route.ts:58,64`).
- **Gap:** buyer is charged more than displayed whenever a discount is active; trust/chargeback risk.
- **Implementation:** server-side effective-price helper used by cart API and order creation; persist subtotal/discount (SCHEMA-11/16); add a test asserting displayed total == order total. **Dependencies:** SCHEMA-11, API-012, MOB-001. **Acceptance:** a discounted SKU produces an order total equal to the cart total to the paisa.

### BUY-002 — Order-detail cancel/return/refund buttons are a no-op · P1 / S · Broken
- **Current state:** `src/app/shop/orders/[id]/order-detail-client.tsx:107-127` PATCHes `{action,reason}`; `api/orders/[id]/route.ts:83,106-112` reads `{status,paymentStatus}` → empty update. UI calls `router.refresh()` and shows no error. List-page cancel (`orders/page.tsx:52-56`) works because it sends `{status:"CANCELLED"}`.
- **Gap:** no return/refund request is recorded; buyer believes it succeeded.
- **Implementation:** API-002 rewrite; show explicit success/error and resulting status. **Dependencies:** API-001/002, SCHEMA-17. **Acceptance:** each button writes a field + event and refreshes with the new state; failures are visible.

### BUY-003 — Active review flow bypasses verified-purchase gating · P1 / M · Broken
- **Current state:** live page posts to `/api/reviews` (`shop/[slug]/page.tsx:66-74`); that route requires only a session, never checks purchase, never sets `isVerified`, no rate limit (`api/reviews/route.ts:31-82`). Gated implementation (`hasVerifiedPurchase`, rate limit, update semantics) exists in `api/products/[slug]/reviews/route.ts:8-20,123-151` but is used only by the dead `product-detail-client.tsx:18,339`. UI copy says "Formulation Verifications"/"Your verification review has been published" ([slug]/page.tsx:77,400).
- **Gap:** "verified" badge is false; any user can review anything.
- **Implementation:** route live page to gated API; delete ungated POST; add photo upload/helpful votes (SCHEMA-21). **Dependencies:** API-004, XCUT-011/012. **Acceptance:** every displayed verified badge has an OrderItem join.

### BUY-004 — Cart is client-only · P1 / L · Missing
- **Current state:** sole store is `localStorage["lucent_cart"]` (`shop/[slug]/page.tsx:117,132`; `cart/page.tsx:48,71,79`; `checkout/page.tsx:62,118`; `checkout/success/page.tsx:64`). No Cart model in schema, no cart API. Mobile uses a different store (`mobile/src/lib/cart-context.tsx:28-55` SecureStore).
- **Gap:** no cross-device continuity, lost on cache clear, no server price/stock revalidation.
- **Implementation:** Cart/CartItem models + API + merge on sign-in (API-018). **Dependencies:** SCHEMA-23. **Acceptance:** cart survives logout and another device; stale price is rejected at checkout.

### BUY-005 — Cart is emptied before payment completes · P1 / S · Broken
- **Current state:** `checkout/page.tsx:118` removes `lucent_cart` immediately after order creation, before the Khalti redirect (:120-123). Failure page's "Try Again" links to an empty cart (`checkout/failed/page.tsx:51-54`).
- **Gap:** a failed payment loses the buyer's cart.
- **Implementation:** clear only on PAID callback or after success-page verification; keep a server cart. **Dependencies:** BUY-004. **Acceptance:** a failed Khalti return leaves the cart intact.

### BUY-006 — Success page declares "Payment Successful" for unpaid orders · P1 / S · Broken
- **Current state:** `checkout/success/page.tsx:39-45` looks up an order by orderNumber via `GET /api/orders`; never checks `paymentStatus === "PAID"`; renders "Payment Successful!" and "Total Paid" (:76,94). Direct visit with any valid number shows the same claim.
- **Gap:** false payment confirmation for COD/UNPAID/failed orders.
- **Implementation:** check `paymentStatus`; for COD show "Order placed — pay on delivery"; poll Khalti lookup if UNPAID; require the return token. **Dependencies:** API-011, BUY-005. **Acceptance:** no success copy appears for UNPAID orders.

### BUY-007 — No onboarding / skin-profile capture despite DB + auth support · P1 / M · Missing
- **Current state:** `User.skinType`/`onboardingCompleted` exist (`schema.prisma:40-41`, `auth.ts:151-163`), seeded true (`user-seeder.ts:115-116`), but `PATCH /api/profile` accepts only name/phone (`api/profile/route.ts:14-16`); no page writes either field; `components/skin-analysis-modal.tsx` has zero imports; landing "Skin Analysis" tab is just a sign-up CTA (`home-client.tsx:397-419`).
- **Gap:** the product's central personalization promise has no buyer-facing flow.
- **Implementation:** 3–5 step quiz after signup; `PATCH /api/skin-profile`; persist and feed shop/chat. **Dependencies:** SCHEMA-02, API-019, AI-003, MOB-003. **Acceptance:** a new user can complete onboarding and see profile-driven product ordering after reload.

### BUY-008 — No stock validation or reservation at checkout · P1 / M · Broken
- **Current state:** `POST /api/orders` checks only product existence (`api/orders/route.ts:49-66`); never reads `product.stock`, sets `stockReserved`, or calls a reserve function; active detail page has no out-of-stock disable (contrast dead `product-detail-client.tsx:69-75,280`).
- **Implementation:** API-009 atomic claim + disable add-to-cart when stock=0. **Dependencies:** SCHEMA-12/19, API-009. **Acceptance:** last-unit race has exactly one winner.

### BUY-009 — No per-product/shop SEO metadata or dynamic OG images · P2 / M · Partial
- **Current state:** no `generateMetadata` anywhere in `src/**`; product and shop detail pages are `"use client"` (`shop/[slug]/page.tsx:1`, `shops/[slug]/page.tsx:1`); only root metadata (`layout.tsx:24-53`), home metadata/JSON-LD (`page.tsx:5-56`), static OG image and sitemap (`sitemap.ts:35-40`). Sitemap omits `/shops` routes.
- **Implementation:** server wrapper exporting `generateMetadata` around a client child; `Product`/`aggregateRating`/`Offer` JSON-LD; product OG route; add shop URLs to sitemap. **Dependencies:** SCHEMA-09 SEO fields. **Acceptance:** every product URL has a unique title/description/canonical/OG card.

### BUY-010 — Search/filter/sort/pagination gaps · P2 / M · Partial
- **Current state:** shop UI filters client-side with `String.includes` on title/description/concerns only (`shop/page.tsx:56-71`) while the placeholder promises "ingredients" (:138). API supports `search/category/skinType/minPrice/maxPrice` (`api/products/route.ts:9-39`) but UI never sends them; no `take/skip`; no sort. `shop-client.tsx` is an unused duplicate.
- **Implementation:** server-side facets + URL-persisted filters + sort + pagination (API-017); normalized ingredients/concerns (SCHEMA-07/08). **Acceptance:** ingredient include/exclude, brand, rating and in-stock filters work with facet counts and deep links.

### BUY-011 — No wishlist or recently-viewed · P2 / M · Missing
- **Current state:** searches for `wishlist`, `recentlyViewed`, `recently viewed`, `save for later` across `src/**` = zero matches; no models/routes/UI.
- **Implementation:** Wishlist/RecentlyViewed models (SCHEMA-23), endpoints, heart button on cards, account page sections. **Acceptance:** saved items persist and are visible on both surfaces.

### BUY-012 — Saved addresses exist but checkout ignores them · P2 / S · Partial
- **Current state:** full CRUD UI (`shop/account/page.tsx:304-499`) backed by `/api/addresses`; checkout uses six free-text inputs (`checkout/page.tsx:45-52,196-284`) flattened to one string (:72-77); no address picker or `addressId` in POST (`api/orders/route.ts:24`).
- **Implementation:** address picker with default prefill; `addressId` option in order API; snapshot normalized fields. **Dependencies:** SCHEMA-22, MOB-005. **Acceptance:** default address pre-fills checkout and appears on the order.

### BUY-013 — Missing account self-service · P2 / M · Missing
- **Current state:** `deleteUser` enabled (`auth.ts:137-139`) and rate limits configured for `/change-password` and `/delete-user` (`auth.ts:103-104`), but no UI calls them (grep found only `auth.ts`); `requireEmailVerification: false` (:41) and no verification banner. Account page covers only name/phone/addresses (`shop/account/page.tsx:245-302`).
- **Implementation:** account sections for password change, email verification, deletion (with order-history policy), data export. **Dependencies:** SCHEMA-20, XCUT-022. **Acceptance:** each action works through Better Auth and is confirmed to the user.

### BUY-014 — No in-app notifications · P2 / M · Missing
- **Current state:** only transactional emails (`lib/order-notifications.ts:96-115,174-189`); no Notification model/endpoint/center/badge; `notification` in `src/**` matches only admin toasts (`admin/page.tsx:108`).
- **Implementation:** API-020 + notification bell/dropdown in layout. **Dependencies:** SCHEMA-23. **Acceptance:** order status changes produce a readable in-app item.

### BUY-015 — Chat conversations are not persisted · P2 / M · Missing
- **Current state:** `src/app/chat/page.tsx:397` keeps `sessionIdRef` in React memory; no history list or reload recovery; `api/chat/route.ts` is POST-only; no chat tables.
- **Implementation:** AI-001/002 + web history sidebar. **Dependencies:** SCHEMA-24. **Acceptance:** reload preserves history; old chats can be resumed/deleted.

### BUY-016 — Dead links, dead components, broken image fallback · P2 / S · Broken
- **Current state:** footer Product/Company/Legal links are all `href="#"` (`home-client.tsx:547,561,575,591`); cart fallback `/placeholder-product.png` absent from `public/` (`cart/page.tsx:148`). Unused modules: `shop/shop-client.tsx`, `shop/[slug]/product-detail-client.tsx`, `components/product-reviews.tsx`, `components/skin-analysis-modal.tsx`.
- **Implementation:** legal/help pages (XCUT-022), real fallback asset, delete or wire dead modules. **Acceptance:** no `href="#"` in footer; zero unreferenced page components.

### BUY-017 — Hardcoded claims and mock data in buyer-facing UI · P2 / S · Mock-Hardcoded
- **Current state:** active detail page shows "Dermatologist Approved Ingredients"/"Fast Verified Shipping" unconditionally (`shop/[slug]/page.tsx:350-358`) and fake `5.0` rating for unreviewed products (:260-263). `routine-builder.tsx` uses hardcoded `AVAILABLE_PRODUCTS` (:42-53); `concerns-matrix.tsx` static `CONCERNS_DATA`. Seed images are real local files (`public/seed/...`); seller uploads are real `/uploads/...`.
- **Implementation:** derive claims from certifications/counts; remove default rating; wire routine builder to catalog (XCUT-002/003/007). **Acceptance:** every displayed trust claim maps to a field.

### BUY-018 — No cookie/consent banner · P2 / S · Missing
- **Current state:** grep `cookie`, `consent` in `src/**` returns only auth cookie plumbing (`auth.ts:4,169,258-259`); cart uses localStorage with no notice; footer Privacy link is `#`.
- **Implementation:** consent banner + preference page wired to the legal page and analytics toggles. **Acceptance:** analytics/storage consent is recorded before non-essential storage is used.

### BUY-019 — Error states swallow failures · P3 / S · Partial
- **Current state:** shop load failure only logs and renders empty state (`shop/page.tsx:47-51,206`); detail failure logs and renders "Product not found" (`shop/[slug]/page.tsx:105-107,145-157`); orders failure silently sets `[]` (`orders/page.tsx:40`).
- **Implementation:** shared error state with retry; distinguish 404 from network failure. **Acceptance:** offline users see a retry affordance, not "no products".

### BUY-020 — Minor checkout UX inconsistencies · P3 / S · Partial
- **Current state:** step indicator never advances from 1 (`checkout/page.tsx:42,160-184`); submit says "Redirecting to Khalti..." even for COD (:365-371); Khalti initiation failure silently converts to COD (`api/orders/route.ts:132-151`).
- **Implementation:** derive step from state; method-specific button copy; surface fallback. **Acceptance:** UI copy always matches the actual payment method.

---

## Searched-and-absent list
`useCart`/`CartContext`/Cart model (web), `wishlist`/`recentlyViewed`/`save for later`, `search`/`contains`/`tsvector`/`ilike` (only Prisma `contains` in `/api/products` and `/api/shops`, unused by product UI), ingredient/free-from/certification filters, `sortBy`/`take`/`skip`/`Load more`, skin onboarding writers (`onboardingCompleted`/`skinType` → `PATCH /api/profile`), review photos/helpful, notification center, `deleteUser`/`change-password`/`export`/`emailVerified`, `generateMetadata`, consent/legal pages, `reserveOrderStock`/`stockReserved` in `/api/orders`, `TODO`/`FIXME` (none in `src/**`).
