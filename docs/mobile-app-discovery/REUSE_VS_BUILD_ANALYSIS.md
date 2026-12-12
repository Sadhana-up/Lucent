# REUSE_VS_BUILD_ANALYSIS.md

## Reuse Strategy Classification Definitions

| Category | Meaning |
|---|---|
| REUSE AS-IS | Existing implementation works for mobile with zero or minimal changes |
| REUSE WITH MODIFICATIONS | Existing implementation works but requires backend/frontend adjustments |
| REFACTOR BEFORE REUSE | Existing implementation is broken/insecure/incomplete and must be fixed before reuse |
| BUILD FROM SCRATCH | No existing implementation; new development required |
| NOT REQUIRED FOR MVP | Feature exists but is out of scope for four-week MVP |
| POST-LAUNCH | Feature deferred to post-launch |

---

## Comprehensive Reuse-versus-Build Matrix

| Feature | Existing Implementation | Current Quality | Reuse Strategy | Required Work | Est. Hours |
|---|---|---|---|---|---|
| User database | `prisma/schema.prisma:17-44` — User model with id, name, email, role, skinType, onboardingCompleted | [VERIFIED] Working PostgreSQL schema with proper indexes | REUSE AS-IS | None — schema supports all mobile needs | 0 |
| Session table | `prisma/schema.prisma:46-63` — Session model with token, expiresAt, ipAddress, userAgent | [VERIFIED] Database-backed sessions | REUSE AS-IS | None | 0 |
| Account table | `prisma/schema.prisma:65-85` — Account model with providerId, accountId, password, tokens | [VERIFIED] Better Auth compatible | REUSE AS-IS | None | 0 |
| Verification table | `prisma/schema.prisma:87-97` — Verification model for email OTP / password reset | [VERIFIED] Working | REUSE AS-IS | None | 0 |
| Product catalog | `prisma/schema.prisma:133-161` — Product model; `src/app/api/products/route.ts:1-172` | [VERIFIED] Full CRUD, search, filter, images, reviews | REUSE AS-IS | Add pagination; mobile-typed API client | 8 |
| Product detail | `src/app/api/products/[slug]/route.ts:1-176` | [VERIFIED] Complete product data with images, reviews, seller | REUSE AS-IS | None | 0 |
| Categories | `src/app/api/categories/route.ts:1-38` | [VERIFIED] Auto-seeds defaults | REUSE AS-IS | None | 0 |
| Authentication (Better Auth) | `src/lib/auth.ts:26-246` — email/password, Google OAuth, email OTP, admin plugin | [VERIFIED] Working but cookie-only (`nextCookies()` plugin at line 244) | REFACTOR BEFORE REUSE | Add Bearer token middleware; session token extraction from header; mobile-compatible auth flow | 24 |
| Session management | `src/lib/session.ts:1-45` — reads `better-auth.session_token` cookie | [PARTIALLY IMPLEMENTED] Cookie-only; no header-based session lookup | REFACTOR BEFORE REUSE | Add `getSessionFromToken()` function; middleware bearer support | 6 |
| Login | `src/app/(auth)/sign-in/page.tsx:1-261` + `authClient.signIn.email()` | [VERIFIED] Working web UI | REUSE WITH MODIFICATIONS | Build native Expo UI; call same API endpoint; store token in SecureStore | 16 |
| Registration | `src/app/(auth)/sign-up/page.tsx:1-298` + role selection | [VERIFIED] Working with role (customer/seller) | REUSE WITH MODIFICATIONS | Build native Expo UI; same API; role selection | 12 |
| Forgot password | `src/app/(auth)/forgot-password/page.tsx:1-255` + `requestPasswordReset` | [VERIFIED] Working email-based reset | REUSE WITH MODIFICATIONS | Build native Expo UI | 8 |
| Reset password | `src/app/(auth)/reset-password/page.tsx:1-357` + `resetPassword` with token | [VERIFIED] Working | REUSE WITH MODIFICATIONS | Build native Expo UI | 8 |
| Google OAuth | `src/lib/auth.ts:69-79` — conditional on env vars | [PARTIALLY IMPLEMENTED] Web callback only | REFACTOR BEFORE REUSE | Configure deep link callback; Expo WebBrowser integration | 12 |
| Logout | `authClient.signOut()` + `src/components/user-profile-modal.tsx:42-46` | [VERIFIED] Working | REUSE WITH MODIFICATIONS | Native UI + SecureStore clear | 4 |
| Session restoration | `auth.api.getSession()` via cookie | [VERIFIED] Web-only | REFACTOR BEFORE REUSE | Bearer token session validation endpoint | 6 |
| AI chatbot (streaming) | `server/main.py:263-378` SSE via FastAPI; `src/app/api/chat/route.ts:1-116` proxy | [PARTIALLY IMPLEMENTED] SSE works; InMemoryRunner loses sessions on restart; single shared `USER_ID="web-client"` | REFACTOR BEFORE REUSE | Replace InMemoryRunner with DB-backed sessions; multi-user session isolation; add conversation persistence API | 40 |
| Chat message persistence | None — ADK `InMemoryRunner` in-memory only | [MISSING] No DB persistence; no conversation list API | BUILD FROM SCRATCH | Conversation CRUD API; message storage; sync strategy | 32 |
| Image upload | `src/app/api/upload/route.ts:1-65` — local filesystem (`process.cwd()/uploads`) | [PARTIALLY IMPLEMENTED] Works but local FS only; no size limits; no cloud storage | REFACTOR BEFORE REUSE | Migrate to S3/R2/Cloudinary; signed URLs; file size validation (10MB); image compression | 20 |
| Image serving | `src/app/uploads/[filename]/route.ts:1-43` | [VERIFIED] Public URL serving | REUSE AS-IS | None (if storage migrated) | 0 |
| Skin analysis | `server/system_instruction.py` + ADK `before_model_callback` image injection | [PARTIALLY IMPLEMENTED] AI works via Gemini; UI modal is MOCKED (`skin-analysis-modal.tsx` uses hardcoded `SAMPLE_PROFILES`) | REUSE WITH MODIFICATIONS | Connect native camera/gallery to real AI pipeline; remove mock UI | 24 |
| Product recommendations | `server/tools/product_search.py` — read-only PostgreSQL ILIKE search; AI calls tool via ADK | [VERIFIED] Working read-only product search | REUSE AS-IS | None for MVP | 0 |
| Product search/filter | `src/app/api/products/route.ts:5-78` — search, category, skinType, price | [VERIFIED] Client-side filtering in web UI | REUSE AS-IS | None | 0 |
| Shopping cart | `src/app/shop/cart/page.tsx:35` — `localStorage` only | [PARTIALLY IMPLEMENTED] Client-side only; not server-persisted; no cross-device sync | BUILD FROM SCRATCH | Server-persisted cart API; mobile cart UI | 24 |
| Checkout (physical) | `src/app/api/orders/route.ts:1-139` + Khalti initiate | [PARTIALLY IMPLEMENTED] Order created PENDING/UNPAID; Khalti redirect; NO webhook verification | REFACTOR BEFORE REUSE | Add payment verification endpoint; server-side Khalti lookup; mobile WebView/deep link payment | 28 |
| Payment verification | `src/app/api/payment/khalti/` directory exists but NO `route.ts` | [MISSING] No verification endpoint | BUILD FROM SCRATCH | POST `/api/v1/mobile/payment/verify` using Khalti lookup API | 16 |
| Khalti return callback | Referenced at `src/app/api/orders/route.ts:102` but no route file | [MISSING] Directory exists, route.ts missing | BUILD FROM SCRATCH | POST `/api/payment/khalti/return` | 8 |
| Seller dashboard | `src/app/seller/` — full seller CRUD | [PARTIALLY IMPLEMENTED] Web-only | NOT REQUIRED FOR MVP | None for mobile buyer app | 0 |
| Admin dashboard | `src/app/admin/` — stats, user management | [PARTIALLY IMPLEMENTED] Web-only | NOT REQUIRED FOR MVP | None for mobile buyer app | 0 |
| Reviews | `prisma/schema.prisma:215-228` — Review model; displayed on product detail | [PARTIALLY IMPLEMENTED] No review creation API | NOT REQUIRED FOR MVP | None | 0 |
| Notifications / push | None | [MISSING] No notification infrastructure | POST-LAUNCH | None for MVP | 0 |
| Subscriptions / billing | None | [MISSING] No subscription model | NOT REQUIRED FOR MVP | None for MVP | 0 |
| Apple IAP / Google Play Billing | None | [MISSING] No digital products | NOT REQUIRED FOR MVP | None for MVP (physical products only via Khalti) | 0 |
| Account deletion | `src/lib/auth.ts:129-131` — `deleteUser: { enabled: true }` but no UI flow | [PARTIALLY IMPLEMENTED] Better Auth plugin enabled; no UI or API guard | BUILD FROM SCRATCH | Mobile UI + backend guard; required for store compliance | 12 |
| Design system | `globals-tokens.css`, `src/lib/design-tokens.ts`, inline `C` constants in every component | [VERIFIED] Well-documented tokens | REUSE WITH MODIFICATIONS | Extract tokens to JS constants; build RN components (no Tailwind/DOM) | 24 |
| Navigation | Next.js App Router + middleware | [VERIFIED] Web-only | BUILD FROM SCRATCH | Expo Router with `(auth)`, `(onboarding)`, `(tabs)` groups | 20 |
| State management | Local `useState` only; no global state | [MISSING] No Zustand/TanStack Query | BUILD FROM SCRATCH | TanStack Query + Zustand setup | 16 |
| Rate limiting | `src/lib/rate-limit.ts` (in-memory) + `server/main.py:69` (in-memory) | [PARTIALLY IMPLEMENTED] In-memory only; won't scale | REFACTOR BEFORE REUSE | Keep for MVP; note Redis migration post-launch | 4 |
| CORS | `server/main.py:242` — `allow_origins=["*"]` | [BROKEN] Wide open | REFACTOR BEFORE REUSE | Restrict to known origins | 2 |
| Debug logging | `server/main.py:90-97` — logs full LLM requests/responses | [BROKEN] PII exposure in production | REFACTOR BEFORE REUSE | Disable in production | 2 |
| File size validation | None on upload | [MISSING] No size limits | REFACTOR BEFORE REUSE | Add 10MB max on upload API | 2 |
| Onboarding | None — `skinType` and `onboardingCompleted` fields exist but no UI | [MISSING] No onboarding flow | BUILD FROM SCRATCH | 7-step onboarding + API endpoint | 32 |
| Conversation history list | None | [MISSING] No list/resume/delete API | BUILD FROM SCRATCH | Conversation CRUD API + mobile UI | 32 |
| Favorites / saved products | None | [MISSING] No favorite system | POST-LAUNCH | None for MVP | 0 |

