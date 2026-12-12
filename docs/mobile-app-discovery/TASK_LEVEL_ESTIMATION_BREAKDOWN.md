# TASK_LEVEL_ESTIMATION_BREAKDOWN.md

## Estimation Methodology

Each task uses PERT (Program Evaluation and Review Technique):

**PERT = (Optimistic + 4 × Most Likely + Pessimistic) / 6**

| Confidence | Definition |
|---|---|
| High | Well-understood task, similar work done before, clear acceptance criteria |
| Medium | Some uncertainty about API contracts or third-party behavior |
| Low | Significant unknowns (third-party API, store review, auth plugin quirks) |

Hours shown are **planning estimates (PERT)**. Development, testing, and integration are separated where applicable.

---

## WEEK 1 — Foundation, Backend Readiness, Authentication

### Day 1 — Repository and Architecture Preparation

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W1D1-T1 | Finalize codebase investigation review | Re-read all 10 investigation reports; confirm feature inventory and blocker list | `docs/mobile-app-discovery/` reports | None | None | None | None | Blocker list confirmed; scope locked | 2.0 | 0.0 | 2.0 | High | P0 |
| W1D1-T2 | Confirm mobile feature scope | Decide MVP features vs deferred; document decisions | `MVP_VS_FULL_PRODUCT_SCOPE.md` | Scope decision doc | None | None | W1D1-T1 | Scope document signed off | 1.5 | 0.0 | 1.5 | High | P0 |
| W1D1-T3 | Finalize Expo architecture decision | Confirm Expo Router, state management (TanStack Query + Zustand), styling approach | `MOBILE_TECHNICAL_ARCHITECTURE.md` | Architecture doc | None | None | W1D1-T1 | Architecture decisions documented | 2.0 | 0.0 | 2.0 | High | P0 |
| W1D1-T4 | Decide monorepo integration strategy | Determine if mobile lives in `/mobile/` subdirectory or separate repo; shared package strategy | Repository root | None | None | None | W1D1-T1 | Monorepo layout decided | 1.0 | 0.0 | 1.0 | High | P0 |
| W1D1-T5 | Identify shared packages | Determine what TypeScript interfaces/types can be shared between web and mobile | `src/lib/design-tokens.ts`, `prisma/schema.prisma` | None | None | None | W1D1-T1 | Shared types list documented | 1.0 | 0.0 | 1.0 | Medium | P1 |
| W1D1-T6 | Identify required backend changes | List all API changes needed for mobile compatibility | `API_REUSABILITY_MATRIX.md` | None | Change list documented | None | W1D1-T1 | Backend change list complete | 1.5 | 0.0 | 1.5 | High | P0 |
| W1D1-T7 | Finalize environment strategy | Dev/staging/prod API URLs; env variable naming (`EXPO_PUBLIC_API_URL`, etc.) | `.env.example`, `.env.docker.example` | `.env.example` (mobile section) | None | None | W1D1-T1 | Env strategy documented | 1.0 | 0.0 | 1.0 | High | P0 |
| W1D1-T8 | Define implementation dependencies | Map task dependency graph; identify critical path | All reports | Dependency graph | None | None | W1D1-T1-T7 | Dependency graph complete | 1.0 | 0.0 | 1.0 | High | P0 |
| W1D1-T9 | Establish acceptance criteria | Define "done" for each week and for MVP release | All reports | Acceptance criteria doc | None | None | W1D1-T1-T8 | Criteria measurable and agreed | 1.0 | 0.0 | 1.0 | High | P0 |
| **Day 1 Total** | | | | | | | | | **12.0** | **0.0** | **12.0** | | |

### Day 2 — Expo Application Foundation

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W1D2-T1 | Create Expo application | `npx create-expo-app mobile --template blank-typescript`; configure app.json (bundle ID, scheme, name, icon) | None | `mobile/app.json`, `mobile/package.json`, `mobile/tsconfig.json` | None | Expo project scaffolded | W1D1-T3 | `npx expo start` runs on simulator | 2.0 | 0.5 | 2.5 | High | P0 |
| W1D2-T2 | Configure TypeScript | Strict mode, path aliases (`@/*`), module resolution | `tsconfig.json` (web) | `mobile/tsconfig.json` | None | TS config | W1D2-T1 | `tsc --noEmit` passes | 1.0 | 0.0 | 1.0 | High | P0 |
| W1D2-T3 | Configure Expo Router | File-based routing with `(auth)`, `(onboarding)`, `(tabs)` groups | `next.config.ts` (web reference) | `mobile/app/_layout.tsx`, `mobile/app/index.tsx` | None | Router setup | W1D2-T1 | Navigation between route groups works | 2.0 | 0.5 | 2.5 | Medium | P0 |
| W1D2-T4 | Configure environments | Dev/staging/prod API base URLs via `expo-constants` | `.env.example` | `mobile/lib/config/index.ts` | None | Config module | W1D2-T1 | API URL switches by environment | 1.0 | 0.0 | 1.0 | High | P0 |
| W1D2-T5 | Configure API base URL | Set `EXPO_PUBLIC_API_URL` and `EXPO_PUBLIC_CHAT_API_BASE` | `package.json` (web env) | `mobile/lib/config/index.ts` | None | Config values | W1D2-T4 | API calls reach correct base URL | 0.5 | 0.0 | 0.5 | High | P0 |
| W1D2-T6 | Establish folder architecture | Feature-based structure: `components/ui`, `features/auth`, `lib`, `hooks`, `assets`, `types` | `MOBILE_TECHNICAL_ARCHITECTURE.md` | Directory structure | None | Folder creation | W1D2-T1 | Structure matches architecture doc | 1.0 | 0.0 | 1.0 | High | P0 |
| W1D2-T7 | Establish theme and design tokens | Extract colors, spacing, typography from `globals-tokens.css` and `src/lib/design-tokens.ts` | `globals-tokens.css`, `src/lib/design-tokens.ts` | `mobile/lib/design-tokens.ts` | None | Token constants | W1D2-T1 | Tokens match web design system | 2.0 | 0.0 | 2.0 | High | P0 |
| W1D2-T8 | Configure linting and formatting | ESLint + Prettier for React Native | `eslint.config.mjs` (web) | `mobile/.eslintrc`, `mobile/.prettierrc` | None | Lint config | W1D2-T1 | `npm run lint` passes | 1.0 | 0.0 | 1.0 | High | P0 |
| W1D2-T9 | Configure build tooling | EAS Build config; development build setup | None | `mobile/eas.json` | None | Build config | W1D2-T1 | `eas build --platform ios --profile development` configured | 1.5 | 0.0 | 1.5 | Medium | P0 |
| **Day 2 Total** | | | | | | | | | **12.0** | **1.0** | **13.0** | | |

