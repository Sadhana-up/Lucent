# LUCENT — Comprehensive UI/UX, Visual Design, Data Presentation & Consistency Audit

**Date:** 2026-12-15  
**Audit type:** Read-only product experience audit (no source files modified)  
**Application:** Lucent web app (Next.js 16.5.1 App Router, React 19, Tailwind CSS 4, Prisma/PostgreSQL, Better Auth)  
**Audited surfaces:** Storefront, buyer account, seller hub, admin console, auth, onboarding, AI consult, routine builder, error states.

---

## Audit scope and method

### What was inspected

- **Architecture and docs:** `README.md`, `AGENTS.md`, `docs/implementation-2026-12-15/IMPLEMENTATION_REPORT.md`, project dependencies, Next.js route tree.
- **Source code:** All pages, layouts, shared components and CSS under `src/app` and `src/components`; Prisma schema (`prisma/schema.prisma`); buyer, seller, admin, product, order, cart, review, wishlist, routine, notification and shop API routes; shared utilities in `src/lib`.
- **Rendered UI (real browser, Chrome via browse tool):** `https://localhost` at 1440×900, 1024×900, 768×900, 390×844 and 320×844 against seeded data.
  - Buyer persona: `sophie@example.com` (Sophie Kim).
  - Seller persona: `aria@glowlab.com` (Glow Lab Skincare).
  - Admin persona: `admin@lucent.dev`.
  - Signed-out state for auth screens.
- **Routes rendered:** `/`, `/shop`, `/shop/gentle-foam-cleanser`, `/shops`, `/shops/glow-lab`, `/shop/cart`, `/shop/checkout`, `/shop/orders`, `/shop/orders/[id]`, `/shop/dashboard`, `/shop/account`, `/shop/wishlist`, `/shop/notifications`, `/shop/routine`, `/chat`, `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`, `/onboarding` (redirected for completed seeded user), `/seller/dashboard`, `/seller/products`, `/seller/products/new`, `/seller/orders`, `/seller/profile`, `/admin` (Overview, Users, Sellers, Orders, Categories, Audit Log and order inspect modal).
- **Code-verified only (not clicked through end-to-end):** `/seller/products/[id]/edit`, `/shop/checkout/success`, `/error`, `/not-found`, `/global-error`; mutation paths such as checkout submission, refunds, seller verification, account deletion, review submission, routine creation and chat streaming.

### What was not modified or verified

- **No source code was changed.** No products, orders, users, reviews, addresses, wishlist, cart or settings were mutated during the audit; only sessions were signed in/out and UI tabs/modals were opened.
- **Not verified in a real mobile browser/device:** soft-keyboard focus/scroll behavior, real touch gestures, iOS Safari viewport quirks, screen-reader output, actual network throttling, Apple OAuth.
- **Not executed:** destructive actions (placing an order, approving/refunding returns, deleting addresses/account, publishing products, verifying sellers), long-running AI stream errors, real payment flows (COD-only).
- **Rendered observations are from local seeded data** (`prisma/seed.ts`), which contains test-shaped artifacts. Data-quality findings that come from seed fixtures are marked as such.
- **Visual benchmarking** is based on established public patterns from Zara, H&M, ASOS, Nike, Myntra and Apple; no live competitor pages were fetched during this audit.

---

# A. Executive Summary

## Overall assessment

Lucent has a **promising visual identity** — a warm editorial palette, a serif/sans pairing, generous whitespace, a good product-detail layout, and thoughtful server-side commerce mechanics. However, the product does **not yet feel like a single, premium, production e-commerce application**. It feels like a collection of independently built surfaces that happen to share colours and a logo.

The problem is **mostly structural, not cosmetic**:

1. **The design system exists in name only.** There are four competing token layers, 34 hand-copied colour objects and over 1,100 raw hex literals. Pages alternate between warm cream and cool grey backgrounds, between serif and sans headings, and between at least five order-status colour systems.
2. **Core mobile navigation is broken.** On the storefront, the desktop-style action cluster pushes the mobile menu button off-screen at 390 px; at 390 px the document width is 485–541 px against a 390 px viewport, and at 768 px it is 946 px against 763 px. The primary mobile navigation is effectively inaccessible. Seller and admin shells are even worse: a fixed 256 px sidebar leaves 134 px of content at 390 px.
3. **The information architecture is disconnected from the database and APIs.** Useful fields exist but are never shown (product stock, seller verification state, review dates/verified status, order snapshots, fulfillments, return/refund timestamps, order money breakdown). Conversely, several surfaces invent data or hard-code trust signals (a 5.0 rating for a shop with no reviews, “certified” counts including an unverified seller, “Trusted by 10,000+ users”, invented seller bios, a hard-coded `Store Status: Active`).
4. **The shopping journey has broken bridges.** The buyer orders list has no link to the order detail page at all. Checkout never sends users to its own success page. Seller return approval is unreachable because the UI checks fulfillment status where it expects order status. Unverified-seller products are visible through `/shops` and the product-detail API, can enter a cart, and are rejected only at checkout.
5. **Accessibility and responsive quality are inconsistent rather than absent.** The routine builder and profile modal show good patterns (focus trapping, `aria-live`, reduced motion, labelled controls), but these patterns are not shared. Across the rest of the app, focus outlines are removed on most inputs, many labels are unassociated, icon-only controls are 18–36 px and unnamed, dialogs lack Escape/focus traps, and hover-only controls exclude keyboard and touch users.
6. **Perceived quality is undermined by catalog and content craft.** Product photography is reused across different products (16 products share 8 image sets; a “Gentle Foam Cleanser” hero photo visibly shows another brand, “misolo”), shop banners show unrelated logos, product cards truncate the product name and split price/currency across lines, and cards are visually overstuffed.
7. **Search and discovery are demo-grade.** `/shop` fetches the first 24 products and then searches, filters and sorts only in the browser. The API’s search/filter/sort/pagination and recommendation endpoints are unused. The search placeholder promises ingredient search that does not exist. The onboarding concern labels do not match the product taxonomy, so personalised scoring silently ignores most stated concerns.

## Maturity snapshot

| Dimension | Assessment | Main reason |
|---|---|---|
| Visual identity / palette direction | **Promising, not applied** | Good warm/sage direction undermined by four token systems and mixed warm/cool surfaces |
| Information hierarchy | **Mixed** | Product detail is solid; dashboards and cards pack too many badges, pills and competing CTAs |
| Navigation & IA | **Weak** | Mobile menu hidden; same destinations have 2–3 names; dual admin navigation; unreachable order detail |
| Product discovery | **Weak** | Client-side search/filter over 24 items; no server pagination; filter chips clip; data counts inconsistent |
| Product detail | **Good foundation** | Gallery, price/savings and sections are clean, but stock, variants, review eligibility and delivery/returns are missing or hidden |
| Cart & checkout | **Mixed** | Concurrency/idempotency backend is strong; UX has orphaned success page, hard-coded free shipping, unlabelled controls, map friction |
| Buyer account / orders | **Weak** | Orders page cannot open details, mislabels return statuses, hides tracking; account errors are swallowed; no h1 |
| Seller experience | **Weak** | Mobile unusable, return workflow broken, misleading metrics, fake specialty mechanism, missing edit fields |
| Admin experience | **Mixed** | Desktop tables are organised, but navigation state, management completeness, order integrity and mobile are poor |
| Design system | **Fragmented** | Four token layers, local palettes, six modal/toast/spinner patterns, no shared status semantics |
| Accessibility | **Partial** | Good exemplars exist but baseline is not enforced; focus, labels, dialogs, touch targets and contrast fail widely |
| Responsive design | **Poor on mobile/tablet** | Storefront header overflow; fixed seller/admin sidebars; clipped tables; 100vh chat; fixed-height auth cards |
| Performance & SEO | **Weak** | All commerce pages client-rendered with no metadata; raw `<img>` everywhere; first loading state loses navbar; SEO/shareability poor |
| Trust & content quality | **Weak** | Fabricated stats/ratings/bios, dead policy links, seed assets with third-party branding, test-shaped order numbers |

**Bottom line:** Fix the functional and structural breaks first (mobile shell, order/return flows, seller-visibility policy, dead-end checkout/order navigation). Then establish **one** token + primitive layer before touching page aesthetics. The current visual direction is worth preserving; a full visual redesign would be the wrong first move.

## What should be preserved

- **Routine Builder (`src/app/shop/routine/page.tsx`)** is the accessibility and interaction benchmark: scoped focus-visible styles, `aria-live` toasts, skeleton with `aria-busy`, focus trap + Escape + focus restore on the product picker, optimistic updates with rollback, and explicit out-of-stock/unavailable states.
- **`UserProfileModal`** is the only complete dialog implementation (role, `aria-modal`, focus trap, initial focus, Escape, focus restore). It should become the shared dialog baseline.
- **Product detail core layout** (two-column gallery/info, clear price/savings strip, separate ingredients and usage cards) is a good structure to refine rather than replace.
- **Order detail server page** (`/shop/orders/[id]`) is properly server-rendered, ownership-scoped and 404-safe.
- **Server-side commerce reliability**: idempotent checkout, transactional stock claims, locking, outbox, and review purchase gating are strong foundations; the UI should expose their results honestly.
- **Wishlist / shop / orders / dashboard loading, error and retry states** are generally more honest than a plain empty state.
- **Home metadata + JSON-LD** is the only complete SEO implementation in the buyer app and should be the template for product/shop pages.
- **Auth form basics** (labelled fields, autocomplete, show/hide password, split layout, Suspense) are sound.

---

# B. Page-by-Page Audit

Format: **Current implementation → Problems (and why they matter) → Recommended improvements → Affected files.** Tracker IDs in brackets point to Section H.

## 1. `/` — Home (`src/app/page.tsx`, `src/components/home-client.tsx`)

**Current:** Editorial marketing page with StoreNavbar, serif hero, four “How it works” steps, six “What we check” features, two tool cards, CTA block, shop promo block and four-column footer. JSON-LD `Organization` and `WebSite` are present.

**Problems:**
- The desktop hero uses only the left ~50% of a 5xl container; the right half is empty. The page reads as an unfinished template rather than a complete brand statement. **[P2-07]**
- No catalog products, seller stories, or real imagery appear anywhere on the home page, despite it being the primary entry to an e-commerce product. All content is text and generic Lucide icons. **[P2-07]**
- Footer “Company” and “Legal” links are all `href="#"`; the footer logo is a clickable `<div>` with no keyboard semantics. Checkout also links “Terms of Service” only as plain text. This is a trust/compliance dead end. **[P1-12]**
- Signed-in users still see “Get started free” linking to `/sign-up` in the Tools section; “Try it yourself” is not session-aware. **[P2-07]**
- Unsupported social-proof/health claims such as “Free to start”, “No credit card”, “Takes 5 minutes” are acceptable as product copy only if true; “AI Dermatologist” and “AI Face Scan” oversell what the UI can currently verify. Treat claims as product/marketing decisions and validate before release.
- Footer heading hierarchy jumps from `h2` to `h4` in footer link columns (`home-client.tsx:472-504`). The body copy uses 9–12 px muted text that likely fails AA contrast. **[P1-02, P1-05]**
- Render-time `motion` components start at `opacity: 0` and are not covered by `prefers-reduced-motion` in JS; with JS/hydration failure or strict reduced-motion expectations, content can remain hidden or animate undesirably. **[P2-10]**
- Unused/dead state in the file (`NAV_LINKS`, `scrolled`, `profileOpen`, `UserProfileModal`) increases maintenance noise. **[P3-03]**

**Recommended:** Keep the warm editorial typography and section rhythm. Give the hero a real visual anchor (editorial skincare/product photograph or curated product shelf). Replace empty marketing sections with one strong proof section (real products, verified sellers, how consultation actually works). Make CTAs session-aware. Remove or implement policy links; route “Terms” to a real page before launch. Reduce footer to a clean 3-column structure with `h2` headings. Implement reduced-motion-aware variants or use CSS-only entrance for nonessential sections.

**Affected files:** `src/app/page.tsx`, `src/components/home-client.tsx`, `src/app/layout.tsx`, footer/legal routes (to be created).

## 2. `/shop` — Catalog (`src/app/shop/page.tsx`, `src/components/product-card.tsx`)

**Current:** Editorial header (“Curated Botanical Skincare”), large filter card (search, four selects, in-stock toggle, category pills), catalog heading and product grid. Shows 16 products with SALE badges, wishlist hearts, skin-type and concern chips, rating and price. Loading, error and empty states exist.

**Problems:**
- **Only the first 24 products are ever loaded.** `/api/products` defaults to 24, and the page ignores `total/totalPages` and never sends server filters/sort/search. With 16 products today this is latent, but it is a hard ceiling on catalog growth and silently hides products beyond #24. **[P1-09]**
- **Search copy lies:** placeholder says “title, botanical ingredients, skin concerns, or artisan apothecary”, but client search checks only title, description, concerns and seller name; `ingredients` is never searched. The server already supports ingredient-insensitive search but is not called. **[P1-09]**
- **Counts contradict other surfaces:** `/shop` says “16 of 16 formulations”, `/shops` shows 4 apothecaries with 21 active products, and admin reports 21 active / 24 total. Root cause is unverified-seller filtering only in the public product list. **[P0-05]**
- **Filter bar is visually heavy and clips on mobile.** The filter card is a large rounded container with nested pill row; on 390 px it consumes most of the first screen, the search placeholder is truncated, and the category strip is horizontally clipped without a scroll affordance. The last category pill is cut at 1440 px as well. **[P2-08, P2-10]**
- Selects have no labels or `aria-label`; category pills and the in-stock toggle lack `aria-pressed`; active state is colour-only; clear-search button has `title` only. **[P1-05]**
- **Product cards are overloaded and brittle** (see Component report): one-line title truncation hides product names (“Clarifying Kaolin & Zinc Clay …”), cards contain a SALE pill, a large heart overlay, a raw skin-type pill, brand + verified icon, title, 5-star widget, rating/“New (0)”, up to two concern chips, price + strike-through and a “View Details” pill. On mobile the price wraps `NPR` onto a separate line and old price fragments. **[P1-06]**
- Wishlist hearts are seeded only from the first 20 wishlist items on this page; cards beyond 20 show empty hearts and toggle-delete if clicked. **[P1-07]**
- No stock/out-of-stock indicator on cards; an ACTIVE zero-stock product still appears as normal. **[P1-13, P1-16]**
- Raw `skinType` strings are shown verbatim, including “all” and “rough, dry, textured body skin”; these read as database values, not customer language. **[P1-10, P2-12]**
- All cards use the grey `ProductCard` palette inside the warm page (border `#F0F1F3`, muted `#9CA3AF`), a visible seam against `#FAF6F0`/`#EAE2D9`. **[P1-01]**
- No `metadata`/server rendering; the tab title remains “Lucent — AI Skincare Advisor”. **[P1-21]**
- Product search state is not synced to URL; filters cannot be shared or restored on back navigation. (Same applies to sort/category.) **[P1-09]**

**Recommended:** Move search/filter/sort/pagination to the server or URL state; use API `search/category/skinType/minPrice/maxPrice/sort` parameters and show pagination/load-more. Simplify the filter card (single collapsible bar on mobile, labelled selects, visible scroll affordance or horizontal sheet for categories). Rebuild ProductCard with a deliberate hierarchy: 2-line title, single-line price, primary image, brand, rating/New, wishlist, and one clear card action; make heart and card separate interactive layers (no button inside link). Seed wishlist state consistently and paginate.

**Affected files:** `src/app/shop/page.tsx`, `src/components/product-card.tsx`, `src/components/star-rating.tsx`, `src/app/api/products/route.ts`, `src/app/api/wishlist/route.ts`, `src/app/globals.css`.

## 3. `/shop/[slug]` — Product Detail (`src/app/shop/[slug]/page.tsx`)

**Current:** Nice two-column gallery + sticky-looking info panel: seller link + verified icon, title, star rating, price/savings strip, description, target concerns, quantity stepper + Add to Cart, “Sold by a verified seller / Secure checkout” trust line, Key Ingredients and How to Use cards, reviews section with submission form and review list. Breadcrumbs present. Server ownership checks on reviews are solid.

**Problems:**
- **Stock and availability are hidden.** `stock` is returned by the API but never displayed; the stepper has no upper bound and Add to Cart is never disabled at zero stock. Users only discover limits after submitting (`cart` API caps at 20 and stock). **[P1-08]**
- **Review form is always shown**, even to users who have not purchased or already reviewed. The API has an eligibility contract (`/api/products/[slug]/reviews`) that the page never calls; non-buyers fill the form and receive a 403 only after submitting. Per-review `isVerified`, dates and avatar are not shown, despite the heading “Formulation Verifications & Reviews”. **[P1-08]**
- **No wishlist control on the product detail page**, although every card and the account have one. **[P1-07]**
- **Missing buying information:** category, seller bio/logo, delivery estimate, shipping charge, return/cancellation policy, and variant/size options are absent. “Sold by a verified seller” is hard-coded rather than derived from `seller.isVerified`, and the detail API does not require seller verification at all. **[P1-08, P1-12, P0-05]**
- **Gallery imagery is misleading:** the third thumbnail for Gentle Foam Cleanser shows a completely different yellow serum bottle; all three thumbnails repeat `alt={product.title}` instead of describing the view. Thumbnails have no `aria-pressed`/current state. **[P1-22, P1-05]**
- **Key Ingredients is a raw comma-separated INCI string** (Water, Glycerin, Sodium Cocoyl Glycinate…), with no headline actives, explanation, or safety context. For a botanical-science brand this is the opposite of “ingredient-first”. **[P1-02]**
- Heading hierarchy skips `h2` (only `h1`, then `h3` sections); `h3` outranks the page’s main sections. **[P1-02]**
- **Loading and “Product not found” states render without StoreNavbar or page shell** (`shop/[slug]/page.tsx:150-171`); a bad slug or loading moment strands the user with no navigation. Network errors also collapse to “not found”. **[P1-08, P2-10]**
- No metadata/generateMetadata or Product JSON-LD; tab title is the site default. Very costly for a commerce catalog. **[P1-21]**
- Add-to-cart success shows a brief “Added to Cart!” message with no link to bag/checkout and no quantity reset; feedback is easy to miss. **[P1-08]**
- Review errors/success messages are plain `<p>` and the styling is inferred from `reviewMsg.includes("Thank")`; not robust or accessible. **[P1-05]**

**Recommended:** Build a proper commerce buy box above the fold: image gallery (ordered, consistent aspect ratio, zoom/thumbnail semantics), brand/seller link, title, rating + review count, price/savings, stock state, variant/size selectors (once modelled), quantity capped to stock, Add to Cart with accessible confirmation, wishlist toggle, delivery/return summary. Call the review eligibility endpoint and show a single clear CTA (sign in → purchase → review); render verified badge/date/author image. Present ingredients as `Key actives` (parsed from a structured field) with a full INCI disclosure accordion. Keep breadcrumb + navbar in loading and error states. Add `generateMetadata` + Product JSON-LD.

**Affected files:** `src/app/shop/[slug]/page.tsx`, `src/app/api/products/[slug]/route.ts`, `src/app/api/products/[slug]/reviews/route.ts`, `src/components/star-rating.tsx`, `prisma/schema.prisma`, `src/lib/product-validation.ts`.

## 4. `/shops` — Apothecaries (`src/app/shops/page.tsx`)

**Current:** Large editorial hero (“Botanical Labs & Artisan Apothecaries”), four value-prop cards, a sticky-feeling search/sort/verified filter bar with category chips, then large shop cards with banner, overlapping logo, name, product count, bio, category chips and three featured product rows.

**Problems:**
- **False “certified” count:** header says “Showing 4 certified apothecaries” while Bare Glow is `isVerified: false` and its card is labelled “Artisan Lab” (others “CERTIFIED LAB”). **[P0-05, P1-12]**
- **Invented content:** when `bio` is empty, the UI substitutes a fabricated bio (`shops/page.tsx:427-428`) and attributes it to a real seller. **[P1-12]**
- **Search has no error state and races:** every keystroke fetches without debounce/abort/sequencing; failure only `console.error`s and shows “No apothecaries found matching your search.” **[P2-05]**
- **Cards are extremely tall and visually dominated by huge banner/logo**, while only 3 featured products are shown as text rows; useful seller info (real rating, review count, product categories across full catalog, verified date) is not shown. Category chips are derived only from the first 4 products, so “+1 more” understates the catalog. **[P2-05]**
- Heading hierarchy: `h1` → four pillar `h4`s (no `h2`/`h3`). **[P1-02]**
- Search input has no label/aria-label; clear button is icon-only with `title`; verified toggle lacks `aria-pressed`; sort select unlabelled. **[P1-05]**
- The page is client-only with no metadata. **[P1-21]**

**Recommended:** Correct verified/certified semantics and counts from real data. Replace card banners with on-brand seller imagery or a restrained neutral header; show logo, name, verified badge, real rating/review count, specialties and a small horizontal product strip. Implement debounced/abortable search and a real error/retry state. Group categories across all seller products. Fix headings/labels.

**Affected files:** `src/app/shops/page.tsx`, `src/app/api/shops/route.ts`, `src/app/shops/[slug]/page.tsx`, `prisma/seeders/image-seeder.ts`.

## 5. `/shops/[slug]` — Shop Detail (`src/app/shops/[slug]/page.tsx`)

**Current:** Breadcrumb, huge banner with overlapping logo/name/verified badge, bio, phone (and a dead `shop.address` slot), two metrics (Formulations + Client Rating), in-shop search and category pills, then ProductCards.

