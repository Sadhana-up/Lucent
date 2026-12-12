# API_REUSABILITY_MATRIX.md

## 1. Complete API Inventory

### 1.1 Authentication API (Better Auth)

All endpoints under `/api/auth/[...all]` handled by `toNextJsHandler(auth)`.

| Endpoint | Method | Auth | Request | Response | Purpose | Mobile Readiness |
|---|---|---|---|---|---|---|
| `/api/auth/sign-up/email` | POST | None | { email, password, name, ...additionalFields } | { user, session, token } | User registration | [REUSE AFTER REFACTORING] — cookie-based; needs header/token support |
| `/api/auth/sign-in/email` | POST | None | { email, password } | { user, session, token } | User login | [REUSE AFTER REFACTORING] — cookie-based |
| `/api/auth/sign-out` | POST | Session (cookie) | {} | {} | Logout | [REUSE AFTER REFACTORING] — cookie-based |
| `/api/auth/get-session` | GET | Session (cookie) | None (cookie auth) | { user, session } | Session restoration | [REUSE AFTER REFACTORING] — cookie-based |
| `/api/auth/request-password-reset` | POST | None | { email, redirectTo } | {} | Password reset email | [REUSE AS-IS] — stateless, email-based |
| `/api/auth/reset-password` | POST | None | { token, newPassword } | {} | Password reset | [REUSE AS-IS] — stateless, token-based |
| `/api/auth/email-otp/send-verification-otp` | POST | None | { email, type } | {} | Send OTP | [REUSE AS-IS] |
| `/api/auth/email-otp/verify-email` | POST | None | { email, otp, type } | {} | Verify OTP | [REUSE AS-IS] |
| `/api/auth/social/google` | GET/POST | None | OAuth callback | Redirect | Google sign-in | [REUSE AFTER REFACTORING] — needs deep link callback handling |

**Auth implementation:** `src/lib/auth.ts:26-246`, `src/app/api/auth/[...all]/route.ts:1-4`

**Web-specific coupling:** Uses `nextCookies()` plugin (`src/lib/auth.ts:244`), sets `better-auth.session_token` cookie. Session read via `auth.api.getSession({ headers })` which extracts cookie from request headers. Middleware `middleware.ts:16-18` reads `better-auth.session_token` cookie.

**Mobile blocker:** Better Auth's cookie-based session cannot be directly used in Expo/React Native without browser cookie storage. Requires token-based (Authorization: Bearer) authentication.

---

### 1.2 Chat API

| Endpoint | Method | Auth | Request | Response | Purpose | Mobile Readiness |
|---|---|---|---|---|---|---|
| `/api/chat` | POST | Session (cookie) | { session_id?, message, images?: [{mime_type, data}] } | SSE text/event-stream | AI chat streaming | [REUSE AFTER REFACTORING] — auth via cookie needs header support |
| `/chat/stream` (FastAPI) | POST | X-API-Key header | { session_id?, message, images? } | SSE text/event-stream | AI chat backend | [REUSE AFTER REFACTORING] — session persistence broken |

**Implementation:** `src/app/api/chat/route.ts:1-116`, `server/main.py:263-378`

**Request schema** (ChatRequest in `server/main.py:253-257`):
- `session_id`: Optional<string>
- `message`: string
- `images`: Optional<list<{mime_type: string, data: string (base64)}>> (max 3)

**SSE event types** (`server/main.py:329-337`):
- `{type: "session", session_id: string}` — session ID for reuse
- `{type: "reasoning", text: string}` — thinking/reasoning content
- `{type: "answer", text: string}` — final answer content
- `{type: "error", text: string}` — error
- `{type: "done"}` — stream complete

**Mobile considerations:** SSE works in React Native via EventSource polyfill or fetch with ReadableStream. Expo supports `fetch` with readable streams on both iOS and Android.

---

### 1.3 Product Catalog API