### Day 3 — API Integration Foundation

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W1D3-T1 | Build typed API client | `fetch` wrapper with AbortController, 30s timeout, automatic Bearer token injection from SecureStore | `src/app/api/` routes (reference) | `mobile/lib/api.ts` | None | API client class | W1D2-T5 | Request/response works with mock server | 3.0 | 1.0 | 4.0 | High | P0 |
| W1D3-T2 | Implement response normalization | Normalize errors to `{ error: string, status: number, code?: string }`; map 401→logout, 429→retry after | API route response shapes | `mobile/lib/api-error.ts` | None | Error normalization | W1D3-T1 | Errors consistently formatted | 1.5 | 0.5 | 2.0 | High | P0 |
| W1D3-T3 | Configure request timeouts and retry | 30s timeout; exponential backoff for 429/5xx; max 3 retries | `src/lib/rate-limit.ts` (reference) | `mobile/lib/api-retry.ts` | None | Retry logic | W1D3-T1 | Failed requests retry with backoff | 1.5 | 0.5 | 2.0 | Medium | P1 |
| W1D3-T4 | Implement authentication-aware requests | Auto-inject `Authorization: Bearer <token>` from SecureStore; handle token refresh | `src/lib/auth.ts` (reference) | `mobile/lib/api-auth.ts` | None | Auth header injection | W1D3-T1 | Token sent with authenticated requests | 1.0 | 0.0 | 1.0 | High | P0 |
| W1D3-T5 | Configure server-state management | TanStack Query client with staleTime 5min, retry 3, refetchOnReconnect true | None | `mobile/lib/query-client.ts` | None | Query client setup | W1D3-T1 | Queries cache and refetch on reconnect | 1.5 | 0.5 | 2.0 | High | P0 |
| W1D3-T6 | Test API connectivity | Call existing `/api/products`, `/api/categories`, `/api/auth/get-session` from mobile | `src/app/api/products/route.ts`, `/api/categories/route.ts`, `/api/auth/[...all]/route.ts` | None | None | Connectivity test | W1D3-T1-W1D3-T5 | All endpoints reachable from mobile | 1.0 | 1.0 | 2.0 | High | P0 |
| **Day 3 Total** | | | | | | | | | **9.5** | **3.5** | **13.0** | | |

### Day 4 — Better Auth Expo Integration

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W1D4-T1 | Inspect existing auth configuration | Review `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/lib/session.ts` for mobile compatibility gaps | `src/lib/auth.ts:26-246`, `src/lib/auth-client.ts:1-8`, `src/lib/session.ts:1-45` | None | None | None | W1D1-T6 | Gap list documented | 1.5 | 0.0 | 1.5 | High | P0 |
| W1D4-T2 | Add bearer token middleware | Modify `src/middleware.ts` to check `Authorization: Bearer` header alongside cookie | `src/middleware.ts:16-18` | None | Middleware updated | None | W1D4-T1 | API accepts both cookie and bearer auth | 2.0 | 0.5 | 2.5 | High | P0 |
| W1D4-T3 | Add session-from-token lookup | Add `getSessionFromToken()` function to `src/lib/session.ts` | `src/lib/session.ts` | None | New function | None | W1D4-T2 | Session validatable by token | 1.5 | 0.5 | 2.0 | High | P0 |
| W1D4-T4 | Configure Expo Secure Store | Install `expo-secure-store`; create wrapper for token get/set/delete | None | `mobile/lib/secure-store.ts` | None | SecureStore module | W1D2-T1 | Token stored/retrieved securely | 1.5 | 0.5 | 2.0 | High | P0 |
| W1D4-T5 | Implement registration flow | Native sign-up screen calling `POST /api/auth/sign-up/email` with `initialRole` | `src/app/(auth)/sign-up/page.tsx:1-298` | `mobile/app/(auth)/sign-up/index.tsx` | None | Registration UI | W1D3-T1 | User can register; token stored | 2.0 | 1.0 | 3.0 | High | P0 |
| W1D4-T6 | Implement login flow | Native sign-in screen calling `POST /api/auth/sign-in/email` | `src/app/(auth)/sign-in/page.tsx:1-261` | `mobile/app/(auth)/sign-in/index.tsx` | None | Login UI | W1D3-T1 | User can login; token stored; redirected | 2.0 | 1.0 | 3.0 | High | P0 |
| W1D4-T7 | Implement logout flow | Call `POST /api/auth/sign-out`; clear SecureStore; redirect to welcome | `src/components/user-profile-modal.tsx:42-46` | None | None | Logout handler | W1D4-T5-W1D4-T6 | Token cleared; user redirected | 1.0 | 0.5 | 1.5 | High | P0 |
| W1D4-T8 | Implement session restoration | On app launch, check SecureStore; validate with `/api/auth/get-session`; route accordingly | `src/lib/auth.ts` (session) | `mobile/features/auth/authStore.ts` | None | Session restore logic | W1D4-T4-W1D4-T6 | App resumes with valid session | 1.5 | 0.5 | 2.0 | High | P0 |
| W1D4-T9 | Configure deep links | Add `schemes: ["lucent"]` to app.json; configure `EXPO_PUBLIC_AUTH_REDIRECT_URL` | None | `mobile/app.json` (scheme), `mobile/lib/config/index.ts` | None | Deep link config | W1D2-T1 | `lucent://auth/callback` opens app | 1.0 | 0.5 | 1.5 | Medium | P0 |
| W1D4-T10 | Verify web account compatibility | Test that existing web-registered users can login on mobile | Existing seed users (`prisma/seeders/user-seeder.ts`) | None | None | Cross-platform test | W1D4-T5-W1D4-T6 | Web-registered user logs in on mobile | 1.0 | 1.0 | 2.0 | High | P0 |
| **Day 4 Total** | | | | | | | | | **15.0** | **6.0** | **21.0** | | |