**Problems:**
- **Fake rating:** when `avgRating` is null the UI displays “5.0 ★” (`shops/[slug]/page.tsx:218`) — a fabricated score for a shop with no reviews. **[P1-12]**
- **Unrelated banner:** Botana Beauty’s hero is a large “KayBees” image with a yellow sunflower placeholder logo; page identity is visually broken. **[P1-22]**
- **Dead address field:** UI renders `shop.address` though `SellerProfile` has no address column and the API does not return it. **[P2-12]**
- **Wishlist hearts are not initialised** on cards here, so saved products render as empty hearts and clicking toggles them off. **[P1-07]**
- Network failure is rendered as “Apothecary Lab Not Found” (404 conflation), and fetch has no `res.ok` check. **[P2-05]**
- Breadcrumb is a plain `<div>` without `<nav aria-label="Breadcrumb">` or `aria-current`. Search/clear controls have the same label issues as `/shops`. **[P1-05]**
- Banner/profile block uses `-mt-14` overlap that can clip long names or squeeze content at small widths. **[P2-05]**
- No metadata. **[P1-21]**

**Recommended:** Show a truthful “New / No reviews yet” state instead of 5.0. Replace banners with seller-provided/approved assets; if missing, use a typographic seller cover rather than unrelated stock imagery. Remove the dead address field from the type/UI or add structured seller location to the schema. Seed wishlist IDs from one shared store. Distinguish 404 and network error with retry. Use semantic `<nav aria-label="Breadcrumb">`.

**Affected files:** `src/app/shops/[slug]/page.tsx`, `src/app/api/shops/[slug]/route.ts`, `src/components/product-card.tsx`, `prisma/schema.prisma`.

## 6. `/shop/cart` — Bag (`src/app/shop/cart/page.tsx`)

**Current:** Back link + serif “Your Skincare Bag” heading, item cards with image, title, seller, effective/struck price, quantity stepper and delete icon, sticky Order Summary with subtotal, Shipping “Free”, total, Proceed to Checkout, Continue Shopping. Optimistic mutations with rollback, server snapshots and request sequencing are implemented well.

**Problems:**
- **Title alignment:** on desktop the h1 sits at the far right above the summary column, visually detached from the bag items; the left column has no heading. Looks like a layout mistake. **[P2-02]**
- **Broken fallback image:** missing product images fall back to `/placeholder-product.png`, which does not exist in `public/`. **[P2-02]**
- **Misleading stock message:** any `inStock=false` item shows “⚠ Low stock — only N left” even when the cause is archived/inactive product with 0 stock (`shop/cart/page.tsx:309-311`). Checkout rejects later. **[P1-13, P2-02]**
- **Tiny/unnamed controls:** −/+ buttons are ~34–36 px with no `aria-label`; trash button is icon-only with no accessible name and a small hit area; hitting − at quantity 1 silently deletes the line with no confirmation/undo. **[P1-05, P2-02]**
- **Mobile truncation:** at 390 px item titles truncate (“Hydra-Gel …”, “Ceramide R…”); price stack wraps “NPR” onto its own line and old price fragments around the line total. **[P1-06, P2-02]**
- **Hard-coded shipping:** “Free” is displayed directly in cart and checkout while order `shippingFee` is always 0 and never computed. Without a delivery-fee model this is an unverified promise. **[P1-18, P2-12]**
- Form shows item count in summary as quantity sum (“3 items”) while other surfaces count line items (“2 items”); unify terminology (“2 products · 3 items”). **[P2-08]**
- No “save for later”, seller grouping, or delivery estimate. Not strictly required, but seller grouping becomes important in a multi-seller order. **[P2-02]**
- Loading/auth redirect can briefly render a blank page; spinner lacks accessible text. **[P1-21, P1-05]**

**Recommended:** Align the h1 with the page container left edge. Replace the price cluster with one responsive row (current price + strike-through inline, line total right-aligned on desktop and below on mobile). Give quantity/remove buttons 44 px targets, labels, and an undo snackbar instead of silent delete at 1. Correct out-of-stock/inactive messaging and block checkout clearly for invalid lines. Show real shipping policy or “Calculated at delivery” with explanation. Add real placeholder asset.

**Affected files:** `src/app/shop/cart/page.tsx`, `src/app/api/cart/route.ts`, `public/`.

## 7. `/shop/checkout` — Checkout (`src/app/shop/checkout/page.tsx`, `src/components/delivery-map.tsx`)

**Current:** Breadcrumb, Saved Address cards, Delivery Location map card with search/Live location/Expand/quick city buttons/pin, “Or Enter New Address” fields, COD-only payment note, sticky Order Summary, Place Order (COD) with Terms line. Idempotency, server-side totals and 401 handling are good.

**Problems:**
- **Success page is never used:** successful submit pushes `/shop/orders` (`checkout/page.tsx:322`), not `/shop/checkout/success`. Users get no confirmation moment, order number summary or item recap. The success page is effectively orphaned. **[P1-18]**
- **Hard-coded “Free” shipping** and order summary item names truncate on desktop (“Hydra-Gel Water C…”, “Ceramide Repair …”); no product images/seller info; no unit price. **[P2-01]**
- **Saved-address selection is not an actual radio group:** cards are buttons without `aria-pressed`/radio semantics; selection is border/background only. New address is always visible below even when a saved address is selected, adding length. **[P2-01]**
- **New checkout address is not saved to the Address book**; it only builds a flat `shippingAddress` string and updates limited `User.delivery*` fields. **[P2-01, P2-12]**
- **Form labels are unassociated** (`<label>` without `htmlFor`/`id` across address/city/province/postal/phone/notes); errors are plain `<p>` without `role="alert"` or inline field association. Phone validation runs only on submit. **[P1-05]**
- **Map friction & a11y:** geolocation is requested automatically on mount without a user gesture; search input is placeholder-only; live-location/expand buttons rely on `title`, not `aria-label`; expanded map is a portal without dialog semantics/focus trap; map animations ignore reduced motion; the pin is required even when a saved address is selected (unless saved coordinates exist). **[P2-14]**
- **Terms of Service is plain text, not a link**, and there is no policy/return summary at the point of payment. **[P1-12]**
- **Sequential load:** addresses → delivery location → profile are fetched one after another; failures are swallowed, leaving empty/partial states with no explanation. A cart load failure leaves an empty summary with a disabled button and no reason. **[P2-01]**
- Header/breadcrumb nav chrome is good; however “Saved Addresses”, “Delivery Location”, “Or Enter New Address”, “Payment Method” are all `h2`s at the same level, flattening structure. **[P1-02]**
- Desktop summary card is sticky at top-24 and fine; at 390 px the page becomes very long without a compact order summary toggle. **[P2-01]**

**Recommended:** On success, navigate to `/shop/checkout/success?order=…` with a summary and clear next steps, then link to order detail. Fetch checkout dependencies in parallel and surface failures. Use a proper radio-group address picker with “Use a new address” disclosure. Persist a new address when requested. Associate labels, show inline error messages with `aria-describedby`, and set errors live. Ask for location only on explicit “Use my location” action. Replace “Free” with real fee/policy. Add compact mobile “View order summary” sheet.

**Affected files:** `src/app/shop/checkout/page.tsx`, `src/components/delivery-map.tsx`, `src/components/delivery-map-picker.tsx`, `src/app/shop/checkout/success/page.tsx`, `src/app/api/addresses/route.ts`, `src/app/api/orders/route.ts`, `src/lib/order-service.ts`.

## 8. `/shop/checkout/success` — Order Success (`src/app/shop/checkout/success/page.tsx`)

**Current:** Branded centered card with success icon, order summary card, two CTAs. Reads `?order=` and searches the first page of `/api/orders` to find the order.

**Problems:**
- **Orphaned route** (no code path navigates here). **[P1-18]**
- If the order is not in the latest 20, it displays “Order Unconfirmed”; network failure is indistinguishable from missing order; no retry. **[P1-18]**
- Omits item list and a direct link to the order detail; “contact support” is plain text with no link/channel. **[P1-12, P1-18]**
- `Suspense` fallback is `null` → blank flash; legacy `lucent_cart` removal is dead code. **[P2-10, P3-03]**
- No metadata (layout noindex only). Good: clear success semantics, COD vs paid wording, accessible h1.

**Recommended:** Use it as the canonical post-checkout destination with payment/order/fulfilment summary, items, address, ETA and two actions (View order / Continue shopping). Fetch a single order by ID/number through a scoped endpoint rather than scanning the list. Add retry and support link.

**Affected files:** `src/app/shop/checkout/success/page.tsx`, `src/app/shop/checkout/success/layout.tsx`, `src/app/api/orders/route.ts` or a new scoped route.

## 9. `/shop/orders` — Orders List (`src/app/shop/orders/page.tsx`)

**Current:** Cards for each order: number, date, status pill, item thumbnails/names/quantities/line totals, address/phone/payment line, total and a Cancel button for PENDING. Loading/error/empty states and `role="alert"` are present.

**Problems (critical):**
- **No order card links to `/shop/orders/[id]`.** The rendered page contains no anchors or buttons except Cancel; the detail page (and its tracking, return/refund actions) is unreachable from the full order list. It is only reachable from dashboard “Details” for the two most recent orders. **[P0-03]**
- **Unknown statuses are mislabelled as “Pending”.** `STATUS_CONFIG` lacks `RETURN_REQUESTED`, `RETURNED`, `REFUNDED`; the fallback status renders “Pending”. On the rendered page, `#LUC-100007-RETURN-REQUEST` shows “Pending”. **[P0-03]**
- **No tracking shown** even though the page heading says “My Orders & Tracking” and the API returns fulfillments/tracking. **[P0-03]**
- **Raw enums and test-shaped IDs** displayed: `PAYMENT: KHALTI (PAID)`, uppercase payment status, `#LUC-100001-DELIVERED`, `#LUC-100007-RETURN-REQUEST`. Seed/test names pollute the UI; production data would still expose raw enum casing if not mapped. **[P2-03, P1-22]**
- Client fetch ignores `total/totalPages` (first 20 only); 401 shows generic load error instead of sign-in redirect; cancel uses native `confirm()` and only appears for PENDING while detail may allow other eligible states. **[P1-03, P1-21, P2-03]**
- Loading spinner lacks accessible label. **[P1-05]**
- Good: `role="alert"`, retry button, empty-state CTA, optimistic cancel with server confirmation.

**Recommended:** Make the whole card (or a clear “View order” button) a link to `/shop/orders/[id]`; add aria-label with order number. Import one shared `ORDER_STATUS` map so every status is labelled, described and coloured consistently. Show tracking/carrier summary, item count, seller count, and clear payment label. Format IDs/dates consistently across buyer/seller/admin. Add pagination/load-more. Replace native confirm with a shared confirm dialog.

**Affected files:** `src/app/shop/orders/page.tsx`, `src/app/api/orders/route.ts`, `src/lib/orders.ts`.

## 10. `/shop/orders/[id]` — Order Detail (`src/app/shop/orders/[id]/page.tsx`, `order-detail-client.tsx`)

**Current:** Server component checks session, scopes query by `customerId`, serializes minimal order data; client shows back link, order header, status card with timeline or return/cancel banners, tracking card when present, items with links to products, two-column Delivery and Payment & refunds, help action forms. This is one of the better-built pages.

**Problems:**
- **Timeline broken for post-delivery states:** `timelineIndex = -1` for RETURNED/REFUNDED; only RETURN_REQUESTED gets a special banner; RETURNED/REFUNDED fall through to an all-grey timeline. **[P2-03]**
- **Return/refund data omitted:** `returnRequestedAt` and `refundedAt` are serialized but never rendered; `refundAmount`, subtotal/shipping/discount, currency and per-seller fulfilment/tracking are not shown. **[P1-16, P2-03]**
- **Mobile timeline loses labels:** step labels use `hidden sm:block`, leaving icons/connectors only with no accessible label. **[P2-03]**
- **Raw/duplicated presentation:** order number appears twice (small top bar + h1); payment status uses raw uppercase `PAID`; all three action-cancel buttons share dismiss wording “Keep order”; action buttons don’t expose expanded state. **[P2-03]**
- Date/time format here is DD/MM/YYYY HH:mm while seller/admin use MM/DD/YYYY and list pages use “21 November 2026”; unify. **[P2-03]**
- Actions do not optimistically update; they call `router.refresh()` (acceptable but feedback should be live). Textarea placeholder-only (no label). Error `<p>` lacks `role="alert"`. **[P1-05]**
- Good: ownership-scoped SSR, 404 for other users, external map link with `rel="noreferrer"`, shared eligibility helpers, disabled/loading states.

**Recommended:** Render a complete post-delivery state machine (return/refund timeline with dates and amounts, explicit cancelled/returned/refunded cards). Show money breakdown and per-seller fulfilment when multi-seller. Keep step labels visible or `sr-only` on mobile. Remove duplicated order number, map payment status to human labels. Use one date/time formatter across roles. Rename dismiss action per flow (“Keep my order”, “Cancel refund request”, etc.).

**Affected files:** `src/app/shop/orders/[id]/page.tsx`, `order-detail-client.tsx`, `src/lib/orders.ts`, `src/lib/order-service.ts`.

## 11. `/shop/dashboard` — Buyer Dashboard (`src/app/shop/dashboard/page.tsx`)

**Current:** Green gradient welcome hero with skin-type/concern pills, 4 stat cards (Orders, Cart, Skin Consult, Addresses), Recent Orders, 4 recommended products, three tool cards. Parallel fetch + partial-failure banner are good.

**Problems:**
- **Fake placeholders presented as live data:** “Skin Consult: AI Active” and “Addresses: Saved” are hard-coded, not derived from data; “Orders” count is first-page length. **[P2-15, P2-12]**
- **Broken CTA loop:** “+ Set your Skin Type” links to `/onboarding`, which redirects completed users straight back to `/shop`; a user with missing skinType cannot fix it from that CTA (only `/shop/account`). **[P1-10, P2-15]**
- **Recommendations are a naive client-side scorer over the first 24 products**, not `/api/recommendations`; onboarding concern labels don’t match product tags, so “personalised” results can be generic. **[P1-09, P1-10]**
- **Undefined Tailwind tokens** (`border-borderLight`, `text-secondary`) produce no CSS; order dates appear near-invisible pale beige on white (visible in screenshot “17 Nov 2026”). **[P1-02]**
- **Duplicate interactive controls:** responsive/desktop duplicate links and `<Button>` inside `<Link>` render duplicate accessible entries for “Consult AI Skin Expert”, “Browse Shop”, “Details”. **[P1-03]**
- Uses a gradient hero + 4 stat cards + product grid + 3 promo cards; the visual language differs from the editorial serif pages and leans toward generic dashboard aesthetics. **[P2-15]**
- Client-side session guard + data fetch cause two sequential full-page spinners. **[P1-21]**
- Good: partial-load error banner with retry, order empty state, card links, parallel fetch.

**Recommended:** Replace hard-coded tiles with truthful, actionable summaries (e.g. “2 active routines”, “2 saved addresses” with counts; omit empty stats). Fix the skin-type CTA to open the profile editor or inline onboarding. Use server-side recommendations and real taxonomy. Remove duplicate responsive controls and define missing tokens. Reduce hero height and use the warm editorial system rather than a green gradient block.

**Affected files:** `src/app/shop/dashboard/page.tsx`, `src/app/api/recommendations/route.ts`, `src/lib/recommendations.ts`, `src/app/onboarding/page.tsx`, `src/app/globals.css`.

## 12. `/shop/account` — Profile & Addresses (`src/app/shop/account/page.tsx`)

**Current:** Top row “Back to Shop” + eyebrow “Member Profile & Settings” with shortcut buttons; Profile card (name, read-only email, phone, skin type select, free-text concerns); Saved Addresses card with inline add/edit; Delete account card + typed-DELETE confirmation modal.

**Problems:**
- **No `<h1>`.** “MEMBER PROFILE & SETTINGS” is a span/eyebrow; page starts at `h2`, breaking screen-reader structure. **[P1-19]**
- **Failures are disguised as empty/success:** address fetch failure is caught and converted into an empty list; profile fetch failure silently falls back to session values; delete/set-default calls have no error handling or loading state; fetch exceptions go unhandled. **[P1-19]**
- **Delete-account dialog is half-accessible:** has `role="dialog"`, `aria-modal`, labelledby, but no Escape close, no focus trap/initial focus/restore, no scroll lock. Backdrop click does not close. Error isn’t live. **[P1-04, P1-05, P1-19]**
- **Taxonomy and validation inconsistency:** skin concerns are a free-text comma string while onboarding uses multi-select and shop filters use slug-like values; new address phone has no Nepali validation (checkout does). **[P1-10, P2-01]**
- **Missing account functions:** no password/security, notification preferences, avatar/profile photo (API supports `image`), account creation/verification status, delete-account explanation beyond the card. **[P1-19]**
- **Navigation overload:** three pill shortcuts with icons, including “Continue Shopping” using a star icon and “My Dashboard/My Orders”, which also exist in the profile menu under different names. **[P2-08]**
- Top-right eyebrow collides visually with “Back to Shop” on mobile; 36 px “Save Profile” button is smaller than other primary buttons. **[P1-05, P1-06]**
- Labels across profile/address forms lack `htmlFor`/`id`; success/error messages are not `role="status"`/`alert`. **[P1-05]**
- Good: clear retention copy, typed DELETE confirmation, prefilled address form, province helper handles legacy values, mobile stacking works.

**Recommended:** Add a real page h1 and consistent page header; consolidate account navigation into one layout (Account overview / Profile / Addresses / Security). Stop swallowing API errors; show inline errors and retry. Use the shared dialog with focus trap/Esc. Replace free-text concerns with the same selectable taxonomy used in onboarding/filters. Add validation parity with checkout. Add password/security and notification sections (or remove dead account API fields if not planned). Add avatar upload if the profile image is meant to be user-editable.

**Affected files:** `src/app/shop/account/page.tsx`, `src/app/api/profile/route.ts`, `src/app/api/addresses/route.ts`, `src/app/api/addresses/[id]/route.ts`, `src/components/user-profile-modal.tsx`.

## 13. `/shop/wishlist` — Wishlist (`src/app/shop/wishlist/page.tsx`)

**Current:** H1 + subtitle, loading status, error alert, sign-in prompt, empty state, ProductCard grid. Good loading/error/empty coverage.

**Problems:**
- **Stale cards after un-hearting:** ProductCard owns local wishlist state; removing an item flips the heart but the card remains until reload (`wishlist/page.tsx:79-83` + `product-card.tsx:51-82`). **[P1-07]**
- **Only first 20 items fetched**; no pagination/load more; >20 wishlists show empty hearts elsewhere and toggle-delete. API does not filter unavailable/archived products, so dead products continue to appear. **[P1-07]**
- **No add-to-cart or move-to-bag action** on wishlist cards; only “View Details”. **[P1-06, P1-07]**
- Icons/prices/cards inherit ProductCard defects (truncated names, wrapped prices, nested buttons, tiny heart). **[P1-06, P1-03]**
- Page inline uses `#FAF6F0` while ProductCard uses cool grey tokens; visible palette mismatch. **[P1-01]**
- No metadata/description; indexable empty wishlist page. **[P1-21]**

**Recommended:** Let the page own the list and remove cards on un-heart (with undo). Paginate or load more; filter unavailable items (or clearly mark them). Add a direct “Add to bag” on cards where in stock. Use shared ProductCard and tokens.

**Affected files:** `src/app/shop/wishlist/page.tsx`, `src/components/product-card.tsx`, `src/app/api/wishlist/route.ts`.

## 14. `/shop/notifications` — Notifications (`src/app/shop/notifications/page.tsx`)

**Current:** Back/Refresh row, h1 + “You are all caught up.”, Mark all read, card list with icon, title, unread indicator, body, date, View, empty state. Optimistic mark-all-read with rollback on failure exists.

**Problems:**
- **Empty state is contradictory:** with zero notifications, the page says both “You are all caught up.” and “No notifications yet”. If initial load fails, the error banner appears while the empty state still renders; error and empty are not mutually exclusive. **[P2-04]**
- **Mark-read race:** row click fires un-awaited PATCH then immediately navigates to order; navigation can abort the request, leaving item unread server-side. **[P2-04]**
- **Unread indicator semantics:** `aria-label="Unread"` on a non-interactive `<span>` is not reliably announced; should be visible/sr-only text or a status element. **[P1-05, P2-04]**
- **Rows are buttons with `router.push`**, so open-in-new-tab/middle-click are impossible; notification hrefs depend on ad-hoc `data.sellerId`; `data` schema isn’t stable. **[P1-03, P2-12]**
- No pagination/load more (fixed `limit=50`), no filters, no per-item delete, no link text/order number. Sellers have no notification entry point in the seller shell (only reachable through the storefront bell). **[P2-04]**
- Error banner lacks `role="alert"`; refresh gives no live announcement. **[P1-05]**

**Recommended:** Make the unread summary only appear when there is at least one notification; mutually exclusive loading/error/empty/list states with retry. Await/keepalive mark-read or navigate after PATCH resolves; use optimistic state with rollback. Render rows as real links. Paginate and add a filter (All/Unread). Add a notification entry in seller/admin shells or clarify that inbox is storefront-only.

**Affected files:** `src/app/shop/notifications/page.tsx`, `src/app/api/notifications/route.ts`, `src/app/api/notifications/[id]/route.ts`, `src/components/store-navbar.tsx`, `src/components/seller-sidebar.tsx`.

## 15. `/shop/routine` — Routine Builder (`src/app/shop/routine/page.tsx`)

**Current:** One of the richest and most accessible screens. Empty state offers routine name, “Start from scratch” and “Build it for me” with live catalog matching; active state supports multiple routines, name editing, profile chips, add-all-to-bag, progress/week strip, compatibility analysis, morning/evening step cards, inline notes, reorder/move/remove, picker sheet, skeleton/error/empty states and aria-live toasts.

