# PHASE_WISE_IMPLEMENTATION_ROADMAP.md

## Phase 0 — Discovery and Architecture Decisions

**Objective:** Complete repository investigation, validate API reuse, resolve architecture uncertainties, define mobile scope, identify blockers.

**Prerequisites:** None (this is the starting phase)

**Tasks:**
1. [ ] Complete codebase investigation (DONE — see EXISTING_CODEBASE_AUDIT.md)
2. [ ] Validate API reusability (DONE — see API_REUSABILITY_MATRIX.md)
3. [ ] Confirm mobile scope (see MOBILE_PRODUCT_SPECIFICATION.md)
4. [ ] Resolve authentication architecture: dual-mode cookie + bearer token
5. [ ] Confirm image storage strategy: cloud storage (S3/R2) vs local FS
6. [ ] Confirm AI session persistence: DB-backed vs InMemoryRunner replacement
7. [ ] Identify all blockers (listed below)
8. [ ] Confirm business requirements with client (payment scope, subscription scope, target markets)

**Existing code to reuse:** All investigation documents, existing API contracts, prisma schema

**New work:** None (investigation only)

**Backend changes:** None in this phase

**Mobile changes:** None in this phase

**UI deliverables:** None

**Dependencies:** None

**Testing:** N/A (investigation)

**Acceptance criteria:**
- All 10 investigation reports written
- Architecture decisions documented
- Blocker list reviewed with stakeholders

**Risks:** Stakeholder disagreement on scope, unknown backend capacity

**Blockers:** None yet

**Exit criteria:** Stakeholder sign-off on scope and architecture

**Priority:** P0

---

## Phase 1 — Existing Backend Readiness

**Objective:** Fix missing or broken API contracts, improve mobile authentication compatibility, standardize API errors, resolve authorization gaps, establish upload APIs, prepare payment architecture.

**Prerequisites:** Phase 0 complete

**Tasks:**
1. [ ] Add Bearer token auth middleware alongside cookie auth (`src/middleware.ts`, `src/lib/session.ts`) — **P0**
2. [ ] Restrict FastAPI CORS from `["*"]` to known origins (`server/main.py:242`) — **P1**
3. [ ] Disable debug logging in production (`server/main.py:90-97`) — **P1**
4. [ ] Add file size validation (10MB max) on upload (`src/app/api/upload/route.ts`) — **P1**
5. [ ] Create mobile onboarding endpoint `POST /api/v1/mobile/onboarding` — **P0**
6. [ ] Create server-persisted cart API (`GET/POST/DELETE /api/v1/mobile/cart`) — **P0**
7. [ ] Create payment verification endpoint `POST /api/v1/mobile/payment/verify` — **P0**
8. [ ] Create Khalti return callback `POST /api/payment/khalti/return` — **P0**
9. [ ] Add trusted origins for mobile deep links (`src/lib/auth.ts:108`) — **P0**
10. [ ] Standardize API error responses across all routes — **P1**
11. [ ] Add pagination to `/api/products` — **P2**

**Existing code to reuse:**
- `src/lib/auth.ts` (Better Auth config)
- `src/lib/session.ts` (session helpers)
- `src/app/api/products/route.ts` (product listing pattern)
- `src/app/api/orders/route.ts` (order creation pattern)
- `src/lib/khalti.ts` (Khalti client)
- `prisma/schema.prisma` (database schema)

**New work:**
- `src/app/api/v1/mobile/onboarding/route.ts`
- `src/app/api/v1/mobile/cart/route.ts`
- `src/app/api/v1/mobile/payment/verify/route.ts`
- `src/app/api/payment/khalti/return/route.ts`

**Backend changes:** All tasks above

**Mobile changes:** None (backend only)

**UI deliverables:** None

**Dependencies:** Phase 0

**Testing:**
- API contract tests for new endpoints
- Auth flow test (cookie + bearer)
- Payment verification test with Khalti sandbox

**Acceptance criteria:**
- Bearer token authentication works for all protected endpoints
- New mobile endpoints return 200/401/403 correctly
- Payment verification confirms with Khalti sandbox
- CORS restricted, no longer `["*"]`

**Risks:** Breaking existing web auth if middleware changes are incorrect

**Blockers:** None

**Exit criteria:** All backend APIs mobile-compatible, payment verification working

**Priority:** P0

---

## Phase 2 — Expo Foundation