### Day 5 — Authentication UI and Initial Application Shell

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W1D5-T1 | Implement welcome screen | App intro with sign in / sign up options | `src/app/page.tsx` (hero reference) | `mobile/app/(auth)/welcome/index.tsx` | None | Welcome UI | W1D4-T5-W1D4-T6 | Welcome screen displays; navigation works | 2.0 | 0.5 | 2.5 | High | P0 |
| W1D5-T2 | Implement forgot-password screen | Email entry; call `POST /api/auth/request-password-reset` | `src/app/(auth)/forgot-password/page.tsx:1-255` | `mobile/app/(auth)/forgot-password/index.tsx` | None | Forgot password UI | W1D3-T1 | Reset email sent; success shown | 1.5 | 0.5 | 2.0 | High | P0 |
| W1D5-T3 | Implement reset-password screen | Token-based new password entry; call `POST /api/auth/reset-password` | `src/app/(auth)/reset-password/page.tsx:1-357` | `mobile/app/(auth)/reset-password/index.tsx` | None | Reset password UI | W1D5-T2 | Password reset succeeds; redirect to sign-in | 1.5 | 0.5 | 2.0 | High | P0 |
| W1D5-T4 | Implement initial navigation | Route based on auth state: welcome → sign-in → home; protected routes require auth | `middleware.ts` (web reference) | `mobile/app/_layout.tsx` (auth guard) | None | Navigation logic | W1D4-T8 | Unauthenticated users see auth screens; authenticated see home | 1.5 | 0.5 | 2.0 | High | P0 |
| W1D5-T5 | Implement loading states | Skeleton loaders, spinners during auth and data fetching | `globals.css` (skeleton reference) | `mobile/components/ui/skeleton.tsx` | None | Loading components | W1D2-T7 | Loading states display during async ops | 1.0 | 0.0 | 1.0 | High | P0 |
| W1D5-T6 | Implement authentication error handling | Display error messages for 401, 403, 429, 500 | `mobile/lib/api-error.ts` | `mobile/components/ui/error-banner.tsx` | None | Error UI | W1D3-T2 | Errors displayed with retry option | 1.0 | 0.5 | 1.5 | High | P0 |
| W1D5-T7 | Build home screen shell | Basic home layout with tab bar placeholder | `src/app/page.tsx` (layout reference) | `mobile/app/(tabs)/home/index.tsx` | None | Home shell | W1D5-T4 | Home screen renders with tab bar | 1.5 | 0.0 | 1.5 | High | P0 |
| W1D5-T8 | Test complete authentication flow | End-to-end: register → login → session restore → logout → re-login | All auth endpoints | None | None | E2E test | W1D4-T10 | Full auth flow works without errors | 1.0 | 2.0 | 3.0 | High | P0 |
| **Day 5 Total** | | | | | | | | | **11.0** | **4.5** | **15.5** | | |

**Week 1 Total: 74.5 hours**

---

## WEEK 2 — Onboarding, Core UI, Chatbot and API Integration

### Day 6 — User Onboarding (Part 1)

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W2D1-T1 | Create onboarding API endpoint | `POST /api/v1/mobile/onboarding` — upsert user.skinType, onboardingCompleted | `prisma/schema.prisma:38-39` (fields exist) | `mobile/app/api/v1/mobile/onboarding/route.ts` (new) | New API route | None | W1D4-T8 | Onboarding data saved to database | 2.0 | 0.5 | 2.5 | High | P0 |
| W2D1-T2 | Implement onboarding welcome screen | Value proposition; "Get started" button | `src/app/page.tsx` (hero) | `mobile/app/(onboarding)/welcome/index.tsx` | None | Welcome UI | W1D5-T1 | Welcome screen displays; advances to step 1 | 1.0 | 0.0 | 1.0 | High | P0 |
| W2D1-T3 | Implement skin type selector | Segmented control: oily, dry, combination, sensitive, normal | `prisma/seeders/user-seeder.ts` (skinType values) | `mobile/components/onboarding/skin-type-selector.tsx` | None | Selector UI | W2D1-T1 | Skin type selected; advances | 1.5 | 0.5 | 2.0 | High | P0 |
| W2D1-T4 | Implement skin concerns multi-select | Checkbox grid: acne, dark spots, fine lines, dryness, redness, etc. | `src/components/concerns-matrix.tsx` (concern list) | `mobile/components/onboarding/concern-selector.tsx` | None | Concern selector UI | W2D1-T3 | Multiple concerns selectable | 1.5 | 0.5 | 2.0 | High | P0 |
| W2D1-T5 | Implement onboarding progress indicator | Step X of Y indicator; back navigation (except consent) | None | `mobile/components/onboarding/progress-indicator.tsx` | None | Progress UI | W2D1-T2 | Progress displays correctly | 1.0 | 0.0 | 1.0 | High | P0 |
| W2D1-T6 | Implement current routine questionnaire | Products currently used; text input or product search | None | `mobile/components/onboarding/routine-questionnaire.tsx` | None | Routine UI | W2D1-T4 | Routine info captured | 1.0 | 0.5 | 1.5 | Medium | P1 |
| W2D1-T7 | Save onboarding step progress | Persist completed steps to local state; resume on interrupt | None | `mobile/features/onboarding/onboardingStore.ts` | None | Zustand store | W2D1-T1 | Onboarding resumable after app close | 1.0 | 0.5 | 1.5 | Medium | P0 |
| **Day 6 Total** | | | | | | | | | **9.0** | **2.5** | **11.5** | | |

