# 09 — Cross-cutting and competitive gaps

## A. Mock / hardcoded data presented as real

| ID | Sev / Effort | Status | Evidence / current behavior |
|---|---|---|---|
| XCUT-001 | P1 (P0 if shipped) / M | Mock + Dead | `src/components/skin-analysis-modal.tsx:47-93` — 3 `SAMPLE_PROFILES` with invented hydration/barrier/pigmentation scores, AM/PM routines, "dermatologist" summaries; :107-132 fake 5-stage "scan" via `setInterval` with strings like "Measuring epidermal hydration levels…"; :142-154 uploaded selfie only shown in an `<img>`; :300 fabricated "Lucent Vision Engine v2.4". **Zero imports.** |
| XCUT-002 | P1 / M | Mock — **live** | `src/components/routine-builder.tsx:42-52` — 9 hardcoded `AVAILABLE_PRODUCTS` (fake names/pH/actives), :66-84 four hardcoded conflict `includes()` checks, :94-101 "Routine Balance Index" = `85 − 15×conflicts`, no persistence/user link. Rendered at `home-client.tsx:395`. |
| XCUT-003 | P1 / M | Mock — **live** | `src/components/concerns-matrix.tsx:42-139` — static `CONCERNS_DATA` with invented labels ("Level A Clinical Evidence", "Gold Standard", "FDA Approved Skin Protectant", :48,49,59,96), no catalog lookup or citations. Rendered at `home-client.tsx:396`. |
| XCUT-004 | P2 / S | Mock + Dead | `src/components/daily-checklist.tsx:40-48` fixed 7 items with AM pre-completed; :71-84 hardcoded "7-Day Streak"; toggle is `useState` only. Zero imports. |
| XCUT-005 | P2 (P1 if shipped) / M | Mock + Dead | `src/components/skin-journey-slider.tsx:45-94` — 4 milestones with invented deltas (+18%→+76% hydration), Unsplash stock photos as before/after, fabricated dermatologist quotes; :106 "Clinical Progress Simulator". Zero imports. |
| XCUT-006 | P2 / S | Mock + Dead | root `LandingPage.tsx:122-141,467-513` fake testimonials; :283-329 fake skin-profile card. Zero imports. |
| XCUT-007 | P1 / S | Mock — **live** | `src/app/shop/[slug]/page.tsx:260-266` uses `avgRating || 5` (fake 5.0 for zero reviews); :350-359 unconditional "Dermatologist Approved Ingredients"/"Fast Verified Shipping"; :400,489,506 "Formulation Verifications"/"Verified Customer" fallback copy. |
| XCUT-008 | P2 / S | Hardcoded — live | `src/app/seller/dashboard/page.tsx:148` `{label:"Store Status", value:"Active"}` ignores `isVerified`. |
| XCUT-009 | P2 / S | Mock label — live | `src/app/admin/page.tsx:380-389` "Real-time Order & User Logs" + `REALTIME` chip but stats fetched once (:113-129), no polling/WebSocket/EventSource. |
| XCUT-010 | P2 / S | Hardcoded — live | `src/app/shop/cart/page.tsx:218-220` Shipping always "Free"; no shipping rules (only `NEPAL_PROVINCES` in `src/lib/utils.ts:26-34`). |

## B. Reviews, ratings, trust

| ID | Sev / Effort | Status | Evidence |
|---|---|---|---|
| XCUT-011 | **P0** / S-M | Broken — live | Two divergent review APIs: ungated `api/reviews/route.ts:31-82` (no purchase check/rate limit/`isVerified`) used by live page (`shop/[slug]/page.tsx:66-85`); gated `api/products/[slug]/reviews/route.ts:8-20,84-153` + correct `product-reviews.tsx:43-107` are dead code. "Verified" copy unsupported. (Alias: API-004, BUY-003.) |
| XCUT-012 | P1 / M | Missing | Review model has only rating/comment/isVerified (`schema.prisma:249-264`); no images, helpful votes, histogram, sort/filter or skin-type/concern filter — live list is reverse-chronological (`shop/[slug]/page.tsx:480-502`). Searched `skinType|similar|concerns` in review code = none. |
| XCUT-013 | P1 / M | Partial | Only trust badge is seller `isVerified` (`shop/[slug]/page.tsx:245-252`); no dermatologist-verified product/ingredient badge, authenticity guarantee or secure-payment block. Admin copy hints at "verify laboratory purity" (`admin/page.tsx:475`) but no product field/API exists. |

## C. Search, personalization

