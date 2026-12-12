# FOUR_WEEK_IMPLEMENTATION_MASTER_PLAN.md

## 1. Project Overview

**Project:** Lucent Mobile — AI-powered skincare assistant (Expo / React Native)
**Source repository:** `/mnt/e/Lucent` — Next.js 16 web frontend + FastAPI/Google ADK chat backend + PostgreSQL
**Target:** Production-grade mobile application (iOS + Android), not a WebView wrapper
**Duration:** 4 weeks (20 working days, 8 hours/day)
**Team assumption:** 1 full-time developer (with notes on 2-developer feasibility)
**Technology stack:** Expo SDK, React Native, TypeScript, Expo Router, Better Auth Expo integration, TanStack Query, Zustand, `expo-secure-store`, `expo-image-picker`, `expo-camera`

---

## 2. Assumptions

| # | Assumption | Rationale |
|---|---|---|
| A1 | One full-time developer (40 hours/week) | Stated in mission requirements |
| A2 | 5 working days per week, 8 hours per day = 160 gross hours | Standard capacity |
| A3 | 70% usable engineering capacity after meetings, code review, debugging, integration overhead = ~112 net hours | Real-world overhead factor |
| A4 | Backend changes are made by the same developer (full-stack) | Single developer assumption |
| A5 | Existing backend is accessible at `CHAT_BACKEND_URL` and Next.js API at `BETTER_AUTH_URL` | Environment variables already configured in docker-compose |
| A6 | Khalti sandbox credentials available for payment testing | Required for payment verification testing |
| A7 | Google Gemini API key available for AI chat | Required for chat testing |
| A8 | No Apple IAP / Google Play Billing in MVP — physical products only via Khalti | No digital subscriptions exist in codebase |
| A9 | Seller and admin dashboards are NOT in mobile MVP | Web-only features; mobile is buyer-focused |
| A10 | Push notifications are POST-LAUNCH | No notification infrastructure exists |

---

## 3. Existing Codebase Findings (Critical for Estimation)

### 3.1 What Works (REUSE AS-IS)
- **Database schema** (`prisma/schema.prisma`): User, Session, Account, Product, Order, OrderItem, Review, Category, SellerProfile — all with indexes and relations.
- **Product catalog API** (`src/app/api/products/route.ts`): GET with search, category, skinType, price filters. Stateless.
- **Product detail API** (`src/app/api/products/[slug]/route.ts`): Full product with images, reviews, seller.
- **Categories API** (`src/app/api/categories/route.ts`): Auto-seeds defaults.
- **Better Auth backend** (`src/lib/auth.ts`): v1.6.22, email/password, Google OAuth, email OTP, admin RBAC, database-backed sessions, rate limiting.
- **Khalti payment client** (`src/lib/khalti.ts`): `initiateKhaltiPayment`, `lookupKhaltiPayment` — server-side only.

### 3.2 What Is Broken / Incomplete (BLOCKERS)
1. **Authentication is cookie-only** (`src/lib/auth.ts:244` `nextCookies()` plugin; `middleware.ts:16-18` reads `better-auth.session_token` cookie). React Native cannot use browser cookies. **Must add Bearer token auth.**
2. **AI chat sessions are in-memory and single-user** (`server/main.py:185` `USER_ID = "web-client"`, line 233 `InMemoryRunner`). Sessions lost on server restart; all users share one conversation namespace. **Must replace with DB-backed multi-user sessions.**
3. **Image storage is local filesystem** (`src/app/api/upload/route.ts:23` `process.cwd()/uploads`). Not suitable for mobile or multi-instance deployment. **Must migrate to cloud storage.**
4. **No payment verification** — Khalti return callback (`/api/payment/khalti/return/route.ts`) missing; order status never verified server-side.
5. **No conversation persistence API** — ADK `InMemoryRunner` only; no list/resume/delete.
6. **No server-persisted cart** — `localStorage` only (`src/app/shop/cart/page.tsx:35`).
7. **No onboarding flow** — `skinType` and `onboardingCompleted` fields exist but no UI or API.
8. **No account deletion UI** — Better Auth `deleteUser` plugin enabled but no flow.

### 3.3 What Is Mocked
- `src/components/skin-analysis-modal.tsx` — uses hardcoded `SAMPLE_PROFILES`, no real AI.
- `src/components/routine-builder.tsx` — hardcoded products, local state only.
- `src/components/concerns-matrix.tsx` — static ingredient data.
- `src/components/daily-checklist.tsx` — local state only.
- `src/components/skin-journey-slider.tsx` — static before/after images.

---

## 4. Reuse-versus-Build Summary

See `REUSE_VS_BUILD_ANALYSIS.md` for the full matrix.

