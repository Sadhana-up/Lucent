# WEEKLY_EXECUTION_CHECKLIST.md

## How to Use This Checklist

Each day lists tasks with:
- **Task ID** — reference to `TASK_LEVEL_ESTIMATION_BREAKDOWN.md`
- **Time allocation** — estimated hours
- **Detailed work** — what to do
- **Definition of done** — measurable completion criteria
- **Dependencies** — what must be done first

Check off each task when its definition of done is met. Do not start a day's tasks until the previous day's dependencies are complete.

---

## WEEK 1 — Foundation, Backend Readiness, Authentication

**Week 1 Objective:** Working Expo foundation with authentication and initial navigation. App builds on simulators; users can register, login, logout, and restore sessions.

### Day 1 — Repository and Architecture Preparation

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W1D1-T1 | 2h | Re-read all 10 investigation reports in `docs/mobile-app-discovery/`; confirm blocker list and feature inventory | Blocker list confirmed; scope locked in writing | None |
| ☐ | W1D1-T2 | 1.5h | Decide MVP features vs deferred; document decisions in scope decision doc | Scope document signed off | W1D1-T1 |
| ☐ | W1D1-T3 | 2h | Confirm Expo Router, TanStack Query + Zustand, styling approach; document architecture | Architecture decisions documented | W1D1-T1 |
| ☐ | W1D1-T4 | 1h | Decide monorepo layout: `/mobile/` subdirectory vs separate repo; shared package strategy | Monorepo layout decided | W1D1-T1 |
| ☐ | W1D1-T5 | 1h | Identify shared TypeScript interfaces/types between web and mobile | Shared types list documented | W1D1-T1 |
| ☐ | W1D1-T6 | 1.5h | List all API changes needed for mobile compatibility | Backend change list complete | W1D1-T1 |
| ☐ | W1D1-T7 | 1h | Finalize env variable naming (`EXPO_PUBLIC_API_URL`, etc.) | Env strategy documented | W1D1-T1 |
| ☐ | W1D1-T8 | 1h | Map task dependency graph; identify critical path | Dependency graph complete | W1D1-T1–T7 |
| ☐ | W1D1-T9 | 1h | Define measurable "done" criteria for each week and MVP release | Acceptance criteria doc | W1D1-T1–T8 |

**End-of-Day 1 Deliverables:**
- Scope decision document
- Architecture decisions document
- Monorepo layout decision
- Backend change list
- Environment strategy
- Dependency graph
- Acceptance criteria document

**Day 1 Definition of Done:** All 9 tasks checked off; scope and architecture agreed by stakeholders.

---

### Day 2 — Expo Application Foundation

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W1D2-T1 | 2h | `npx create-expo-app mobile --template blank-typescript`; configure app.json (bundle ID `com.lucent.app`, scheme `lucent`, name, icon) | `npx expo start` runs on iOS/Android simulator | W1D1-T3 |
| ☐ | W1D2-T2 | 1h | Configure TypeScript strict mode, path aliases (`@/*`), module resolution | `tsc --noEmit` passes | W1D2-T1 |
| ☐ | W1D2-T3 | 2h | Set up Expo Router with `(auth)`, `(onboarding)`, `(tabs)` route groups | Navigation between route groups works | W1D2-T1 |
| ☐ | W1D2-T4 | 1h | Configure dev/staging/prod API base URLs via `expo-constants` | API URL switches by environment | W1D2-T1 |
| ☐ | W1D2-T5 | 0.5h | Set `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_CHAT_API_BASE` env values | API calls reach correct base URL | W1D2-T4 |
| ☐ | W1D2-T6 | 1h | Create folder architecture: `components/ui`, `features/auth`, `lib`, `hooks`, `assets`, `types` | Structure matches architecture doc | W1D2-T1 |
| ☐ | W1D2-T7 | 2h | Extract design tokens from `globals-tokens.css` and `src/lib/design-tokens.ts` into `mobile/lib/design-tokens.ts` | Tokens match web design system | W1D2-T1 |
| ☐ | W1D2-T8 | 1h | Configure ESLint + Prettier for React Native | `npm run lint` passes | W1D2-T1 |
| ☐ | W1D2-T9 | 1.5h | Configure EAS Build; set up development build for iOS and Android | `eas build --platform ios --profile development` configured | W1D2-T1 |

