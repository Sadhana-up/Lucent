# AUTHENTICATION_AND_PAYMENT_ARCHITECTURE.md

## 1. Existing Better Auth Implementation

### 1.1 Configuration (`src/lib/auth.ts:26-246`)
- **Version:** better-auth v1.6.22
- **Adapter:** `@better-auth/prisma-adapter` with `@prisma/adapter-pg` (PostgreSQL)
- **App name:** `SkincareApp` (from `APP_NAME` env, default)
- **Base URL:** `BETTER_AUTH_URL` env var
- **Secret:** `BETTER_AUTH_SECRET` (min 32 chars)

### 1.2 Authentication Methods
| Method | Status | Config |
|---|---|---|
| Email/Password | [VERIFIED] Enabled | minLength: 8, maxLength: 128, `requireEmailVerification: false` |
| Email OTP | [VERIFIED] Enabled | `emailOTP` plugin, 6-digit OTP, 5 min expiry, 5 attempts |
| Google OAuth | [VERIFIED] Conditional | Enabled only if `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` set |
| Social sign-in | [VERIFIED] | `authClient.signIn.social({ provider: 'google' })` |
| Account linking | [VERIFIED] | `accountLinking: { enabled: true, trustedProviders: ['credential', 'google'] }` |

### 1.3 Session Configuration
| Setting | Value | Location |
|---|---|---|
| `storeSessionInDatabase` | `true` | `src/lib/auth.ts:83` |
| `expiresIn` | 7 days (604800s) | `src/lib/auth.ts:84` |
| `updateAge` | 24 hours | `src/lib/auth.ts:85` |
| `freshAge` | 15 minutes | `src/lib/auth.ts:86` |
| `useSecureCookies` | `NODE_ENV === 'production'` | `src/lib/auth.ts:157` |
| Cookie plugin | `nextCookies()` | `src/lib/auth.ts:244` |

### 1.4 User Model Additional Fields
| Field | Type | Default | Location |
|---|---|---|---|
| `role` | string | `"user"` | `src/lib/auth.ts:133-137` |
| `initialRole` | string | `"user"` | `src/lib/auth.ts:138-141` |
| `skinType` | string | undefined | `src/lib/auth.ts:142-145` |
| `onboardingCompleted` | boolean | `false` | `src/lib/auth.ts:146-151` |

### 1.5 Rate Limiting (Auth)
| Endpoint | Window | Max | Location |
|---|---|---|---|
| Default | 60s | 20 | `src/lib/auth.ts:92-93` |
| `/sign-in/email` | 60s | 5 | `src/lib/auth.ts:96` |
| `/sign-up/email` | 60s | 3 | `src/lib/auth.ts:97` |
| `/request-password-reset` | 60s | 3 | `src/lib/auth.ts:98` |
| `/delete-user` | 60s | 2 | `src/lib/auth.ts:103` |

### 1.6 Plugins
| Plugin | Purpose | Location |
|---|---|---|
| `emailOTP` | Email-based sign-in + password reset OTP | `src/lib/auth.ts:190-233` |
| `admin` | RBAC, defaultRole: customer, adminRoles: [admin] | `src/lib/auth.ts:236-241` |
| `nextCookies` | Cookie-based session (Web-only) | `src/lib/auth.ts:244` |

### 1.7 Database Tables for Auth
- `User` — id, name, email, emailVerified, image, role, banned, skinType, onboardingCompleted, ...
- `Session` — id, userId, token, expiresAt, ipAddress, userAgent, impersonatedBy
- `Account` — id, userId, providerId, accountId, accessToken, refreshToken, password, ...
- `Verification` — id, identifier, value, expiresAt

## 2. Expo Authentication Architecture

### 2.1 Recommended Approach: Dual-Mode Auth

The existing web app uses cookie-based sessions via `nextCookies()` plugin. React Native/Expo does not have a browser cookie jar for API calls. The recommended approach:

**Keep cookie auth for web, add Bearer token auth for mobile.**

```
Mobile Client                          Next.js API                          Better Auth
─────────                              ─────────                          ─────────
POST /api/auth/sign-in/email ────────> [check Authorization header] ─────> better-auth
   (email, password)                  [if no cookie, check Bearer]     [creates session]
                                       [returns { user, session, token }]
   <──────── 200 { user, session }    <────────────────────────────────
   Store token in SecureStore
```

**Token flow:**
1. User signs in via `POST /api/auth/sign-in/email` with `Authorization: Bearer` header or no auth (public endpoint)
2. Better Auth returns `{ user, session, token }` — the `token` field is the session token
3. Mobile stores token in `expo-secure-store`
4. Subsequent API calls include `Authorization: Bearer <token>` header
5. API middleware checks cookie first, then Bearer token
6. On 401, clear SecureStore, redirect to sign-in

### 2.2 Required Backend Changes

**File:** `src/lib/session.ts` — Add `getSessionFromToken` function

```typescript
export async function getSessionFromToken(token: string): Promise<AuthSession | null> {
  // Look up session by token in database
  const session = await prisma.session.findUnique({
    where: { token },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return { user: session.user, session };
}
```

**File:** `src/middleware.ts` — Add Bearer token support alongside cookie check

```typescript
const authHeader = request.headers.get('authorization');
const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
const sessionToken = bearerToken ?? request.cookies.get('better-auth.session_token')?.value;
```

**File:** `src/app/api/auth/[...all]/route.ts` — Ensure sign-in/sign-up responses include token for mobile clients (Better Auth already returns session token in response body).

### 2.3 Environment Variables

| Variable | Purpose | Required for Mobile |
|---|---|---|
| `BETTER_AUTH_SECRET` | Session signing secret | Yes |
| `BETTER_AUTH_URL` | Base URL for auth callbacks | Yes (must include mobile deep link domain) |
| `NEXT_PUBLIC_APP_URL` | Public app URL | Yes |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | Yes (if social login) |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | Yes (if social login) |
| `EXPO_PUBLIC_API_URL` | Mobile API base URL | Yes (new) |
| `EXPO_PUBLIC_AUTH_REDIRECT_URL` | Deep link for OAuth callback | Yes (new) |

### 2.4 OAuth / Social Login for Mobile

**Google OAuth flow on Expo:**
1. Mobile opens web-based OAuth in `WebBrowser` or `SafariView`
2. Google redirects to `BETTER_AUTH_URL/api/auth/social/google/callback`
3. Better Auth sets session cookie (web) — but mobile needs token
4. **Solution:** Configure `callbackURL` to a deep link: `lucent://auth/callback`
5. Better Auth redirects to deep link with session token as query param
6. Expo handles deep link, extracts token, stores in SecureStore

**Configuration needed:**
- Add `EXPO_PUBLIC_AUTH_REDIRECT_URL="lucent://auth/callback"` to env
- Configure `trustedOrigins` in Better Auth to include deep link scheme
- Add `ios.bundleIdentifier` and `android.package` to app.json
- Configure `schemes: ["lucent"]` in app.json for deep link handling

### 2.5 Session Lifecycle

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   App Start │────►│ Check SecureStore│────►│  Valid Token?   │
└─────────────┘     └──────────────────┘     └────────┬────────┘
                                                      │ Yes      │ No
                                                      ▼          ▼
                                               ┌─────────────┐  ┌──────────┐
                                               │ Validate    │  │ Welcome  │
                                               │ /get-session│  │ / SignIn │
                                               └──────┬──────┘  └──────────┘
                                                      │ Valid   │ Invalid
                                                      │         / Expired
                                                      ▼           ▼
                                               ┌─────────────┐ ┌──────────┐
                                               │   Home      │ │ SignIn   │
                                               │  Dashboard  │ │ screen   │
                                               └─────────────┘ └──────────┘