| ID | Sev / Effort | Status | Evidence |
|---|---|---|---|
| XCUT-014 | P1 / M | Partial | Shop filters client-side over title/description/skinConcerns (`shop/page.tsx:56-71`); API params unused by UI; placeholder promises ingredients (:138) but neither layer searches them. No concern/brand/price/rating/availability/clean/vegan facets, sorting, facet counts, URL-persisted filters, typo tolerance or relevance ranking. |
| XCUT-015 | P1 / M | Partial/Missing | `User.skinType`/`onboardingCompleted` collected but never consumed (grep across `src/`); chat forwards only session/message/images (`api/chat/route.ts:79-83`), backend `USER_ID="web-client"` (`server/main.py:186`); no onboarding quiz in signup (`(auth)/sign-up/page.tsx:50,183-245`). |
| XCUT-016 | P2 / S | Partial (hidden strength) | Genuine ingredient-aware search exists **only in AI chat** (`server/tools/product_search.py:118-330`, mandated by `system_instruction.py:32-54`), not exposed to storefront, sign-in-gated and IP-rate-limited. |

## D. SEO, i18n, accessibility

| ID | Sev / Effort | Status | Evidence |
|---|---|---|---|
| XCUT-017 | P1 / S | Partial | Present: root metadata (`layout.tsx:24-53`), home JSON-LD (`page.tsx:5-56`), product sitemap (`sitemap.ts:7-44`), robots, site OG image. Missing: `generateMetadata` (zero hits); product/shop pages are `"use client"` so cannot export metadata → no per-product title/description/canonical/OG/Product JSON-LD; sitemap omits `/shops` routes; no social-share links (`share`/`navigator.share` = 0 hits). |
| XCUT-018 | P2 / M | Partial/by design | No i18n framework/dictionaries/locale routes (`i18n|useTranslation|locale|hreflang` = 0 hits); NPR hardcoded (`src/lib/utils.ts:8-10`); currency-less Float prices; Nepal-only phone/province list (`utils.ts:12-34`); `<html lang="en">` and OG `en_US`. |
| XCUT-019 | P1 / M | Partial/Broken | Good: `htmlFor` on auth forms, `aria-label` on address buttons, product image alt, focus-visible rings. Broken: interactive `<div onClick>` without role/tabIndex/keyboard handler (`routine-builder.tsx:157-171`, `daily-checklist.tsx:110-118,155-163`, `concerns-matrix.tsx:175-190`, `home-client.tsx:106-109`); star buttons lack aria-label (`shop/[slug]/page.tsx:430-443`); shop search input/select unlabeled (`shop/page.tsx:136-143,155-167`); modals lack `role="dialog"`/focus trap/Escape (`user-profile-modal.tsx:49-58`); no skip link; muted text below WCAG AA; mobile has only 2 `accessibilityLabel`s (`index.tsx:217,224`). |

## E. Notifications, email, legal, retention features

| ID | Sev / Effort | Status | Evidence |
|---|---|---|---|
| XCUT-020 | P2 / M | Partial | Resend wrapper solid (`src/lib/email.ts:5-10,23-65`); seller new-order, order-update and buyer receipt templates (:87-171,176-219,230-311,317-359) wired to Khalti return (`payment/khalti/return/route.ts:97-98`); auth reset+OTP (`auth.ts:44-65,218-239`). Missing: welcome, abandoned cart, review request, back-in-stock, replenishment, marketing, unsubscribe/preferences, physical mailing address; no verification email because `requireEmailVerification:false`. |
| XCUT-021 | P1 / M | Missing | No push/in-app system: `expo-notifications`, FCM, OneSignal, Web Push, notification center or unread badge anywhere; mobile only Haptics (`cart.tsx:75`, `chat.tsx:469`) and an empty-inbox icon (`dashboard.tsx:576`); admin only a local toast (`admin/page.tsx:108-111`). |
| XCUT-022 | **P0** / S | Missing | No privacy/terms/returns/shipping/FAQ/help/contact/about route in `src/app/**/page.tsx`; every footer link is `href="#"` (`home-client.tsx:543-581,590-595`, `LandingPage.tsx:569-580`); forgot-password claims "24/7 support available" (`(auth)/forgot-password/page.tsx:153`) with no channel. Compliance blocker for payments/addresses. |
| XCUT-023 | P1 / S | Missing | No cookie/consent banner or preference control (`cookie|consent|gdpr` = 0); cart uses localStorage with no notice. |
| XCUT-024 | P1-P2 / M-L | Missing | No loyalty/rewards, referrals, gift cards, social sharing, wishlist/favorites, subscription/replenishment, samples, community Q&A, virtual try-on, shade finder/color match, SPF/sun tracking, ingredient glossary or size/shade guidance. Closest signals: category "Sunscreens & SPF" (taxonomy only) and seller badge. |
| XCUT-025 | P1 / M | Missing | No product analytics instrumentation: no GA/gtag, Mixpanel, Amplitude, PostHog, Segment, Firebase Analytics or `track()` calls; "analytics" = internal admin KPI page only. No funnel events → personalization claims cannot be measured. |