**End-of-Day 2 Deliverables:**
- Expo project scaffolded and building
- TypeScript config
- Expo Router with route groups
- Environment config module
- Folder structure
- Design tokens file
- Linting configured
- EAS Build config

**Day 2 Definition of Done:** Expo app builds and runs on both iOS and Android simulators; lint passes.

---

### Day 3 — API Integration Foundation

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W1D3-T1 | 3h | Build typed API client: `fetch` wrapper with AbortController, 30s timeout, automatic Bearer token injection from SecureStore | Request/response works with mock server | W1D2-T5 |
| ☐ | W1D3-T2 | 1.5h | Implement response normalization: errors to `{ error, status, code? }`; map 401→logout, 429→retry after | Errors consistently formatted | W1D3-T1 |
| ☐ | W1D3-T3 | 1.5h | Configure timeouts and retry: exponential backoff for 429/5xx, max 3 retries | Failed requests retry with backoff | W1D3-T1 |
| ☐ | W1D3-T4 | 1h | Implement auth-aware requests: auto-inject `Authorization: Bearer <token>` from SecureStore | Token sent with authenticated requests | W1D3-T1 |
| ☐ | W1D3-T5 | 1.5h | Configure TanStack Query client: staleTime 5min, retry 3, refetchOnReconnect true | Queries cache and refetch on reconnect | W1D3-T1 |
| ☐ | W1D3-T6 | 1h | Test API connectivity: call `/api/products`, `/api/categories`, `/api/auth/get-session` from mobile | All endpoints reachable from mobile | W1D3-T1–T5 |

**End-of-Day 3 Deliverables:**
- Typed API client module
- Error normalization module
- Retry/timeout logic
- Auth header injection
- TanStack Query client
- Verified API connectivity from mobile

**Day 3 Definition of Done:** Mobile API client can successfully call existing backend endpoints and handle errors.

---

### Day 4 — Better Auth Expo Integration

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W1D4-T1 | 1.5h | Inspect `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/lib/session.ts` for mobile compatibility gaps | Gap list documented | W1D1-T6 |
| ☐ | W1D4-T2 | 2h | Add bearer token middleware to `src/middleware.ts`: check `Authorization: Bearer` header alongside cookie | API accepts both cookie and bearer auth | W1D4-T1 |
| ☐ | W1D4-T3 | 1.5h | Add `getSessionFromToken()` to `src/lib/session.ts` | Session validatable by token | W1D4-T2 |
| ☐ | W1D4-T4 | 1.5h | Install `expo-secure-store`; create wrapper for token get/set/delete | Token stored/retrieved securely | W1D2-T1 |
| ☐ | W1D4-T5 | 2h | Implement registration: native sign-up screen calling `POST /api/auth/sign-up/email` with `initialRole` | User can register; token stored | W1D3-T1 |
| ☐ | W1D4-T6 | 2h | Implement login: native sign-in screen calling `POST /api/auth/sign-in/email` | User can login; token stored; redirected | W1D3-T1 |
| ☐ | W1D4-T7 | 1h | Implement logout: call `POST /api/auth/sign-out`; clear SecureStore; redirect to welcome | Token cleared; user redirected | W1D4-T5–T6 |
| ☐ | W1D4-T8 | 1.5h | Implement session restoration: check SecureStore on launch; validate with `/api/auth/get-session`; route accordingly | App resumes with valid session | W1D4-T4–T6 |
| ☐ | W1D4-T9 | 1h | Configure deep links: `schemes: ["lucent"]` in app.json; `EXPO_PUBLIC_AUTH_REDIRECT_URL` | `lucent://auth/callback` opens app | W1D2-T1 |
| ☐ | W1D4-T10 | 1h | Verify web account compatibility: existing web-registered users can login on mobile | Web-registered user logs in on mobile | W1D4-T5–T6 |

**End-of-Day 4 Deliverables:**
- Bearer token middleware (backend)
- Session-from-token function (backend)
- SecureStore wrapper
- Registration, login, logout screens
- Session restoration logic
- Deep link configuration
- Verified cross-platform auth

**Day 4 Definition of Done:** Users can register, login, logout, and restore sessions on mobile; existing web accounts work.

---