**Problems:**
- **Only first 24 products** are available in the picker/search (`routine/page.tsx:604-606`), so larger catalogs become incomplete and show misleading “already in routine / no results” messages. **[P1-09]**
- “Add all to bag” fires sequential POSTs with no partial-failure handling: if item 3 fails, 2 items remain in the bag while the user sees a generic failure. **[P2-06]**
- **Inline rename/notes save on blur only**, relying on a hover pencil for discoverability; failed rename doesn’t reset local value/no error is shown; notes truncate at 500 in API vs `@db.Text`. **[P2-06]**
- **Keyboard semantics incomplete:** tabs lack `aria-controls`/roving tabindex/arrow keys; the more-menu lacks menu keyboard behavior; ConfirmDialog traps neither focus nor restores it (Escape + initial focus are good). **[P1-04, P2-06]**
- Routine `description` is fetched/normalised but never rendered/edited; `Routine.createdAt/updatedAt` not shown. **[P2-12]**
- Visually in the empty state, two large option cards and a tall intro card push the primary action below the fold on mobile; the gradient/rounded card styling is heavier than rest of app. This is a refinement, not a reason to rewrite the page. **[P2-06]**
- Good: best-in-class accessibility patterns, optimistic rollback, out-of-stock/unavailable handling, scoped CSS, rich empty/loading/error/sign-in states.

**Recommended:** Paginate/search server-side in the picker. Submit add-all via an idempotent batch endpoint or report partial results clearly. Add explicit save for name/notes or autosave with status indicator. Complete tab/menu/dialog keyboard patterns using a shared headless primitive. Render routine description or remove the dead field. Preserve the existing accessibility and state handling.

**Affected files:** `src/app/shop/routine/page.tsx`, `src/app/api/routines/**`, `src/lib/routine-server.ts`, `src/app/api/products/route.ts`.

## 16. `/chat` — AI Consult (`src/app/chat/page.tsx`, `chat/layout.tsx`)

**Current:** Server-guarded layout; sidebar history (new chat, sessions, delete); chat header; empty state with suggested questions; streaming markdown messages with reasoning disclosure, copy, image thumbnails/lightbox; composer with upload and image previews. SSE parsing/cancellation handling is robust.

**Problems:**
- **Multiple keyboard traps:** session history rows are `<div onClick>` without role/tabIndex/key handler; the mobile off-canvas sidebar stays in DOM/tab order when closed (`-translate-x-full` only, no `inert`); delete-session button is `opacity-0 group-hover` with no focus-visible fallback and only a `title`; reply copy is hover-only; image thumbnails are `<img onClick>`; lightbox has no dialog role/Escape/focus trap and close button has no aria-label. **[P1-20]**
- **No `<h1>`**; the page title is a `<span>`, empty-state heading is `h3`. **[P1-20]**
- **Duplicate brand chrome:** storefront navbar with “Lucent” + chat sidebar header “Lucent” again; page is `h-screen overflow-hidden` inside a page that contains the sticky navbar, risking mobile browser chrome clipping (`h-dvh` needed). **[P1-20]**
- **No live announcement** for streamed assistant responses; textarea disabled while busy prevents typing ahead; no file-size cap (base64 images in JSON); failed session fetch/select/delete are silent; session delete has no confirmation; history reload loses images. **[P1-20, P2-10]**
- Sidebar toggle/history/menu buttons rely on `title`; no `aria-expanded`/`aria-controls`. Lightbox uses `max-h-[90vw]` typo. **[P1-20]**
- Framer Motion animations are not reduced-motion aware; no Search/rename in history. **[P2-10]**
- Good: route guard, SSE remainder buffering, error fallback, markdown tables scroll-wrapped, external links `noopener`, autosize input, pinned scroll behavior, image URL cleanup.

**Recommended:** Use real `<button>` rows + link to sessions; add `inert`/aria-hidden and focus trap for mobile drawer; add aria-labels and focus-visible reveals for all icon/hover actions; convert thumbnails to buttons and lightbox to shared Modal; add page h1, remove duplicated sidebar brand, use `h-dvh`. Add `aria-live` for incoming assistant text, a size limit/preview for uploads, and error/retry for history operations.

**Affected files:** `src/app/chat/page.tsx`, `src/app/chat/layout.tsx`.

## 17. `/onboarding` — Onboarding (code-verified; seeded user redirected to `/shop`)

**Current:** Server page redirects unauthenticated to sign-in, seller to seller profile, admin to admin, completed users to `/shop`. Client has two-step selection: skin type cards + continue; concerns chips + back/complete; skip option and trust strip.

**Problems:**
- **Saves display labels that don’t match product/routine taxonomy:** onboarding writes “Acne & Breakouts”, “Dryness & Dehydration”, etc.; product fields use words like “acne”, “dryness”; routine scoring does substring matching on lowercase labels. Most selected concerns contribute nothing to routine templates or dashboard recommendations. **[P1-10]**
- **`unknown` skin type is stored as empty string with `onboardingCompleted: true`**, which breaks dashboard CTA and places users in a redirect loop. **[P1-10]**
- **No selection semantics or step announcement:** option cards are buttons without `aria-pressed`/radio group, selection is colour only, step changes don’t move focus or announce “Step 1 of 2”. **[P1-05]**
- Save failure paths are handled well (`role="alert"`, preserved inputs), but skip only marks skipped; no guided way back from dashboard except account. **[P2-15]**
- Trust strip uses un-wrapping flex and 10–12 px text; logo is a static `div` (can’t return home except skip). **[P1-05, P2-07]**
- Not rendered for an incomplete user during audit; **visual states unverified**.

**Recommended:** Use canonical slugs/IDs for skin type and concerns on write and render human labels on read; migrate legacy free-text values. Treat `unknown` as null/skip rather than empty string. Use radio/checkbox semantics (`role="radiogroup"`, `aria-checked`) and announce step changes/focus the step heading. Link logo home; allow “Edit skin profile” from dashboard. Verify visually with a fresh account before release.

**Affected files:** `src/app/onboarding/onboarding-client.tsx`, `src/app/onboarding/page.tsx`, `src/app/api/profile/route.ts`, `src/lib/routine-server.ts`, `src/app/shop/dashboard/page.tsx`, `src/lib/utils.ts`.

## 18. `(auth)` — Sign-in, Sign-up, Forgot Password, Reset Password

**Current:** Shared split card: green left brand panel with decorative blobs/social-proof line, right form card. All forms are client components with labelled inputs, password show/hide, autocomplete, loading/error handling, Suspense wrappers around `useSearchParams`. Visually polished at 1440.

**Problems:**
- **Seller sign-up choice is cosmetic:** the Customer/Seller selector changes local state but `signUp.email` does not send it; the server creates all new users as `customer`. Choosing Seller then redirects to seller setup as a customer; combined with the missing seller layout role gate, the experience is confusing and broken. **[P1-11]**
- **Google sign-in drops `callbackUrl`** (hardcoded `/onboarding`); password sign-in validates no `callbackUrl` (open-redirect hygiene risk). **[P1-11]**
- **Fabricated social proof:** “Trusted by 10,000+ users”, “Join 10,000+ happy customers”, blank avatar circles; forgot-password “24/7 support available” with no support surface. **[P1-12]**
- **Heading order:** left brand `h2` precedes form `h1`; the page outline reads h2 before h1. **[P1-02]**
- **Error banners have no `role="alert"`/`aria-live`**, use low-contrast text; sign-in error uses red text on green-tinted background. **[P1-05]**
- **Forgot password hides its own error state:** catch sets `error`, but `sent` is set in both success and error paths, so the error message never renders. Enumeration safety is good, but actual failures are misreported as success. **[P2-13]**
- **Dead animation classes** (`animate-float-delayed/rotate…`) are referenced but undefined; `.gradient-mesh` is immediately overridden by inline background. Blobs and empty avatar circles add generic AI-template decoration that fights the premium/minimal direction. **[P1-02, P3-03]**
- **Fixed min-heights** (`min-h-[600px]/[640px]`) overflow small/landscape phones; split layout is hidden on mobile (good) but card may exceed viewport height. **[P2-13]**
- **Nested link+button patterns** produce duplicate accessible controls on reset/forgot screens (“Request a new link” link + button from screenshot/snapshot). **[P1-03]**
- `reset-password` error/success handling depends on Better Auth returning `{ error }` vs throwing; `try/catch` may mark a failed reset as success. **Unverified in browser** — add a test or explicit error check. **[P2-13]**
- Good: labels/autocomplete/password toggles, clear invalid-reset state, consistent visual system at desktop, Suspense boundaries.

**Recommended:** Send/apply role after sign-up only through an explicit seller onboarding flow (or remove role cards if all users start as customers). Preserve and validate internal callback URLs for email and OAuth. Remove fake counts or replace with truthful, verifiable content. Fix heading order, live error regions, forgot-password failure reporting, and landscape layout. Delete undefined animations; replace decorative blobs with a restrained brand panel. Test reset flow against Better Auth’s actual return shape.

**Affected files:** `src/app/(auth)/**`, `src/app/api/auth/[...all]/route.ts`, `src/lib/auth.ts`, `src/app/globals.css`.

## 19. Seller Hub

### 19a. `/seller` → `/seller/dashboard` (`src/app/seller/dashboard/page.tsx`, `src/components/seller-sidebar.tsx`)

**Current:** Fixed left seller sidebar (store identity card, Seller Tools, Buyer Storefront links, sign out), main dashboard with 4 KPI cards (Total Revenue, Total Orders, Active Products, Store Status), Recent Orders list, Product Catalog preview. Good loading/error/retry/empty states.

**Problems:**
- **Mobile/tablet unusable** (see P0-02): 256 px fixed sidebar, 134 px main at 390 px, clipped tables. **[P0-02]**
- **Misleading metrics:** “Store Status: Active” is hardcoded regardless of verification; “Active Products” uses `products.total` (includes DRAFT); revenue counts only `PAID` orders (most COD orders are UNPAID until cash collection) and “this month” is actually a rolling 30 days; cancelled/refunded excluded from revenue but included in Total Orders. Unverified-seller 403 is swallowed and shows “No orders yet”. **[P1-15]**
- Nested glass store card has a chevron affordance but is not clickable (only “View Live Boutique” is). Two nav items “Products” and “Add Product” duplicate the same area; nested routes don’t mark parent active. No notifications entry. **[P2-08]**
- Status badge colours collapse everything except DELIVERED into the accent colour; order numbers carry seed suffixes; dates use US format. **[P1-22, P2-03]**
- Good: clear information density at desktop, table headers, empty-state CTA, responsive grid (once shell is fixed).

### 19b. `/seller/products` (`src/app/seller/products/page.tsx`)

**Current:** Search box, status filter pills, product table with image/title/skin tags, category, price + struck price, stock, status, icon actions (view/edit/archive). Good loading/error/empty/retry.

**Problems:**
- **Price display inverted** relative to storefront: main column shows `price` and strikes `discountPrice`; buyers see discount as current. **[P1-13]**
- **No pagination**: API default 20, page never sends `page`, local search/filter only filters the fetched page. **[P1-13]**
- **Status label inconsistency:** filter says `OUT OF_STOCK` (raw underscore) while table shows “OUT OF STOCK”; stock 0 overrides ACTIVE status for display but filtering logic differs. “View in Shop” links to `/shop/[slug]` for DRAFT/OUT_OF_STOCK/unverified products that return 404. **[P1-13, P3-02]**
- Action icons are ~16 px, muted, no visible text labels; archive uses native confirm; no bulk actions or low-stock highlighting. **[P1-05, P1-03]**
- Table overflows/clips at 1024 and below even outside 390. **[P0-02]**
- Row `h4` headings skip levels (h1 → h4). **[P1-02]**

### 19c. `/seller/products/new` (`src/app/seller/products/new/page.tsx`)

**Current:** Sectioned form: Product Images upload, Basic Information (title, category, status, price, discount, stock, description), Skincare Specifics (skinType, skinConcerns, ingredients, usageInstructions), Cancel/Save.

**Problems:**
- **Prefilled fake metadata** (`skinType: "All Skin Types"`, `skinConcerns: "Acne, Dryness, Dullness"`) can be published unnoticed and pollute search/recommendations. **[P1-13]**
- **Auto-selects first category** even if seller never chooses; nullable category has no “Uncategorized” option. **[P1-13]**
- **Copy leaks implementation detail**: “Upload Images (Stored locally in /uploads) *”. **[P3-02]**
- **Unverified sellers can select ACTIVE** and only get rejected after submit; publish should explain verification requirement up-front. **[P1-13]**
- **No variants/volume/SKU/attributes** (schema lacks them); skin type/concerns are free-text fields with example placeholders instead of controlled multi-selects; discount `< price` not validated client-side. **[P2-11, P1-13]**
- Price placeholders 29.99/24.99 imply USD in an NPR store. No image alt-text field despite schema. **[P1-13, P2-12]**
- No mobile shell (fixed sidebar). **[P0-02]**

### 19d. `/seller/products/[id]/edit` (code-verified only)

**Current:** Loads product + categories, edits images, title, category, status, price, discount, stock, description; save/cancel.

**Problems:**
- **Skincare Specifics section is absent**, though the form loads and silently round-trips `skinType`, `skinConcerns`, `ingredients`, `usageInstructions`. Sellers cannot edit those fields after creation. **[P1-13]**
- **Load failure renders an empty form silently**, no error/retry; categories failure swallowed. Submitting with no images deletes all images (new page requires at least one). Inactive category is not in the select and causes a generic 400 on save. **[P1-13]**
- Uses internal `id` route param against an endpoint named `[slug]` that also accepts ids. **[P1-13]**

### 19e. `/seller/profile` (`src/app/seller/profile/page.tsx`)

**Current:** Form with Store Name, Bio, “Primary Product Specialties & Categories” pills, support email/phone, logo upload, banner upload, Save. Header shows “Glow Lab Skincare / Verified Artisan Lab / View Live Boutique” in sidebar.

**Problems:**
- **Specialty pills mutate the Bio text with `[Specialty: X]` markers** and remove them via string replacement. Buyers/admin see raw markers when present; natural mention of a specialty can false-positive; the schema has no specialties field. This is data corruption disguised as UI. **[P1-14]**
- **GET failure is ignored:** non-OK leaves blank fields while still editable; saving after a transient error could overwrite existing store data. **[P1-14]**
- Missing store slug/public URL, verification status/verified date, rejection/suspension state; contact email lacks server validation; bio unbounded. No address field. **[P1-14, P2-12]**
- Nested page chrome: seller layout sidebar + this page renders its own sticky “Store Settings” header inside `min-h-screen`, creating double headers/scroll. **[P1-14, P1-02]**
- Image upload control remove button invisible to keyboard/touch (hover-only, no aria-label), no keyboard reorder alternative; drag reorder only. **[P1-05]**

### 19f. `/seller/orders` (`src/app/seller/orders/page.tsx`)

**Current:** Header + status filter, order accordion cards with order number, status/payment pills, date, total, inline status select, expandable detail with items, customer name/phone, address, tracking form, action buttons.

**Problems (critical):**
- **Return/refund controls never appear for normal returns** because the page checks `SellerOrder.status` (seller fulfilment status, still DELIVERED) against `RETURN_REQUESTED`, instead of `order.orderStatus`. Approve/Reject return UI is effectively unreachable; reject/cancel also has no reason input. **[P0-04]**
- **Order history uses live product title/image/price, not snapshots**, and snapshots are not even serialized by `serializeSellerOrder`. Editing a product rewrites the history of past orders. **[P1-16]**
- No pagination/search/sort/filtering beyond one dropdown; unverified seller sees generic “Couldn't load orders” + retry that will always fail instead of “Pending verification”. **[P1-15, P2-03]**
- Payment/status raw uppercase strings, seed-shaped order numbers, US date format; cancelledAt/cancelReason/cashCollectedAt/orderStatus exposed but not displayed. **[P2-03, P1-22]**
- Status dropdown on collapsed card is nested in the accordion header with stopPropagation; no status history/timeline for seller; "Status: No further changes" copy is repetitive. **[P2-03]**
- Good: verified-seller-only API, seller-scoped projection (no buyer email/other sellers), per-seller tracking/cash controls, accordion disclosure semantics mostly work.

### 19g. Seller shell & IA summary

- Role/onboarding guard missing in `seller/layout.tsx`: any signed-in customer can visit `/seller/*` and see store setup/errors. **[P1-11]**
- Sidebar current-page highlight uses exact match; `/seller/products/new` and edit highlight nothing. **[P2-08]**
- “Add Product” as a separate primary nav item inflates nav; the store identity card has a nonfunctional chevron; seller notifications unavailable. **[P2-08, P2-04]**

**Seller recommendations (all pages):** Fix shell responsiveness with a shared app-shell/drawer. Correct the return-status field and add reason/focal workflow. Always use snapshots for order history. Remove fake defaults and implement controlled skincare metadata selects with a way to edit them. Replace the `[Specialty]` bio hack with a real column/table. Add pagination, real verification state, accurate COD-aware revenue definitions, and consistent status/date formatters.

**Affected files:** `src/app/seller/**`, `src/components/seller-sidebar.tsx`, `src/app/api/seller/**`, `src/app/api/products/**`, `src/lib/seller-order.ts`, `prisma/schema.prisma`.

## 20. `/admin` — Admin Console (`src/app/admin/page.tsx`, `admin-sidebar.tsx`, `admin-order-modal.tsx`)

**Current:** Fixed admin sidebar (Admin Modules + Marketplace Storefront links) and a second horizontal tab bar in the main area (Overview, Users, Sellers, Orders, Categories, Audit Log). Server-side role guard with 403 page works. Tabs contain:
- **Overview:** 8 KPI cards, Order Status Breakdown pill row, Recent Orders, Recent Registrations.
- **Users:** searchable table with Impersonate, Make Admin/Demote, Ban/Unban.
- **Sellers:** verification pipeline cards with Impersonate, Verify/Revoke.
- **Orders:** table with search, status filter, Inspect modal.
- **Categories:** Add Category form + category cards.
- **Audit Log:** audit trail table with raw JSON details.

**Problems:**
- **Mobile/tablet unusable** (P0-02); 1024 px table clips. **[P0-02]**
- **Two parallel navigation systems for the same sections**; top tabs call `setTab` without updating `?tab=`, so the sidebar highlight/URL stay stale and refresh/back loses the tab. **[P1-17, P2-08]**
- **Overview is generic dashboard bloat:** 8 equal KPI cards without trends, time ranges, or drill-down; “Net Revenue” note counts paid orders (including cancelled/refunded); “Admins — 1 Security operators” is not a useful metric; “Active Products 21 — 24 total · 3 low stock” and “Pending Refunds 1” have no links. Status breakdown uses raw `RETURN_REQUESTED`; recent orders omit dates; recent registrations include “Deleted user” rows and raw anonymized emails. **[P2-09]**
- **Admin order operations have correctness bugs:**
  - Modal initialises local status/payment/refund/tracking state once from props; after saving a refund, the server may change status/payment to REFUNDED, but local state stays stale and the next “Save Changes” can revert it. **[P1-16]**
  - A PATCH status change mass-writes the order status onto every non-cancelled fulfillment, including invalid fulfilment values `RETURN_REQUESTED/RETURNED/REFUNDED`. **[P1-16]**
  - Modal never shows `fulfillments`, per-seller status/tracking, `returnReason`, `refundAmount`, refund/return timestamps, paidAt, cancellation reason, paymentTxnId, or currency; no input for `refundAmount`. **[P1-16]**
  - Modal accessibility is poor: no `role="dialog"`/`aria-modal`/label, no Escape, no focus trap/restore, X has no aria-label, five labels unassociated, backdrop click discards edits with no warning, feedback not live. **[P1-04, P1-05]**
  - Event ordering differs between entry paths (recent order route asc/all vs list route desc/10). **[P1-16]**
- **Users tab:** `Make Admin` toggles admin↔customer, so promoting/demoting a seller silently strips the seller role while leaving `SellerProfile`; no way to grant/revoke seller role. Ban has no reason/expiry prompt (hardcoded “Suspended by Administrator”); banReason/banExpires fetched but not shown; no confirmation. Impersonation calls Better Auth directly, bypassing the audited `/api/admin/impersonate` route, so audit trail misses UI impersonations. **[P1-17, P2-13]**
- **Sellers tab:** no search/filter/pagination despite API support; `_count.products` includes archived products; logo ignored (letter avatar); no reject/suspend/reason; review status Boolean cannot represent the schema’s PENDING/APPROVED/REJECTED/SUSPENDED semantics. Bio shows raw `[Specialty]` markers. **[P1-17, P1-14]**
- **Categories tab:** API supports image, sortOrder, isActive, PATCH/DELETE, product counts; UI only lists active categories and creates name/description. No edit/deactivate/reorder; soft-deleted categories are invisible and can trap product editing with “Invalid category”; new categories default sortOrder 0. **[P1-17, P2-12]**
- **Orders tab:** requests on every keystroke without debounce/sequencing; non-OK responses collapse to “No orders found” / empty; no pagination; 20 rows only; no bulk actions. **[P1-17]**
- **Audit Log:** raw JSON metadata in monospace, raw IDs, no filters/pagination, fixed limit 50; `isImpersonate` detection checks strings that UI actions never generate because the audited route isn’t used. **[P1-17]**
- **No Products management tab and no Reviews moderation tab** even though admin can mutate products via API and Reviews count is shown. **[P1-17]**
- Toast stack has duplicate-ID bug: `let _id = 0` inside `useToasts` resets each render; stacked toasts collide/remove together; no aria-live. **[P1-03, P1-17]**
- Good: server role guard, desktop table readability at 1440, order detail modal is information-dense, server validates status values, users/sellers actions write audit logs when using API routes.