### Day 7 — User Onboarding (Part 2)

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W2D2-T1 | Implement preferences screen | Budget range, allergies, lifestyle questions | `src/lib/utils.ts` (phone validation reference) | `mobile/components/onboarding/preferences-selector.tsx` | None | Preferences UI | W2D1-T6 | Preferences captured | 1.0 | 0.0 | 1.0 | High | P0 |
| W2D2-T2 | Implement optional skin photograph | Camera/gallery selection; image preview; retake | `src/app/api/upload/route.ts` | `mobile/components/onboarding/skin-photo-capture.tsx` | None | Photo capture UI | W2D1-T1 | Optional photo uploaded | 2.0 | 0.5 | 2.5 | Medium | P1 |
| W2D2-T3 | Implement consent and privacy screen | AI disclaimer ("not medical diagnosis"); data usage explanation; terms acceptance | `server/system_instruction.py` (guardrails) | `mobile/components/onboarding/consent-screen.tsx` | None | Consent UI | W2D2-T2 | Consent recorded before completion | 1.0 | 0.0 | 1.0 | High | P0 |
| W2D2-T4 | Implement onboarding completion | Final save via API; `onboardingCompleted = true`; redirect to home | `prisma/schema.prisma:39` | `mobile/app/(onboarding)/complete/index.tsx` | API route (W2D1-T1) | Completion UI | W2D2-T1-W2D2-T3 | Profile saved; user redirected to home | 1.0 | 0.5 | 1.5 | High | P0 |
| W2D2-T5 | Connect onboarding to auth state | Only show onboarding if `onboardingCompleted` is false | `src/lib/auth.ts:146-151` | None | None | Auth integration | W2D4-T8 | New users see onboarding; returning users skip | 1.0 | 0.5 | 1.5 | High | P0 |
| W2D2-T6 | Validate onboarding inputs | Required field validation; error messages per step | None | `mobile/lib/validation.ts` (Zod schemas) | None | Validation schemas | W2D1-T2-W2D2-T4 | Invalid input blocked with clear errors | 1.0 | 0.5 | 1.5 | High | P0 |
| W2D2-T7 | Test complete onboarding flow | End-to-end: all 7 steps; skip optional; resume interrupted | All onboarding screens | None | API endpoint | E2E test | W2D1-T1-W2D2-T6 | Onboarding completes; profile persisted | 1.0 | 1.5 | 2.5 | High | P0 |
| **Day 7 Total** | | | | | | | | | **8.0** | **3.5** | **11.5** | | |

### Day 8 — AI Chatbot Interface (Part 1)

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W2D3-T1 | Implement chat message bubbles | User (right, green gradient) and AI (left, white) message styling | `src/app/chat/page.tsx:251-373` (UI reference) | `mobile/components/chat/message-bubble.tsx` | None | Message components | W1D2-T7 | Bubbles render with correct styling | 2.0 | 0.5 | 2.5 | High | P0 |
| W2D3-T2 | Implement message composer | Text input + attach image + send button; keyboard management | `src/app/chat/page.tsx:797-849` | `mobile/components/chat/message-composer.tsx` | None | Composer UI | W2D3-T1 | Input sends message; keyboard avoids input | 1.5 | 0.5 | 2.0 | High | P0 |
| W2D3-T3 | Implement streaming response client | Parse SSE `data: {...}` frames; render reasoning and answer incrementally | `src/app/chat/page.tsx:54-70` (SSE parser), `server/main.py:329-337` (SSE events) | `mobile/components/chat/streaming-indicator.tsx` | None | SSE client | W1D3-T1 | Streamed text appears character by character | 2.5 | 1.0 | 3.5 | High | P0 |
| W2D3-T4 | Implement thinking/reasoning block | Collapsible reasoning display with toggle | `src/app/chat/page.tsx:177-249` | `mobile/components/chat/thinking-block.tsx` | None | Reasoning UI | W2D3-T3 | Reasoning collapsible/expandable | 1.5 | 0.5 | 2.0 | High | P0 |
| W2D3-T5 | Implement suggested prompt chips | Below empty state or after response | `src/app/chat/page.tsx:375-379` | `mobile/components/chat/suggestion-chips.tsx` | None | Chip UI | W2D3-T1 | Chips trigger pre-filled input | 1.0 | 0.0 | 1.0 | High | P0 |
| W2D3-T6 | Implement copy response | Copy assistant message to clipboard | `src/app/chat/page.tsx:604-608` | None | None | Copy handler | W2D3-T1 | Message copied to clipboard | 0.5 | 0.0 | 0.5 | High | P0 |
| W2D3-T7 | Implement retry failed messages | Retry button on error; resend same message | `src/app/chat/page.tsx:579-581` | None | None | Retry logic | W2D3-T3 | Failed message retried on tap | 1.0 | 0.5 | 1.5 | High | P0 |
| **Day 8 Total** | | | | | | | | | **11.0** | **3.5** | **14.5** | | |

### Day 9 — AI Chatbot Interface (Part 2)

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W2D4-T1 | Implement image attachment in chat | Max 3 images; preview thumbnails; remove option | `src/app/chat/page.tsx:437-468` | `mobile/components/chat/image-attachment.tsx` | None | Image attach UI | W2D3-T2 | Up to 3 images attachable; preview shown | 1.5 | 0.5 | 2.0 | High | P0 |
| W2D4-T2 | Implement product recommendation cards | Render AI-recommended products as inline cards; tap → product detail | `server/tools/product_search.py` (response shape) | `mobile/components/chat/product-card.tsx` | None | Product card UI | W2D3-T3 | Products render in chat; tap navigates | 2.0 | 0.5 | 2.5 | High | P0 |
| W2D4-T3 | Implement conversation state management | Zustand store for messages, session ID, streaming status | None | `mobile/features/chat/chatStore.ts` | None | Chat state | W2D3-T3 | Messages persist in state during session | 1.5 | 0.5 | 2.0 | Medium | P0 |
| W2D4-T4 | Implement chat API integration | `POST /api/chat` with session_id, message, images; handle SSE response | `src/app/api/chat/route.ts:1-116` | `mobile/features/chat/api.ts` | None | Chat API calls | W2D4-T1-W2D4-T3 | Chat sends/receives via API | 2.0 | 1.0 | 3.0 | High | P0 |
| W2D4-T5 | Implement network interruption recovery | Detect offline; queue messages; retry on reconnect | None | `mobile/features/chat/chatStore.ts` (retry logic) | None | Offline handling | W2D4-T4 | Messages queued offline; sent on reconnect | 1.5 | 0.5 | 2.0 | Medium | P1 |
| W2D4-T6 | Test chat end-to-end | Send message → streamed response; attach image → analysis; product card → detail | `server/main.py` (FastAPI) | None | Backend running | E2E test | W2D4-T4 | Full chat flow works | 1.0 | 2.0 | 3.0 | High | P0 |
| **Day 9 Total** | | | | | | | | | **9.5** | **5.0** | **14.5** | | |