### Day 5 — Authentication UI and Initial Application Shell

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W1D5-T1 | 2h | Implement welcome screen: app intro with sign in / sign up options | Welcome screen displays; navigation works | W1D4-T5–T6 |
| ☐ | W1D5-T2 | 1.5h | Implement forgot-password screen: email entry; call `POST /api/auth/request-password-reset` | Reset email sent; success shown | W1D3-T1 |
| ☐ | W1D5-T3 | 1.5h | Implement reset-password screen: token-based new password; call `POST /api/auth/reset-password` | Password reset succeeds; redirect to sign-in | W1D5-T2 |
| ☐ | W1D5-T4 | 1.5h | Implement initial navigation: route based on auth state; protected routes require auth | Unauthenticated see auth screens; authenticated see home | W1D4-T8 |
| ☐ | W1D5-T5 | 1h | Implement loading states: skeleton loaders, spinners during auth and data fetching | Loading states display during async ops | W1D2-T7 |
| ☐ | W1D5-T6 | 1h | Implement authentication error handling: display errors for 401, 403, 429, 500 | Errors displayed with retry option | W1D3-T2 |
| ☐ | W1D5-T7 | 1.5h | Build home screen shell: basic home layout with tab bar placeholder | Home screen renders with tab bar | W1D5-T4 |
| ☐ | W1D5-T8 | 1h | Test complete authentication flow: register → login → session restore → logout → re-login | Full auth flow works without errors | W1D4-T10 |

**End-of-Day 5 Deliverables:**
- Welcome, sign-in, sign-up, forgot-password, reset-password screens
- Auth-aware navigation
- Loading and error state components
- Home screen shell
- Verified end-to-end auth flow

**Day 5 Definition of Done:** Complete authentication flow works end-to-end; unauthenticated users cannot access protected routes.

---

## WEEK 1 Milestone Acceptance Checklist

- [ ] Expo app builds on iOS and Android simulators
- [ ] User can register with email/password
- [ ] User can login with email/password
- [ ] Session persists across app restarts (SecureStore)
- [ ] User can logout and return to welcome
- [ ] Forgot password and reset password work
- [ ] Existing web-registered users can login on mobile
- [ ] Bearer token auth works for all protected API endpoints
- [ ] Deep links configured (`lucent://auth/callback`)
- [ ] Linting passes; TypeScript compiles

---

## WEEK 2 — Onboarding, Core UI, Chatbot and API Integration

**Week 2 Objective:** Working onboarding experience and AI chatbot connected to existing backend. Users can complete onboarding, view home dashboard, and chat with streaming AI responses.

### Day 6 — User Onboarding (Part 1)

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W2D1-T1 | 2h | Create onboarding API: `POST /api/v1/mobile/onboarding` upserts user.skinType, onboardingCompleted | Onboarding data saved to database | W1D4-T8 |
| ☐ | W2D1-T2 | 1h | Implement onboarding welcome screen with "Get started" button | Welcome screen displays; advances to step 1 | W1D5-T1 |
| ☐ | W2D1-T3 | 1.5h | Implement skin type selector: oily, dry, combination, sensitive, normal | Skin type selected; advances | W2D1-T1 |
| ☐ | W2D1-T4 | 1.5h | Implement skin concerns multi-select: acne, dark spots, fine lines, dryness, redness | Multiple concerns selectable | W2D1-T3 |
| ☐ | W2D1-T5 | 1h | Implement onboarding progress indicator: step X of Y | Progress displays correctly | W2D1-T2 |
| ☐ | W2D1-T6 | 1h | Implement current routine questionnaire: products currently used | Routine info captured | W2D1-T4 |
| ☐ | W2D1-T7 | 1h | Save onboarding step progress to local state; resume on interrupt | Onboarding resumable after app close | W2D1-T1 |

**End-of-Day 6 Deliverables:**
- Onboarding API endpoint
- Welcome, skin type, concerns, routine screens
- Progress indicator
- Step persistence store

**Day 6 Definition of Done:** First 4 onboarding steps functional with progress persistence.

---