## F. Maintenance / drift

| ID | Sev / Effort | Status | Evidence |
|---|---|---|---|
| XCUT-026 | P2 / S | Broken maintenance | Confirmed zero-import modules: `shop/shop-client.tsx:61`, `shop/[slug]/product-detail-client.tsx:62`, `components/product-reviews.tsx:43`, `LandingPage.tsx:145`, `daily-checklist.tsx:39`, `skin-analysis-modal.tsx:100`, `skin-journey-slider.tsx:96`. Duplicated logic drifted: dead detail uses `MAX_QUANTITY_PER_PRODUCT` (:22,69-70), live one doesn't (`shop/[slug]/page.tsx:314-330`). |
| XCUT-027 | P2 / M | Partial/drift | `mobile/src/lib/types.ts:1-177` hand-mirrors Prisma with no codegen; mobile `Order.status` union (:103) omits CONFIRMED/RETURN_REQUESTED/RETURNED/REFUNDED from `src/lib/orders.ts:3-13`; mobile `Review` (:42-54) lacks `isVerified`. Casing: unused enum vs lowercase roles, seed skin types lowercase vs capitalised UI chips vs `"All Skin Types"` default; `status:"ACTIVE"` uppercase. Three conflicting green palettes (`home-client.tsx:29`, `shop/page.tsx:10`, `LandingPage.tsx:23`). `next.config.ts:7-9` sets `typescript.ignoreBuildErrors:true`, masking drift. |

---

## G. Competitive benchmark (2025–2026)