**Recommended:** Adopt one navigation model (sidebar or tabs, URL-synced) and a responsive shell. Make overview a decision surface (actionable queues, trend context, links). Fix order PATCH semantics and modal state re-sync; show fulfilments/returns/refunds with explicit workflows. Use a shared accessible modal. Complete category/edit/search/pagination and add product/review moderation. Route impersonation through the audited API and show confirmation. Use a real audit format and shared toast/status primitives.

**Affected files:** `src/app/admin/page.tsx`, `src/app/admin/layout.tsx`, `src/components/admin-sidebar.tsx`, `src/components/admin-order-modal.tsx`, `src/app/api/admin/**`, `prisma/schema.prisma`.

## 21. Error and 404 boundaries

- `src/app/error.tsx`, `not-found.tsx`, `global-error.tsx` render minimal centered cards. They are clear and accessible at a basic level (h1, action).
- All three duplicate the same inline shell (`#FAF6F0`, `#EAE2D9`, `#2D5A3D`), which will drift from tokens. `global-error` forces `system-ui`. `not-found` offers Home/Shop but no navbar or search. No `role="alert"` or focus move on error. **[P3-01, P1-01]**
- Product detail’s loading/not-found early returns bypass StoreNavbar, unlike `shops/[slug]` which keeps chrome. **[P1-08]**

**Recommended:** One shared error layout built on tokens with optional header; add focus/announcement semantics; keep product-detail chrome during loading/not-found.

---

# C. Component Consistency Report

| Component / pattern | Current state | Inconsistency / duplication | Recommendation |
|---|---|---|---|
| **Colour & tokens** | Four layers: `design-tokens.ts` (unused, `#2D5A3D`), shadcn oklch in `globals.css:52-85`, `--lucent-*` warm vars unused by JSX, 34 local `C` objects (≥4 palettes) | Warm cream pages vs cool grey pages; 1,140 raw hex literals; primary green varies `#2D5A3D` vs `#435B49` vs `#4a6741` | One token source mapped in `@theme inline`; remove local `C`; tokens for semantic surfaces/status/text |
| **Typography** | Cormorant + Plus Jakarta loaded; `--font-geist-mono` undefined | Serif/sans h1 switches by page; 9–11px text used for labels; missing mono fallback; undefined utility classes (`border-borderLight`, `text-secondary`, `scrollbar-none`) | Define type roles (display/h1/h2/body/label/caption/mono); never use 9–10px for content; add real mono stack |
| **Buttons** | `ui/button.tsx` with variants, but many call sites override inline gradients/hex; `.btn-premium` etc duplicated in CSS; 30 `<Link><Button>` nests | Inconsistent sizes (28–52px), radii (`rounded-xl/full/2xl`), gradients, nesting creates duplicate controls/accessibility noise | Single Button with 4 variants, 3 sizes (min 44px on touch), support `asChild`/render link properly; remove duplicated CSS |
| **Cards** | `ui/card.tsx` bakes `hover:-translate-y-0.5` and transition into every card; call sites add `glass-card hover-lift rounded-2xl` | Static info cards lift on hover; triple hover transforms (`-0.5px`, `-2px`, `-4px`); conflicting radii | Elevation/hover opt-in; one radius scale; no animation on non-interactive cards |
| **Inputs/selects** | 3 radii, multiple backgrounds/glows; `.input-focus-glow:focus` removes outline; `.input-premium` unused | Native selects on some pages, pill selects on others; labels unassociated; errors inconsistent | Shared Field/Input/Select with label, hint, error, id link and visible focus; keep outline |
| **Badges/status** | `ui/badge.tsx` used once; all others hand-rolled; 5 status colour maps | `SHIPPED` blue (admin), green (seller), purple (buyer); `PENDING` amber buyer, lavender seller; `OUT_OF_STOCK` lavender on dashboard/products, red in table; raw enums in some surfaces | Shared `StatusBadge` + one semantic status map (label, tone, description) used by all roles |
| **Modals/drawers** | 6 bespoke implementations (`UserProfileModal` complete; admin order, account delete, chat lightbox, routine confirm, map expand) | Different backdrops/radii, only one traps focus; only some Escape; no shared scroll lock | Adopt `UserProfileModal` behavior as shared Modal/Drawer (or existing `@base-ui/react` primitives already installed) |
| **Toasts/feedback** | Admin custom stack (no aria-live, duplicate ID bug); routine stack (`aria-live`, good); inline banners elsewhere | Different positions/colours; no global toast; cart add/remove feedback weak | One Toast provider based on routine pattern; all async success/error messages live |
| **Loading** | 6 spinner styles/sizes/colors; `.skeleton` CSS unused; only routine uses skeletons (`rt-skeleton`) | Frequent full-page spinners; product-detail loading loses navbar; success Suspense null | Shared Spinner + Skeleton; page-level skeletons; stable chrome |
| **Empty/error states** | Hand-rolled per page with different icons/padding/radii | Product detail conflates error/404; shops collapses errors to empty; notifications shows error + empty; admin collapses errors to empty | Shared EmptyState/ErrorState + coverage matrix |
| **Product card** | One component used on shop, shops, shops/[slug], dashboard, wishlist | Overstuffed; 1-line title; wishlist state local/not seeded; nested button/stars inside Link; 32px heart; price wrap; raw tags; no stock/quick add | Rebuild as one canonical card with slots, independent action layer, consistent wishlist data and 2-line title |
| **Navigation** | StoreNavbar, seller sidebar, admin sidebar, admin tabs, account shortcuts, profile dropdown | Three brand marks (raster logo box, Leaf gradient, different sizing); different active styles/no `aria-current`; duplicate/conflicting labels; fixed shells | Shared TopBar/Sidebar patterns, one brand mark, one nav naming scheme, mobile drawer behavior |
| **Breadcrumbs/pagination** | Breadcrumbs inline 3×; pagination only in admin tabs | One breadcrumb lacks nav semantics; no pagination in buyer/admin lists that need it; admin prev/next unstyled a11y | Breadcrumb + Pagination components; use server pagination in lists |
| **Icons** | lucide-react throughout | Mixed `size={n}` (306) and `w-n h-n` (172); 13–17px nav/action icons; icon-only buttons unnamed; star rating disabled buttons | Icon size scale, icon button wrapper with required aria-label and 44px hit area |
| **Skeletons/Tables** | Tables only seller/admin; no responsive strategy | Tables clip on mobile/tablet; no scroll container/card fallback; below 1024 unusable | Responsive table wrapper or mobile card rows |
| **Map** | Custom Leaflet wrapper | Marker/colors inline hex; buttons title-only; expanded map not dialog; auto geolocation; motion not reduced | Tokenized map controls, labelled buttons, dialog semantics, explicit locate action |

### Duplicate accessible controls caused by nested interactions

The codebase has ~30 `<Link><Button>` nests (e.g. cart, account, shop cards, shops “Explore Laboratory Store”, dashboard CTAs, checkout success, admin/account buttons). In real snapshots this appears as two controls with the same name (e.g. “Request a new link” link + button; “Explore Laboratory Store” link + button; “Details” link + button). `<button>` inside `<a>` is invalid HTML and causes double focus targets, double navigation risk and ambiguous activation for assistive tech. ProductCard additionally nests a wishlist `<button>` and five disabled star `<button>`s inside its `<Link>`.

**Fix pattern:** make card containers non-interactive wrappers with one stretched title/image link plus independent action buttons; make Button render an `<a>`/Next `Link` when `href` is passed.

---

# D. Database-to-UI Mapping Report

## 1. Model-to-surface mapping

| Entity | Stored in schema | Exposed by API | Actually displayed | Missing / confusing / wasted |
|---|---|---|---|---|
| **Product** | title, slug, description, price, discountPrice, stock, status, publishedAt, deletedAt, skinType, skinConcerns, ingredients, usageInstructions, categoryId, sellerId | Public list/detail expose most scalars + images, category, seller, ratings/reviews | Title, desc, price/discount, skinType, 2 concerns, ingredients raw text, usage, seller name/logo?, category only seller table/admin | **Never shown to buyers:** stock, status/availability, category, seller bio on PDP, published date, real variants/SKU (not modelled). `skinType`/`skinConcerns` stored as raw comma strings; “all”/long phrases shown verbatim. Details hide unverified sellers but detail API does not. |
| **ProductImage** | url, isPrimary, sortOrder, altText | Full image rows returned everywhere | First/primary image on cards; gallery uses all images; seller orders/admin use `[0]` | `altText` never written or used; no reorder UI; PUT deletes/recreates all images (wipes alt/order); edit can submit zero images and delete all; **seed assets reused across different products** (16 products share 8 sets). |
| **Category** | name, slug, description, image, sortOrder, isActive | GET active only + product count; admin POST/PATCH/DELETE | Name/slug/description in admin; select name/ID in product forms; filter pills in shop | `image`, `sortOrder`, `isActive`, `_count` not shown/editable; inactive categories invisible and trap product editing; GET seeds defaults as a side effect; no hierarchy. |
| **SellerProfile** | storeName, storeSlug, bio, logo, banner, contactEmail, phone, isVerified, verifiedAt | Seller GET full; public shops full row incl. userId/contactEmail/timestamps; admin full | Storefront banner/logo/name/bio/phone; admin name/bio/status/count; seller sidebar | No **address** (UI displays a dead `address` field); no **specialties** (hacked into bio); Boolean cannot express PENDING/APPROVED/REJECTED/SUSPENDED; storeSlug never updates on rename; `_count` differs (archived included in admin); seller profile UI hides slug/verifiedAt; public API over-exposes contactEmail/userId. |
| **User** | name, email, emailVerified, image, role, banned/banReason/banExpires, phone, phoneVerified, skinType, skinConcerns, onboarding flags, delivery fields | Profile route returns name/email/role/phone/skin fields/flags/image/createdAt; admin users returns counts/ban/seller profile | Account profile fields; dashboard skin profile; navbar avatar; admin name/email/role/ban/store/order count | `image` editable only via API; `phoneVerified` unused; `skinConcerns` free text; `deliveryCity/State/Postal` drift from order; `createdAt`, verification, ban reason/expiry, reviews count not shown in admin; role count vs seller profile count mismatch. |
| **Address** | label, fullName, phone, address, addressLine, city, state, district, province, country, postalCode, lat/lng, isDefault | Address APIs read/write label/fullName/phone/address/city/state/postal/lat/lng/isDefault | Account cards + checkout saved addresses; checkout flattens address+city+state+country to order string | `addressLine`, `district`, `province`, `country` never written/displayed (duplicate location concepts); checkout-created addresses are **not saved**; account phone validation differs from checkout; only one address can be default when chosen. |
| **Cart / CartItem** | Cart user unique; item productId, quantity | Cart API computes effective price, inStock, totals; product images/seller | Cart lines, unit price/strike, qty stepper, line total, subtotal, hardcoded Free shipping | No variant/snapshot; max quantity 20 but PDP stepper unbounded; `inStock=false` message says “Low stock” even for archived/0; fallback image broken; checkout doesn't block invalid lines up-front; item count semantics differ. |
| **Wishlist** | userId, productId, createdAt | Paginated default 20; includes product/ratings; no availability filter | Wishlist grid, hearts on cards | First 20 only; hearts not seeded consistently; stale card after un-heart; unavailable products remain; no price/stock alerts or notes. |
| **RecentlyViewed** | userId, productId, viewedAt (unique) | **No API route** | **Nothing** | Completely dead model — no writer/reader; product views only create ActivityEvent VIEW. Remove or implement “Recently viewed” on home/PDP/dashboard. |
| **Order** | orderNumber, customerId, status, subtotal, shippingFee, discount, totalAmount, currency, shippingAddress, lat/lng, contactPhone, notes, paymentProvider/status/ref/txn/paidAt, tracking, lifecycle timestamps, cancel/return/refund fields | Buyer list full-ish + fulfillments; detail server-projected; seller projection; admin full order | Number, date, status, items, totals, address, phone, payment, tracking, timeline, refund reason, seller actions, admin controls | `shippingFee`/`discount`/`currency` always default/unused (UI says “Free”); `paymentRef`/`paymentTxnId` never populated; `returnReason`/`refundAmount`/timestamps hidden in admin; refund side effects desync modal; flattened address vs Address model; test-shaped order numbers in seed; statuses free-form strings. |
| **OrderItem** | titleSnapshot, priceSnapshot, imageSnapshot, sellerIdSnapshot, quantity, price, stockReserved | Exposed differently per route; seller serializer omits snapshots | Views mostly display live `product.title`/`images[0]`/`item.price` | **Snapshots largely ignored** across buyer/seller/admin — editing/deleting a product mutates order history visually. No variant/attribute snapshot. `stockReserved` not shown. |
| **OrderFulfillment** | per-seller status, tracking, shipped/delivered/cancelled/cash fields | Buyer includes; seller projection exposes several; admin full | Seller card status/select/tracking/cash button; **admin shows nothing**; buyer list shows nothing | Admin cannot see per-seller fulfilment/cash collection; admin PATCH mass-updates invalid statuses; seller return check uses wrong status field; shippedAt/deliveredAt/cancelReason/cashCollectedBy not displayed. |
| **OrderEvent** | event, note, actorId/actorRole, metadata, createdAt | Buyer detail admin/owner; admin modal events | Admin timeline `note || event` + time; buyer has no event timeline | Event type hidden when note exists; actor/role/metadata not displayed; metadata always null on writes; ordering differs by entry path; `actorId` has no FK. |
| **Review** | productId, userId, orderItemId, rating, comment, isVerified, timestamps | Public list ratings; detail full reviews incl. userId/orderItemId/user image; eligibility route | Reviewer initial/name, stars, comment only | `isVerified` never shown; dates omitted; eligibility endpoint unused, so non-buyers see the form; author image not shown; no report/moderation/reply; alternate `/api/reviews` exposes full rows unauthenticated. |
| **Notification** | userId, type, title, body, orderId, data, readAt, dedupeKey, createdAt | Paginated; UI fixed limit 50 | Title/body/date/icon/unread dot/View; row navigates | Type list drifts from schema comment; link derived from ad-hoc `data.sellerId`; PATCH mark-read can be aborted by navigation; sellers have no inbox; no pagination. |
| **Routine / RoutineStep / RoutineCompletion** | name, description, skinType, concerns snapshot; step timeOfDay, order, notes, title/image/price snapshots; completion day | GET includes archived, steps with live product + snapshots, 30-day completions | Rich routine UI: name, chips, live step title/image/price, stock, notes, progress | `description` never rendered/edited; timestamps not shown; picker limited to 24 products; completion accepts arbitrary day; live product data preferred over snapshots. |
| **ActivityEvent** | userId, type, productId, query, metadata, weight | No UI | Nothing | Only recommendation seed list reads `productId`; `weight`/`query`/`metadata` ignored; web SEARCH never sends server search; `REVIEW` never recorded; recommendations API unused. |

## 2. Information stored but not surfaced (high-value quick wins)

These are genuinely useful to users and already exist:

1. **Product stock / availability** — PDP should show “In stock”, “Only N left”, or “Out of stock”, and disable/cap Add to Cart.
2. **Review date + verified-purchase badge** — already stored, directly supports trust.
3. **Per-review author image** — returned by API, unused.
4. **Order snapshots** — enough data exists to make order history immutable; UI just ignores it.
5. **Order fulfilment/tracking per seller** — buyer and admin surfaces hide it.
6. **Return/refund timestamps and reason/amount** — mostly stored; admin/buyer views omit them.
7. **Real store rating state** — show “No reviews yet” rather than 5.0.
8. **Product category + seller bio/logo** on PDP — helps context and cross-navigation.
9. **Seller verification date/slug** — useful in seller settings and admin verification.
10. **Review eligibility** — avoids wasted form submission.
11. **Routine description** — stored but never shown.
12. **Real counts** for dashboard/buyer tiles (addresses, routines, wishlist, active orders) instead of “Saved”/“AI Active”.

## 3. Data model gaps (schema cannot currently support the UI)

- **No product variants model** (size/volume/shade, per-variant SKU, price, stock, image). Skincare products commonly vary by 30 ml / 50 ml / 100 ml; today there is one price/stock per product and no variant selector.
- **No Brand model** — seller store acts as brand, which works for a marketplace but conflates “brand” and “seller”; no brand filter, brand page, or brand display distinct from apothecary.
- **No structured product attributes/claims** — skin type/concerns are comma-separated strings (the schema comment even references a non-existent `ProductSkinType` join model); ingredients are one free-text field, making “key actives vs full INCI” and filtering impossible.
- **No normalized skin profile** — `User.skinConcerns` is “comma-separated legacy; prefer SkinProfile”, but no `SkinProfile` model exists.
- **No seller specialties / address / status enum** — UI fakes specialties into bio, reads a non-existent address, and collapses PENDING/APPROVED/REJECTED/SUSPENDED into a Boolean.
- **No structured order address snapshot** and no link to `Address`; no per-item variant/SKU snapshot.
- **No return/refund workflow model** (requests, decisions, reasons, amounts, actor, timestamps) beyond flat string columns; admin/seller UI cannot represent it cleanly.
- **No curated collections / merchandising / promotions model** (discountPrice exists per product; no coupons, campaigns, bundles, or homepage merchandising data).
- **All statuses are free-form strings** (order, payment, refund, fulfillment, product, role), which is why client/server drift can happen without a type error.

## 4. Dead or underused data paths

- `RecentlyViewed` has no writer/reader; `/api/recommendations` has no caller; `ActivityEvent.weight`, `query`, `metadata` are ignored; web SEARCH events are never created because the shop never calls the server search.
- `Order.shippingFee`, `discount`, `currency`, `paymentRef`, `paymentTxnId` are never populated; UI hardcodes “Free Delivery/Shipping”.
- `ProductImage.altText` never set; `Product.publishedAt`/`updatedAt` unused by buyer UI.
- `SellerProfile.verifiedAt`, `storeSlug` not shown in seller settings; `ContactEmail` exposed publicly but not validated.
- `Address.addressLine`, `district`, `province`, `country` unused; `User.phoneVerified` unused.
- `Routine.description`, timestamps unused; `Review.isVerified`/dates unused.
- Admin `products.categories` stats, refund filter, user filters, seller filters/search, category image/sort/active APIs exist but unused by UI.
- `api/orders` page response `total/totalPages` ignored by buyer/seller/wishlist/admin lists.

---

# E. Responsive Design Report

## Measured results (rendered, 2026-12-15)

| Surface / viewport | Result | Evidence |
|---|---|---|
| **Storefront header ≤768 px** | **Broken** | 390 px viewport (signed in): `scrollWidth 485`; signed out: `scrollWidth 541`. Header action cluster ends at x=485/541; mobile menu button sits entirely off-screen (x≈449–485 signed in, 505–541 signed out). At 768 px: `scrollWidth 946` vs `clientWidth 763` on `/shop`, `/shop/orders`, `/shop/routine` — desktop nav shows at `md` and overflows before it fits. Some page wrappers clip horizontally (`overflow-x-hidden`), hiding the overflow rather than fixing it. |
| **Shop filters at 390 px** | Crowded/clipped | Filter card occupies >330 px vertical before catalog; search placeholder truncates; category pill row clips without visible scroll cue. At 1440 px the last category pill is still clipped at the container edge. |
| **Product card on mobile** | Truncated/broken price layout | At 390 px: titles one-line ellipsis; `NPR` wraps above amount; strike-through price fragments; line total competes for width. |
| **Cart on mobile (390 px)** | Truncated | “Hydra-Gel …”, “Ceramide R…” titles; price cluster wraps; controls ~34–36 px; header still overflows/clips. |
| **Checkout (390 px)** | Long but vertically usable; header clipped | Saved address cards huge vertical blocks; map card starts below fold; summary only at bottom; search field placeholder clipped; header menu hidden. |
| **Account (390 px)** | Usable, cramped top | Eyebrow collides with back link; shortcut pills wrap into 2 rows; no h1; inputs full-width (good); save button 36 px. |
| **Routine (390 px)** | Readable; header clipped | Empty state card is very tall; primary “Create empty routine” link near bottom of card; gradient card style heavy relative to page. |
| **Chat (390 px)** | Risk | Uses `h-screen` (100vh) with sticky navbar; side drawer is off-canvas but still in tab order; composer at viewport bottom can be affected by mobile browser chrome. **Real device keyboard behavior unverified.** |
| **Seller shell at 390 px** | **Unusable** | Fixed sidebar 256 px; `main` width 134 px; product table 786 px wide clipped at x=390; “Add New Product” cut off; no drawer/collapse. |
| **Seller shell at 768 / 1024 px** | **Broken / clipped** | Main 512/768 px; product table 786 px → right edge 1075 px; columns clipped with no horizontal scroll wrapper. |
| **Admin shell at 390 px** | **Unusable** | Sidebar 256 px; `main` width 134 px; header actions stack vertically; top tabs overflow to x≈561+; table much wider than viewport. |
| **Admin shell at 768 px** | Broken | Top tabs extend to x≈883 (client 763); table 770 px extends to 1083; search/status filter group overflows to 835. |
| **Admin at 1024 px** | Clipped | Main 763 px, order table 770 px extends beyond content; right edge clipped. |
| **Admin/seller at 1440 px** | Dense but readable | Tables fit; status colours/typography inconsistencies remain; admin overview uses 8 KPI cards. |
| **Auth pages at small heights** | Overflow risk | Fixed `min-h-[600px]/[640px]` split card can exceed landscape phone heights; not measured live on mobile. |
| **Touch targets (measured)** | Many <44 px | Navbar icon links 36 px; profile trigger ≈38 px; wishlist heart 32 px; category/status pills 28–34 px; quantity steppers 34–36 px; star rating 13–18 px; account save 36 px; admin close 32 px; map controls ~title-only. |
| **Tables** | No mobile strategy | Seller products/orders and admin tables rely on fixed-width tables inside overflow-clipped containers; no horizontal scroll wrappers or card equivalents. |