### Day 10 — Home Dashboard and Core Navigation

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W2D5-T1 | Implement bottom tab navigation | 5 tabs: Home, Assistant, Products, Cart, Profile | `MOBILE_PRODUCT_SPECIFICATION.md` | `mobile/app/(tabs)/_layout.tsx` | None | Tab bar UI | W1D5-T4 | Tabs switch screens; badge on cart | 1.5 | 0.0 | 1.5 | High | P0 |
| W2D5-T2 | Implement home dashboard | Quick actions (start consultation, browse products, view cart); recent conversation chip; recommended products row | `src/app/page.tsx` (hero), `src/app/api/products/route.ts` | `mobile/app/(tabs)/home/index.tsx` | None | Home UI | W1D5-T7 | Dashboard renders with data | 2.0 | 0.5 | 2.5 | High | P0 |
| W2D5-T3 | Implement header component | Back button, screen title, profile avatar, notifications | None | `mobile/components/layout/app-header.tsx` | None | Header UI | W1D5-T4 | Header displays on all screens | 1.0 | 0.0 | 1.0 | High | P0 |
| W2D5-T4 | Implement safe area handling | Notch, status bar, home indicator padding | None | `mobile/components/layout/safe-area.tsx` | None | Safe area wrapper | W1D2-T1 | Content not obscured by notch/home bar | 1.0 | 0.0 | 1.0 | High | P0 |
| W2D5-T5 | Connect home to product API | Fetch featured products via `GET /api/products` | `src/app/api/products/route.ts` | None | None | API integration | W1D3-T5 | Products display on home | 1.0 | 0.5 | 1.5 | High | P0 |
| W2D5-T6 | Implement Android back behavior | Hardware back within stacks; exit confirmation on home tab | None | `mobile/app/(tabs)/_layout.tsx` (back handler) | None | Back navigation | W2D5-T1 | Back button works correctly | 0.5 | 0.0 | 0.5 | Medium | P1 |
| W2D5-T7 | Test navigation end-to-end | Tab switching; deep links; auth-protected routes | All screens | None | None | Navigation test | W2D5-T1-W2D5-T5 | All navigation paths work | 1.0 | 1.0 | 2.0 | High | P0 |
| **Day 10 Total** | | | | | | | | | **8.0** | **2.0** | **10.0** | | |

**Week 2 Total: 62.0 hours**

---

## WEEK 3 — Skin Analysis, Product Recommendations and Core Features

### Day 11 — Camera and Image Capture

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W3D1-T1 | Install and configure expo-image-picker | Photo library selection; permission handling | None | `mobile/lib/image-picker.ts` | None | Image picker setup | W1D2-T1 | Gallery opens; image returned | 1.0 | 0.0 | 1.0 | High | P0 |
| W3D1-T2 | Install and configure expo-camera | Camera capture; permission handling; front/back switch | None | `mobile/lib/camera.ts` | None | Camera setup | W1D2-T1 | Camera opens; photo captured | 1.5 | 0.0 | 1.5 | High | P0 |
| W3D1-T3 | Request camera and photo permissions | Runtime permissions with rationale; handle denial gracefully | None | `mobile/lib/permissions.ts` | None | Permission logic | W3D1-T1-W3D1-T2 | Permissions requested; denial handled | 1.0 | 0.5 | 1.5 | High | P0 |
| W3D1-T4 | Implement image preview and retake | Preview captured/selected image; retake option | `src/components/image-upload.tsx` | `mobile/components/skin-analysis/image-preview.tsx` | None | Preview UI | W3D1-T1-W3D1-T2 | Preview shows; retake works | 1.0 | 0.5 | 1.5 | High | P0 |
| W3D1-T5 | Implement image compression | `expo-image-manipulator`: max 1024px, quality 0.8 before upload | None | `mobile/lib/image-compress.ts` | None | Compression utility | W3D1-T4 | Images compressed before upload | 1.0 | 0.5 | 1.5 | Medium | P1 |
| W3D1-T6 | Implement image upload to API | `POST /api/upload` multipart/form-data; progress tracking | `src/app/api/upload/route.ts:1-65` | `mobile/features/upload/api.ts` | None | Upload integration | W3D1-T5 | Image uploaded; URL returned | 1.5 | 0.5 | 2.0 | High | P0 |
| W3D1-T7 | Handle upload errors and retry | Failed upload retry; error messages | None | `mobile/features/upload/api.ts` (retry) | None | Retry logic | W3D1-T6 | Failed uploads retryable | 0.5 | 0.5 | 1.0 | High | P0 |
| **Day 11 Total** | | | | | | | | | **7.0** | **2.5** | **9.5** | | |

