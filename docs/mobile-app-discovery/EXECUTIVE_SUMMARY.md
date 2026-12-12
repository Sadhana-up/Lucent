# EXECUTIVE_SUMMARY.md

## 1. Existing Product Overview

**Product name:** Lucent (also branded "Lucent AI Nepal" / "Lucene AI Nepal")

**Product type:** AI-powered skincare assistant web application (Next.js 16 + FastAPI/Google ADK)

**Core value proposition:** Upload a skin photo, answer questions about your routine, get AI-powered skin analysis and personalized product recommendations from a curated marketplace of skincare products.

**Target market:** Nepal (NPR currency, Khalti payment gateway, Nepali phone validation, `.com.np`-style domain `lucentnepal.com`)

**Repository:** `/mnt/e/Lucent` — monorepo containing Next.js frontend, FastAPI chat backend, PostgreSQL database, Docker deployment, Nginx reverse proxy.

## 2. Current Application Maturity

| Dimension | Status | Evidence |
|---|---|---|
| Authentication | [VERIFIED] Working | Better Auth v1.6.22, email/password, Google OAuth, email OTP, session in DB |
| User roles | [VERIFIED] Working | CUSTOMER, SELLER, ADMIN roles; role-based route protection |
| Product catalog | [VERIFIED] Working | Full CRUD for sellers, public browsing, search, filter |
| Shopping cart | [PARTIALLY IMPLEMENTED] | localStorage only (client-side), not server-persisted |
| Checkout / payments | [PARTIALLY IMPLEMENTED] | Khalti (Nepal) hosted checkout, no webhook verification endpoint found |
| AI chatbot | [PARTIALLY IMPLEMENTED] | FastAPI + Google ADK streaming, but single shared user_id="web-client", in-memory sessions only |
| Image analysis | [PARTIALLY IMPLEMENTED] | ADK vision via Gemini, local filesystem uploads only |
| Product recommendations | [PARTIALLY IMPLEMENTED] | AI calls `search_products` tool (read-only DB query) |
| Order management | [PARTIALLY IMPLEMENTED] | Order creation, status tracking, seller views |
| Email / password reset | [VERIFIED] Working | Resend + Better Auth email OTP |
| Account deletion | [PARTIALLY IMPLEMENTED] | Better Auth `deleteUser` enabled but no UI flow |
| Subscriptions | [MISSING] | No subscription model, no recurring billing |
| Push notifications | [MISSING] | No notification infrastructure |
| Conversation history | [MISSING] | ADK InMemoryRunner; no DB persistence, no list/resume API |

**Overall maturity:** MVP/prototype-grade. Core auth and catalog work, but chat, payments, and image handling have significant production gaps for a mobile release.

## 3. Proposed Mobile Scope

**In scope (P0-P1 for initial release):**
- Native Expo (React Native) application
- Reuse existing backend API where mobile-compatible
- Better Auth Expo integration (session/token-based, not cookie-based)
- AI chat with streaming (SSE relayed through existing Next.js proxy)
- Skin image capture/upload via Expo Camera / Image Picker
- Product catalog, details, search, filter
- Shopping cart (server-persisted, replacing localStorage)
- Physical product checkout via existing Khalti API
- User profile, skin profile, onboarding
- Order history
- Logout / password reset

**Out of scope for v1 (P2-P3):**
- Apple In-App Purchase / Google Play Billing (no digital subscriptions exist)
- Seller dashboard (mobile-first product is buyer-focused)
- Admin dashboard
- Push notifications
- Subscriptions / premium AI tiers
- Conversation history list (requires new backend work)

## 4. Recommended Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Expo Mobile App (React Native)           │
│  • Expo Router  • TanStack Query  • Zustand  • SecureStore  │
└─────────────────────────────────────────────────────────────┘
                              │ HTTPS (Bearer token)
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              Next.js API Routes (existing, port 3000)       │
│  • /api/auth/[...all]  (Better Auth)                        │
│  • /api/chat           (SSE proxy to FastAPI)               │
│  • /api/products       (catalog CRUD)                       │
│  • /api/orders         (checkout, order history)            │
│  • /api/upload         (image upload)                       │
│  • /api/payment/khalti (Khalti integration)                 │
└─────────────────────────────────────────────────────────────┘
                              │ HTTP + INTERNAL_API_KEY
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              FastAPI Chat Backend (existing, port 8000)     │
│  • Google ADK  • Gemini 3 Flash  • SSE streaming             │
│  • InMemoryRunner (MUST be replaced for production mobile)   │
└─────────────────────────────────────────────────────────────┘
                              │ DATABASE_URL
                              ▼