**Objective:** Create mobile application, configure Expo, TypeScript, routing, environments, API client, design tokens, error handling, logging, build environments.

**Prerequisites:** Phase 1 complete (backend APIs available)

**Tasks:**
1. [ ] Initialize Expo app (`npx create-expo-app mobile --template blank-typescript`) — **P0**
2. [ ] Configure Expo SDK, app.json (bundle ID, scheme, permissions) — **P0**
3. [ ] Configure TypeScript (tsconfig, path aliases) — **P0**
4. [ ] Set up Expo Router with route groups `(auth)`, `(onboarding)`, `(tabs)` — **P0**
5. [ ] Configure environment variables (`EXPO_PUBLIC_API_URL`, etc.) — **P0**
6. [ ] Create typed API client with Bearer token, timeout, abort controller — **P0**
7. [ ] Set up TanStack Query client — **P1**
8. [ ] Establish design tokens (colors, spacing, typography from web) — **P0**
9. [ ] Set up error handling (error boundaries, global handler) — **P1**
10. [ ] Set up logging (console + Sentry integration) — **P2**
11. [ ] Configure EAS Build for iOS and Android — **P1**
12. [ ] Set up deep link handling (`lucent://`) — **P0**

**Existing code to reuse:** Design tokens from `globals-tokens.css` and `src/lib/design-tokens.ts` (adapted to JS constants)

**New work:** All files listed in project structure (MOBILE_TECHNICAL_ARCHITECTURE.md)

**Backend changes:** None

**Mobile changes:** All

**UI deliverables:** None (foundation only)

**Dependencies:** Phase 1 (API endpoints must exist)

**Testing:** TypeScript compilation, EAS build test

**Acceptance criteria:**
- Expo app builds for iOS and Android simulators
- Deep links work (`lucent://auth/callback`)
- API client can reach backend
- Design tokens applied consistently

**Risks:** Expo SDK version compatibility, EAS build configuration issues

**Blockers:** None

**Exit criteria:** Foundation app builds and runs on simulators

**Priority:** P0

---

## Phase 3 — Authentication

**Objective:** Better Auth Expo integration, registration, login, logout, session persistence, OAuth, password recovery, deep links, authentication testing.

**Prerequisites:** Phase 2 complete

**Tasks:**
1. [ ] Install `expo-secure-store` for token storage — **P0**
2. [ ] Implement sign-in screen (email/password) — **P0**
3. [ ] Implement sign-up screen (email/password + role selection) — **P0**
4. [ ] Implement Google OAuth with deep link callback — **P1**
5. [ ] Implement logout (clear SecureStore + API call) — **P0**
6. [ ] Implement session restoration on app launch — **P0**
7. [ ] Implement forgot password → reset password flow — **P0**
8. [ ] Implement expired session handling (401 → redirect to sign-in) — **P0**
9. [ ] Implement token refresh / re-authentication — **P1**
10. [ ] Authentication testing (unit + integration) — **P0**

**Existing code to reuse:** `src/lib/auth.ts` (Better Auth config), `src/app/api/auth/[...all]/route.ts`

**New work:**
- `mobile/features/auth/authStore.ts`
- `mobile/features/auth/authClient.ts`
- `mobile/app/(auth)/sign-in/index.tsx`
- `mobile/app/(auth)/sign-up/index.tsx`
- `mobile/app/(auth)/forgot-password/index.tsx`
- `mobile/app/(auth)/reset-password/index.tsx`
- `mobile/app/(auth)/welcome/index.tsx`

**Backend changes:** Bearer token support (Phase 1)

**Mobile changes:** All auth screens and state

**UI deliverables:** Sign in, sign up, forgot password, reset password, welcome screens

**Dependencies:** Phase 2 (API client, SecureStore)

**Testing:**
- Sign up → sign in → session persisted
- Invalid credentials → error
- Sign out → SecureStore cleared
- Expired token → 401 → redirect
- Google OAuth → deep link → token stored

**Acceptance criteria:**
- User can register and log in
- Session persists across app restarts
- OAuth works via deep links
- Password reset flow works end-to-end

**Risks:** Better Auth Expo integration complexity, OAuth callback handling

**Blockers:** Phase 1 bearer token middleware must be working

**Exit criteria:** Full authentication flow tested and working

**Priority:** P0

---

## Phase 4 — Onboarding and Skincare Profile

**Objective:** User profile, skin questionnaire, skin concerns, preferences, consent, profile persistence, validation, onboarding completion.