| Endpoint | Method | Auth | Request | Response | Purpose | Mobile Readiness |
|---|---|---|---|---|---|---|
| `/api/products` | GET | None | ?search, ?category, ?skinType, ?minPrice, ?maxPrice | Product[] | List products with filtering | [REUSE AS-IS] — stateless, no auth required |
| `/api/products` | POST | Session (seller/admin) | { title, description, price, ... } | Product | Create product (seller) | [NOT REQUIRED] — seller feature, not for mobile buyer app |
| `/api/products/[slug]` | GET | None | None | Product with images, reviews, seller | Product detail | [REUSE AS-IS] — stateless |
| `/api/products/[slug]` | PUT | Session (owner/admin) | Partial product fields | Product | Update product | [NOT REQUIRED] |
| `/api/products/[slug]` | DELETE | Session (owner/admin) | None | { success: true } | Delete product | [NOT REQUIRED] |
| `/api/categories` | GET | None | None | Category[] | List categories | [REUSE AS-IS] — stateless |

**Implementation:** `src/app/api/products/route.ts:1-172`, `src/app/api/products/[slug]/route.ts:1-176`, `src/app/api/categories/route.ts:1-38`

**Product response shape** (from `src/app/api/products/route.ts:62-72`):
- All Product fields + images, category, seller (storeName, storeSlug, logo, isVerified), reviews (rating only), avgRating, reviewCount

**Mobile suitability:** Excellent. Stateless GET endpoints, standard REST, pagination not implemented (returns all products — may need pagination for mobile).

**Missing:** Pagination (`limit`/`offset`), product search server-side (client-side filtering in `src/app/shop/page.tsx:56-71`), "save product" / favorites API.

---

### 1.4 Order API

| Endpoint | Method | Auth | Request | Response | Purpose | Mobile Readiness |
|---|---|---|---|---|---|---|
| `/api/orders` | POST | Session (cookie) | { items, shippingAddress, contactPhone, notes } | { order, paymentUrl, pidx } | Create order + initiate payment | [REUSE AFTER REFACTORING] — auth via cookie |
| `/api/orders` | GET | Session (cookie) | None | Order[] | Customer order history | [REUSE AFTER REFACTORING] — auth via cookie |

**Implementation:** `src/app/api/orders/route.ts:1-170`

**Request validation:** Nepali phone validation (`validateNepaliPhone`), items verified against database, shipping address required.

**Mobile considerations:** Checkout redirects to Khalti hosted URL (`window.location.href = data.paymentUrl` in `src/app/shop/checkout/page.tsx:119`). In mobile, this would need either WebView, Safari View Controller, or deep link handling.

---

### 1.5 Upload API

| Endpoint | Method | Auth | Request | Response | Purpose | Mobile Readiness |
|---|---|---|---|---|---|---|
| `/api/upload` | POST | Session (cookie) | FormData (file[]) | { urls: string[] } | Image upload | [REUSE AFTER REFACTORING] — local FS storage, auth via cookie |
| `/api/uploads/[filename]` | GET | None | None | Image binary | Serve uploaded image | [REUSE AS-IS] — public URL |

**Implementation:** `src/app/api/upload/route.ts:1-65`, `src/app/uploads/[filename]/route.ts:1-43`

**Storage:** Local filesystem, no size limits, no image optimization, no CDN.

**Mobile blocker:** Local filesystem storage won't work in containerized/multi-instance deployment. Needs S3/R2/Cloudinary with signed URLs.

---

### 1.6 Seller API (Not required for mobile buyer app)

| Endpoint | Method | Auth | Purpose | Mobile Readiness |
|---|---|---|---|---|
| `/api/seller/profile` | GET, POST | Session (cookie) | Seller profile CRUD | [NOT REQUIRED] |
| `/api/seller/products` | GET | Session (cookie) | Seller product listing | [NOT REQUIRED] |
| `/api/seller/orders` | GET, PATCH | Session (cookie) | Seller order management | [NOT REQUIRED] |

---

### 1.7 Admin API (Not required for mobile buyer app)

| Endpoint | Method | Auth | Purpose | Mobile Readiness |
|---|---|---|---|---|
| `/api/admin/stats` | GET | Admin role | Dashboard statistics | [NOT REQUIRED] |

---