## Breakpoint-specific guidance

- **320–375 px (small mobile):** After fixing header, audit first paint of `/shop` (filters should collapse into a sheet/accordion), ProductDetail (gallery height, trust line, review form), Cart (line layout), Orders list (meta row wrap), Routine (option cards). Ensure minimum 44×44 px touch targets and no horizontal overflow anywhere (`document.scrollWidth === clientWidth` is a test gate).
- **390–430 px (standard mobile):** Store navbar must show brand, cart/bag, and menu toggle; secondary actions (search, notifications, profile) belong inside the drawer. Seller/admin need drawer navigation and stacked content.
- **768 px (tablet):** Do not enable desktop nav until it fits (currently `md` at 768). Either raise the desktop-nav breakpoint to `lg` or compress the brand width/nav labels. Tables need card rows or scroll containers.
- **1024–1280 px (laptop):** Admin/seller layouts still clip tables at 1024; adjust sidebar width or wrap tables in `overflow-x-auto` with min-width. Checkout grid becomes 3×2 at 1024 (address/city/province etc.); verify label/wrap.
- **1440 px+ (desktop):** Layout is stable, but anchor containers to one max-width (currently mixtures of `max-w-5xl`, `max-w-6xl`, `max-w-7xl`, `max-w-3xl` across shop/orders/account/notifications/routine). Shop filter category row clips even here. Home hero uses only half the container.
- **Mobile keyboard:** Inputs are mostly full-width and simple; the biggest risks are checkout map/search at the top of a long form, account modal, and chat composer inside `100vh`. Use `dvh`, scroll-margin on focused fields, avoid pinning the active input under sticky headers; **verify on real iOS Safari/Android Chrome** after fixes.

---

# F. User Journey Report

## 1. First-time visitor → discovery

**Journey:** Home → Shop or Apothecaries → filter/search → product card → product detail.

**Friction:**
- Home is informational and text-heavy; no real product imagery or featured products, and its footer/legal links are dead. “Get started free” routes to sign-up even when signed in.
- On mobile, the primary nav menu is off-screen; new users cannot reliably reach Apothecaries/Routine/AI Consult.
- Shop search promises ingredients it does not search; filters only operate on first 24 items; category pills clip; product names truncate; prices wrap awkwardly.
- Apothecaries appears to offer four certified labs, but one is unverified and its products are hidden from `/shop` yet visible here and via direct product URLs; checkout rejects them later. This is a trust-breaking loop.
- Product imagery is reused across competing products and displays third-party branding, weakening confidence in what is being bought.
- Product detail is visually clear, but stock, variants, delivery and return information are absent, and the review form invites non-buyers to write reviews that will fail.

**Good:** Clear brand tone, coherent product detail column, visible savings, strong empty/error states on shop/wishlist/orders.

## 2. Add to bag → checkout → confirmation

**Journey:** Product detail → Add to Cart → Bag → Checkout → Place Order (COD) → (currently) Orders list.

**Friction:**
- Add-to-cart feedback is brief and has no path to bag/checkout.
- Quantity can exceed stock/API limit before failing; no stock cap hint.
- Cart summary is visually detached from its content; mobile line items truncate; minus-at-one silently deletes with no undo; controls are tiny/unnamed.
- Shipping is stated “Free” without a shipping policy/fee model; Terms of Service is not a link.
- Saved addresses are cards, not radio controls; new address form always visible; phone validation only at submit; form labels unassociated; map asks for location permission on load and requires pin placement.
- On success, users go to the flat Orders list, not the success page; no confirmation summary/interstitial. The success page exists but is unreachable and searches only the first 20 orders.
- New checkout addresses are not saved; Address schema has unused location fields; `User` delivery fields can drift from the order.

**Good:** Idempotency key, server-derived totals, 401 redirect with callback, address book prefill, Leaflet lazy-loading, explicit COD-only messaging.

## 3. Returning buyer: orders, tracking, returns, reviews

**Journey:** Profile menu → Orders & Tracking → (should open order detail) → track/cancel/return/refund; dashboard → Recent Orders → Details (only route to detail).

**Friction:**
- Orders list has **no link to order details**; a returning buyer cannot open tracking/return actions from the orders page. Cards show raw payment enums and mislabel returns as “Pending”.
- Order detail has good ownership/SSR mechanics, but post-delivery states lack a proper timeline; return/refund dates and amounts are incomplete; the same dates render in different formats across roles; dismiss copy is generic (“Keep order” for all actions).
- Account has no h1; address/profile failures silently show empty data; delete/default address actions have no errors/loading; account delete dialog lacks Escape/focus trap.
- Wishlist stale cards after un-hearting; hearts wrong on dashboard/shop detail; no pagination.
- Notifications empty state contradicts itself; mark-read races navigation; sellers cannot find their notifications.
- Product reviews are not gated by eligibility and verified-purchase status is never shown.

**Good:** Order detail server scoping, shared cancel/return helpers, dashboard partial-failure banner, account deletion retention explanation, wishlist busy/error states.

## 4. Personalisation & routine builder

**Journey:** Onboarding → dashboard recommendations → routine builder → add all to bag → check off daily.

**Friction:**
- Onboarding saves human labels (“Acne & Breakouts”) that don’t match product tags (“acne”), so routine/Dashboard matching misses them; `unknown` skin type can create a dashboard CTA redirect loop.
- Onboarding options lack radio/checkbox semantics and step announcements; not visually verified for a fresh user.
- Dashboard shows fake “AI Active”/“Saved” values and a naive client recommendation scorer; `/api/recommendations` is unused.
- Routine builder is the strongest UX surface, but its catalog picker is capped at the first 24 products; add-all is sequential with partial-failure gaps; rename/notes rely on blur; tabs/menu keyboard semantics incomplete.
- Chat has robust streaming but serious keyboard issues (non-focusable history rows, focusable hidden drawer, hover-only copy/delete, image-only click targets).

**Good:** Routine builder’s a11y/feedback/optimistic patterns; chat streaming error handling; onboarding save/skip error handling.

## 5. Seller journey

**Journey:** Seller sign-in → dashboard → products → add/edit product → orders/returns → store settings.

**Friction:**
- New seller choosing “Seller” at sign-up is actually created as a customer and sent to a seller setup page; a signed-in customer can also enter `/seller/*` and see setup/errors. The seller shell has no role/profile guard.
- On mobile/tablet the seller hub is unusable (fixed sidebar, clipped content/tables).
- Dashboard KPIs are misleading (hardcoded Store Status, draft-inclusive active count, unpaid COD revenue, 30-day “this month”).
- Product creation silently prefills fake skin metadata and first category; edit cannot change skincare fields; editing with zero images can wipe images; discount `< price` not checked client-side; seller table shows price/discount inverted; no pagination; View in Shop leads to 404 for drafts/out-of-stock.
- Store settings fake specialties by editing the public bio with `[Specialty:]`; GET failures are silent and could overwrite data; slug/verification hidden.
- Seller orders return controls are unreachable due to wrong status field; live product data rewrites order history; no pagination/search; unverified-403 shown as generic load error.
- Seller has no notification entry point despite seller notifications being generated.

**Good:** Seller-scoped order projection, verified-seller gating on API, seller order tracking/cash controls, loading/error/empty states, clear desktop table layout.

## 6. Admin journey

**Journey:** Admin sign-in → overview → verify sellers → manage orders/refunds → users/categories/audit.

**Friction:**
- Mobile/tablet unusable; two nav systems (sidebar + tabs) that don’t sync URL/active state.
- Overview is a wall of stats without decisions/links; raw statuses and deleted-user noise; paid-order definition ambiguous.
- Order modal has stale state after refund, hides per-seller fulfillment/returns/refunds, mass-writes invalid statuses, is not an accessible dialog, closes on backdrop click discarding edits.
- Users: Make Admin can strip seller role; ban has no reason/expiry UI; impersonation bypasses audit log; no confirmations.
- Sellers: no search/filter/pagination; archived products inflated in count; no reject/suspend/reason.
- Categories: no edit/deactivate/reorder/image; inactive categories invisible and block product edits.
- Audit: raw JSON, no filters/pagination, missing UI impersonations.
- No product/review moderation surfaces.

**Good:** Server role guard, clear desktop table alignment, order detail contains rich customer/address/payment data, server-side validation for statuses, audit writes for API-run admin mutations.

---

# G. Design System Recommendations

## Direction

Preserve the current **“warm botanical editorial”** identity: Cormorant Garamond for restrained editorial headings, Plus Jakarta Sans for UI, warm off-white surfaces, muted sage primary, lavender as a very small accent, soft beige borders. Remove the generic dashboard/gradient/glass excess and the cool-grey parallel palette. Do **not** introduce a new design system product; formalize what is already recognizable.

## 1. One token layer (required foundation)

- Choose the **warm** palette already in `src/app/globals.css:102-144` as the source of truth. Expose it via `@theme inline` as utilities (`bg-surface`, `text-primary`, `border-subtle`, `text-muted`, etc.) and delete/rewrite `src/lib/design-tokens.ts` so it cannot claim to be a second source of truth.
- Suggested semantic tokens:
  - Surfaces: `--background #FAF6F0`, `--surface #FFFFFF`, `--surface-muted #F5EFEB`.
  - Text: `--text #2A2A28`, `--text-secondary #5C5C58`, `--text-muted #6B6B63` (replace `#9C9C96`/`#9CA3AF` for text).
  - Primary: `--primary #435B49`, hover `#2B3B2F`, subtle tint `rgba(67,91,73,.06)`.
  - Accent: `--accent #9A94C5` (decorative only), `--accent-text #6C6698` for any small text.
  - Borders: `--border #EAE2D9`, `--border-light #F4EFE7`.
  - Status: one semantic set for success/warning/danger/info with accessible text pairs; do not reuse the accent for pending in one role and warning in another.
- Search-replace the 34 local `C` objects and raw hex; ban new inline hex in page components except dynamic third-party map tiles. Remove dead/duplicate CSS tokens (`--lucent-*` or shadcn aliases, not both).

## 2. Typography scale

| Role | Font | Size / line-height | Weight |
|---|---|---|---|
| Display | Cormorant Garamond | 44–64 / 1.05 | 600 |
| Page H1 (editorial pages) | Cormorant Garamond | 32–44 / 1.1 | 600 |
| App H1 (task pages) | Plus Jakarta Sans | 24–30 / 1.2 | 600–700 |
| H2 | Cormorant or Sans by context, one rule per page family | 22–28 / 1.2 | 600 |
| H3/card title | Plus Jakarta Sans | 16–18 / 1.3 | 600 |
| Body | Plus Jakarta Sans | 14–16 / 1.55 | 400 |
| Label | Plus Jakarta Sans | 12–13 / 1.4 | 500–600 |
| Caption/meta | Plus Jakarta Sans | 12–13 / 1.4 | 400–500 |
| Price | Plus Jakarta Sans tabular-nums | 16–24 / 1.1 | 600–700 |

Rules: never use 9–10 px for content (eyebrows minimum 11 px with tracking and sufficient contrast); remove `--font-mono: var(--font-geist-mono)` fallback to browser monospace — define a real stack or load a mono face; fix undefined `border-borderLight`/`text-secondary`/`scrollbar-none` and dead `animate-float-*` classes; pick one heading family per page family and document it.

## 3. Spacing, radius, elevation, motion

- 4 px base scale: 4/8/12/16/20/24/32/48/64/96. Page gutters 16 mobile / 24 tablet / 32 desktop; one content width (e.g. `max-w-[1200px]`) for buyer pages, full-width sidebar shells for seller/admin.
- Radius: cards 16 px, inputs/buttons 12 px, pills `9999px`, modals 20–24 px. Stop mixing `rounded-2xl`, `rounded-3xl`, `rounded-[28px]`, `rounded-xl` arbitrarily.
- Elevation: 2 levels only (`shadow-xs` subtle border/surface, `shadow-md` overlays). Remove drop shadows on static panels; cards do not lift unless clickable.
- Motion: 150 ms micro, 200 ms standard, 300 ms overlay. Respect `prefers-reduced-motion` for Framer Motion (`useReducedMotion`/`MotionConfig`) and Leaflet `flyTo`, not just CSS. Remove decorative particle/orb/float animations that add no wayfinding value.

## 4. Component inventory to standardize

| Primitive | Required states / rules |
|---|---|
| Button / IconButton / LinkButton | primary, secondary/outline, ghost, destructive; 3 sizes (min 44px touch); loading; disabled; icon + label; never nest inside Link |
| Field + Input/Textarea/Select/Checkbox/Radio | label always associated; hint + error with `aria-describedby`; 44px min height; visible `:focus-visible` outline; consistent radius/border |
| Badge / StatusBadge | neutral, success, warning, danger, info; one order/payment/refund status map shared by buyer/seller/admin |
| ProductCard | image (fixed aspect), wishlist (independent button), 2-line title, seller, rating, single-line price, stock/quick-add optional; no 5 disabled star buttons |
| Dialog / Drawer | shared, role/aria-modal/labelledby, Escape, focus trap + restore, backdrop rules, scroll lock; mobile bottom-sheet/drawer variant |
| Tabs / Dropdown / Select | keyboard arrows, roving tabindex, `aria-controls`/`aria-expanded`, click-outside + Escape |
| Toast / Banner | single provider; `role=status`/`alert`; success/error/info; auto-dismiss with pause; visible to screen readers |
| EmptyState / ErrorState / Skeleton | one layout each; page preserves navigation chrome; consistent icon size/padding/retry CTA |
| Breadcrumb / Pagination | semantic `<nav aria-label>`; current page `aria-current`; pagination used wherever lists are paginated |
| Image | `next/image` or responsive `srcset` + dimensions; alt text required; real fallback asset; aspect-ratio boxes to prevent CLS |
| Table | desktop table + mobile card-row or scroll wrapper; aligned numeric cells, consistent date/currency formatters |

## 5. Governance rules for future work

1. No new `const C = {…}`, inline hex or arbitrary color classes in page files; all colors via semantic tokens.
2. No new bespoke modal/toast/spinner/empty state; use the shared components.
3. Any status rendered in UI must come from a shared map with a human label and semantic tone.
4. Any list API must expose pagination and its page must either paginate or explicitly justify a bounded small list.
5. Every interactive element has visible focus, >=44px touch target on mobile, accessible name if icon-only, and disabled/loading state.
6. No page ships without checking 320, 390, 768, 1024, 1440 widths and keyboard-only flow.
7. Never render test/seed fixtures or fabricated metrics in customer-facing UI.

## 6. Competitive benchmarking (patterns to adopt, not copy)

| Reference pattern | How it works | Lucent gap | Opportunity |
|---|---|---|---|
| **Zara / H&M editorial commerce** | Full-bleed imagery, minimal chrome, disciplined type; product grid lets imagery lead | Home has no product imagery; cards overstuff badges/text; palette splits | Make imagery the hero; simplify ProductCard to image/title/price/brand/one badge; use editorial whitespace deliberately |
| **ASOS / Myntra filtering** | Filter/sort in URL/server; filter drawer on mobile; active filter chips; result count; pagination/infinite load | Client-only 24-item filter; heavy filter card; no active filters; no URL state | Server-driven filter sidebar/sheet, chips for active filters, result count, pagination; keep single search bar visible |
| **Nike / ASOS product detail** | Large gallery, dominant title/price, variant swatches, stock urgency, delivery/returns, sticky mobile add-to-bag, reviews with verified badges and distribution | No variants/stock, review form ungated, no delivery/returns, no sticky mobile CTA, raw INCI | Sticky mobile add-to-cart, stock/variant controls, delivery/returns block, review summary with verified badge/dates |
| **Apple / premium interaction** | Restraint: few surfaces, precise spacing, motion only for feedback, clear hover/press/focus | Glassmorphism blobs, gradients, floating shadows, mixed hover transforms | Strip decorative effects; one surface hierarchy; use motion for state transitions/feedback only |
| **Myntra / ASOS bag & checkout** | Compact line items with images/price/variant, free delivery progress/policy, clear CTA, compact mobile summary, immediate confirmation page | Free hardcoded, no variant info, truncated mobile lines, no success page, heavy map upfront | Compact bag rows, real delivery policy, collapsible mobile summary, visible success screen with order number/items/next steps |
| **ASOS/Apple account & orders** | Order cards are clearly tappable, status timeline, tracking, straightforward return flow, consistent date/status language | Orders list has no detail links, raw enums, wrong status labels; returns unreachable | Make order cards true links, one status map, complete return/refund timeline, consistent formatting |

---

# H. Prioritized Issue Tracker

Complexity: **S** ≈ <0.5 day, **M** ≈ 1–3 days, **L** ≈ 3+ days (one engineer, including verification). Severity: P0 critical, P1 major, P2 noticeable, P3 polish.

## P0 — Critical usability or functional issues

### P0-01 — Storefront mobile header overflows and hides primary navigation
- **Category:** Responsive / Navigation
- **Severity:** P0
- **Page/component:** Storefront global (`StoreNavbar`)
- **Description:** At 320–768 px, the desktop action cluster does not fit. At 390 px the document is 485 px (signed in) or 541 px (signed out) wide; the menu toggle is positioned off-screen beyond the viewport. At 768 px the nav appears at `md` and the page is 946 px wide. Mobile users cannot reach Shop/Apothecaries/AI Consult/Routine Builder or reliably see Sign In/profile.
- **Evidence:** Rendered measurements 2026-12-15: 390 px viewport → `scrollWidth 485` signed in, `541` signed out; mobile toggle right edge 485/541; 768 px `/shop` → `scrollWidth 946` vs `clientWidth 763`. Screenshot shows header cut at 390 px. Code: `store-navbar.tsx:233-345, 574-601` (`shrink-0` action group; 36px circles; menu toggle last).
- **Root cause:** Desktop-width header structure reused on mobile; desktop nav breakpoint (`md`) lower than the width needed for brand + nav + action cluster; no progressive disclosure of secondary actions.
- **Recommended solution:** Mobile-first header: brand + bag + menu toggle always visible; move search, notifications, profile/account, Sign In/Join into the drawer; collapse nav at `lg` or compress labels/brand at intermediate widths; add `aria-controls` and drawer focus/inert handling. Add a CI/browser assertion that `scrollWidth === clientWidth` at 320/390/768.
- **Affected files:** `src/components/store-navbar.tsx`, shared header tests.
- **Complexity:** M

### P0-02 — Seller and admin shells are unusable on mobile and clipped on tablet/laptop
- **Category:** Responsive / Layout
- **Severity:** P0
- **Page/component:** `/seller/*`, `/admin`, seller/admin sidebars, tables
- **Description:** A fixed 256 px sidebar leaves only ~134 px of main content at 390 px viewport. Product/order/admin tables (~786–770 px wide) are clipped with no scroll container or card fallback; admin top tabs overflow horizontally. At 768 px and 1024 px tables still clip. Admin/seller core tasks cannot be completed on phones and degrade on tablets.
- **Evidence:** Rendered 390 px: seller `main` width 134.4 px, product table 786 px right=1067; admin `main` 134.4 px, tabs extend to x≈561–883. 1024 px: seller table right=1075 in 768 px main. Code: `seller-sidebar.tsx:76` (`w-64` fixed, no drawer), `admin-sidebar.tsx:55`, `admin/page.tsx`/`seller/products/page.tsx` tables without responsive wrapper.
- **Root cause:** Desktop-only shell; no shared responsive app-shell; tables built for desktop widths only.
- **Recommended solution:** Shared AppShell with collapsible sidebar drawer (hamburger in a top bar) below `lg`; main content full-width. Wrap tables in `overflow-x-auto` with min-width and/or render stacked cards on small screens; make admin tabs horizontally scrollable or move to the drawer. Verify all seller/admin pages at 390/768/1024.
- **Affected files:** `src/components/seller-sidebar.tsx`, `src/components/admin-sidebar.tsx`, `src/app/seller/layout.tsx`, `src/app/admin/layout.tsx`, `src/app/seller/products/page.tsx`, `src/app/seller/orders/page.tsx`, `src/app/admin/page.tsx`, `src/components/admin-order-modal.tsx`.
- **Complexity:** L

### P0-03 — Buyer orders list cannot open order details and mislabels statuses/tracking
- **Category:** Functional / Data presentation
- **Severity:** P0
- **Page/component:** `/shop/orders`
- **Description:** The order list renders no links to `/shop/orders/[id]`. `STATUS_CONFIG` omits `RETURN_REQUESTED`, `RETURNED`, `REFUNDED`, so they fall back to “Pending” (visible on `#LUC-100007-RETURN-REQUEST`). Tracking is omitted although the heading says “My Orders & Tracking” and API returns fulfillments/tracking.
- **Evidence:** Browser render: no `<a>`/clickable controls on `/shop/orders` except Cancel; snapshot `#LUC-100007-RETURN-REQUEST` → “Pending”; code `shop/orders/page.tsx:23-30, 126-188`; order detail route exists at `shop/orders/[id]` and is only linked from dashboard.
- **Root cause:** Order list was never connected to the detail route; status map duplicated/incomplete; tracking fields not mapped into the list.
- **Recommended solution:** Link each order card to its detail page, add a shared status catalogue covering all statuses, show carrier/tracking summary and human payment labels; make headings and counts consistent. Add empty/loading/error semantics as already done.
- **Affected files:** `src/app/shop/orders/page.tsx`, `src/lib/orders.ts`, `src/app/api/orders/route.ts`.
- **Complexity:** S–M