**Prerequisites:** Phase 3 complete (authentication working)

**Tasks:**
1. [ ] Create onboarding flow (7 steps) — **P0**
2. [ ] Skin type selector — **P0**
3. [ ] Skin concerns multi-select — **P0**
4. [ ] Current routine questionnaire — **P1**
5. [ ] Preferences (budget, allergies) — **P1**
6. [ ] Optional skin photograph (camera/gallery) — **P1**
7. [ ] Consent + privacy disclaimer — **P0**
8. [ ] Onboarding completion API (`POST /api/v1/mobile/onboarding`) — **P0**
9. [ ] Progress persistence (resume onboarding if interrupted) — **P1**
10. [ ] Validation for each step — **P0**

**Existing code to reuse:** `src/app/api/v1/mobile/onboarding/route.ts` (Phase 1), `prisma/schema.prisma` (user.skinType, user.onboardingCompleted)

**New work:**
- `mobile/app/(onboarding)/` screens (7 files)
- `mobile/features/onboarding/onboardingStore.ts`
- `mobile/components/onboarding/`

**Backend changes:** Phase 1

**Mobile changes:** All onboarding screens

**UI deliverables:** 7 onboarding screens

**Dependencies:** Phase 3 (auth required to save onboarding data)

**Testing:**
- Complete all 7 steps → onboardingCompleted = true
- Skip optional steps → still completes
- Resume interrupted onboarding
- Validation errors per step

**Acceptance criteria:**
- User can complete onboarding end-to-end
- Skin profile saved to database
- Optional steps truly optional
- Consent recorded

**Risks:** Onboarding friction causing drop-off

**Blockers:** None

**Exit criteria:** Onboarding flow complete and tested

**Priority:** P0

---

## Phase 5 — Core Mobile UI and Navigation

**Objective:** Main dashboard, navigation, reusable components, screen layouts, design system, loading and error states.

**Prerequisites:** Phase 4 complete

**Tasks:**
1. [ ] Create bottom tab navigation (Home, Assistant, Products, Cart, Profile) — **P0**
2. [ ] Build design system (buttons, cards, inputs, badges, toasts) — **P0**
3. [ ] Create home dashboard screen — **P0**
4. [ ] Create product catalog screen (search, filter, grid) — **P0**
5. [ ] Create product detail screen — **P0**
6. [ ] Implement loading states (skeletons) — **P0**
7. [ ] Implement error states (retry, empty) — **P0**
8. [ ] Implement empty states — **P0**
9. [ ] Set up accessibility (touch targets, labels, contrast) — **P1**
10. [ ] Configure safe areas (notch, home indicator) — **P0**

**Existing code to reuse:** Design tokens from web, product card patterns

**New work:**
- `mobile/components/ui/`
- `mobile/app/(tabs)/`
- `mobile/app/product/[slug]/`
- `mobile/app/(tabs)/products/`

**Backend changes:** None

**Mobile changes:** All UI

**UI deliverables:** Home, product catalog, product detail, tab navigation, design system

**Dependencies:** Phase 4 (onboarding needed before home is meaningful)

**Testing:** Visual review, accessibility audit, device testing (multiple screen sizes)

**Acceptance criteria:**
- All screens render correctly on iOS and Android
- Navigation works between all tabs
- Loading and error states displayed
- Accessibility requirements met

**Risks:** Design token translation from web to mobile

**Blockers:** None

**Exit criteria:** Core UI complete and navigable

**Priority:** P0

---

## Phase 6 — AI Chatbot

**Objective:** Conversation history, new conversation, message sending, streaming, message persistence, retry, rich responses, product cards, chat synchronization.

**Prerequisites:** Phase 5 complete, Phase 1 chat API ready

**Tasks:**
1. [ ] Create chat screen with message bubbles — **P0**
2. [ ] Implement message sending (text + images) — **P0**
3. [ ] Implement SSE streaming response — **P0**
4. [ ] Implement thinking/reasoning block (collapsible) — **P0**
5. [ ] Implement image attachment (max 3, camera/gallery) — **P0**
6. [ ] Implement product recommendation cards in chat — **P0**
7. [ ] Implement retry for failed messages — **P1**
8. [ ] Implement copy response — **P1**
9. [ ] Implement suggested prompt chips — **P1**
10. [ ] Implement conversation persistence (local + server sync) — **P1** (requires backend conversation API)
11. [ ] Implement network interruption recovery — **P1**