```

**Session refresh:** Better Auth `updateAge: 24h` — session token is refreshed on use. Mobile should proactively refresh when token age > 24h by calling sign-in again or a refresh endpoint.

**Token expiration:** 7 days. After expiration, user must re-authenticate (sign-in again).

**Logout:** `POST /api/auth/sign-out` + clear SecureStore.

**Account deletion:** `DELETE /api/auth/delete-user` (Better Auth `deleteUser` plugin enabled) + clear SecureStore.

### 2.6 Security Risks

| Risk | Severity | Mitigation |
|---|---|---|
| Token stored in SecureStore — device compromise exposes token | Medium | Short expiry (7 days), re-auth on sensitive actions |
| Bearer token in logs | Low | Don't log Authorization headers |
| No refresh token rotation | Medium | Re-authenticate after expiry (acceptable for 7-day sessions) |
| Deep link interception | Low | Validate token with server after deep link OAuth |
| Google OAuth callback URL spoofing | Medium | Use `callbackURL` with verified domain + deep link |

---

## 3. Existing Payment Investigation

### 3.1 Payment Provider: Khalti ePayment (Nepal)

**Files:** `src/lib/khalti.ts:1-121`, `src/app/api/orders/route.ts:1-139`

**Configuration:**
- `KHALTI_SECRET_KEY` — live or sandbox secret key
- `KHALTI_BASE_URL` — `https://dev.khalti.com/api/v2` (sandbox) or `https://khalti.com/api/v2` (production)
- Auth header: `Authorization: Key <LIVE_SECRET_KEY>`
- Amounts in paisa (1 NPR = 100 paisa)
- Phone format: 10-digit Nepali mobile (98XXXXXXXX)

**API Methods:**
| Method | Endpoint | Purpose |
|---|---|---|
| `initiateKhaltiPayment` | `POST /epayment/initiate/` | Create payment, returns { pidx, payment_url, expires_at, expires_in } |
| `lookupKhaltiPayment` | `POST /epayment/lookup/` | Verify payment by pidx, returns { status, transaction_id, fee, refunded } |

### 3.2 Checkout Flow (Current)

1. User adds items to cart (localStorage)
2. Checkout page collects shipping address + phone
3. `POST /api/orders` — server:
   - Validates session
   - Validates items against database
   - Calculates total
   - Creates Order (PENDING, UNPAID, paymentProvider: "khalti")
   - Calls Khalti `/epayment/initiate/`
   - Stores `paymentRef = pidx` on order
   - Returns `{ order, paymentUrl, pidx }`
4. Client redirects to `paymentUrl` (`window.location.href`)
5. User completes payment on Khalti hosted page
6. Khalti redirects back to `/api/payment/khalti/return` — **endpoint NOT IMPLEMENTED** (directory exists, no route.ts)
7. Success page reads order from `/api/orders` — payment status NOT server-verified

### 3.3 Payment Classification

| Purchase Type | Current Support | Mobile Requirement |
|---|---|---|
| Physical skincare products | [VERIFIED] Khalti | Keep Khalti, server-verified |
| Digital subscriptions | [MISSING] | N/A (no subscriptions in v1) |
| Premium AI features | [MISSING] | N/A |
| Paid skin analysis | [MISSING] | N/A |

**Conclusion:** Physical products only. Khalti is appropriate for v1. No Apple IAP / Google Play Billing required for v1.

---

## 4. Recommended Mobile Payment Architecture

### 4.1 Physical Product Flow (iOS & Android)