| Strategy | Count | Est. Hours |
|---|---|---|
| REUSE AS-IS | 9 | 0 |
| REUSE WITH MODIFICATIONS | 8 | 92 |
| REFACTOR BEFORE REUSE | 8 | 102 |
| BUILD FROM SCRATCH | 9 | 180 |
| NOT REQUIRED / POST-LAUNCH | 9 | 0 |
| **Total** | **34** | **374** |

---

## 5. MVP Scope (Four-Week Target)

### Included in MVP

| Feature | Why in MVP | Existing Implementation | New Work | Acceptance Criteria |
|---|---|---|---|---|
| Expo app foundation | Required for all other work | None | New Expo project, Router, API client | App builds on iOS/Android simulators |
| Authentication | Core gate; existing backend is solid | Better Auth v1.6.22 (cookie) | Bearer token middleware + native UI | Register/login/logout/session restore work |
| Onboarding | Data collection for personalization | `skinType`, `onboardingCompleted` fields exist | 7-step UI + API endpoint | Complete onboarding saves profile |
| Home dashboard | Main hub | Product API exists | New UI | Products display; recent chat accessible |
| AI chatbot | Core product experience | FastAPI SSE streaming works | Native UI + conversation persistence | Streamed responses; image attachments |
| Skin image capture | Core differentiator | Upload API exists (local FS) | Camera/gallery + compress + upload | Image uploaded; analysis returned |
| Product catalog | Commerce | GET `/api/products` works | New UI | Browse, search, filter products |
| Product detail | Commerce | GET `/api/products/[slug]` works | New UI | Full product info; add to cart |
| Shopping cart | Commerce prerequisite | localStorage only | Server-persisted cart API + UI | Cart persists across sessions |
| Checkout (physical) | Revenue | Khalti initiate works | Payment verification + mobile flow | Order created; payment verified; confirmation |
| Order history | Post-purchase | GET `/api/orders` works | New UI | Past orders displayed |
| Profile / settings | Account management | Better Auth user model | New UI | View/edit profile; logout; delete account |
| Account deletion | Store compliance requirement | Better Auth `deleteUser` enabled | UI + backend guard | Account deleted; SecureStore cleared |

### Deferred to Full Product / Post-Launch

| Feature | Reason for Deferral |
|---|---|
| Seller dashboard | Web-only; not needed for buyer MVP |
| Admin dashboard | Web-only; not needed for buyer MVP |
| Push notifications | No infrastructure exists; POST-LAUNCH |
| Subscriptions / Apple IAP / Google Play Billing | No digital products exist; physical only in MVP |
| Favorites / saved products | Not core to MVP |
| Review creation | No creation API exists |
| Conversation history list | Requires new backend API; can be v1.1 |
| Offline mode | No offline infrastructure |

---

## 6. Four-Week Roadmap

| Week | Theme | Key Deliverables | Backend Work | Mobile Work |
|---|---|---|---|---|
| Week 1 | Foundation, Backend Readiness, Authentication | Expo foundation; bearer token auth; login/register UI | Bearer token middleware; session from token; CORS fix; debug log fix | Expo project, Router, API client, SecureStore, auth screens |
| Week 2 | Onboarding, Core UI, Chatbot | Onboarding flow; home dashboard; AI chat with streaming | Conversation persistence API; chat multi-user fix | Onboarding screens, tab nav, chat UI, SSE client |
| Week 3 | Skin Analysis, Products, Cart | Camera/gallery; image upload; product catalog/detail; cart | Image storage migration (cloud); cart API | Image picker, compression, product screens, cart UI |
| Week 4 | Payments, Hardening, QA, Release | Khalti payment verification; checkout; order history; account deletion; QA | Payment verify endpoint; Khalti return callback; account deletion guard | Checkout flow, payment WebView, order history, settings, store builds |

---

## 7. Overall Project Estimate

| Metric | Estimate (Hours) |
|---|---:|
| Total estimated hours | 374 |
| Week 1 | 94 |
| Week 2 | 94 |
| Week 3 | 94 |
| Week 4 | 92 |
| Development | 280 |
| Testing | 56 |
| Integration | 28 |
| Release preparation | 10 |
| Contingency (built into PERT) | included |
| One-developer net capacity (160 × 70%) | 112 |
| Two-developer net capacity (160 × 2 × 70% − 20 coordination) | 204 |

**Critical finding:** At one developer, the full 374-hour estimate exceeds the 112-hour net capacity by ~3.3x. The four-week MVP requires scope reduction or a second developer. See Section 12 for the realistic four-week scope.

---

## 8. Resource and Capacity Planning

### One Developer
- Gross hours: 160 (4 weeks × 5 days × 8 hours)
- Overhead (meetings, code review, debugging, integration): ~30%
- Net engineering hours: ~112
- **Feasibility:** The full 374-hour estimate is NOT feasible in 4 weeks with one developer. Scope must be reduced to ~112 hours of net work, or timeline extended to ~10-12 weeks.