**Existing code to reuse:** `src/app/api/chat/route.ts` (SSE proxy), `server/main.py` (FastAI streaming), `src/app/chat/page.tsx` (UI reference)

**New work:**
- `mobile/app/assistant/[sessionId]/index.tsx`
- `mobile/components/chat/`
- `mobile/features/chat/chatStore.ts`
- `mobile/features/chat/api.ts`

**Backend changes:** Chat API bearer token support (Phase 1)

**Mobile changes:** Chat feature

**UI deliverables:** Chat screen, message bubbles, streaming, product cards

**Dependencies:** Phase 5 (UI foundation), Phase 1 (chat API)

**Testing:**
- Send message → streamed response received
- Attach image → AI analyzes image
- Product card tap → product detail
- Network interruption → retry
- Failed message → error state

**Acceptance criteria:**
- Streaming responses work smoothly
- Image upload + analysis works
- Product recommendations render as cards
- Retry works after failure

**Risks:** SSE on mobile network instability, ADK InMemoryRunner session loss

**Blockers:** FastAPI backend session persistence (InMemoryRunner) — may lose conversations on server restart

**Exit criteria:** Chat fully functional with streaming

**Priority:** P0

---

## Phase 7 — Skin Image Capture and Analysis

**Objective:** Camera, photo picker, image processing, upload, analysis status, results, error recovery, privacy and deletion.

**Prerequisites:** Phase 6 complete (chat can send images)

**Tasks:**
1. [ ] Integrate `expo-image-picker` for gallery — **P0**
2. [ ] Integrate `expo-camera` for camera — **P0**
3. [ ] Request camera and photo permissions — **P0**
4. [ ] Image compression (`expo-image-manipulator`) — **P1**
5. [ ] Image preview and retake — **P0**
6. [ ] Upload to `/api/upload` — **P0**
7. [ ] Analysis status indicator — **P1**
8. [ ] Analysis results display — **P1**
9. [ ] Image deletion API — **P2**
10. [ ] Privacy consent before upload — **P0**

**Existing code to reuse:** `src/app/api/upload/route.ts`, `src/app/uploads/[filename]/route.ts`

**New work:**
- `mobile/components/skin-analysis/`
- Image capture/processing utilities

**Backend changes:** Upload API bearer support (Phase 1), image storage migration (P1)

**Mobile changes:** Camera, image picker, compression

**UI deliverables:** Image capture screen, analysis results, image picker

**Dependencies:** Phase 6 (chat integration)

**Testing:**
- Camera permission granted/denied
- Photo library permission granted/denied
- Image compression reduces file size
- Upload succeeds/fails gracefully
- Permission denied → graceful message

**Acceptance criteria:**
- User can capture or select image
- Image uploaded and displayed
- Analysis results shown
- Privacy consent obtained

**Risks:** Camera permission denial, large image upload failures, local FS storage limitations

**Blockers:** Image storage must be moved to cloud (Phase 1 P1) before production

**Exit criteria:** Image capture and upload working

**Priority:** P0

---

## Phase 8 — Product Discovery and Recommendations

**Objective:** Product catalog, recommendations, product details, favorites, ingredient information, search and filtering.

**Prerequisites:** Phase 5 complete

**Tasks:**
1. [ ] Product catalog with search and filters — **P0** (Phase 5)
2. [ ] Product detail page — **P0** (Phase 5)
3. [ ] AI product recommendations from chat — **P0** (Phase 6)
4. [ ] Favorites/saved products — **P2**
5. [ ] Ingredient information display — **P0** (part of product detail)
6. [ ] Search with debouncing — **P1**
7. [ ] Filter by skin type, concerns, category, price — **P0**
8. [ ] Product recommendations from onboarding skin profile — **P2**

**Existing code to reuse:** `src/app/api/products/route.ts`, `src/app/api/categories/route.ts`, `src/app/api/products/[slug]/route.ts`, product card design

**New work:** None beyond Phase 5 screens

**Backend changes:** Pagination for products (P2)

**Mobile changes:** None new

**UI deliverables:** Already delivered in Phase 5

**Dependencies:** Phase 5

**Testing:**
- Search returns correct results
- Filters apply correctly
- Product detail loads with all fields
- Recommendations from chat link to product detail

**Acceptance criteria:**
- Product catalog fully functional
- Search and filter work
- Product detail shows complete information