### Day 12 — Skin Analysis Integration

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W3D2-T1 | Replace mock skin analysis modal | Remove hardcoded `SAMPLE_PROFILES`; connect to real AI chat | `src/components/skin-analysis-modal.tsx` (mock to remove) | None | None | Mock removal | W2D4-T4 | Real AI analysis replaces mock | 1.0 | 0.0 | 1.0 | High | P0 |
| W3D2-T2 | Implement analysis status indicator | Loading state while AI processes image; status messages | `server/main.py:263-378` (SSE) | `mobile/components/skin-analysis/analysis-status.tsx` | None | Status UI | W3D1-T6 | Loading shown during analysis | 1.0 | 0.0 | 1.0 | High | P0 |
| W3D2-T3 | Implement analysis results display | Render AI findings (conditions, confidence, recommendations) | `server/system_instruction.py` (response shape) | `mobile/components/skin-analysis/results-card.tsx` | None | Results UI | W3D2-T2 | Findings displayed with confidence | 1.5 | 0.5 | 2.0 | High | P0 |
| W3D2-T4 | Integrate image with chat flow | Send captured image to `POST /api/chat`; AI analyzes in response | `server/main.py:270-288` (image artifact handling) | None | None | Chat integration | W3D1-T6-W2D4-T4 | Image sent to AI; analysis returned | 1.0 | 0.5 | 1.5 | High | P0 |
| W3D2-T5 | Implement error recovery for failed analysis | Retry analysis; clear error state; user guidance | None | `mobile/components/skin-analysis/error-recovery.tsx` | None | Error UI | W3D2-T3 | Failed analysis retried | 1.0 | 0.5 | 1.5 | High | P0 |
| W3D2-T6 | Add privacy consent before image upload | Re-obtain consent if not already given during onboarding | `mobile/components/onboarding/consent-screen.tsx` | None | None | Consent check | W2D2-T3 | Consent obtained before upload | 0.5 | 0.0 | 0.5 | High | P0 |
| W3D2-T7 | Test skin analysis end-to-end | Capture image → upload → AI analysis → results displayed | `server/main.py` (FastAPI) | None | Backend running | E2E test | W3D2-T4 | Full analysis flow works | 1.0 | 1.5 | 2.5 | High | P0 |
| **Day 12 Total** | | | | | | | | | **7.0** | **3.0** | **10.0** | | |

### Day 13 — Product Catalog and Details

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W3D3-T1 | Implement product catalog screen | Search bar, category filter, skin type filter, product grid | `src/app/shop/page.tsx:1-229`, `src/app/api/products/route.ts` | `mobile/app/(tabs)/products/index.tsx` | None | Catalog UI | W1D3-T5 | Products display; search/filter works | 2.0 | 0.5 | 2.5 | High | P0 |
| W3D3-T2 | Implement product detail screen | Image gallery, title, price, ingredients, usage, reviews, add to cart | `src/app/shop/[slug]/page.tsx:1-355`, `src/app/api/products/[slug]/route.ts` | `mobile/app/product/[slug]/index.tsx` | None | Detail UI | W3D3-T1 | Full product info displayed | 2.0 | 0.5 | 2.5 | High | P0 |
| W3D3-T3 | Implement product card component | Reusable card with image, title, price, discount, concerns | `src/components/product-card.tsx` | `mobile/components/commerce/product-card.tsx` | None | Card component | W3D3-T1 | Card renders with all fields | 1.0 | 0.0 | 1.0 | High | P0 |
| W3D3-T4 | Implement search with debouncing | Debounced search input; API call on pause | `src/app/shop/page.tsx:56-71` (client-side filter) | `mobile/components/commerce/search-input.tsx` | None | Search UI | W3D3-T1 | Search debounced; results update | 1.0 | 0.5 | 1.5 | High | P0 |
| W3D3-T5 | Implement category and skin type filters | Filter chips; API query params | `src/app/api/products/route.ts:7-38` | `mobile/components/commerce/filter-chips.tsx` | None | Filter UI | W3D3-T1 | Filters applied; results update | 1.0 | 0.0 | 1.0 | High | P0 |
| W3D3-T6 | Implement loading and empty states | Skeleton for product list; "no results" with reset filters | None | `mobile/components/commerce/empty-state.tsx` | None | State UI | W3D3-T1 | Empty state shown when no results | 0.5 | 0.0 | 0.5 | High | P0 |
| W3D3-T7 | Test product flow end-to-end | Browse → filter → search → detail → add to cart | `src/app/api/products/` | None | Backend running | E2E test | W3D3-T1-W3D3-T5 | Product flow works | 1.0 | 1.0 | 2.0 | High | P0 |
| **Day 13 Total** | | | | | | | | | **9.0** | **2.5** | **11.5** | | |

### Day 14 — Shopping Cart and Checkout Redirect

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W3D4-T1 | Create server-persisted cart API | `GET/POST/DELETE /api/v1/mobile/cart` — cart items tied to user | None | `mobile/app/api/v1/mobile/cart/route.ts` (new) | New API routes | None | W1D4-T8 | Cart saved/retrieved from server | 2.0 | 0.5 | 2.5 | High | P0 |
| W3D4-T2 | Implement cart screen | List items; quantity adjustment; remove; subtotal; checkout button | `src/app/shop/cart/page.tsx:1-223` (UI reference) | `mobile/app/(tabs)/cart/index.tsx` | None | Cart UI | W3D4-T1 | Cart displays; totals correct | 2.0 | 0.5 | 2.5 | High | P0 |
| W3D4-T3 | Implement add-to-cart from product detail | Add product to cart; update cart badge | `src/app/shop/[slug]/page.tsx:74-95` | None | None | Add-to-cart logic | W3D3-T2-W3D4-T1 | Product added; badge updates | 1.0 | 0.0 | 1.0 | High | P0 |
| W3D4-T4 | Implement cart persistence across sessions | Cart survives app restart; synced with server | None | `mobile/features/cart/cartStore.ts` | None | Cart state | W3D4-T1-W3D4-T2 | Cart persists after restart | 1.0 | 0.5 | 1.5 | High | P0 |
| W3D4-T5 | Implement checkout redirect to Khalti | `POST /api/orders` → `paymentUrl` → WebBrowser/SafariView | `src/app/api/orders/route.ts:97-134`, `src/app/shop/checkout/page.tsx:119` | `mobile/app/checkout/index.tsx` | None | Checkout UI | W3D4-T2 | Checkout redirects to Khalti | 1.5 | 0.5 | 2.0 | High | P0 |
| W3D4-T6 | Handle payment return deep link | `lucent://payment/callback` → verify payment status | None | `mobile/lib/deep-link.ts` | None | Deep link handler | W3D4-T5 | Payment return handled | 1.0 | 0.5 | 1.5 | Medium | P1 |
| W3D4-T7 | Test cart and checkout flow | Add to cart → checkout → Khalti redirect → return | `src/app/api/orders/route.ts` | None | Backend running | E2E test | W3D4-T1-W3D4-T5 | Cart/checkout flow works | 1.0 | 1.5 | 2.5 | High | P0 |
| **Day 14 Total** | | | | | | | | | **9.5** | **3.5** | **13.0** | | |