### P0-04 — Seller return/refund approval workflow is unreachable
- **Category:** Functional
- **Severity:** P0
- **Page/component:** `/seller/orders`, `serializeSellerOrder`
- **Description:** Return approvals never render for normal orders because the page checks `SellerOrder.status` (seller fulfillment status, remains DELIVERED) instead of `order.orderStatus` (`RETURN_REQUESTED`). Reject/cancel actions accept no reason input. Sellers cannot process customer returns from the UI.
- **Evidence:** Code `src/lib/seller-order.ts:19-20` (status vs orderStatus), `src/app/seller/orders/page.tsx:559-620` (returns UI checks `order.status === "RETURN_REQUESTED"`; no reason field); `src/app/api/seller/orders/route.ts:85` accepts reason. Seed order `#LUC-100007-RETURN-REQUEST` has parent `RETURN_REQUESTED` and fulfillment `DELIVERED`.
- **Root cause:** Fulfillment status and parent order status were conflated; return/refund UI built against the wrong projection field.
- **Recommended solution:** Use `order.orderStatus`/explicit return fields for return UI; show both fulfillment and order return/refund state; add required reason inputs; test return approve/reject/cancel end-to-end for single- and multi-seller orders. Serialize snapshots alongside live item data.
- **Affected files:** `src/app/seller/orders/page.tsx`, `src/lib/seller-order.ts`, `src/app/api/seller/orders/route.ts`, `src/lib/order-service.ts`.
- **Complexity:** M

### P0-05 — Seller verification is enforced inconsistently across discovery, detail, cart and checkout
- **Category:** Trust / Functional
- **Severity:** P0
- **Page/component:** `/shops`, `/shops/[slug]`, `/shop/[slug]`, `/api/products/[slug]`, `/api/cart`, `/api/shops*`
- **Description:** `/shop` excludes Bare Glow (unverified) products and shows 16 of 21 active products, while `/shops` says “Showing 4 certified apothecaries” and displays Bare Glow with 5 products; `/shops/bare-glow` and its product detail API (`/api/products/overnight-barrier-sleeping-mask`) return 200; code inspection shows cart POST checks product status/stock but not seller verification, while checkout rejects at order completion. Product detail also hard-codes “Sold by a verified seller”.
- **Evidence:** Rendered `/shops` text; fetch `/api/shops/bare-glow` → `isVerified:false` with 5 ACTIVE products; fetch `/api/products/overnight-barrier-sleeping-mask` → HTTP 200 even though seller unverified; code `api/products/route.ts:47` filters verified but `api/products/[slug]/route.ts:49-51` does not; `shop/[slug]/page.tsx:388`; admin stats count 24 total/21 active vs shop “16 of 16”.
- **Root cause:** No single public-visibility policy or serializer/service for seller verification; each surface implements its own check and copy.
- **Recommended solution:** Define one policy (`isProductPubliclyPurchasable`: ACTIVE, not deleted, verified seller, stock>0 where required) and apply it in product list, detail, shop APIs, cart POST/PATCH, checkout, wishlist. `/shops` should count only verified sellers as “certified”, clearly label pending sellers or hide them, and label PDP trust only from real data. Add tests for each public route.
- **Affected files:** `src/app/api/products/route.ts`, `src/app/api/products/[slug]/route.ts`, `src/app/api/cart/route.ts`, `src/app/api/shops/route.ts`, `src/app/api/shops/[slug]/route.ts`, `src/app/shops/page.tsx`, `src/app/shop/[slug]/page.tsx`, `src/lib/order-service.ts`.
- **Complexity:** M

## P1 — Major visual or UX problems

### P1-01 — Four competing token systems and hand-copied palettes make the app visually inconsistent
- **Category:** Design system
- **Severity:** P1
- **Page/component:** Global
- **Description:** `design-tokens.ts` claims to be single source of truth but is unused and disagrees with CSS variables. `globals.css` has shadcn oklch tokens, unused `--lucent-*` warm tokens, hard-coded focus colors; 34 files define local `C` objects (four palettes); ~1,140 raw hex literals. Result: warm cream pages (`#FAF6F0`) and cool grey pages (`#FAFBFC`) alternate; ProductCard grey palette sits inside warm shop; primary green differs across screens.
- **Evidence:** `src/lib/design-tokens.ts:1-100` (no importers), `src/app/globals.css:52-144`, `src/components/home-client.tsx:32-48` (`#435B49`), `src/components/product-card.tsx:9-24` (`#2D5A3D/#FAFBFC/#9CA3AF`), `src/app/shop/cart/page.tsx:31-46`, `src/app/shop/checkout/page.tsx:15-30`; counts from grep (34 `const C`, 1,140 hex in TSX). Rendered screenshots show warm shop vs grey cart/orders/chat.
- **Root cause:** No enforced token layer; pages generated independently; CSS layers never adopted.
- **Recommended solution:** Adopt the warm palette as the only source via `@theme inline` semantic utilities; remove/redirect `design-tokens.ts`; codemod local `C` blocks and raw hex to tokens; delete unused token sets. Add a no-new-hex rule/review checklist.
- **Affected files:** `src/app/globals.css`, `src/lib/design-tokens.ts`, all `src/app/**/*.tsx` and `src/components/**/*.tsx` with local `C`.
- **Complexity:** L

### P1-02 — Typography, headings and utility definitions are inconsistent or broken
- **Category:** Visual / Typography
- **Severity:** P1
- **Page/component:** Global
- **Description:** Page titles alternate between Cormorant serif (shop, wishlist, orders, routine, shop detail) and bold sans (product detail, dashboard, account, notifications, seller, admin, auth). `--font-geist-mono` is never defined so all `font-mono` falls back to browser monospace; undefined utility classes (`border-borderLight`, `text-secondary`, `scrollbar-none`) produce no CSS; undefined `animate-float-*` classes; footer headings skip to h4; sections use h3 without h2; body text uses 9–11 px.
- **Evidence:** `src/app/layout.tsx:13-23` loads Cormorant/Plus Jakarta only; `globals.css:12` sets undefined `--font-geist-mono`; `design-tokens.ts:84-88`; `shop/dashboard/page.tsx:346,349,373`; rendered product page h1 sans vs shop h1 serif; home footer `home-client.tsx:472-504`.
- **Root cause:** Typography not specified as roles; font token copied from starter without loading; classes used without definitions.
- **Recommended solution:** Define the typography scale (Section G), one rule for serif display vs sans UI, load/define real mono stack, remove or define missing utilities/animations, fix heading levels (footer h2; product sections h2; admin/seller table rows not h4), set minimum 12 px for meaningful text.
- **Affected files:** `src/app/layout.tsx`, `src/app/globals.css`, page files above, tailwind theme config.
- **Complexity:** M

### P1-03 — Component primitives, status semantics and feedback patterns are fragmented; invalid nesting is widespread
- **Category:** Components / Consistency
- **Severity:** P1
- **Page/component:** `ui/button.tsx`, `ui/card.tsx`, `ui/badge.tsx`, all pages
- **Description:** Six modal implementations (different radii/backdrops/focus behavior), six spinner implementations, two custom toast stacks, no shared empty/error state, hand-rolled badges (Badge used once), five different order-status colour maps (SHIPPED blue/green/purple by role), ~30 `<Link><Button>` nests producing duplicate controls, Card bakes hover lift into static cards, buttons overridden inline with gradients, icon sizing mixes `size={n}` and Tailwind sizes. Admin toast IDs collide because `_id` resets each render.
- **Evidence:** `admin-order-modal.tsx:94-103`, `admin/page.tsx:72-93`, `seller/orders/page.tsx:42-52`, `shop/orders/page.tsx:23-30`, `order-detail-client.tsx:78-84`; `account/page.tsx:225,649-769`; `admin/page.tsx:96-107`; `ui/card.tsx:15`; snapshots showing duplicate “Explore Laboratory Store”/“Details”/“Request a new link” link+button entries; grep counts for Link>Button.
- **Root cause:** No shared component/status API; each page hand-builds visuals and interaction patterns.
- **Recommended solution:** Build shared Button/IconButton (proper link support), Badge/StatusBadge with one status map, Modal/Drawer, Toast provider, EmptyState/ErrorState/Skeleton, Spinner; make Card hover opt-in; replace all `<Link><Button>` with button-link pattern; make copy/status/date/currency formatters shared; remove duplicated CSS button classes.
- **Affected files:** `src/components/ui/*`, `src/app/globals.css`, numerous page files.
- **Complexity:** L

### P1-04 — Keyboard focus, dialogs, drawers and navigation semantics are incomplete
- **Category:** Accessibility
- **Severity:** P1
- **Page/component:** Global; `admin-order-modal`, `account` delete dialog, `chat`, `delivery-map`, `routine` confirm, navs
- **Description:** `.input-focus-glow:focus { outline: none }` removes keyboard focus outline on most forms; global `:focus-visible` forces `border-radius: 4px` on focused rounded controls; admin order modal/account delete/chat lightbox/delivery-map expanded view lack full dialog semantics/focus traps; mobile nav/drawer and chat off-screen sidebar don’t manage focus/inert; active nav lacks `aria-current`; chat session rows/history delete and image thumbnails are non-button click handlers; no skip link.
- **Evidence:** `globals.css:676-690`; `admin-order-modal.tsx:110-158`; `account/page.tsx:649-769`; `chat/page.tsx:341-391, 770-773, 809-837`; `store-navbar.tsx:592-600`; no `aria-current` in grep; only `user-profile-modal.tsx:44-74` implements full focus trap/restore.
- **Root cause:** Accessibility patterns implemented ad hoc on two pages but not centralized; visual input glow replaced native focus visibility.
- **Recommended solution:** Fix `:focus-visible` (no radius change) and `.input-focus-glow` to use `:focus-visible` with outline/ring; adopt shared accessible dialog/drawer (focus trap/restore, Escape, scroll lock, labelledby) based on UserProfileModal; add `aria-current` and drawer `aria-controls`/inert/focus management; convert clickable divs/imgs to buttons/links; add skip-to-content.
- **Affected files:** `globals.css`, `components/ui/*`, `store-navbar.tsx`, `admin-order-modal.tsx`, `account/page.tsx`, `chat/page.tsx`, `delivery-map.tsx`, `routine/page.tsx`, `user-profile-modal.tsx`.
- **Complexity:** L

### P1-05 — Forms, labels, touch targets, icon names, contrast and live feedback fail baseline accessibility
- **Category:** Accessibility
- **Severity:** P1
- **Page/component:** Global
- **Description:** ~61 labels lack `htmlFor`/`id` (admin order, checkout, account, seller profile/products, product review); error/success messages frequently lack `role=alert/status`; many icon-only buttons lack names or are 18–36 px (wishlist 32, nav 36, cart qty 34–36, delete/trash, star buttons 13–18, admin close 32); `StarRating` has an off-by-one hover bug and emits disabled unnamed buttons in display mode; muted `#9CA3AF`/`#8C8C85`/`#9C9C96` text at 10–12 px fails contrast; hover-only remove/delete/copy controls inaccessible to keyboard/touch.
- **Evidence:** `product-card.tsx:143`, `star-rating.tsx:35-63`, `admin-order-modal.tsx:153-187`, `cart/page.tsx:315-346`, `image-upload.tsx:117-123`, `chat/page.tsx:828-835, 958-965`, `store-navbar.tsx:300-345`, `globals.css` muted tokens, `home-client.tsx:195-207`.
- **Root cause:** No accessible form/control baseline; visual design optimized for pointer hover at desktop; low-contrast palette chosen for aesthetics.
- **Recommended solution:** Shared Field/FormError components with ids/aria-describedby; all async messages live; IconButton requires `aria-label` and 44 px hit area; fix StarRating to read-only star display with text label and proper radio group when input; raise muted text contrast to ≥4.5:1; reveal hover-only actions on focus and touch; remove disabled unnamed buttons from tab/AT tree.
- **Affected files:** Shared form components; `star-rating.tsx`, `product-card.tsx`, `cart/page.tsx`, `image-upload.tsx`, `chat/page.tsx`, `account/page.tsx`, `checkout/page.tsx`, `seller/**`, `admin/**`, `globals.css`.
- **Complexity:** L

### P1-06 — ProductCard information hierarchy is overstuffed and truncates names/prices
- **Category:** Visual / Product presentation
- **Severity:** P1
- **Page/component:** `ProductCard` (shop, dashboard, wishlist, shops)
- **Description:** Cards carry SALE pill, heart, raw skin-type pill, brand + verified icon, title, stars + rating + count, 1–2 concern chips, price + strike-through, “View Details” pill, gradient hover zoom and glass hover lift. Titles are clamped to one line and truncate commonly (“Clarifying Kaolin & Zinc Clay …”, “Niacinamide 10% + Zinc 1% …”); on mobile `NPR` wraps onto a separate line and struck price fragments; no stock/quick-add.
- **Evidence:** Rendered `/shop` at 1440 and 390; `product-card.tsx:94-229` (`line-clamp-1`, absolute pills, `flex items-center justify-between` price row, `View Details` span); `formatCurrency` includes `NPR` + amount, wrapping inside narrow column.
- **Root cause:** Card tries to display every product field as a badge; price/CTA layout not designed for 2-column mobile width.
- **Recommended solution:** Simplify to image (consistent aspect), wishlist, brand, 2-line title, rating or “New”, one line price, optional quick-add; move concern/skin-type tags to PDP/filter; keep price and currency together with `whitespace-nowrap` and a small stacked layout on narrow cards; remove glass/lift/gradient zoom excess; card height consistent via min-height/grid stretch.
- **Affected files:** `src/components/product-card.tsx`, `src/lib/utils.ts` (`formatCurrency`), `shop/dashboard/wishlist/shops` usages.
- **Complexity:** M

### P1-07 — Wishlist state and list behaviour are inconsistent across surfaces
- **Category:** Functional / Data consistency
- **Severity:** P1
- **Page/component:** `ProductCard`, `/shop`, `/shop/wishlist`, `/shops/[slug]`, `/shop/dashboard`
- **Description:** `ProductCard` defaults `wishlisted=false`; only `/shop` seeds IDs and only from the first 20 wishlist items. Cards on `/shops/[slug]` and dashboard show empty hearts for saved items and clicking deletes them; un-hearting on the wishlist page leaves the card visible while its state flips; wishlist API returns unavailable products; no pagination; PDP has no wishlist toggle.
- **Evidence:** `product-card.tsx:51-82`; `shop/page.tsx:93,113-119`; `shops/[slug]/page.tsx:280` and `shop/dashboard/page.tsx:406` (no `wishlisted` prop); `wishlist/page.tsx:79-83`; `api/wishlist/route.ts:21-55`; rendered wishlist/desktop.
- **Root cause:** Wishlist state is local component state with no shared cache/provider; each page seeds it differently.
- **Recommended solution:** Central wishlist hook/provider (or server-passed IDs for all cards) and one source of truth; render list from server data and remove optimistically on toggle with undo; paginate; filter or clearly mark unavailable items; add wishlist button to PDP; add quick-add-to-bag.
- **Affected files:** `src/components/product-card.tsx`, `src/app/shop/wishlist/page.tsx`, `src/app/shop/page.tsx`, `src/app/shops/[slug]/page.tsx`, `src/app/shop/dashboard/page.tsx`, `src/app/shop/[slug]/page.tsx`, `src/app/api/wishlist/route.ts`.
- **Complexity:** M

### P1-08 — Product detail hides stock, over-permits quantity, and invites ineligible reviews
- **Category:** E-commerce UX / Functional
- **Severity:** P1
- **Page/component:** `/shop/[slug]`
- **Description:** Stock is never displayed; quantity stepper is unbounded while cart caps at 20 and stock; Add to Cart never disabled at 0. Review form always renders for guests/non-buyers even though eligibility API exists; verified status is never shown. No wishlist control; no delivery/return info; add-to-cart success is brief with no bag link; loading/not-found states remove the navbar.
- **Evidence:** `shop/[slug]/page.tsx:150-171` (early returns without StoreNavbar), `:340-388` (no stock/disabled, hardcoded verified line), `:433-515` (form always rendered); `api/products/[slug]/reviews/route.ts:59-64` returns eligibility unused; API detail returns stock but page ignores. Rendered page.
- **Root cause:** PDP built before review eligibility/inventory state were finalised; detail page doesn’t consume its own API fields.
- **Recommended solution:** Show stock state and cap quantity; pass stock to stepper and disable CTA; call eligibility endpoint to render sign-in/purchase/review states; show verified badge/date; add wishlist and delivery/returns accordions; add success toast/drawer with bag CTA; preserve navbar/loading shell and handle error vs 404 separately.
- **Affected files:** `src/app/shop/[slug]/page.tsx`, `src/app/api/products/[slug]/route.ts`, `src/app/api/products/[slug]/reviews/route.ts`, `src/components/star-rating.tsx`.
- **Complexity:** M

### P1-09 — Catalog discovery is client-side and capped at the first 24 products
- **Category:** E-commerce UX / Architecture
- **Severity:** P1
- **Page/component:** `/shop`, `/shop/routine`, `/shop/dashboard`, `/api/products`, `/api/recommendations`
- **Description:** All catalog consumers fetch one page (default 24) and ignore `total/totalPages`; `/shop` performs search/filter/sort locally, doesn’t search ingredients despite placeholder, doesn’t sync URL, and never uses server filters/sort/search. Routine picker and dashboard recommendations share the same cap. `/api/recommendations` has no caller. SEARCH activity is effectively never recorded from web.
- **Evidence:** `shop/page.tsx:90-120,137-212,265`; `api/products/route.ts:19-38,136`; `routine/page.tsx:604-606`; `dashboard/page.tsx:90,120-134`; grep shows no `/api/recommendations` caller; `lib/recommendations.ts:91-101` ignores weight.
- **Root cause:** Catalog UI was built around a small demo dataset; server features added later were never wired in.
- **Recommended solution:** Drive `/shop` from URL search params (server filtering/sorting/search/pagination or server component) with ingredient search; paginate or load-more everywhere; wire routine picker and dashboard to paginated search/recommendations endpoints; record SEARCH events; remove duplicate client filtering logic.
- **Affected files:** `src/app/shop/page.tsx`, `src/app/shop/routine/page.tsx`, `src/app/shop/dashboard/page.tsx`, `src/app/api/products/route.ts`, `src/app/api/recommendations/route.ts`, `src/lib/recommendations.ts`.
- **Complexity:** L

### P1-10 — Onboarding/profile taxonomy does not match product taxonomy, breaking personalisation
- **Category:** Data / Personalisation
- **Severity:** P1
- **Page/component:** `/onboarding`, `/shop/account`, `/shop/dashboard`, routine scoring
- **Description:** Onboarding saves display labels (“Acne & Breakouts”, etc.) while products use bare keywords (“acne”, “dryness”); routine scoring substring-matches labels, so most selected concerns match nothing; dashboard scoring similarly fails. `unknown` skin type saves empty string with completion true, and dashboard CTA links to onboarding which redirects completed users back to `/shop`. Product tags themselves are raw unnormalised strings shown to buyers.
- **Evidence:** `onboarding-client.tsx:32-41,73-78`; `shop/page.tsx:47-55`; `lib/routine-server.ts:119-131`; `shop/dashboard/page.tsx:123-133,216-221`; `onboarding/page.tsx:22-24`; `api/profile/route.ts` accepts both `acne-prone`/`unknown`; schema `skinConcerns` legacy string.
- **Root cause:** No shared taxonomy/domain model between onboarding, profile, products, filters and recommendation logic.
- **Recommended solution:** Define canonical skin type/concern IDs shared across client/server and store IDs (with display labels at render); migrate legacy values; use exact matching; treat unknown as optional/skip; ensure dashboard edit CTA opens profile/onboarding correctly; normalise product tags and display curated labels.
- **Affected files:** `src/app/onboarding/onboarding-client.tsx`, `src/app/shop/account/page.tsx`, `src/app/api/profile/route.ts`, `src/lib/routine-server.ts`, `src/app/shop/dashboard/page.tsx`, `src/lib/utils.ts`, `prisma/schema.prisma`.
- **Complexity:** M

### P1-11 — Auth/seller onboarding: Seller role choice is cosmetic, Google drops callback, seller area not role-gated
- **Category:** Functional / Auth UX
- **Severity:** P1
- **Page/component:** `/sign-up`, `/sign-in`, `/seller/*`
- **Description:** Customer/Seller selector doesn’t send role; all sign-ups are customers, then seller choice redirects to seller setup and produces setup/error states; any customer can enter `/seller/*` because layout only checks session, showing store-setup wizard/API errors; Google sign-in hardcodes `/onboarding`, discarding `callbackUrl`; callbackUrl is unvalidated.
- **Evidence:** `sign-up/page.tsx:46-61` (role state unused in signUp call), `lib/auth.ts:266-267` (role customer), `seller/layout.tsx:22-28`; `sign-in/page.tsx:69-80`; rendered: customer Sophie could load `/seller/dashboard`, `/seller/products`, `/seller/orders`, `/seller/profile` when signed in.
- **Root cause:** Role intent captured in UI only; seller shell authorization deferred to APIs; OAuth callback boilerplate.
- **Recommended solution:** Explicit seller onboarding after signup (create profile → request verification) or remove role cards; guard seller layout by role/profile/verification and show tailored pending state; preserve validated internal callbackUrl for email/Google; add tests for seller onboarding and direct access.
- **Affected files:** `src/app/(auth)/sign-up/page.tsx`, `sign-in/page.tsx`, `src/app/seller/layout.tsx`, `src/app/seller/**`, `src/lib/auth.ts`.
- **Complexity:** M