### Day 7 — User Onboarding (Part 2)

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W2D2-T1 | 1h | Implement preferences screen: budget range, allergies, lifestyle | Preferences captured | W2D1-T6 |
| ☐ | W2D2-T2 | 2h | Implement optional skin photograph: camera/gallery selection, preview, retake | Optional photo uploaded | W2D1-T1 |
| ☐ | W2D2-T3 | 1h | Implement consent and privacy screen: AI disclaimer, data usage, terms acceptance | Consent recorded before completion | W2D2-T2 |
| ☐ | W2D2-T4 | 1h | Implement onboarding completion: final API save; `onboardingCompleted = true`; redirect to home | Profile saved; user redirected to home | W2D2-T1–T3 |
| ☐ | W2D2-T5 | 1h | Connect onboarding to auth state: show only if `onboardingCompleted` is false | New users see onboarding; returning users skip | W2D4-T8 |
| ☐ | W2D2-T6 | 1h | Validate onboarding inputs: required field validation, error messages per step | Invalid input blocked with clear errors | W2D1-T2–T4 |
| ☐ | W2D2-T7 | 1h | Test complete onboarding flow end-to-end: all 7 steps, skip optional, resume interrupted | Onboarding completes; profile persisted | W2D1-T1–W2D2-T6 |

**End-of-Day 7 Deliverables:**
- Complete 7-step onboarding flow
- Optional photo capture
- Consent screen
- Completion redirect to home
- Auth-state gating (onboarding only for new users)
- Verified end-to-end onboarding

**Day 7 Definition of Done:** Users can complete onboarding end-to-end; profile persisted to database; returning users skip onboarding.

---

### Day 8 — AI Chatbot Interface (Part 1)

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W2D3-T1 | 2h | Implement chat message bubbles: user (right, green) and AI (left, white) styling | Bubbles render with correct styling | W1D2-T7 |
| ☐ | W2D3-T2 | 1.5h | Implement message composer: text input + attach image + send; keyboard management | Input sends message; keyboard avoids input | W2D3-T1 |
| ☐ | W2D3-T3 | 2.5h | Implement streaming response client: parse SSE frames; render reasoning and answer incrementally | Streamed text appears character by character | W1D3-T1 |
| ☐ | W2D3-T4 | 1.5h | Implement thinking/reasoning block: collapsible display with toggle | Reasoning collapsible/expandable | W2D3-T3 |
| ☐ | W2D3-T5 | 1h | Implement suggested prompt chips: below empty state or after response | Chips trigger pre-filled input | W2D3-T1 |
| ☐ | W2D3-T6 | 0.5h | Implement copy response: copy assistant message to clipboard | Message copied to clipboard | W2D3-T1 |
| ☐ | W2D3-T7 | 1h | Implement retry failed messages: retry button on error; resend same message | Failed message retried on tap | W2D3-T3 |

**End-of-Day 8 Deliverables:**
- Message bubble components
- Message composer
- SSE streaming client
- Thinking/reasoning block
- Suggestion chips
- Copy and retry functionality

**Day 8 Definition of Done:** Chat interface renders messages; streaming responses work; error retry functions.

---

### Day 9 — AI Chatbot Interface (Part 2)

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W2D4-T1 | 1.5h | Implement image attachment in chat: max 3 images, preview thumbnails, remove option | Up to 3 images attachable; preview shown | W2D3-T2 |
| ☐ | W2D4-T2 | 2h | Implement product recommendation cards: render AI products as inline cards; tap → product detail | Products render in chat; tap navigates | W2D3-T3 |
| ☐ | W2D4-T3 | 1.5h | Implement conversation state management: Zustand store for messages, session ID, streaming status | Messages persist in state during session | W2D4-T1 |
| ☐ | W2D4-T4 | 2h | Implement chat API integration: `POST /api/chat` with session_id, message, images; handle SSE | Chat sends/receives via API | W2D4-T1–T3 |
| ☐ | W2D4-T5 | 1.5h | Implement network interruption recovery: detect offline, queue messages, retry on reconnect | Messages queued offline; sent on reconnect | W2D4-T4 |
| ☐ | W2D4-T6 | 1h | Test chat end-to-end: send message → streamed response; attach image → analysis; product card → detail | Full chat flow works | W2D4-T4 |

**End-of-Day 9 Deliverables:**
- Image attachment in chat
- Product recommendation cards
- Conversation state management
- Chat API integration
- Offline message queueing
- Verified end-to-end chat

**Day 9 Definition of Done:** Users can send messages, receive streamed AI responses, attach images, see product cards, and retry failed messages.

---