---

## Totals by Reuse Strategy

| Strategy | Feature Count | Est. Hours |
|---|---|---|
| REUSE AS-IS | 9 | 0 |
| REUSE WITH MODIFICATIONS | 8 | 92 |
| REFACTOR BEFORE REUSE | 8 | 102 |
| BUILD FROM SCRATCH | 9 | 180 |
| NOT REQUIRED FOR MVP | 5 | 0 |
| POST-LAUNCH | 4 | 0 |
| **Total** | **34** | **374** |

---

## Key Reuse Justifications

**REUSE AS-IS (zero hours):**
- User/Product/Session/Account/Verification tables: Prisma schema is production-ready with indexes and relations.
- Product catalog/detail/categories APIs: Stateless, well-structured, mobile-compatible GET endpoints.
- Product recommendation tool: Read-only PostgreSQL search, already used by AI agent.

**REUSE WITH MODIFICATIONS (~92 hours):**
- Auth: Better Auth backend is solid but cookie-bound; needs bearer token layer.
- Login/registration/reset: Same API endpoints, new native UI.
- Google OAuth: Needs deep link callback instead of browser redirect.
- Skin analysis: AI pipeline works; mock UI must be replaced with real camera flow.
- Design system: Tokens transfer directly; RN components must be rebuilt (no DOM/Tailwind).

**REFACTOR BEFORE REUSE (~102 hours):**
- Session management: Cookie-only → bearer token support.
- AI chat: InMemoryRunner single-user → DB-backed multi-user sessions + conversation API.
- Image upload: Local FS → cloud storage + signed URLs.
- Checkout: No payment verification → add verify endpoint + return callback.
- CORS/debug logging: Security fixes required before production mobile.

**BUILD FROM SCRATCH (~180 hours):**
- Chat persistence: No DB storage exists.
- Server cart: localStorage only.
- Payment verification/return: Missing entirely.
- Onboarding: No flow exists.
- Conversation history: No API exists.
- Account deletion UI: No flow exists.
- Expo app foundation: Entirely new codebase.
- Navigation: Expo Router groups entirely new.
- State management: TanStack Query + Zustand entirely new.