### P1-12 — Fabricated trust signals and missing/dead policy links undermine credibility
- **Category:** Trust / Content
- **Severity:** P1
- **Page/component:** Home, auth, `/shops`, `/shops/[slug]`, PDP, cart/checkout/success, dashboard, seller/admin
- **Description:** Hard-coded/fallback claims include: “Trusted by 10,000+ users”, “Join 10,000+ happy customers”, “24/7 support available”; “Showing 4 certified apothecaries” including unverified Bare Glow; “5.0 ★” rating when no reviews; “Sold by a verified seller” on PDP; fabricated seller bio fallback; seller “Store Status Active”; dashboard “AI Active”/“Saved”; checkout/cart hardcoded “Free”; footer Company/Legal links `href="#"`; checkout Terms plain text; success support has no contact link. These are presented as facts to buyers.
- **Evidence:** `home-client.tsx:492-527`; `sign-in/page.tsx:116-123,153`; `sign-up/page.tsx:111`; `shops/page.tsx:105-111,427-428`; `shops/[slug]/page.tsx:218`; `shop/[slug]/page.tsx:388`; `checkout/page.tsx:551-554,581-583`; `success/page.tsx:92`; `seller/dashboard/page.tsx:195`; `dashboard/page.tsx:282,295`.
- **Root cause:** Marketing/placeholder copy not connected to real data; legal pages explicitly deferred; demo values shipped into product surfaces.
- **Recommended solution:** Replace all counts/ratings/badges with real data or neutral copy; delete unbacked claims until verifiable; implement or remove policy links (Privacy, Terms, Refund/Return, Contact/Support); add shipping policy before stating free delivery; make trust copy conditional on actual seller verification/reviews.
- **Affected files:** Above pages plus new policy routes/footer component.
- **Complexity:** M

### P1-13 — Seller product authoring/inventory has data-integrity gaps
- **Category:** Seller UX / Data
- **Severity:** P1
- **Page/component:** `/seller/products`, `/seller/products/new`, `/seller/products/[id]/edit`, APIs
- **Description:** New product prefills fake skinType/concerns and auto-selects first category; edit page cannot edit skincare fields (silently round-trips them); edit with no images deletes all images; load/category errors are silent; inactive categories block save with generic error; seller table shows price/discount inverted; no pagination; drafts/out-of-stock View in Shop links 404; stock/status lifecycle not synced (stock 0 ACTIVE still public; seller UI overrides status display); product form has no variants/SKU/attributes.
- **Evidence:** `seller/products/new/page.tsx:43-44,58-60,273-311,355-451`; `seller/products/[id]/edit/page.tsx:42-55,75-100`; `seller/products/page.tsx:45,354-405`; `api/products/[slug]/route.ts:134-183`; `api/products/route.ts:44-48`; schema Product.
- **Root cause:** Create and edit forms diverged after schema additions; validation/storage rules not surfaced to seller; no stock/status state machine.
- **Recommended solution:** Shared ProductForm for create/edit with controlled skin-type/concern selects and attribute fields; no fake defaults; category optional with explicit “Uncategorised”; require >=1 image; surface load/category errors; paginate and correct price/discount display; gate View in Shop; derive storefront availability from stock/status consistently; add variant/SKU model if in scope.
- **Affected files:** `src/app/seller/products/**`, `src/app/api/products/**`, `src/lib/product-validation.ts`, `prisma/schema.prisma`.
- **Complexity:** L

### P1-14 — Seller “specialties” are stored by mutating the public bio; profile failures silent
- **Category:** Seller UX / Data integrity
- **Severity:** P1
- **Page/component:** `/seller/profile`, public `/shops*`
- **Description:** Specialty pills append `[Specialty: X]` tokens to the free-text bio and remove them via string replace. No specialties column exists; raw markers leak to buyers/admin; natural mentions false-positive; GET failure leaves blank form editable and saving can overwrite existing profile; no slug/verified/status info; contact email unvalidated; nested sticky header inside seller layout.
- **Evidence:** `seller/profile/page.tsx:47-71,94-115,196-236,133-146`; `api/seller/profile/route.ts:34-86`; schema SellerProfile lacks specialties/address.
- **Root cause:** UI feature added without schema support; used bio as arbitrary key-value storage.
- **Recommended solution:** Add `SellerSpecialty` join/array or remove the pills; keep bio clean; validate email/bio/logo/banner server-side; show slug, verification status/date, rejection reason; return error state on GET failure and protect against overwriting; remove nested page header.
- **Affected files:** `src/app/seller/profile/page.tsx`, `src/app/api/seller/profile/route.ts`, `src/app/shops/**`, `prisma/schema.prisma`.
- **Complexity:** M

### P1-15 — Seller dashboard metrics misrepresent performance and verification state
- **Category:** Seller UX / Data presentation
- **Severity:** P1
- **Page/component:** `/seller/dashboard`
- **Description:** “Store Status: Active” hardcoded; Active Products counts drafts (uses total non-deleted); revenue only sums PAID orders (COD cash usually UNPAID until collection) and excludes refunded/cancelled inconsistently; “this month” is a rolling 30-day window; Total Orders includes cancelled/refunded/unpaid; unverified seller 403 is swallowed into “No orders yet”.
- **Evidence:** `seller/dashboard/page.tsx:80-106,112,189-195,251-255`; `api/seller/products/route.ts` total; rendered dashboard showing “Store Status Active” and revenue=this month duplicates.
- **Root cause:** Metrics computed ad hoc in UI; COD payment semantics not reflected; labels drive values.
- **Recommended solution:** Define metrics in one service (gross orders, collected revenue, delivered/COD pending, refunds; time windows explicit); show real verification state; separate pending verification from empty orders; add low-stock/action queues; remove duplicate/redundant cards.
- **Affected files:** `src/app/seller/dashboard/page.tsx`, seller API/order stats helpers.
- **Complexity:** M

### P1-16 — Order operations ignore snapshots/fulfilments and can corrupt status history
- **Category:** Data integrity / Seller & Admin
- **Severity:** P1
- **Page/component:** Buyer/seller/admin order views; `admin-order-modal`; admin orders API
- **Description:** Item snapshots (`titleSnapshot`, `priceSnapshot`, `imageSnapshot`, `sellerIdSnapshot`) are largely ignored across views, so editing products changes past order display. Admin modal never renders `fulfillments`, return reason, refund amount/timestamps, cancel reason, paidAt; no refund amount input. Admin PATCH mass-copies order status to every fulfillment (including invalid RETURN_*/REFUNDED). Modal local state is not re-synced after server-side refund side effects → next save may revert status. Event ordering differs by entry path.
- **Evidence:** `admin-order-modal.tsx:49-73,289-343,454-464`; `api/admin/orders/route.ts:109-142,165-181,236-244`; `lib/order-service.ts:150-271,54`; `seller/orders/page.tsx:226-236,397,424`; schema snapshots comment.
- **Root cause:** Order write model and UI state not designed together; snapshots added without migrating read paths; fulfillment workflow bolted onto status dropdown.
- **Recommended solution:** Make snapshots canonical for history; re-sync modal from server response; split order status update from per-fulfillment update; restrict fulfillment statuses to valid set; add return/refund workflow fields; show fulfillments/timeline consistently; add tests against stale-save and mass-update cases.
- **Affected files:** `src/components/admin-order-modal.tsx`, `src/app/api/admin/orders/route.ts`, `src/lib/order-service.ts`, `src/lib/seller-order.ts`, `src/app/seller/orders/page.tsx`, `src/app/shop/orders/**`, `prisma/schema.prisma`.
- **Complexity:** L

### P1-17 — Admin management is incomplete and unreliable (nav state, moderation, categories, audit, errors)
- **Category:** Admin UX / Functional
- **Severity:** P1
- **Page/component:** `/admin` all tabs, `admin-sidebar`
- **Description:** Tabs don’t update URL and sidebar highlight goes stale (two navs); no Products or Reviews moderation; no filters/search/pagination for sellers/audit; admin loads 50 max; categories only list active/create, no edit/deactivate/reorder/image; inactive categories invisible; users/sellers/orders/audit non-OK responses collapse to empty states; search requests fire every keystroke with no sequencing; UI impersonation bypasses audited API; toast IDs collide; role/ban actions unsafe (seller demoted by Make Admin toggle, hardcoded ban reason, no confirmation); seller product counts include archived; admin-created products silently attributed to first verified seller.
- **Evidence:** `admin/page.tsx:96-107,113,184-238,259-341,414-424,651-751,888-985`; `admin-sidebar.tsx:44-51,91`; `api/admin/orders/route.ts` etc.; `admin-order-modal` / user tab rendered text.
- **Root cause:** Admin console built as one monolithic client page with partial API usage; no shared data-fetching or table abstraction; audit/logging route not enforced.
- **Recommended solution:** URL-sync one navigation; add server/components or a query hook with error states/pagination/debounce; implement product/review moderation and full category management; use audited impersonation endpoint; add confirmation/reason dialogs; fix toast provider; test last-admin/self/seller transitions.
- **Affected files:** `src/app/admin/page.tsx`, `src/app/admin/layout.tsx`, `src/components/admin-sidebar.tsx`, `src/app/api/admin/**`, `src/app/api/categories/route.ts`, `src/app/api/products/route.ts`.
- **Complexity:** L

### P1-18 — Checkout never reaches its success page; confirmation and policy details are missing
- **Category:** E-commerce UX / Functional
- **Severity:** P1
- **Page/component:** `/shop/checkout`, `/shop/checkout/success`
- **Description:** Successful order push goes to `/shop/orders`; the success page is orphaned and if accessed scans only first 20 orders to find the order. Users get no confirmation page with order number/items/next steps. Cart/checkout show hardcoded “Free” shipping with no fee policy; Terms is plain text.
- **Evidence:** `shop/checkout/page.tsx:322,551-554,581-583`; `success/page.tsx:41-63,92,150`; grep shows no references to `/shop/checkout/success`; `lib/order-service.ts` never writes shippingFee/discount.
- **Root cause:** Router destination left on pre-success-page flow; success page built but never wired; shipping/policy model unfinished.
- **Recommended solution:** Navigate to `/checkout/success?order=…` with order id; add scoped order lookup; show item/address/payment/ETA summary and CTAs; link Terms/Returns; implement shipping policy/fee field or explicit “pay on delivery, shipping included” copy derived from config.
- **Affected files:** `src/app/shop/checkout/page.tsx`, `src/app/shop/checkout/success/page.tsx`, `src/app/api/orders/route.ts`, `src/lib/order-service.ts`, policy pages.
- **Complexity:** M

### P1-19 — Account page hides failures and lacks complete security/settings structure
- **Category:** Account UX / Reliability
- **Severity:** P1
- **Page/component:** `/shop/account`
- **Description:** No h1; address/profile fetch errors silently become empty/fallback; address delete/set-default have no error handling/loading; delete-account dialog lacks Escape/focus trap; profile concerns free-text; no password/security/notification preferences; avatar API not exposed; page header/nav overloaded; form labels unassociated. Users can lose trust when saved data silently disappears or actions appear to do nothing.
- **Evidence:** `shop/account/page.tsx:119-139,224-237,282-315,649-769`; rendered page; `api/profile/route.ts` supports image; schema phoneVerified.
- **Root cause:** Account built as one client page with optimistic/local assumptions and no shared form/error layer.
- **Recommended solution:** Rework account info architecture; add error/loading states for all mutations; use shared dialog; canonical concern selector; labelled fields/live messages; add security (password/email verification) and notification settings; expose avatar/upload if desired.
- **Affected files:** `src/app/shop/account/page.tsx`, `src/app/api/profile/route.ts`, `src/app/api/addresses/**`.
- **Complexity:** M–L

### P1-20 — AI Consult has serious keyboard and mobile accessibility failures
- **Category:** Accessibility / Chat UX
- **Severity:** P1
- **Page/component:** `/chat`
- **Description:** Session rows are clickable divs; closed off-canvas sidebar remains focusable; delete/copy controls are hover-only and title-only; image thumbnails are `<img onClick>`; lightbox lacks dialog role/Escape/focus trap; page has no h1; no aria-live for streamed replies; `h-screen` misuse; duplicated brand chrome; delete has no confirmation; upload has no size guard.
- **Evidence:** `chat/page.tsx:341-391,749,770-773,809-837,828-835,859-874,958-965,1036-1044`; rendered desktop; layout `h-screen`.
- **Root cause:** Chat UI built with mouse-centric interactions; a11y conventions from routine/profile not applied.
- **Recommended solution:** Semantic buttons/links, inert/focus-trapped drawer, labelled icon buttons + focus-visible reveal, shared modal lightbox, h1, live region for streaming, `h-dvh`, remove duplicate brand, confirmation + error handling for delete, upload size validation.
- **Affected files:** `src/app/chat/page.tsx`, `src/app/chat/layout.tsx`.
- **Complexity:** M

### P1-21 — Buyer commerce pages are client-only with no per-page metadata or server-rendered chrome
- **Category:** Performance / SEO
- **Severity:** P1
- **Page/component:** `/shop`, `/shop/[slug]`, `/shops`, `/shops/[slug]`, cart/orders/dashboard/account/wishlist/notifications/routine/chat
- **Description:** All commerce pages are `"use client"` with `useEffect` fetching and no metadata/generateMetadata. Browser title remains root “Lucent — AI Skincare Advisor” on product/shop/orders pages. No product/share OG image, canonical, or Product JSON-LD. First paint is a spinner; product detail loading/404 omits navbar. This hurts SEO, link sharing and perceived speed.
- **Evidence:** Route files all `"use client"`; browser titles observed; `layout.tsx:25-54`; only home `page.tsx` has metadata/JSON-LD; `api/products` already data-rich.
- **Root cause:** Pages built as SPA-style client components; server components/loading.tsx not adopted.
- **Recommended solution:** Convert catalog/PDP/shop pages to server components with `generateMetadata` (title, description, canonical, OG image) and Product/LocalBusiness JSON-LD; use client components only for interactive islands; add `loading.tsx` skeletons preserving storefront shell; keep cart/checkout/dashboard client where needed.
- **Affected files:** Buyer page files above, `src/app/layout.tsx`, `src/lib/site.ts`.
- **Complexity:** L

### P1-22 — Seed/demo media and fixture data visibly pollute the product experience
- **Category:** Content / Data quality
- **Severity:** P1
- **Page/component:** Catalog, PDP, `/shops*`, orders/admin/seller
- **Description:** All 16 shop products share just 8 image sets by category (e.g., Rose Water and Heartleaf use identical toner-1/2/3 images; Gentle Foam and Charcoal share cleanser images; three serums share serum images). Product photos visibly show another brand “misolo”. Botana Beauty banner is a “KayBees” logo with a sunflower avatar. Order numbers include suffixes `-RETURN-REQUEST`, `-DELIVERED`, `-COD-PENDING`, `-MULTI-SELLER-DELIVERED`; user names include “Suman Subdei”; admin shows “Deleted user” rows. These are seed/test artifacts and would not exist in clean production data, but currently dominate the rendered UI and make visual QA/trust assessment invalid.
- **Evidence:** `/api/products?limit=50` duplicate URL analysis (toner-1..3 used by 2 products, cleanser-1..3 by 2, moisturizer-1..3 by 2, bodyLotion-1..3 by 2, mask-1..3 by 2, serum-1..3 by 3, exfoliant-1..3 by 2); rendered shop/products/shops/botana-beauty; admin order list.
- **Root cause:** Image seeder maps one stock image group per category; seller logos/banners not paired to store; seed fixtures written with descriptive test suffixes.
- **Recommended solution:** Replace with unique, licensed/owned per-product imagery and on-brand seller covers (or neutral typographic placeholders when missing); validate image-product match; clean fixtures/test accounts from demo data; generate realistic order numbers in seeds; add visual QA seed profile separate from test fixtures.
- **Affected files:** `prisma/seeders/image-seeder.ts`, `prisma/seeders/product-seeder.ts`, `prisma/seeders/order-seeder.ts`, `public/seed/**`, `prisma/seed.ts`.
- **Complexity:** M

## P2 — Noticeable consistency or usability improvements

### P2-01 — Checkout/address UX, semantics and model alignment need cleanup
- **Category:** Checkout UX / Data
- **Severity:** P2
- **Page/component:** `/shop/checkout`, `/shop/account`, Address API
- **Description:** Three sequential fetches after cart; cart load failure swallowed; saved-address cards lack radio semantics; new address always visible; new checkout address not saved; phone validation only on submit and differs from account; labels unassociated, errors not inline; summary truncates names, omits images/unit price; map geolocation auto-prompt and requires pinning even with saved coords; order summary “Free” hardcoded; “N items” counts lines vs quantity elsewhere.
- **Evidence:** `checkout/page.tsx:84-185,279-322,371-389,434-503,531-583`; `api/addresses/route.ts`; `lib/order-service.ts:252-261`; schema Address unused fields.
- **Root cause:** Checkout addresses not integrated with Address model; form primitives missing; map component standalone.
- **Recommended solution:** Parallel data load + error/retry; radio-group address picker with explicit new-address disclosure; save new address option; align validation with account; conditional map pin requirement; labelled fields/inline errors; compact summary; unify item count copy.
- **Affected files:** `src/app/shop/checkout/page.tsx`, `src/app/shop/account/page.tsx`, `src/app/api/addresses/**`, `src/lib/address.ts`, `src/lib/order-service.ts`.
- **Complexity:** M

### P2-02 — Cart interaction details and fallback asset
- **Category:** E-commerce UX
- **Severity:** P2
- **Page/component:** `/shop/cart`
- **Description:** Title detached from items; `-` at 1 silently removes; controls 34–36 px unlabelled; broken `/placeholder-product.png`; “Low stock — only 0 left” for inactive/out-of-stock; no undo; no seller grouping; sticky summary fine desktop but far below items on mobile; item count semantics differ.
- **Evidence:** `shop/cart/page.tsx:220-401`, `public/` (no placeholder-product.png), rendered 1440/390.
- **Root cause:** Cart built for happy-path optimistic flow; edge states not polished visually.
- **Recommended solution:** Add undo/soft remove, labelled 44px controls, real stock-state messages, fallback asset/`next/image`, consistent bag line layout and seller grouping, collapsible mobile summary.
- **Affected files:** `src/app/shop/cart/page.tsx`, `public/`.
- **Complexity:** S–M

### P2-03 — Order presentation uses inconsistent labels, dates, identifiers and missing detail fields
- **Category:** Data presentation / Visual
- **Severity:** P2
- **Page/component:** Buyer/seller/admin order surfaces
- **Description:** Dates render as “21 November 2026”, “21/11/2026, 16:31:07”, “12/14/2026, 10:57 PM” depending on surface; payment/status often raw uppercase; test-shaped order numbers; admin/customer status badge colours/casing vary; buyer detail omits refund/return dates, refund amount, subtotal/shipping breakdown; mobile timeline hides labels; order number duplicated; “Keep order” used for all action forms.
- **Evidence:** Rendered buyer orders/order detail, seller dashboard/orders, admin orders/modal; `shop/orders/page.tsx:168-170`; `order-detail-client.tsx:102,222,362,459`; `admin/page.tsx` date rendering.
- **Root cause:** No shared formatting layer or order status vocabulary; each role implemented its own labels.
- **Recommended solution:** Central `formatDate`, `formatCurrency`, `formatOrderStatus`, `formatPaymentStatus`; one badge component; complete buyer return/refund summary; consistent order number display once; flow-specific dismiss labels.
- **Affected files:** `lib/orders.ts` / new formatting utility, all order pages/components.
- **Complexity:** S–M

### P2-04 — Notifications have contradictory states, race conditions and no seller entry point
- **Category:** Functional / Feedback
- **Severity:** P2
- **Page/component:** `/shop/notifications`, navbar, seller shell
- **Description:** Error + empty shown together; “all caught up” when none; mark-read PATCH may abort on navigation; unread dot label on span; rows are buttons not links; no pagination/filter/delete; fixed limit 50; sellers cannot reach their notification inbox from seller shell; error banner lacks role=alert.
- **Evidence:** `notifications/page.tsx:48-126,151,212-239,272-278`; rendered empty state; `store-navbar.tsx:310-327`; `outbox.ts` generates seller notifications.
- **Root cause:** Inbox built afterthought with local optimistic state and ad-hoc payload links.
- **Recommended solution:** Mutually exclusive state machine, awaited/keepalive read mutation, link rows, pagination/filter, live regions, seller notification entry; store a structured destination URL/type in notification data.
- **Affected files:** `src/app/shop/notifications/page.tsx`, `src/app/api/notifications/**`, `src/lib/outbox.ts`, seller sidebar.
- **Complexity:** M

### P2-05 — `/shops` and `/shops/[slug]` error/state/data-quality issues
- **Category:** E-commerce UX
- **Severity:** P2
- **Page/component:** Apothecaries directory and shop detail
- **Description:** Errors collapse to empty/not-found; search requests race on every keystroke; fallback bio invented; category chips derived from only first 4 products; huge banners/logos dominate; dead address; wishlist hearts (see P1-07); breadcrumb in shop detail not semantic; shop detail has no error/retry distinction.
- **Evidence:** `shops/page.tsx:85-112,327-345,427-428`; `shops/[slug]/page.tsx:50-58,101-133,186-218`; rendered pages.
- **Root cause:** Directory built around small demo seller count; no shared async state hook.
- **Recommended solution:** Debounced abortable search with error/retry; data-driven specialties/counts; restrained seller header layout; remove dead fields; semantic breadcrumb; use shared pagination/wishlist state.
- **Affected files:** `src/app/shops/page.tsx`, `src/app/shops/[slug]/page.tsx`, `src/app/api/shops/**`.
- **Complexity:** M