### Day 10 — Home Dashboard and Core Navigation

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W2D5-T1 | 1.5h | Implement bottom tab navigation: 5 tabs (Home, Assistant, Products, Cart, Profile) | Tabs switch screens; badge on cart | W1D5-T4 |
| ☐ | W2D5-T2 | 2h | Implement home dashboard: quick actions, recent conversation chip, recommended products row | Dashboard renders with data | W1D5-T7 |
| ☐ | W2D5-T3 | 1h | Implement header component: back button, screen title, profile avatar | Header displays on all screens | W1D5-T4 |
| ☐ | W2D5-T4 | 1h | Implement safe area handling: notch, status bar, home indicator padding | Content not obscured | W1D2-T1 |
| ☐ | W2D5-T5 | 1h | Connect home to product API: fetch featured products via `GET /api/products` | Products display on home | W1D3-T5 |
| ☐ | W2D5-T6 | 0.5h | Implement Android back behavior: hardware back within stacks; exit confirmation on home | Back button works correctly | W2D5-T1 |
| ☐ | W2D5-T7 | 1h | Test navigation end-to-end: tab switching, deep links, auth-protected routes | All navigation paths work | W2D5-T1–T5 |

**End-of-Day 10 Deliverables:**
- Bottom tab navigation (5 tabs)
- Home dashboard with data
- Header component
- Safe area handling
- Verified navigation

**Day 10 Definition of Done:** All tabs navigate correctly; home dashboard displays products; Android back behavior works.

---

## WEEK 2 Milestone Acceptance Checklist

- [ ] User completes 7-step onboarding end-to-end
- [ ] Onboarding profile saved to database
- [ ] Returning users skip onboarding
- [ ] AI chat sends messages and receives streamed responses
- [ ] Image attachments work in chat (max 3)
- [ ] Product recommendation cards render in chat
- [ ] Home dashboard displays products
- [ ] Bottom tab navigation works (5 tabs)
- [ ] Chat state persists during session
- [ ] Network interruption recovery queues messages

---

## WEEK 3 — Skin Analysis, Product Recommendations and Core Features

**Week 3 Objective:** Working skin analysis, product catalog, cart, and checkout. Users can capture images, analyze skin, browse products, add to cart, and checkout via Khalti.

### Day 11 — Camera and Image Capture

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W3D1-T1 | 1h | Install and configure expo-image-picker: photo library selection, permission handling | Gallery opens; image returned | W1D2-T1 |
| ☐ | W3D1-T2 | 1.5h | Install and configure expo-camera: camera capture, permission handling, front/back switch | Camera opens; photo captured | W1D2-T1 |
| ☐ | W3D1-T3 | 1h | Request camera and photo permissions at runtime with rationale; handle denial | Permissions requested; denial handled | W3D1-T1–T2 |
| ☐ | W3D1-T4 | 1h | Implement image preview and retake: preview captured/selected image; retake option | Preview shows; retake works | W3D1-T1–T2 |
| ☐ | W3D1-T5 | 1h | Implement image compression: expo-image-manipulator max 1024px, quality 0.8 | Images compressed before upload | W3D1-T4 |
| ☐ | W3D1-T6 | 1.5h | Implement image upload to API: `POST /api/upload` multipart/form-data, progress tracking | Image uploaded; URL returned | W3D1-T5 |
| ☐ | W3D1-T7 | 0.5h | Handle upload errors and retry: failed upload retry, error messages | Failed uploads retryable | W3D1-T6 |

**End-of-Day 11 Deliverables:**
- Image picker and camera modules
- Permission handling
- Image preview with retake
- Image compression utility
- Upload to `/api/upload`
- Upload error handling

**Day 11 Definition of Done:** Users can capture or select images, compress them, and upload to the backend.

---

### Day 12 — Skin Analysis Integration

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W3D2-T1 | 1h | Replace mock skin analysis modal: remove hardcoded `SAMPLE_PROFILES`; connect to real AI chat | Real AI analysis replaces mock | W2D4-T4 |
| ☐ | W3D2-T2 | 1h | Implement analysis status indicator: loading state while AI processes image | Loading shown during analysis | W3D1-T6 |
| ☐ | W3D2-T3 | 1.5h | Implement analysis results display: render AI findings, confidence, recommendations | Findings displayed with confidence | W3D2-T2 |
| ☐ | W3D2-T4 | 1h | Integrate image with chat flow: send captured image to `POST /api/chat`; AI analyzes in response | Image sent to AI; analysis returned | W3D1-T6–W2D4-T4 |
| ☐ | W3D2-T5 | 1h | Implement error recovery for failed analysis: retry analysis, clear error state | Failed analysis retried | W3D2-T3 |
| ☐ | W3D2-T6 | 0.5h | Add privacy consent before image upload: re-obtain consent if not given during onboarding | Consent obtained before upload | W2D2-T3 |
| ☐ | W3D2-T7 | 1h | Test skin analysis end-to-end: capture → upload → AI analysis → results | Full analysis flow works | W3D2-T4 |