### 1.8 Payment API

| Endpoint | Method | Auth | Purpose | Mobile Readiness |
|---|---|---|---|---|
| `/api/payment/khalti/return` | — | — | Khalti return callback | [MISSING] — directory exists but no route.ts |

**Implementation:** `src/lib/khalti.ts:1-121` (client library only)

**Khalti API calls:**
- `POST /epayment/initiate/` — initiate payment, returns { pidx, payment_url, expires_at, expires_in }
- `POST /epayment/lookup/` — lookup payment by pidx, returns { pidx, total_amount, status, transaction_id, fee, refunded }

**Missing:** Webhook endpoint for asynchronous payment notification, server-side verification after return.

---

## 2. Reusability Classification Summary

| Capability | Classification | Rationale |
|---|---|---|
| User database (PostgreSQL + Prisma) | [REUSE AS-IS] | Schema is well-designed, supports all needed entities |
| Authentication (Better Auth) | [REUSE AFTER REFACTORING] | Cookie-based; needs token/header support for mobile |
| Session management | [REPLACE] | `nextCookies` plugin is browser-only |
| Product catalog (GET) | [REUSE AS-IS] | Stateless, well-structured, mobile-compatible |
| Product detail | [REUSE AS-IS] | Stateless, complete response |
| Categories | [REUSE AS-IS] | Stateless, simple |
| Order creation | [REUSE AFTER REFACTORING] | Cookie auth needs header support |
| Order history | [REUSE AFTER REFACTORING] | Cookie auth needs header support |
| Chat API | [REUSE AFTER REFACTORING] | Cookie auth + SSE works, but backend session persistence broken |
| Image upload | [REUSE AFTER REFACTORING] | Local FS storage unsuitable for mobile/production |
| Image serving | [REUSE AS-IS] | Public URL, works in mobile |
| Khalti payment | [REUSE AS-IS] | Server-side, works for physical products (Nepal) |
| Payment verification | [NEW MOBILE-SPECIFIC API] | No webhook/verification endpoint exists |
| Cart | [REPLACE] | localStorage only; needs server-persisted cart |
| Favorites/saved products | [NEW MOBILE-SPECIFIC API] | Not implemented |
| Conversation history | [NEW MOBILE-SPECIFIC API] | Not implemented (ADK InMemoryRunner) |
| Push notifications | [NEW MOBILE-SPECIFIC API] | Not implemented |
| Email verification | [REUSE AS-IS] | Stateless, email-based |
| Password reset | [REUSE AS-IS] | Stateless, token-based |
| Google OAuth | [REUSE AFTER REFACTORING] | Needs deep link redirect handling for mobile |
| Seller APIs | [NOT REQUIRED] | Not for mobile buyer app |
| Admin APIs | [NOT REQUIRED] | Not for mobile buyer app |

---

## 3. Web-Specific API Coupling

| Dependency | Location | Impact on Mobile | Required Change |
|---|---|---|---|
| `better-auth.session_token` cookie | `src/lib/auth.ts:244` (`nextCookies()` plugin), `middleware.ts:16-18` | **BLOCKER** — React Native has no cookie jar for API calls | Add Authorization: Bearer token middleware alongside cookies |
| `auth.api.getSession({ headers })` reads cookie | `src/lib/session.ts:10-13`, all API routes | **BLOCKER** — session extraction requires cookie header | Accept both cookie and Bearer token auth |
| `window.location.href` for Khalti redirect | `src/app/shop/checkout/page.tsx:119` | **BLOCKER** — window not available in RN | Use WebView/SafariView or deep link |
| `localStorage` for cart | `src/app/shop/cart/page.tsx:35` | **BLOCKER** — localStorage not in RN | Server-persisted cart API |
| `FileReader`, `URL.createObjectURL` for images | `src/app/chat/page.tsx:449-464` | **BLOCKER** — browser APIs | Use Expo ImagePicker + base64 or multipart |
| `navigator.clipboard` | `src/app/chat/page.tsx:605` | Replace with Expo Clipboard | Minor |
| CORS `allow_origins=["*"]` | `server/main.py:242` | Security risk, should be tightened | Restrict to known origins |
| In-memory rate limiting | `src/lib/rate-limit.ts:10`, `server/main.py:69** | Won't work across instances | Redis or DB-backed rate limiting |

---

## 4. Mobile API Integration Strategy

### 4.1 Authentication
- **Strategy:** Dual-mode auth — existing cookie auth for web, new Bearer token auth for mobile
- **Implementation:** Add middleware in Next.js API routes that checks `Authorization: Bearer <token>` header when no cookie present. Token can be the Better Auth session token extracted from the session response.
- **Token storage:** `expo-secure-store` (iOS Keychain / Android EncryptedSharedPreferences)
- **Token refresh:** Better Auth sessions expire in 7 days; refresh on 401 by re-authenticating or using refresh token

### 4.2 API Base URL Management
- Environment variables: `EXPO_PUBLIC_API_URL` (dev: `http://localhost:3000`, staging/prod: `https://api.lucentnepal.com`)
- Chat backend URL: `EXPO_PUBLIC_CHAT_API_BASE` (proxy through Next.js, not direct to FastAPI)