### Two Developers
- Gross hours: 320
- Overhead + coordination (~35%): ~208 net hours
- **Feasibility:** Still tight for 374 hours. Would need to defer non-critical features (e.g., payment verification hardening, advanced QA) to post-launch, or extend to ~6 weeks.

### Recommended Approach for Four-Week MVP
- One developer, ~112 net hours
- Focus on: Expo foundation, auth, onboarding, chat, product catalog, basic cart
- Defer: Payment verification (use web checkout redirect), image cloud storage (use local FS for MVP with warning), conversation persistence (single active chat only)
- Full payment verification, cloud storage, and conversation history moved to post-launch or extended timeline

---

## 9. Risk Register

| Risk | Probability | Impact | Mitigation | Affected Week |
|---|---|---|---|---|
| Better Auth cookie-only breaks on mobile | High | High | Add bearer token middleware early (Week 1 Day 3-4) | Week 1 |
| AI InMemoryRunner loses sessions | High | High | MVP: single active chat, no persistence. Post-launch: DB-backed sessions | Week 2 |
| Image local FS not production-ready | High | Medium | MVP: use local FS with warning. Post-launch: S3/R2 migration | Week 3 |
| No payment verification endpoint | High | High | MVP: redirect to web checkout. Post-launch: server-side verify | Week 4 |
| CORS `allow_origins=["*"]` | Medium | Medium | Restrict to known origins (Week 1 Day 1) | Week 1 |
| Debug logging leaks PII | Medium | Medium | Disable in production (Week 1 Day 1) | Week 1 |
| App Store rejection (website wrapper) | Medium | High | Native camera, secure storage, offline cache, push (post-launch) | Week 4 |
| Khalti sandbox unavailable | Low | Medium | Test with mock; verify with production credentials post-launch | Week 4 |
| Scope exceeds capacity | High | High | Explicit MVP scope; defer non-critical features | All weeks |
| OAuth deep link configuration | Medium | Medium | Configure early; test on device simulators | Week 1 |

---

## 10. Critical Path

```
Week 1 Day 1-2: Expo foundation + API client
Week 1 Day 3-4: Bearer token auth backend + Expo SecureStore
Week 1 Day 5: Auth UI (login/register)
Week 2 Day 1-2: Onboarding flow + onboarding API
Week 2 Day 3-4: Chat UI + SSE streaming + conversation API
Week 2 Day 5: Home dashboard + tab navigation
Week 3 Day 1-2: Image picker + camera + compress + upload
Week 3 Day 3-4: Product catalog + detail + cart API
Week 3 Day 5: Cart UI + checkout redirect
Week 4 Day 1-2: Payment verification + order history
Week 4 Day 3-4: Account deletion + settings + QA
Week 4 Day 5: Store builds + release candidate
```

**Critical path:** Auth → Onboarding → Chat → Products → Cart → Checkout → QA → Release

**Parallelizable:** Design system setup (Week 1 Day 2) can run alongside API client (Week 1 Day 3). Image storage migration can run alongside product screens (Week 3).

---

## 11. Required Document Deliverables

All documents saved in `/mnt/e/Lucent/docs/mobile-app-discovery/`:

1. `REUSE_VS_BUILD_ANALYSIS.md` — Comprehensive reuse matrix
2. `FOUR_WEEK_IMPLEMENTATION_MASTER_PLAN.md` — This document
3. `TASK_LEVEL_ESTIMATION_BREAKDOWN.md` — Every task with hours, PERT estimates, dependencies
4. `WEEKLY_EXECUTION_CHECKLIST.md` — Day-by-day actionable checklist
5. `MVP_VS_FULL_PRODUCT_SCOPE.md` — Scope separation (MVP vs full vs post-launch)
6. `RISKS_DEPENDENCIES_AND_ASSUMPTIONS.md` — Risk register, dependencies, critical path
7. `ESTIMATION_SUMMARY.md` — Hour estimates by week, feature, role; one vs two developer feasibility

---

## 12. Four-Week Feasibility Statement

**The complete 374-hour scope is NOT realistically deliverable in 4 weeks with one developer.**

**Realistic four-week MVP (≈112 net hours):**
- Expo foundation + API client + design tokens
- Authentication (login/register/logout/session restore) with bearer token
- Onboarding (7 steps)
- Home dashboard + tab navigation
- AI chat (streaming, single active conversation, no persistence)
- Product catalog + detail
- Basic cart (server-persisted, minimal)
- Checkout redirect to Khalti (no server-side verification in MVP)
- Order history (read-only)

**Deferred from four-week MVP:**
- Image cloud storage (use local FS with production warning)
- Conversation persistence (single active chat only)
- Payment verification server-side (redirect to web checkout)
- Account deletion (post-launch or extended timeline)
- Push notifications, subscriptions, favorites, reviews

**To deliver the full scope in 4 weeks:** Requires 2 developers + scope reduction, or 1 developer + 10-12 week timeline.