**End-of-Day 12 Deliverables:**
- Real skin analysis (replacing mock)
- Analysis status indicator
- Results display
- Image-to-chat integration
- Error recovery
- Verified end-to-end analysis

**Day 12 Definition of Done:** Users can capture an image, upload it, receive AI analysis results, and retry on failure.

---

### Day 13 — Product Catalog and Details

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W3D3-T1 | 2h | Implement product catalog: search bar, category filter, skin type filter, product grid | Products display; search/filter works | W1D3-T5 |
| ☐ | W3D3-T2 | 2h | Implement product detail: image gallery, title, price, ingredients, usage, reviews, add to cart | Full product info displayed | W3D3-T1 |
| ☐ | W3D3-T3 | 1h | Implement product card component: image, title, price, discount, concerns | Card renders with all fields | W3D3-T1 |
| ☐ | W3D3-T4 | 1h | Implement search with debouncing: debounced input, API call on pause | Search debounced; results update | W3D3-T1 |
| ☐ | W3D3-T5 | 1h | Implement category and skin type filters: filter chips, API query params | Filters applied; results update | W3D3-T1 |
| ☐ | W3D3-T6 | 0.5h | Implement loading and empty states: skeleton for list, "no results" with reset | Empty state shown when no results | W3D3-T1 |
| ☐ | W3D3-T7 | 1h | Test product flow end-to-end: browse → filter → search → detail → add to cart | Product flow works | W3D3-T1–T5 |

**End-of-Day 13 Deliverables:**
- Product catalog screen
- Product detail screen
- Product card component
- Search with debouncing
- Filter chips
- Loading/empty states
- Verified product flow

**Day 13 Definition of Done:** Users can browse, search, filter products and view full product details.

---

### Day 14 — Shopping Cart and Checkout Redirect

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W3D4-T1 | 2h | Create server-persisted cart API: `GET/POST/DELETE /api/v1/mobile/cart` | Cart saved/retrieved from server | W1D4-T8 |
| ☐ | W3D4-T2 | 2h | Implement cart screen: list items, quantity adjustment, remove, subtotal, checkout button | Cart displays; totals correct | W3D4-T1 |
| ☐ | W3D4-T3 | 1h | Implement add-to-cart from product detail: add product, update cart badge | Product added; badge updates | W3D3-T2–W3D4-T1 |
| ☐ | W3D4-T4 | 1h | Implement cart persistence across sessions: survives app restart, synced with server | Cart persists after restart | W3D4-T1–T2 |
| ☐ | W3D4-T5 | 1.5h | Implement checkout redirect to Khalti: `POST /api/orders` → `paymentUrl` → WebBrowser | Checkout redirects to Khalti | W3D4-T2 |
| ☐ | W3D4-T6 | 1h | Handle payment return deep link: `lucent://payment/callback` → verify payment status | Payment return handled | W3D4-T5 |
| ☐ | W3D4-T7 | 1h | Test cart and checkout end-to-end: add to cart → checkout → Khalti redirect → return | Cart/checkout flow works | W3D4-T1–T5 |

**End-of-Day 14 Deliverables:**
- Server-persisted cart API
- Cart screen with quantity/remove
- Add-to-cart from product detail
- Cart persistence
- Checkout redirect to Khalti
- Payment return deep link handler
- Verified cart/checkout flow

**Day 14 Definition of Done:** Users can add products to cart, view cart, adjust quantities, and checkout via Khalti redirect.

---