**Directly re-fetched by the lead agent during this audit:**
- **Nykaa — Skin Scan** ([CNBC TV18, 18 Nov 2025](https://www.cnbctv18.com/business/nykaa-launches-ai-based-skin-scan-feature-for-personalised-skincare-picks-19765404.htm)): selfie with real-time camera tracking; up to 15 scored parameters (dark spots, firmness, radiance, pores, oiliness, hydration, acne, redness, texture, under-eye); visual map on photo, 1–100 scores; **scores tracked over time**; trained on 70k medically graded images; estimated skin age; recommendations tied to each concern.
- **Dermstore** ([build-your-own-routine page](https://www.dermstore.com/c/build-your-own-routine/skin-type/)): "Build Your Routine by Skin Type", "Shop By Ingredient" (Vitamin C, Retinol, Niacinamide, Ceramides…), "Shop By Concern", "Shop By Skin Type", SPF bands, Dermatologist-Approved collection, "Ask Derm AI", ingredient index, auto-replenishment, rewards, wishlist, gift cards, full help/returns/shipping/legal footer including accessibility statement.
- **Ulta Beauty** ([ulta.com](https://www.ulta.com/company/quazi)): skin-care quiz, foundation quiz, dermatologist-recommended collections, rewards, wishlist, gift cards, store pickup, community. (The fetched page did not surface the Quazi AI content directly; that specific claim comes from the cross-cutting workstream's secondary sources and is marked Unverified here.)

**Collected by the cross-cutting workstream (secondary sources; links recorded, not re-fetched by the lead agent):**
- **Sephora** — Beauty Profile / Shade Finder quiz, Virtual Artist AR try-on, Beauty Insider Community, replenishment prompts, gift cards/trial sizes: [shade match](https://www.sephora.com/beauty/makeup-color-match), [personalization](https://www.sailthru.com/sephora-app-personalization/), [AI transformation](https://aimmediahouse.com/retail/inside-sephoras-ai-driven-beauty-transformation).
- **Ulta Quazi AI** — personalized search, recommendations, replenishment reminders: [ulta.com/company/quazi](https://www.ulta.com/company/quazi), [app](https://play.google.com/store/apps/details?id=com.ulta).
- **Amazon Beauty** — AI shopping guides, AR try-on, in-store skin analysis of 15 concerns, personalized routine analyzer: [CEW](https://cew.org/beauty_news/amazon-beautys-innovation-playbook-exclusive-tech-trendspotting-and-personalized-shopping), [About Amazon](https://www.aboutamazon.in/news/retail/personalised-skincare-routine-with-amazon-skincare-analyzer).
- **INCIDecoder (now INKEEDecoder)** — ingredient encyclopedia with function, typical concentration, evidence links, paste/scan decoder: [comparison](https://getskinbliss.com/blog/best-skincare-scanner-apps-2026-honest-comparison).
- **Skinsort** — skin-profile match score, allergen flagging, routine conflict warnings, deep filters (fungal-acne-safe, fragrance-free), comparisons/dupes: [Marie Claire](https://www.marieclaire.co.uk/beauty/skincare-apps), [Yarai](https://yarai.app/best-skincare-apps-2026).
- **Yuka** — barcode-first hazard score across ~2M products; deliberately no personalization/routine: [comparison](https://getpori.app/blog/best-skincare-ingredient-checker-apps).

**Parity features expected of a 2026 marketplace:** per-product SEO/OG, faceted search + sort, verified-buyer reviews with photos, legal/help/FAQ, cookie consent, email+push+in-app notifications, loyalty/rewards, gift cards, accessible flows, analytics instrumentation.

**Skincare-specific differentiators available to Lucent:** ingredient-aware search + conflict checks, skin-profile filtering/quiz, reviews from similar skin profiles, routine builder + progress photos, dermatologist-verified badges, SPF/sun tracking, ingredient glossary/education, community Q&A, virtual try-on/shade find, subscription/replenishment. Try-on/shade find are lower priority for a skincare-only catalog.

---

## H. Ranked differentiator recommendations

| # | Recommendation | Class | Effort | Rationale / dependencies |
|---|---|---|---|---|
| 1 | Replace the mock review path with the existing gated one; add `ReviewImage`, helpful votes, similar-skin filter | Trust parity + differentiator | S–M | P0 XCUT-011; correct code already exists and is dead. Similar-skin reviews need only a join to `User.skinType` (already stored). |
| 2 | Make the routine builder real: catalog-backed, persisted, check-off progress + dated photos | Differentiator | M | Core brand promise; UX spec exists in `routine-builder.tsx`; conflict rules are S; directly matches Nykaa/Skinsort category. Depends on SCHEMA-07/08/02. |
| 3 | Onboarding quiz → skin profile → filtering/recommendations | Differentiator | S–M | Highest leverage per line of code: fields already in schema/auth/seeder but unused; unlocks #1, #2, #4. |
| 4 | Ingredient-aware shop search + "audit my routine" conflict check | Differentiator | M | Sephora/Ulta don't do this; Skinsort/Yuka do but have no checkout. Lucent's `search_products` tool is a primitive prototype to promote. |
| 5 | Legal/help/FAQ/returns/shipping pages + cookie consent + real footer links | Parity/compliance | S | P0 XCUT-022/023; smallest change with largest risk reduction before payments/marketing. |
| 6 | Per-product SEO metadata + `Product` JSON-LD + product OG | Parity/acquisition | S | Sitemap already submits product URLs that currently land on untitled, card-less pages. |
| 7 | Notification triad: lifecycle email + in-app inbox + Web/Expo push | Parity | M | Transport already built; order state machine rich but silent in-app; drives repeat purchase. |
| 8 | Ingredient glossary/education hub generated from catalog with sources and "works/conflicts with" | Differentiator | M | Replaces fabricated "Level A Clinical Evidence" labels; SEO moat vs INCIDecoder. |
| 9 | Analytics instrumentation (search, view, add-to-cart, checkout, quiz completion, conflicts, rec clicks) | Parity/enabler | S–M | Required to prove any of the above works; currently zero events. |
| 10 | Loyalty/referrals + subscription/replenishment + gift cards | Parity | L | Table stakes; lower priority because it does not differentiate and depends on #7. |
| 11 | Community Q&A / "asked by people with my skin" | Differentiator | L | Needs moderation + critical mass; build after #1–#4 supply profile/social graph. |
| 12 | SPF/sun tracking; virtual try-on/shade finder | Differentiator/conditional | S-M / L | SPF tracking cheap and on-brand; try-on only if color cosmetics are added. |

**Immediate cleanup alongside #1:** delete or clearly label the seven dead mock components (XCUT-001–006, XCUT-026), remove the fake 5.0 default and "Dermatologist Approved" claims (XCUT-007), and remove the "REALTIME" and hardcoded "Active" badges (XCUT-008/009). Leaving them live is a deception risk, not a feature.

---

## Searched-and-absent list
Pages: `src/app/**/page.tsx` (24 files) — no privacy/terms/returns/refund-policy/shipping/faq/help/support/contact/about/blog/glossary/community/wishlist/gift-card/loyalty/subscribe/try-on/shade-finder routes. Code grep across `src/`, `mobile/src/`, `server/`, `prisma/`: notification/push providers, analytics SDKs/`track()`, i18n/locale/hreflang, `generateMetadata`, cookie/consent/gdpr, share APIs, loyalty/referral/gift-card/subscription/replenishment/sample/try-on/shade/glossary/community/Q&A/dermatologist-verified in data models (only marketing copy/mocks), `TODO|FIXME` in source (none). Schema: no ReviewImage, Notification, SkinProfile, Routine, GlossaryTerm, LoyaltyPoint, GiftCard, Subscription, DermatologistVerification. No review helpful/report/sort/skin filter. Emails: only 4 order templates + reset/OTP. Confirmed dead modules listed in XCUT-026. **Unverified:** whether the admin "badge revoke" copy (`admin/page.tsx:475`) is functional — no product verification field or API was found.