### P2-06 — Routine page polish: catalog cap, batch add, edit discoverability, keyboard semantics
- **Category:** UX / Accessibility
- **Severity:** P2
- **Page/component:** `/shop/routine`
- **Description:** Picker capped at 24 products; add-all sequential with partial failure; rename/notes blur-only and failure not reset; tabs/more-menu keyboard patterns incomplete; confirm dialog lacks focus trap/restore; description unused; empty-state tall/heavy.
- **Evidence:** `routine/page.tsx:604-611,881-906,1277-1294,1316-1355,1665-1681`; API `listRoutineProducts` first page.
- **Root cause:** Feature-rich page built before pagination/menu primitives existed.
- **Recommended solution:** Server picker search/pagination; batch add endpoint/partial status; explicit save or autosave indicator; shared accessible Tabs/AlertDialog/Menu; tighten empty-state card.
- **Affected files:** `src/app/shop/routine/page.tsx`, routine APIs, `src/lib/routine-server.ts`.
- **Complexity:** M

### P2-07 — Home page hierarchy, CTA logic and footer dead ends
- **Category:** Visual / Content
- **Severity:** P2
- **Page/component:** `/`
- **Description:** Hero leaves half the desktop canvas empty; no shop imagery/real product proof; Tools CTA always `/sign-up` even signed in; repeated consultation CTAs; footer h4 heading jump; footer logo non-link; Company/Legal links dead; seven text-heavy sections before shop link.
- **Evidence:** Rendered home 1440; `home-client.tsx:103-209,307-377,451-533`.
- **Root cause:** Marketing page built as feature explainer rather than commerce entry point; no assets/merchandising data.
- **Recommended solution:** Add editorial hero visual and real product/seller proof; session-aware CTAs; consolidate sections; fix footer semantics and links; link products from home.
- **Affected files:** `src/components/home-client.tsx`, `src/app/page.tsx`.
- **Complexity:** M

### P2-08 — Naming and information architecture are inconsistent across navigation surfaces
- **Category:** IA / Consistency
- **Severity:** P2
- **Page/component:** StoreNavbar, profile dropdown, account, seller/admin sidebars, page titles
- **Description:** Same destinations use multiple names: “Apothecaries” / “Artisan Formulators” / “Botanical Labs & Artisan Apothecaries”; “AI Consult” / “AI Skincare Advisor” / “AI Skin Diagnostic” / “AI Skin Expert” / “Consult AI Dermatologist”; “Routine Builder” / “Daily ritual”; “Orders & Tracking” / “My Orders” / “Customer Orders” / “Order Management”; “Saved Wishlist” / “My Wishlist”; “Addresses & Skin Profile” / “Account Overview” / “My Dashboard”. Search icon only links to `/shop` (no search UI). Seller has duplicate Products/Add Product; admin has dual nav; account shortcut “Continue Shopping” uses a star icon.
- **Evidence:** Rendered nav/profile/account/seller/admin; `store-navbar.tsx` nav links + profile dropdown; `home-client.tsx:50-56` unused `NAV_LINKS`; `account/page.tsx` shortcuts; `seller-sidebar.tsx:59-65`; `admin-sidebar.tsx` vs admin tabs.
- **Root cause:** No content/IA glossary; each page/sidebar wrote its own labels.
- **Recommended solution:** Define one label per destination and reuse (nav: Shop, Apothecaries, AI Consult, Routine; account/orders standard names); make header search open/focus catalog search; remove duplicate nav items; align page titles with nav labels; use consistent icon language.
- **Affected files:** `store-navbar.tsx`, `user-profile-modal.tsx`, buyer/seller/admin sidebars and page headers.
- **Complexity:** S–M

### P2-09 — Admin Overview is a generic stat wall without decision context
- **Category:** Admin UX / Visual
- **Severity:** P2
- **Page/component:** `/admin` Overview
- **Description:** Eight equal KPI cards, no trends/time filters, ambiguous “Net Revenue”/“paid orders”, meaningless “Admins 1 — Security operators”, no click-throughs; order breakdown uses raw enum label `RETURN_REQUESTED`; recent orders lack dates; recent registrations include deleted users/anonymised emails with no context; all overview items require hunting in tabs.
- **Evidence:** Rendered admin overview 1440; `admin/page.tsx:335-341,480-676`; API stats shape notes.
- **Root cause:** Dashboard copied generic SaaS KPI pattern rather than admin tasks.
- **Recommended solution:** Lead with actionable queues (pending verification, orders needing action, refunds, low stock) with counts/links, time-range filter and simple trend context; move vanity metrics to a secondary section; hide deleted-user noise behind a filter; humanise statuses.
- **Affected files:** `src/app/admin/page.tsx`, `src/app/api/admin/stats/route.ts`.
- **Complexity:** M

### P2-10 — Image, loading and performance craft gaps
- **Category:** Performance / Perceived quality
- **Severity:** P2
- **Page/component:** Global
- **Description:** No `next/image` usage (27 raw `<img>`), no width/height/srcset on logos/avatars/product images; image fallbacks mutate DOM via `innerHTML`; full-page spinners on initial load; dashboard/chat Framer animations not reduced-motion aware; notifications refetch on every pathname change; cart/checkout sequential sub-fetches; routine add-all sequential; image uploads base64 JSON with no size cap in chat.
- **Evidence:** grep `next/image` zero; `product-card.tsx:101-125`; `shop/[slug]/page.tsx:213,254`; `store-navbar.tsx:117-149`; `home-client.tsx` motion; `chat/page.tsx` upload/base64; `checkout/page.tsx:113-185`; `routine/page.tsx:901-906`.
- **Root cause:** Starter-style raw `<img>`/effect fetching; no image/perf conventions.
- **Recommended solution:** Adopt `next/image` with sizes/priority/dimensions and real placeholders; replace innerHTML fallbacks; skeleton layouts with stable chrome; parallelize data loads; batch routine add; debounce/refetch notifications only when needed; reduce-motion wrapper.
- **Affected files:** Global components/pages listed above, `next.config.ts`.
- **Complexity:** M–L

### P2-11 — Schema lacks variants, brand, product attributes and structured inventory
- **Category:** Data model
- **Severity:** P2
- **Page/component:** `prisma/schema.prisma`, seller/product UI
- **Description:** Single price/stock per Product; no size/volume/shade variants, variant SKU/barcode, per-variant stock or images; no Brand entity; skinType/concerns comma strings; ingredients one text field; no normalized attributes/claims; no product options. The UI therefore cannot offer variant selection, per-variant availability, brand pages/filters or key-active vs full-INCI presentation.
- **Evidence:** `schema.prisma:169-222`; comment line 183 refers to non-existent `ProductSkinType`; product forms/PDP accordingly.
- **Root cause:** MVP schema intentionally flat; UI audit expectations now exceed it.
- **Recommended solution:** Prioritise a minimal `ProductVariant` (name/size, sku, price override, stock, optional image) and structured `ProductSkinType`/concern join or JSON attributes; add Brand only if marketplace positioning requires distinct brand vs seller; migrate existing products as single default variant. Do not fake fields in frontend.
- **Affected files:** `prisma/schema.prisma`, migrations, product APIs/forms/PDP/cart/order snapshots.
- **Complexity:** L

### P2-12 — Dead or underused data paths should be wired or removed
- **Category:** Data / Maintenance
- **Severity:** P2
- **Page/component:** Backend/UI contract
- **Description:** `RecentlyViewed` has no write/read; `/api/recommendations` unused; ActivityEvent weight/query ignored; shippingFee/discount/currency/paymentRef/Txn always default; ProductImage.altText never set; Routine.description unused; Address.addressLine/district/province/country unused; `User.deliveryCity/State/Postal` drift; `paymentRef`/`paymentTxnId` never populated; admin/seller filters/params unused.
- **Evidence:** Greps/notes in Section D.
- **Root cause:** Incremental schema growth without contract cleanup; dead fields/tables left in place.
- **Recommended solution:** Decide per field: wire into UI/API or remove from schema/types. Start with RecentlyViewed, recommendations, shippingFee policy, ProductImage.altText, Address cleanup and seller storeSlug/profile visibility.
- **Affected files:** `prisma/schema.prisma`, `src/lib/**`, `src/app/api/**`, affected pages.
- **Complexity:** M

### P2-13 — Auth/form error handling, landscape layout and dead decoration need polish
- **Category:** Auth UX / Polish
- **Severity:** P2
- **Page/component:** `(auth)` pages
- **Description:** Forgot-password catch sets `sent=true` so error never shown; `reset-password` depends on thrown vs returned error; errors lack role=alert/low contrast; fixed min-heights overflow landscape; left brand panel uses undefined animation classes and generic blobs/empty avatar circles; heading order h2 before h1; nested Link>Button duplicates.
- **Evidence:** `forgot-password/page.tsx:53-56,209-213`; `reset-password/page.tsx:314-326`; `sign-in/page.tsx:86,91-97,212-216`; screenshots at 1440.
- **Root cause:** Form states handled locally per page; no shared auth shell/form.
- **Recommended solution:** Shared AuthShell and FormError; surface failure distinctly without leaking whether account exists (e.g. generic error for request failure vs sent success); validate Better Auth return shape; responsive min-height (`min-h-dvh`/no fixed); remove dead classes; fix heading order/live regions.
- **Affected files:** `src/app/(auth)/**`, `globals.css`.
- **Complexity:** S–M

### P2-14 — Map controls and geolocation interaction need accessibility/motion fixes
- **Category:** Accessibility / Checkout
- **Severity:** P2
- **Page/component:** `delivery-map.tsx`, `delivery-map-picker.tsx`
- **Description:** Auto geolocation prompt on mount; search placeholder-only; icon-only zoom/live/expand buttons rely on `title`; expanded map portal lacks dialog semantics/focus trap; toggle lacks `aria-pressed`; map `flyTo` animates regardless of reduced motion; fixed `calc(100vh-260px)` height cramped on mobile; map drag/click has no keyboard equivalent (search is fallback).
- **Evidence:** `delivery-map.tsx:52-58,126-140,420-500,614-674`; `delivery-map-picker.tsx:12`.
- **Root cause:** Map component built as isolated widget without shared dialog/control primitives.
- **Recommended solution:** Explicit “Use my location” button; labelled controls with aria-pressed; shared dialog for expand; reduced-motion media check before flyTo; responsive height; accessible search input label and result announcements.
- **Affected files:** `src/components/delivery-map.tsx`, `delivery-map-picker.tsx`, checkout layout/page.
- **Complexity:** M

### P2-15 — Buyer dashboard uses fake tiles, broken profile CTA and redundant chrome
- **Category:** Buyer UX / Data presentation
- **Severity:** P2
- **Page/component:** `/shop/dashboard`
- **Description:** “AI Active” and “Saved” are hardcoded; order count is page length; “+ Set your Skin Type” loops through onboarding redirect; undefined CSS tokens make dates near-invisible; recommendation scorer is naive/limited; gradient hero + 4 stat cards generic; duplicate Link/Button controls for same actions.
- **Evidence:** `dashboard/page.tsx:86-150,157-178,216-221,232-295,345-415`; rendered 1440 and mobile 390.
- **Root cause:** Dashboard built with placeholder metric data before real account summaries existed; client-only scoring duplicated API.
- **Recommended solution:** Real summary values from API (or omit if empty), fix skin-type CTA, use server recommendations with taxonomy, define tokens/fix contrast, remove duplicate controls, align visual language with editorial system.
- **Affected files:** `src/app/shop/dashboard/page.tsx`, `src/app/api/profile/route.ts`, `src/app/api/recommendations/route.ts`.
- **Complexity:** M

## P3 — Minor polish or refinement

### P3-01 — Error/not-found shells are duplicated and lack navigation/announcement
- **Category:** Consistency / Accessibility
- **Severity:** P3
- **Page/component:** `error.tsx`, `not-found.tsx`, `global-error.tsx`
- **Description:** Same inline-styled shell copied three times with raw hex; no shared tokens; 404 has no header/search; global error uses system font; no focus/alert semantics. Works but drifts.
- **Evidence:** files quoted above; rendered 404 earlier per implementation report; code inspection.
- **Root cause:** Error boundaries created during remediation without shared layout component.
- **Recommended solution:** Shared error layout with tokens, optional header and focus/alert handling; keep global-error minimal but token-consistent.
- **Affected files:** `src/app/error.tsx`, `not-found.tsx`, `global-error.tsx`.
- **Complexity:** S

### P3-02 — Minor labels and copy inconsistencies
- **Category:** Copy / Polish
- **Severity:** P3
- **Page/component:** Seller products/admin/orders, auth, home, admin
- **Description:** Filter label `OUT OF_STOCK` contains raw underscore; admin order breakdown uses `RETURN_REQUESTED`; “Upload Images (Stored locally in /uploads)” leaks internals; price placeholders `29.99/24.99` imply non-NPR currency; duplicate “NPR 5120.00”/“NPR 5120.00 this month” on dashboard; empty notifications says “You are all caught up” with no items; duplicated order number in detail header; “Close Order” closes modal not order; “Suman Subdei” seed typo.
- **Evidence:** Rendered pages/code lines cited in page sections.
- **Root cause:** Copy not reviewed as product surface; label maps ad hoc.
- **Recommended solution:** Central label maps and copy pass; remove internal implementation terms and raw enum strings; write clear modal button labels (“Close”).
- **Affected files:** Seller/admin/order/notification files, seed data.
- **Complexity:** S

### P3-03 — Dead CSS, unused code, inert dark mode and stale token artifacts
- **Category:** Maintenance
- **Severity:** P3
- **Page/component:** Global
- **Description:** `.skeleton`, `.btn-premium/.btn-accent/.btn-glass/.input-premium`, `.gradient-mesh` (overridden), glass/dark tokens, many keyframes/ambient keyframes unused or unapplied; `dark:` classes exist with no `.dark` token block; unused imports/state in home, image upload, etc.
- **Evidence:** `globals.css` unused classes; `@custom-variant dark` with no dark vars; browser/component checks.
- **Root cause:** Iterative design exploration left unused styles.
- **Recommended solution:** Remove dead CSS/animations/imports during token consolidation; either implement real dark tokens or delete dark variants.
- **Affected files:** `src/app/globals.css`, `home-client.tsx`, `image-upload.tsx`, misc.
- **Complexity:** S

---

# I. Recommended Implementation Roadmap

## Ordering principle

Do not begin with a visual restyle. First remove the usability/functional breaks and establish authoritative data/visibility rules, then standardize the design system, then redesign pages and add polish. Every phase should end with browser checks at **320, 375, 390, 430, 768, 1024, 1280, 1440**, keyboard-only pass, and a data assertion for the affected route.

## Phase 1 — Critical fixes (P0, plus immediate trust/role blockers)

**Goal:** Make the app safe and usable to complete core tasks on every viewport.

1. **Storefront header + mobile navigation** (`P0-01`): mobile-first header; drawer with labelled controls; fit check at 320/390/768.
2. **Seller/admin responsive shell** (`P0-02`): shared collapsible sidebar/top bar, table scroll/card fallback, URL-synced admin nav.
3. **Orders & returns**
   - `P0-03`: order cards link to detail; complete status map; surface tracking.
   - `P0-04`: use base order status/return fields for seller return workflow; reason input; tests.
4. **Single public seller/product visibility policy** (`P0-05`): align product list/detail, shop APIs, cart and checkout; correct `/shops` claims and counts.
5. **Role/onboarding correctness and trust blockers while in this phase**
   - `P1-11`: seller role choice/seller layout guard + callbackUrl preservation (prevents customers landing in broken seller/empty states).
   - `P1-12`: remove fabricated trust claims and dead legal/support links; add policy pages or hide links before release.
   - `P1-22`: replace misleading catalog/shop media and test-shaped fixture artifacts if this build is demo-facing.

**Dependencies:** Shared header/shell decisions should be made once for buyer/seller/admin; visibility policy must be implemented server-side before UI copy is corrected. No page-level restyle in this phase.

**Exit criteria:** No horizontal overflow at 320/390/768 on storefront; seller/admin core tables usable at 390+; buyer can open every order detail and see correct status/tracking; seller can approve/reject a seeded return; unverified seller products are never purchasable or falsely certified.

## Phase 2 — Structural UI/UX and data-contract fixes

**Goal:** Make discovery, personalisation, checkout and order data truthful and connected end to end. Can start alongside Phase 3a for tokens after P0s are stable.

1. **Catalog/search/server filtering & pagination** (`P1-09`): server-driven shop, routine picker, recommendations; URL state; ingredient search; SEARCH activity.
2. **Taxonomy & personalisation** (`P1-10`): canonical skin type/concern IDs across onboarding/profile/products/routines/dashboard; migrate legacy values.
3. **Product detail & wishlist** (`P1-07`, `P1-08`): stock/quantity cap, review eligibility, verified review info, wishlist control/state; preserve navbar/loading shell.
4. **Product authoring & seller data integrity** (`P1-13`, `P1-14`, `P1-15`): shared create/edit form, no fake defaults, real specialty column, accurate dashboard metrics.
5. **Order integrity & admin operations** (`P1-16`, `P1-17`): snapshots canonical, fulfillment/return/refund state, resync modal, valid status transitions, category/product/review management, audited impersonation, admin error/pagination states.
6. **Checkout & success flow** (`P1-18`, `P2-01`): route to success, single-order fetch, parallel checkout data, address persistence/validation, real shipping/policy copy.
7. **Account reliability** (`P1-19`), **chat accessibility** (`P1-20`), **notifications robustness** (`P2-04`).
8. **Address/schema decisions** (`P2-11`, `P2-12`): decide variant/brand/attribute scope and remove or wire dead fields; update APIs/forms/order snapshots accordingly.

**Dependencies:** Requires Phase 1 visibility/order fixes; schema migrations (variants/address/taxonomy) need a compatibility plan and seed/test updates. Avoid broad visual changes while API shapes are still moving.

## Phase 3 — Design system standardization

**Goal:** One source of truth before page-level visual changes.

1. **Tokens & typography** (`P1-01`, `P1-02`): warm palette in `@theme inline`; remove local `C` blocks/raw hex; define font roles and missing utilities; fix heading levels.
2. **Primitive library** (`P1-03`, `P1-04`, `P1-05`): Button/IconButton, Field/Input/Select/Textarea, Badge/StatusBadge, Card, Modal/Drawer, Toast, Empty/Error/Skeleton, Tabs/Menu, Breadcrumb/Pagination, responsive Table, ProductCard shell. Use `UserProfileModal` and routine patterns as reference; existing `@base-ui/react` dependency can supply headless dialog/menu behavior without adding a new dependency.
3. **Accessibility baseline:** fix focus CSS globally, enforce labels/live regions/44px targets, contrast tokens, reduced-motion for JS animation, skip link, `aria-current`.

**Dependencies:** Do token migration with automated checks/screenshots before/after; do primitives before page rewrites so pages consume them. Phase 2 API changes and Phase 3 component changes can proceed in parallel if interfaces are agreed; sequence token codemod only when no large merge conflicts are in flight.

## Phase 4 — Page-level visual and UX improvements

**Goal:** Apply the system page by page, keeping functionality intact.

1. **ProductCard + catalog** (`P1-06`, `P1-09` UI, filter bar, empty/error states).
2. **Product detail** (`P1-08` visual/info): gallery, buy box, ingredients accordion, delivery/returns, reviews.
3. **Home** (`P2-07`): hero visual, real product/seller proof, session CTAs, footer.
4. **Cart / Checkout / Success** (`P2-01`, `P2-02`): compact line items, mobile summary, labelled controls, success page.
5. **Orders & order detail** (`P2-03`): status cards/timeline, tracking, return/refund detail.
6. **Account / Wishlist / Notifications / Dashboard** (`P1-07`, `P1-19`, `P2-04`, `P2-15`): single account layout, real tiles, state correctness.
7. **Seller / Admin surfaces** (`P2-08`, `P2-09`): density/context, nav naming, overview decision cards, settings.
8. **Shops directory/detail, auth/onboarding screens** (`P2-05`, `P2-13`): error states, covers, restrained auth decoration, responsive forms.
9. **SEO/performance conversion** (`P1-21`, `P2-10`): server components/metadata/JSON-LD, `next/image`, skeletons.

**Dependencies:** Requires Phase 3 components and the Phase 2 data contracts; page work should be incremental PRs with route-level before/after screenshots.

## Phase 5 — Micro-interactions and final polish

1. Toasts/undo for cart/wishlist/addresses; loading and success transitions; skeleton refinement.
2. Accessible micro-states (focus, pressed, selected, disabled), reduced-motion timing tokens, hover/touch feedback.
3. Copy/format polish (`P3-02`), dead CSS cleanup (`P3-03`), error/404 shared layout (`P3-01`), empty-state illustrations/icons using one system.
4. Final QA: screen-reader pass, keyboard-only purchase journey, real-device mobile (iOS/Android) keyboard/checkout/map/chat, Lighthouse/perf, 320–1440 visual regression.

## Safest execution sequence (condensed)

1. P0-01 → P0-02 → P0-03/P0-04 → P0-05 (blocks all other mobile/trust work).
2. P1-11/P1-12/P1-18/P1-22 (trust, role, checkout confirmation, data/media cleanup).
3. Token + primitive layer (P1-01..05) in parallel with API/data-contract work where non-overlapping.
4. Discovery/PDP/wishlist/checkout/orders/seller/admin functional UX (P1-06..21, P2-01..15).
5. Page-level visual polish and micro-interactions (home, cards, dashboards, auth, error pages).
6. Final cross-product consistency audit and regression checks.

**Do not** introduce a new UI library, rewrite the routine builder, or start a visual rebrand. Reuse installed dependencies (`lucide-react`, existing `@base-ui/react` primitives, Tailwind 4/CSS variables) and the strong existing backend/optimistic patterns.