### Day 15 — Order History and Profile

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W3D5-T1 | 1.5h | Implement order history screen: list past orders with status, items, total | Orders displayed | W1D3-T5 |
| ☐ | W3D5-T2 | 1h | Implement profile screen: personal info, skin profile, role badge | Profile displays user data | W1D4-T8 |
| ☐ | W3D5-T3 | 1h | Implement settings screen: logout, help, terms, privacy policy links | Settings options accessible | W3D5-T2 |
| ☐ | W3D5-T4 | 0.5h | Implement logout from settings: call sign-out, clear SecureStore, redirect to welcome | User logged out; redirected | W3D5-T3 |
| ☐ | W3D5-T5 | 1h | Connect order history to API: fetch orders via `GET /api/orders` with bearer token | Orders load from server | W1D3-T1–W3D5-T1 |
| ☐ | W3D5-T6 | 1h | Test profile and orders end-to-end: view profile, view orders, logout | Profile/orders work | W3D5-T1–T5 |

**End-of-Day 15 Deliverables:**
- Order history screen
- Profile screen
- Settings screen
- Logout integration
- Verified profile/orders flow

**Day 15 Definition of Done:** Users can view order history, profile, and settings; logout works.

---

## WEEK 3 Milestone Acceptance Checklist

- [ ] User can capture/select image via camera or gallery
- [ ] Image is compressed and uploaded to backend
- [ ] AI skin analysis returns results with confidence levels
- [ ] Product catalog displays with search and filters
- [ ] Product detail shows full information (price, ingredients, usage, reviews)
- [ ] Add to cart works; cart persists across sessions
- [ ] Checkout redirects to Khalti payment
- [ ] Order history displays past orders
- [ ] Profile and settings screens work
- [ ] Logout clears session

---

## WEEK 4 — Payments, Hardening, QA and Release Preparation

**Week 4 Objective:** Payment verification, account deletion, security hardening, device testing, store builds, release candidate.

### Day 16 — Payment Verification Backend

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W4D1-T1 | 2h | Create payment verification endpoint: `POST /api/v1/mobile/payment/verify` using Khalti `/epayment/lookup/` | Payment verified; order status updated | W3D4-T5 |
| ☐ | W4D1-T2 | 1.5h | Create Khalti return callback: `POST /api/payment/khalti/return` | Return callback processes payment | W4D1-T1 |
| ☐ | W4D1-T3 | 1.5h | Implement server-side payment verification: verify amount matches order, idempotency via pidx | Payments verified server-side | W4D1-T1 |
| ☐ | W4D1-T4 | 1h | Update order status after verification: `paymentStatus = PAID`, `paymentTxnId`, `paidAt` | Order status updated correctly | W4D1-T3 |
| ☐ | W4D1-T5 | 1h | Test payment verification with Khalti sandbox: initiate → pay → verify → order PAID | Verification works in sandbox | W4D1-T1–T3 |

**End-of-Day 16 Deliverables:**
- Payment verification API endpoint
- Khalti return callback endpoint
- Server-side verification logic
- Order status updates
- Sandbox-tested verification

**Day 16 Definition of Done:** Payments are verified server-side; order status correctly reflects payment state.

---

### Day 17 — Account Deletion and Privacy Controls

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W4D2-T1 | 1h | Implement account deletion UI: settings → delete → confirmation dialog → API call | Deletion flow accessible | W3D5-T3 |
| ☐ | W4D2-T2 | 1h | Add backend guard for account deletion: owner verification, delete sessions/orders/cart | Deletion authorized only for owner | W4D2-T1 |
| ☐ | W4D2-T3 | 1h | Implement privacy controls: data export placeholder, privacy policy link, terms link | Privacy options accessible | W3D5-T3 |
| ☐ | W4D2-T4 | 0.5h | Test account deletion end-to-end: delete → SecureStore cleared → welcome | Account deleted; session cleared | W4D2-T1–T2 |

**End-of-Day 17 Deliverables:**
- Account deletion UI and flow
- Backend deletion guard
- Privacy controls screen
- Verified deletion flow

**Day 17 Definition of Done:** Users can delete their accounts; backend enforces ownership; session cleared.

---