┌─────────────────────────────────────────────────────────────┐
│              PostgreSQL (existing, Prisma ORM)              │
│  • User, Session, Account, Product, Order, ...              │
└─────────────────────────────────────────────────────────────┘
```

**Key architectural decision:** Keep the existing Next.js + FastAPI backend. Do not rebuild. Add mobile-specific middleware (token auth via Authorization header) alongside existing cookie auth. New mobile-only endpoints where needed (conversation history, device token registration).

## 5. Main Reuse Opportunities

| Capability | Reuse Strategy | Evidence |
|---|---|---|
| User database (PostgreSQL + Prisma) | REUSE AS-IS | `prisma/schema.prisma`, all migrations |
| Authentication (Better Auth) | REUSE AFTER REFACTORING | `src/lib/auth.ts`, `src/lib/auth-client.ts` — cookie-based, needs token/header support for mobile |
| Product catalog API | REUSE AS-IS | `src/app/api/products/route.ts`, `/api/categories`, `/api/products/[slug]` |
| Order API | REUSE AS-IS | `src/app/api/orders/route.ts` |
| Payment (Khalti) | REUSE AS-IS | `src/lib/khalti.ts`, `src/app/api/orders/route.ts` |
| Image upload API | REUSE AFTER REFACTORING | `src/app/api/upload/route.ts` — local FS storage, needs cloud storage for mobile |
| AI chat (FastAPI) | REPLACE session layer | `server/main.py` — in-memory sessions, single user_id; needs DB-backed, multi-user sessions |
| Design tokens | REUSE / ADAPT | `globals-tokens.css`, `src/lib/design-tokens.ts` — colors, spacing, radius |

## 6. Main Gaps

1. **No mobile-compatible authentication.** Better Auth uses `nextCookies` plugin (browser cookies). Expo needs Authorization header Bearer token flow. [BLOCKER]
2. **No conversation persistence.** ADK `InMemoryRunner` loses all conversations on server restart. No API to list/resume conversations. [BLOCKER for chat]
3. **Single shared AI user.** `USER_ID = "web-client"` hardcoded in `server/main.py:185`. Not multi-user. [BLOCKER for chat]
4. **Local filesystem image storage.** `src/app/api/upload/route.ts` writes to `process.cwd()/uploads`. Not suitable for mobile or multi-instance deployment. [BLOCKER for image analysis]
5. **No server-persisted cart.** Cart lives in `localStorage` (`src/app/shop/cart/page.tsx:35`). Mobile needs server-side cart. [P1]
6. **No subscriptions / digital billing.** No Apple IAP / Google Play Billing integration. [P2]
7. **No push notifications.** No Expo Notifications integration, no device token storage. [P2]
8. **CORS wide open** on FastAPI (`allow_origins=["*"]`). [P1 security]
9. **Rate limiting is in-memory** on both Next.js and FastAPI. Won't work across instances. [P2]
10. **No email verification** required (`requireEmailVerification: false`). [P2 security]

## 7. Critical Risks

| Risk | Severity | Mitigation |
|---|---|---|
| Better Auth cookie-only auth breaks on mobile | High | Add token-based auth middleware alongside cookies; research Better Auth Expo integration |
| AI conversation data lost on restart | High | Replace InMemoryRunner with DB-backed session service; add conversation CRUD API |
| Image storage on local filesystem | High | Move to S3/R2 or similar; signed URLs for mobile uploads |
| Khalti is Nepal-only payment | Medium | For physical products, keep Khalti; no mobile wallet integration needed for v1 |
| No mobile app store billing | Medium | No digital products in v1, so Apple/Google IAP not required |
| In-memory rate limiting | Medium | Migrate to Redis or database-backed rate limiting |

## 8. Major Decisions Required

1. **Authentication:** Use Better Auth Expo integration vs. custom token middleware on existing Better Auth?
2. **Image storage:** S3/R2/Cloudinary vs. keep local FS (not recommended for mobile)?
3. **AI session backend:** Migrate FastAPI ADK sessions to PostgreSQL vs. new dedicated conversation service?
4. **Payments v1:** Physical products only via Khalti (no Apple/Google IAP)?
5. **Scope:** Include seller/admin dashboards in mobile v1 (recommended: NO)?
6. **Onboarding:** Which fields are required vs. optional?

## 9. Implementation Strategy

**Phase-based approach:**
1. Phase 0: Discovery & architecture decisions (this document)
2. Phase 1: Backend readiness — fix API contracts, add mobile auth compatibility, fix AI session persistence
3. Phase 2: Expo foundation — project setup, routing, API client, design system
4. Phase 3: Authentication — Better Auth Expo, login/register/logout
5. Phase 4: Onboarding & skin profile
6. Phase 5: Core UI & navigation
7. Phase 6: AI chatbot (streaming)
8. Phase 7: Skin image capture & analysis
9. Phase 8: Product discovery & recommendations
10. Phase 9: Skincare routines
11. Phase 10: Commerce & payments (physical products)
12. Phase 11: Notifications & account management
13. Phase 12: Testing & hardening
14. Phase 13: Store submission & launch

**Total reports:** 10 reports in `docs/mobile-app-discovery/`
