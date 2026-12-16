# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Buyers / Skincare Customers (Primary):** People discovering botanical and active skincare products in Nepal, seeking personalized recommendations based on skin type/concerns, building daily AM/PM routines, consulting the AI skincare advisor (text and photo upload), and purchasing via Cash on Delivery (COD) with OpenStreetMap pin-drop delivery. *(Confirmed from `prisma/schema.prisma`, `src/app/shop/`, `src/app/chat/`, `src/app/onboarding/`.)*
- **Artisan Sellers (Secondary):** Verified botanical apothecaries and skincare brands managing their store profile, formulation catalog, inventory, shipments, carrier tracking, COD cash collection, and customer returns. *(Confirmed from `src/app/seller/`, `SellerProfile`, `OrderFulfillment`.)*
- **Marketplace Administrators (Secondary):** Operators verifying seller applications, moderating catalog categories/products/reviews, managing users and impersonation sessions, and resolving multi-seller orders, returns, and refunds. *(Confirmed from `src/app/admin/`, `AuditLog`.)*

## Product Purpose

Lucent is an AI-assisted skincare and cosmetics marketplace that unifies personalized skin discovery, ingredient transparency, daily routine building, AI skincare consultation, and multi-seller ecommerce operations in a single cohesive product. *(Confirmed from `src/lib/site.ts`, `prisma/schema.prisma`, and user brief.)*

Success means:
- Buyers trust product claims, ingredients, seller verification status, and reviews, and complete discovery-to-COD checkout smoothly on mobile and desktop.
- Returning customers track orders, shipments, returns, refunds, routines, and skin profiles without dead ends or stale state.
- Sellers and administrators operate inventory, fulfillment, verification, and moderation reliably across all screen sizes.

## Positioning

Unlike generic cosmetics storefronts, Lucent connects ingredient-level skin profiling and AI skincare consultation directly to curated, admin-verified botanical apothecaries and a conflict-checking AM/PM routine builder. *(Confirmed from `src/lib/routine.ts`, `src/lib/recommendations.ts`, `src/app/chat/`.)*

## Operating Context

- **Region & Currency:** Nepal marketplace (`NPR` currency, Nepali phone validation `+977-98XXXXXXXX`, 7 Nepal provinces, OpenStreetMap/Nominatim delivery pinning). *(Confirmed from `src/lib/utils.ts`, `src/lib/geo.ts`, `src/components/delivery-map.tsx`.)*
- **Payment Model:** Cash on Delivery (COD) only at launch (`paymentProvider: "cod"`, `reservationExpiresAt: null`). *(Confirmed from `src/lib/order-service.ts`, `src/app/api/orders/route.ts`.)*
- **Authentication:** Better Auth (email/password, Google OAuth, Apple Sign-In when configured, Email OTP, database sessions, admin impersonation). *(Confirmed from `src/lib/auth.ts`.)*
- **AI Consultation Service:** FastAPI/ADK backend proxied via `/api/chat/*` supporting multimodal skin photo uploads and streamed responses. *(Inferred optional local service availability; proxied via `src/app/api/chat/`.)*

## Capabilities and Constraints

- **Seller Verification Policy:** Only `ACTIVE`, non-deleted products from `isVerified: true` sellers may be publicly listed, viewed, added to cart, or checked out. *(Confirmed from `src/lib/order-service.ts` and user brief.)*
- **Purchase-Gated Reviews:** Only verified buyers (`hasVerifiedPurchase`) may submit or update a review (`upsertProductReview` on `(productId, userId)`). *(Confirmed from `src/app/api/products/[slug]/reviews/route.ts`, `src/lib/reviews.ts`.)*
- **Order Integrity:** Orders lock parent rows in PostgreSQL transactions, claim stock atomically, and preserve item snapshots (`titleSnapshot`, `priceSnapshot`, `imageSnapshot`, `sellerIdSnapshot`) plus per-seller `OrderFulfillment` rows. *(Confirmed from `src/lib/order-service.ts`, `prisma/schema.prisma`.)*
- **Shipping Fee Policy (Inferred from codebase):** Current launch configuration charges `shippingFee = 0` (delivery included on COD orders); UI copy must state this transparently without fabricating promotional guarantees. *(Inferred from `prisma/schema.prisma` default `0` and `src/lib/order-service.ts`.)*
- **Image Allowlist:** Product and profile uploads are Sharp-reencoded WebP files stored under `/uploads/<32hex>.webp` or bundled `/seed/...` assets. *(Confirmed from `src/lib/utils.ts`.)*

## Brand Commitments

- **Name & Voice:** Lucent — calm, science-grounded, botanical skincare editorial voice. Clear, honest, plain language without hyped clinical guarantees or fabricated social proof. *(Confirmed from `src/lib/site.ts`, `src/components/home-client.tsx`, and user brief.)*
- **Existing Assets:** `/public/logo.jpeg`, `/src/app/lucene.ico`, seeded product & avatar assets under `/public/seed/`. *(Confirmed from `public/`.)*

## Evidence on Hand

- Seeded PostgreSQL database (`prisma/seed.ts`) with 10 categories, 4 sellers (3 verified, 1 pending verification), 25 products, seeded orders, reviews, and customer profiles.
- Note: Existing `public/seed/` media reuses category image sets across multiple products and contains third-party brand labels in some seed photos (`docs/audits/COMPREHENSIVE_UI_UX_AUDIT.md`); never invent customer counts, ratings, or testimonials in UI copy.

## Product Principles

1. **Truthful Data Always:** Never render fabricated ratings, counts, bios, verification badges, or placeholder metrics.
2. **One Cohesive Product Across Roles:** Buyer storefront, AI consult, seller hub, and admin console share one token system, status vocabulary, and component language.
3. **Mobile-First Precision:** Every buyer, seller, and admin workflow works cleanly from `320px` to `1920px` with ≥44px touch targets and zero horizontal overflow.
4. **Accessibility by Construction:** Semantic landmarks, associated labels, visible focus rings, focus-trapped dialogs, `aria-live` updates, and `prefers-reduced-motion` support everywhere.
5. **Ingredient & Barrier Trust:** Surface real stock, verified purchase reviews, seller verification state, full INCI ingredients, and routine conflict checks clearly.

## Accessibility & Inclusion

- Target WCAG 2.1 AA minimum contrast (≥4.5:1 body text, ≥3:1 large text and UI boundaries), keyboard-only completion of all critical flows, screen-reader announcements for async states/AI streaming, and full `prefers-reduced-motion` support. *(Inferred from user brief and `docs/audits/COMPREHENSIVE_UI_UX_AUDIT.md`.)*