### Day 15 — Order History and Profile

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W3D5-T1 | Implement order history screen | List past orders with status, items, total | `src/app/api/orders/route.ts:141-170`, `src/app/shop/orders/page.tsx:1-123` | `mobile/app/(tabs)/profile/orders.tsx` | None | Orders UI | W1D3-T5 | Orders displayed | 1.5 | 0.0 | 1.5 | High | P0 |
| W3D5-T2 | Implement profile screen | Personal info, skin profile, role badge | `src/components/user-profile-modal.tsx:1-163` | `mobile/app/(tabs)/profile/index.tsx` | None | Profile UI | W1D4-T8 | Profile displays user data | 1.0 | 0.0 | 1.0 | High | P0 |
| W3D5-T3 | Implement settings screen | Logout, help, terms, privacy policy links | `src/components/user-profile-modal.tsx:137-159` | `mobile/app/(tabs)/profile/settings.tsx` | None | Settings UI | W3D5-T2 | Settings options accessible | 1.0 | 0.0 | 1.0 | High | P0 |
| W3D5-T4 | Implement logout from settings | Call sign-out; clear SecureStore; redirect to welcome | `src/components/user-profile-modal.tsx:42-46` | None | None | Logout integration | W3D5-T3 | User logged out; redirected | 0.5 | 0.0 | 0.5 | High | P0 |
| W3D5-T5 | Connect order history to API | Fetch orders via `GET /api/orders` with bearer token | `src/app/api/orders/route.ts:141-170` | None | None | API integration | W1D3-T1-W3D5-T1 | Orders load from server | 1.0 | 0.5 | 1.5 | High | P0 |
| W3D5-T6 | Test profile and orders end-to-end | View profile; view orders; logout | All profile/order screens | None | Backend running | E2E test | W3D5-T1-W3D5-T5 | Profile/orders work | 1.0 | 1.0 | 2.0 | High | P0 |
| **Day 15 Total** | | | | | | | | | **6.0** | **2.0** | **8.0** | | |

**Week 3 Total: 52.0 hours**

---

## WEEK 4 — Payments, Hardening, QA and Release Preparation

### Day 16 — Payment Verification Backend

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W4D1-T1 | Create payment verification endpoint | `POST /api/v1/mobile/payment/verify` — verify with Khalti `/epayment/lookup/` | `src/lib/khalti.ts:117-121` (lookup function) | `mobile/app/api/v1/mobile/payment/verify/route.ts` (new) | New API route | None | W3D4-T5 | Payment verified; order status updated | 2.0 | 0.5 | 2.5 | High | P0 |
| W4D1-T2 | Create Khalti return callback endpoint | `POST /api/payment/khalti/return` — handle Khalti redirect | `src/app/api/orders/route.ts:102` (reference URL) | `mobile/app/api/payment/khalti/return/route.ts` (new) | New API route | None | W4D1-T1 | Return callback processes payment | 1.5 | 0.5 | 2.0 | High | P0 |
| W4D1-T3 | Implement server-side payment verification | Verify `total_amount` matches order; check `paymentStatus`; idempotency via pidx | `src/lib/khalti.ts:117-121` | None | Verification logic | None | W4D1-T1 | Payments verified server-side | 1.5 | 0.5 | 2.0 | High | P0 |
| W4D1-T4 | Update order status after verification | Set `paymentStatus = PAID`, `paymentTxnId`, `paidAt` | `prisma/schema.prisma:185-188` | None | DB updates | None | W4D1-T3 | Order status updated correctly | 1.0 | 0.5 | 1.5 | High | P0 |
| W4D1-T5 | Test payment verification with Khalti sandbox | End-to-end: initiate → pay → verify → order PAID | `KHALTI_BASE_URL=https://dev.khalti.com/api/v2` | None | Sandbox testing | None | W4D1-T1-W4D1-T3 | Verification works in sandbox | 1.0 | 2.0 | 3.0 | Medium | P0 |
| **Day 16 Total** | | | | | | | | | **7.0** | **4.0** | **11.0** | | |

### Day 17 — Account Deletion and Privacy Controls

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W4D2-T1 | Implement account deletion UI | Settings → delete account → confirmation dialog → API call | `src/lib/auth.ts:129-131` (deleteUser plugin) | `mobile/components/account/delete-account.tsx` | None | Deletion UI | W3D5-T3 | Deletion flow accessible | 1.0 | 0.0 | 1.0 | High | P0 |
| W4D2-T2 | Add backend guard for account deletion | Ensure user owns account; delete sessions, orders, cart | `src/lib/auth.ts` (deleteUser) | None | Backend guard | None | W4D2-T1 | Deletion authorized only for owner | 1.0 | 0.5 | 1.5 | High | P0 |
| W4D2-T3 | Implement privacy controls | Data export placeholder; privacy policy link; terms link | None | `mobile/components/account/privacy-controls.tsx` | None | Privacy UI | W3D5-T3 | Privacy options accessible | 1.0 | 0.0 | 1.0 | High | P0 |
| W4D2-T4 | Test account deletion end-to-end | Delete account → SecureStore cleared → welcome screen | `src/lib/auth.ts` (deleteUser) | None | Backend running | E2E test | W4D2-T1-W4D2-T2 | Account deleted; session cleared | 0.5 | 1.0 | 1.5 | High | P0 |
| **Day 17 Total** | | | | | | | | | **3.5** | **1.5** | **5.0** | | |