### 4.3 Typed API Client
- Generate TypeScript types from existing API response shapes (no codegen needed initially; manually define interfaces matching actual responses)
- Use `fetch` with `AbortController` for cancellation
- Wrap in TanStack Query for caching, retry, and synchronization

### 4.4 Error Handling
- Normalize errors to `{ error: string, status: number, code?: string }`
- Map HTTP status codes: 401 → logout + redirect to sign-in, 403 → error message, 429 → retry after, 500+ → generic error
- Better Auth errors already return `{ error: { message: string } }` format

### 4.5 File Uploads
- Multipart/form-data via `fetch` or Expo `FileSystem.uploadAsync`
- Image compression before upload (expo-image-manipulator)
- Progress tracking via upload events
- Signed URLs if moving to cloud storage

### 4.6 Shared Types
- Reusable: Zod schemas from backend cannot be directly imported (Node-only). Redefine Zod schemas in mobile or use simple TypeScript interfaces.
- Reusable: Product, Order, User types can be shared as TypeScript interfaces if extracted to a shared package (not currently set up as a monorepo package).
- Not reusable: Prisma types, Next.js types, DOM types.

### 4.7 Rate Limiting & Retry
- Client-side retry with exponential backoff for 429/5xx
- Respect `Retry-After` header from FastAPI (`server/main.py:353`)
- Max 3 retries

### 4.8 API Versioning
- No versioning currently. Add `/api/v1/` prefix for new mobile-specific endpoints to allow future evolution without breaking web.

---

## 5. New Mobile-Specific Endpoints Required

| Endpoint | Method | Auth | Purpose |
|---|---|---|---|
| `/api/v1/mobile/conversations` | GET | Bearer | List user's conversations (new — ADK has no persistence) |
| `/api/v1/mobile/conversations/[id]` | GET | Bearer | Get conversation messages (new) |
| `/api/v1/mobile/conversations/[id]` | DELETE | Bearer | Delete conversation (new) |
| `/api/v1/mobile/cart` | GET | Bearer | Get server-persisted cart (new) |
| `/api/v1/mobile/cart` | POST | Bearer | Add/update cart item (new) |
| `/api/v1/mobile/cart/[itemId]` | DELETE | Bearer | Remove cart item (new) |
| `/api/v1/mobile/cart` | DELETE | Bearer | Clear cart (new) |
| `/api/v1/mobile/favorites` | GET | Bearer | List saved products (new) |
| `/api/v1/mobile/favorites` | POST | Bearer | Save product (new) |
| `/api/v1/mobile/favorites/[productId]` | DELETE | Bearer | Unsave product (new) |
| `/api/v1/mobile/payment/verify` | POST | Bearer | Verify Khalti payment (new — replaces missing webhook) |
| `/api/v1/mobile/device-token` | POST | Bearer | Register push notification device token (new, P2) |
| `/api/v1/mobile/onboarding` | POST | Bearer | Complete onboarding, set skinType (new) |