**Risks:** Large product catalog without pagination

**Blockers:** None

**Exit criteria:** Product discovery complete

**Priority:** P0

---

## Phase 9 — Skincare Routines

**Objective:** Routine creation, morning/evening routines, routine steps, product associations, progress and reminders.

**Prerequisites:** Phase 8 complete

**Tasks:**
1. [ ] Routine creation screen — **P2**
2. [ ] AM/PM routine separation — **P2**
3. [ ] Routine steps with product associations — **P2**
4. [ ] Ingredient conflict checking — **P2**
5. [ ] Routine progress tracking — **P3**
6. [ ] Reminders/notifications — **P3** (requires push notification infrastructure)

**Existing code to reuse:** `src/components/routine-builder.tsx` (logic reference — mocked data)

**New work:** Routine screens, routine state management

**Backend changes:** New tables for routines (UserRoutine, RoutineStep) — **P2**

**Mobile changes:** Routine feature

**UI deliverables:** Routine creation, routine view

**Dependencies:** Phase 8 (product catalog needed)

**Testing:** Routine creation, step completion, conflict detection

**Acceptance criteria:**
- User can create AM/PM routine
- Products can be assigned to steps
- Conflicts flagged

**Risks:** Complex ingredient conflict logic

**Blockers:** None

**Exit criteria:** Basic routine feature working

**Priority:** P2

---

## Phase 10 — Commerce and Payments

**Objective:** Physical product checkout, digital subscriptions (not in v1), platform billing, purchase verification, entitlements, webhooks, order history, payment recovery.

**Prerequisites:** Phase 8 complete, Phase 1 payment endpoints ready

**Tasks:**
1. [ ] Shopping cart (server-persisted) — **P0**
2. [ ] Checkout flow (shipping, review, pay) — **P0**
3. [ ] Khalti payment integration (WebView/SafariView) — **P0**
4. [ ] Payment verification (server-side) — **P0**
5. [ ] Order confirmation screen — **P0**
6. [ ] Order history — **P0**
7. [ ] Payment failure/retry — **P1**
8. [ ] Duplicate purchase prevention (idempotency) — **P1**
9. [ ] Refund handling — **P2**

**Existing code to reuse:** `src/app/api/orders/route.ts`, `src/lib/khalti.ts`, `src/app/api/v1/mobile/payment/verify/route.ts` (Phase 1)

**New work:**
- `mobile/app/(tabs)/cart/`
- `mobile/app/checkout/`
- `mobile/features/cart/`

**Backend changes:** Phase 1

**Mobile changes:** Cart, checkout

**UI deliverables:** Cart, checkout, order confirmation, order history

**Dependencies:** Phase 1 (payment endpoints), Phase 8 (products)

**Testing:**
- Add to cart → cart persists
- Checkout → paymentUrl → Khalti → verify → order confirmed
- Failed payment → order stays UNPAID
- Retry payment → idempotent
- Order history displays correctly

**Acceptance criteria:**
- End-to-end purchase flow works
- Payment verified server-side
- Order history accurate

**Risks:** Khalti sandbox availability, deep link handling for payment return

**Blockers:** Khalti return callback endpoint (Phase 1)

**Exit criteria:** Commerce flow complete

**Priority:** P0

---

## Phase 11 — Notifications and Account Management

**Objective:** Push notifications, notification preferences, deep links, settings, account deletion, privacy controls.

**Prerequisites:** Phase 10 complete

**Tasks:**
1. [ ] Settings screen — **P0**
2. [ ] Profile management — **P0**
3. [ ] Notification preferences — **P2**
4. [ ] Push notification registration (expo-notifications) — **P2**
5. [ ] Deep link handling (product, chat) — **P0**
6. [ ] Account deletion flow — **P0**
7. [ ] Privacy controls (data export, deletion) — **P1**
8. [ ] Help and support — **P2**
9. [ ] Terms of service, privacy policy — **P0**

**Existing code to reuse:** `src/lib/auth.ts` (deleteUser plugin), `src/app/api/auth/[...all]/route.ts`

**New work:**
- `mobile/app/(tabs)/profile/`
- `mobile/features/auth/` (account deletion)

**Backend changes:** Account deletion API verification

**Mobile changes:** Profile settings

**UI deliverables:** Settings, profile, account deletion

**Dependencies:** Phase 3 (auth)

**Testing:**
- Account deletion → user removed → SecureStore cleared
- Settings changes saved
- Deep links open correct screens