### Day 18 — Security Audit and Performance

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W4D3-T1 | Restrict FastAPI CORS | Change `allow_origins=["*"]` to known origins | `server/main.py:242` | None | CORS restricted | None | W1D1-T6 | CORS no longer wildcard | 0.5 | 0.0 | 0.5 | High | P0 |
| W4D3-T2 | Disable debug logging in production | Gate `adk_debug.log` behind `NODE_ENV !== production` | `server/main.py:90-97` | None | Logging gated | None | W1D1-T6 | No PII in production logs | 0.5 | 0.0 | 0.5 | High | P0 |
| W4D3-T3 | Add file size validation on upload | 10MB max on `/api/upload` | `src/app/api/upload/route.ts:34-37` | None | Validation added | None | W1D1-T6 | Files > 10MB rejected | 0.5 | 0.0 | 0.5 | High | P0 |
| W4D3-T4 | Performance optimization | Image compression; list virtualization; query caching | `mobile/lib/image-compress.ts` | None | None | Performance | W3D1-T5-W3D3-T1 | App launch < 3s; images load fast | 1.5 | 0.5 | 2.0 | Medium | P1 |
| W4D3-T5 | Security testing | Unauthorized API access; token expiration; cross-user data | None | None | Security test | None | W4D3-T1-W4D3-T3 | No unauthorized access | 1.0 | 1.5 | 2.5 | High | P0 |
| W4D3-T6 | Accessibility audit | Touch targets ≥ 44pt; contrast ≥ 4.5:1; screen reader labels | None | None | None | Accessibility | W2D5-T3 | Accessibility requirements met | 1.0 | 0.5 | 1.5 | High | P0 |
| **Day 18 Total** | | | | | | | | | **5.0** | **2.5** | **7.5** | | |

### Day 19 — Device Testing and Regression

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W4D4-T1 | Test on multiple iOS devices | iPhone SE, iPhone 14, iPhone 15 Pro Max; iOS 15-18 | None | None | None | Device testing | W1D2-T1 | App works on all iOS devices | 0.0 | 2.0 | 2.0 | High | P0 |
| W4D4-T2 | Test on multiple Android devices | Pixel, Samsung, Xiaomi; API 23-34 | None | None | None | Device testing | W1D2-T1 | App works on all Android devices | 0.0 | 2.0 | 2.0 | High | P0 |
| W4D4-T3 | Test network transitions | WiFi → 4G → offline → online; background/foreground | None | None | None | Network test | W2D4-T5 | App recovers from network changes | 0.0 | 1.5 | 1.5 | High | P0 |
| W4D4-T4 | Test deep links | `lucent://auth/callback`, `lucent://payment/callback`, `lucent://product/[slug]` | `mobile/app.json` (scheme) | None | None | Deep link test | W1D4-T9-W3D4-T6 | Deep links open correct screens | 0.0 | 1.0 | 1.0 | Medium | P0 |
| W4D4-T5 | Regression testing | All Week 1-3 features still work after Week 4 changes | All screens | None | Backend running | Regression test | W1D5-T8-W2D4-T6-W3D3-T7 | No regressions | 0.0 | 3.0 | 3.0 | High | P0 |
| **Day 19 Total** | | | | | | | | | **0.0** | **9.5** | **9.5** | | |

### Day 20 — Store Builds and Release Preparation

| Task ID | Task | Description | Reuse / Files | New Files | Backend Work | Mobile Work | Deps | Acceptance Criteria | Dev Hrs | Test Hrs | Total | Confidence | Priority |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| W4D5-T1 | Configure iOS signing | Certificates, provisioning profiles, App Store Connect | None | `ios/` build config | None | iOS signing | W1D2-T9 | iOS build configured | 1.0 | 0.0 | 1.0 | Medium | P0 |
| W4D5-T2 | Configure Android signing | Keystore, key store, Google Play Console | None | `android/` build config | None | Android signing | W1D2-T9 | Android build configured | 1.0 | 0.0 | 1.0 | Medium | P0 |
| W4D5-T3 | Create production builds | EAS Build for iOS and Android release profiles | `mobile/eas.json` | None | None | Release builds | W4D5-T1-W4D5-T2 | Production builds succeed | 1.0 | 0.5 | 1.5 | High | P0 |
| W4D5-T4 | Prepare store assets | Screenshots, icons, descriptions, privacy policy URL | None | `store-assets/` | None | Store assets | W4D5-T3 | Assets ready for submission | 1.0 | 0.0 | 1.0 | High | P0 |
| W4D5-T5 | Configure TestFlight and closed testing | Internal testing tracks | None | None | None | Testing tracks | W4D5-T3 | TestFlight/Play Console tracks set up | 0.5 | 0.0 | 0.5 | High | P0 |
| W4D5-T6 | Release readiness assessment | Final checklist against `RELEASE_READINESS_CHECKLIST.md` | `docs/mobile-app-discovery/RELEASE_READINESS_CHECKLIST.md` | None | None | Release review | All previous tasks | Go/no-go decision documented | 0.5 | 0.5 | 1.0 | High | P0 |
| **Day 20 Total** | | | | | | | | | **5.0** | **1.0** | **6.0** | | |

**Week 4 Total: 39.0 hours**

---

## Summary of Task Hours by Week

| Week | Development Hours | Testing Hours | Total Hours |
|---|---:|---:|---:|
| Week 1 | 59.5 | 15.0 | 74.5 |
| Week 2 | 45.5 | 16.5 | 62.0 |
| Week 3 | 38.5 | 13.5 | 52.0 |
| Week 4 | 20.5 | 18.5 | 39.0 |
| **Total** | **164.0** | **63.5** | **227.5** |

---

## PERT Estimate Summary

The totals above are PERT (most likely) estimates. For the complete project including optimistic/pessimistic ranges, see `ESTIMATION_SUMMARY.md`.

---

## Feasibility Note

**Scheduled hours: 227.5**
**One developer net capacity (160 × 70%): ~112**

The scheduled work (227.5 hours) exceeds one developer's 4-week net capacity (~112 hours) by ~2x. This means:

1. **The full task list cannot be completed by one developer in 4 weeks.**
2. **Options:**
   - Extend timeline to ~8-10 weeks for one developer
   - Add a second developer (still tight; ~208 net hours for 2 devs)
   - Reduce MVP scope significantly (defer payments, image cloud storage, conversation persistence)

See `MVP_VS_FULL_PRODUCT_SCOPE.md` for the recommended reduced scope.