### Day 18 — Security Audit and Performance

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W4D3-T1 | 0.5h | Restrict FastAPI CORS: change `allow_origins=["*"]` to known origins | CORS no longer wildcard | W1D1-T6 |
| ☐ | W4D3-T2 | 0.5h | Disable debug logging in production: gate `adk_debug.log` behind non-production env | No PII in production logs | W1D1-T6 |
| ☐ | W4D3-T3 | 0.5h | Add file size validation on upload: 10MB max on `/api/upload` | Files > 10MB rejected | W1D1-T6 |
| ☐ | W4D3-T4 | 1.5h | Performance optimization: image compression, query caching, list virtualization | App launch < 3s; images load fast | W3D1-T5–W3D3-T1 |
| ☐ | W4D3-T5 | 1h | Security testing: unauthorized API access, token expiration, cross-user data | No unauthorized access | W4D3-T1–T3 |
| ☐ | W4D3-T6 | 1h | Accessibility audit: touch targets ≥ 44pt, contrast ≥ 4.5:1, screen reader labels | Accessibility requirements met | W2D5-T3 |

**End-of-Day 18 Deliverables:**
- Restricted CORS
- Disabled production debug logging
- Upload file size validation
- Performance optimizations
- Security test results
- Accessibility audit results

**Day 18 Definition of Done:** Security issues resolved; performance optimized; accessibility requirements met.

---

### Day 19 — Device Testing and Regression

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W4D4-T1 | 0h dev / 2h test | Test on iOS: iPhone SE, iPhone 14, iPhone 15 Pro Max; iOS 15-18 | App works on all iOS devices | W1D2-T1 |
| ☐ | W4D4-T2 | 0h dev / 2h test | Test on Android: Pixel, Samsung, Xiaomi; API 23-34 | App works on all Android devices | W1D2-T1 |
| ☐ | W4D4-T3 | 0h dev / 1.5h test | Test network transitions: WiFi→4G→offline→online, background/foreground | App recovers from network changes | W2D4-T5 |
| ☐ | W4D4-T4 | 0h dev / 1h test | Test deep links: auth callback, payment callback, product links | Deep links open correct screens | W1D4-T9–W3D4-T6 |
| ☐ | W4D4-T5 | 0h dev / 3h test | Regression testing: all Week 1-3 features after Week 4 changes | No regressions | W1D5-T8–W3D3-T7 |

**End-of-Day 19 Deliverables:**
- Multi-device test results (iOS + Android)
- Network transition test results
- Deep link test results
- Regression test results

**Day 19 Definition of Done:** App tested on multiple devices and networks; no regressions from Week 4 changes.

---

### Day 20 — Store Builds and Release Preparation

| ✅ | Task ID | Time | Detailed Work | Definition of Done | Dependencies |
|----|---------|------|---------------|-------------------|--------------|
| ☐ | W4D5-T1 | 1h | Configure iOS signing: certificates, provisioning profiles, App Store Connect | iOS build configured | W1D2-T9 |
| ☐ | W4D5-T2 | 1h | Configure Android signing: keystore, key store, Google Play Console | Android build configured | W1D2-T9 |
| ☐ | W4D5-T3 | 1h | Create production builds: EAS Build for iOS and Android release profiles | Production builds succeed | W4D5-T1–T2 |
| ☐ | W4D5-T4 | 1h | Prepare store assets: screenshots, icons, descriptions, privacy policy URL | Assets ready for submission | W4D5-T3 |
| ☐ | W4D5-T5 | 0.5h | Configure TestFlight and closed testing: internal testing tracks | TestFlight/Play Console tracks set up | W4D5-T3 |
| ☐ | W4D5-T6 | 0.5h | Release readiness assessment: final checklist against `RELEASE_READINESS_CHECKLIST.md` | Go/no-go decision documented | All previous tasks |

**End-of-Day 20 Deliverables:**
- iOS and Android signing configured
- Production builds
- Store assets prepared
- TestFlight/closed testing tracks
- Release readiness assessment

**Day 20 Definition of Done:** Production builds succeed; store assets ready; release go/no-go decision made.

---

## WEEK 4 Milestone Acceptance Checklist

- [ ] Payment verification works server-side (Khalti sandbox)
- [ ] Account deletion flow works end-to-end
- [ ] CORS restricted; debug logging disabled in production
- [ ] Upload file size validation (10MB)
- [ ] Security testing passed (no unauthorized access)
- [ ] Accessibility requirements met
- [ ] App tested on multiple iOS and Android devices
- [ ] Network transition recovery works
- [ ] Deep links functional
- [ ] No regressions from Week 4 changes
- [ ] Production builds succeed (iOS + Android)
- [ ] Store assets prepared
- [ ] Release go/no-go decision documented