**Acceptance criteria:**
- Account deletion works end-to-end
- Settings persist
- Deep links functional

**Risks:** Push notification setup complexity (APNs, FCM)

**Blockers:** None

**Exit criteria:** Account management complete

**Priority:** P0

---

## Phase 12 — Testing and Hardening

**Objective:** Functional testing, security audit, performance, accessibility, device testing, crash monitoring, regression testing.

**Prerequisites:** Phase 11 complete

**Tasks:**
1. [ ] Functional testing (all user journeys) — **P0**
2. [ ] Security audit (OWASP MASVS, API security) — **P1**
3. [ ] Performance testing (app launch time, image upload) — **P1**
4. [ ] Accessibility testing (VoiceOver, TalkBack, contrast) — **P1**
5. [ ] Device testing (multiple iOS/Android versions, screen sizes) — **P0**
6. [ ] Network interruption testing — **P1**
7. [ ] Crash monitoring setup (Sentry) — **P2**
8. [ ] Regression testing — **P0**
9. [ ] Beta testing (TestFlight, internal testing) — **P1**

**Existing code to reuse:** `scripts/test-auth.mjs` (auth test pattern)

**New work:** Test suites, device test matrix

**Backend changes:** None

**Mobile changes:** Test code

**UI deliverables:** None

**Dependencies:** All previous phases

**Testing:** All

**Acceptance criteria:**
- All critical user journeys pass
- No P0/P1 bugs
- Accessibility audit passed
- Security audit passed

**Risks:** Device fragmentation, network variability

**Blockers:** None

**Exit criteria:** App ready for store submission

**Priority:** P0

---

## Phase 13 — Store Submission and Launch

**Objective:** Apple signing, Android signing, App Store Connect, Google Play Console, store assets, privacy declarations, reviewer credentials, TestFlight, closed testing, production submission, release monitoring.

**Prerequisites:** Phase 12 complete

**Tasks:**
1. [ ] iOS signing (certificates, provisioning profiles) — **P0**
2. [ ] Android signing (keystore, key store) — **P0**
3. [ ] App Store Connect app creation — **P0**
4. [ ] Google Play Console app creation — **P0**
5. [ ] Store assets (screenshots, icons, descriptions) — **P0**
6. [ ] Privacy declarations (privacy manifest, data safety) — **P0**
7. [ ] Reviewer credentials (test account) — **P0**
8. [ ] TestFlight internal testing — **P0**
9. [ ] Google Play closed testing — **P0**
10. [ ] Production submission (iOS and Android) — **P0**
11. [ ] Release monitoring (crash-free users, ratings) — **P1**

**Existing code to reuse:** None

**New work:** Store listings, build configurations

**Backend changes:** Production environment variables

**Mobile changes:** Release builds

**UI deliverables:** Store screenshots

**Dependencies:** Phase 12

**Testing:** Store review process

**Acceptance criteria:**
- App approved on App Store
- App approved on Google Play
- Available for download

**Risks:** App Store rejection, Google Play policy issues

**Blockers:** Account deletion flow, privacy manifest, Sign in with Apple (if required)

**Exit criteria:** App live on both stores

**Priority:** P0

---

## Dependency Summary

| Phase | Depends On | Parallelizable With |
|-------|-----------|---------------------|
| 0 | — | — |
| 1 | 0 | — |
| 2 | 1 | — |
| 3 | 2 | — |
| 4 | 3 | — |
| 5 | 4 | — |
| 6 | 5, 1 | — |
| 7 | 6 | — |
| 8 | 5 | 6 |
| 9 | 8 | — |
| 10 | 8, 1 | — |
| 11 | 3, 10 | — |
| 12 | 11 | — |
| 13 | 12 | — |

**Critical path:** 0 → 1 → 2 → 3 → 4 → 5 → 6 → 12 → 13

**Parallelizable:** Phase 8 can start after Phase 5 (doesn't need chat). Phase 10 cart can start in parallel with Phase 8.

**P0 Tasks (Critical for launch):** Authentication, onboarding, core UI, chat, image upload, product catalog, cart, checkout, account deletion, store submission

**P1 Tasks (Important but not blocking):** Google OAuth, pagination, image compression, payment retry, push notifications setup, accessibility audit, performance testing

**P2 Tasks (Post-launch):** Favorites, subscriptions, routine engine, Sentry crash reporting, analytics, refund handling