```
Mobile App                          Next.js API                          Khalti
─────────                           ─────────                           ──────
POST /api/orders                    [create order PENDING/UNPAID]        
{bearer token, items, address}      [call /epayment/initiate/]          
                                    [store paymentRef=pidx]             
   <──── 200 { paymentUrl, pidx }   <────────────────────────────────────
                                   
Open WebBrowser/SafariView          ─────────────────────────────────────►
  paymentUrl (Khalti hosted)                                                   
                                                                               
User completes payment                                                         
                                                                               
Khalti redirects to deep link                                                  
  lucent://payment/callback?pidx=xxx&status=success                            
                                                                               
App receives deep link                                                         
POST /api/v1/mobile/payment/verify                                             
  { pidx, status }                                                             
   [call /epayment/lookup/ to verify]                                          
   [update order paymentStatus]                                                
   <──── 200 { order, paymentStatus }                                          
                                                                             
Show success/failed screen                                                     
```

### 4.2 Required Backend Changes for Payment

**New endpoint:** `POST /api/v1/mobile/payment/verify`
- Verify Khalti payment via `/epayment/lookup/`
- Update order `paymentStatus`, `paymentTxnId`, `paidAt`
- Return order status to client

**Missing endpoint (also needed for web):** `POST /api/payment/khalti/return`
- Khalti return callback URL
- Verify payment, update order, redirect to success/failed

### 4.3 Payment Security

| Control | Implementation |
|---|---|
| Server-side verification | Always verify with Khalti `/epayment/lookup/` after return — never trust client-reported status |
| Idempotency | Use `pidx` as idempotency key; check if order already paid before processing |
| Amount validation | Verify `total_amount` from Khalti matches order `totalAmount` |
| Webhook | Add Khalti webhook endpoint for asynchronous notifications (P2) |
| Refund | Not implemented — Khalti refund API available but no integration (P2) |

### 4.4 Cross-Platform Entitlements

No digital products/subscriptions in v1 → no entitlement system needed. If subscriptions added later:
- Physical products: Khalti (server-side)
- Digital subscriptions: Apple IAP / Google Play Billing + RevenueCat (recommended)
- Cross-platform: Entitlements synced via backend, validated on app launch

---

## 5. Required Backend Changes Summary

| Change | File | Priority |
|---|---|---|
| Bearer token auth middleware | `src/lib/session.ts`, `src/middleware.ts` | P0 |
| Mobile onboarding endpoint | `src/app/api/v1/mobile/onboarding/route.ts` (new) | P0 |
| Server-persisted cart API | `src/app/api/v1/mobile/cart/route.ts` (new) | P0 |
| Payment verification endpoint | `src/app/api/v1/mobile/payment/verify/route.ts` (new) | P0 |
| Khalti return callback | `src/app/api/payment/khalti/return/route.ts` (new) | P0 |
| Deep link trusted origins | `src/lib/auth.ts:108-117` | P0 |

## 6. Required Expo Implementation

| Component | Library | Purpose |
|---|---|---|
| Secure token storage | `expo-secure-store` | Store session token |
| Deep links | `expo-linking`, `expo-web-browser` | OAuth callbacks, payment return |
| Web browser | `expo-web-browser` | OAuth, Khalti checkout |
| HTTP client | `fetch` + TanStack Query | API calls |
| Form handling | `react-hook-form` + `zod` | Sign-in, sign-up, checkout |

## 7. Testing Scenarios

### Authentication
- [ ] Sign up with email/password → session created → token stored
- [ ] Sign in with valid credentials → token stored → home accessible
- [ ] Sign in with invalid credentials → error message
- [ ] Sign out → SecureStore cleared → welcome screen
- [ ] Session expired (7 days) → 401 → redirect to sign-in
- [ ] Google OAuth → deep link callback → token stored
- [ ] Forgot password → reset email → reset with token → sign in
- [ ] Account deletion → user deleted → SecureStore cleared

### Payments
- [ ] Create order with valid items → paymentUrl returned
- [ ] Complete Khalti payment → order status = PAID
- [ ] Failed payment → order status = UNPAID/FAILED
- [ ] Duplicate payment attempt → idempotent (same pidx)
- [ ] Invalid phone → validation error
- [ ] Empty cart → error
