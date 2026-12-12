# BETTER_AUTH_EXPO_SHARED_BACKEND_RESEARCH.md

**Status:** Research record — information, observations and suggestions only.
**Decision recorded by the project owner:** Option A — the existing Next.js application is the single backend for both the web app and the Expo mobile app. A second auth system / second backend is not wanted.
**Scope:** What actually exists in this repository today; what the official Better Auth and Expo documentation says about connecting Expo to a Better Auth backend; what the community reports; and the considerations that follow from choosing Option A.
**Excluded by request:** implementation plans, step-by-step work breakdowns, and implementation code. No files were changed as part of this research.

---

## 0. How this research was done

| Source | What was consulted |
| --- | --- |
| Official docs (Context7 MCP + direct fetch) | Better Auth: Introduction, Next.js integration, Expo integration, Session management, Bearer plugin, Email OTP plugin, Prisma adapter, trustedOrigins/security reference, options reference. Expo: SDK 58 SecureStore reference. |
| Repository exploration | Three read-only `explore` passes: (1) web auth core (config, client, route handler, middleware, helpers, email, Prisma schema, env names); (2) every API route handler and its session-resolution pattern; (3) the entire `mobile/` Expo app (versions, config, routes, components, storage/network/deep-link inventory). |
| Community / internet | Reddit (r/better_auth, r/reactnative, r/nextjs, r/expo), GitHub discussions (#5578, #5336, #6218, #2314, #9773), GitHub issues (#3180, #2493), an Expo+Next.js+Turborepo example repository, and a published "add mobile to a Next.js + Better Auth web app" playbook. |
| Local constraints | Root `AGENTS.md` (Next.js version warning) and `mobile/AGENTS.md` (Expo SDK version warning, `npx expo install`, Expo Router, EAS, CNG rules). |

Key source URLs are listed in section 9.

---

## 1. Decision context: what "Option A" means

The architecture under consideration had three candidate shapes:

| Option | Shape | Owner's decision |
| --- | --- | --- |
| A | Next.js remains the only auth/API server; web and mobile are two clients of it | **Chosen** |
| B | Expo API Routes host a second Better Auth instance, or the mobile app gets its own server/DB | Not chosen |
| C | A new standalone backend (Hono/Elysia/etc.) serves both web and mobile | Not chosen |

The rest of this document is written from the Option A point of view. Section 7 still records the trade-offs that were researched, because they explain why Option A fits this particular repository; it is not a plan to build anything else.

---

## 2. What exists in this app today — web side

### 2.1 Stack and versions

From `package.json` and `mobile/package.json`:

| Package | Web app | Mobile app |
| --- | --- | --- |
| `better-auth` | `^1.6.22` | not installed |
| `@better-auth/prisma-adapter` | `^1.6.22` | not installed |
| `@better-auth/expo` | not installed | not installed |
| `next` | `16.2.9` | n/a |
| `react` | `19.2.4` | `19.3.0` (exact) |
| `expo` | n/a | `~58.0.26` |
| `react-native` | n/a | `0.88.1` (exact) |
| `expo-router` | n/a | `~58.0.32` |
| `@prisma/client` / `prisma` | `^6.19.3` / `^6.19.3` | n/a |
| `resend` | `^6.18.1` | n/a |
| `expo-secure-store`, `expo-network`, `expo-web-browser` | n/a | not installed |
| State/query libraries | none | none |

### 2.2 Server auth configuration — `src/lib/auth.ts`

Environment variable **names** used (values are never recorded here): `BETTER_AUTH_URL` (required, becomes `baseURL`), `BETTER_AUTH_SECRET` (required), `NEXT_PUBLIC_APP_URL` (optional, fallback for `appURL`), `APP_NAME` (optional, defaults to `SkincareApp`), `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` (optional pair; Google provider is only added when both are present), `NODE_ENV`, `TRUSTED_ORIGINS` (optional, comma-separated). A `getEnv()` helper trims values and throws on a missing required value.

| Area | Observed configuration |
| --- | --- |
| Database | `prismaAdapter(db, { provider: "postgresql" })` where `db` is the singleton from `@/lib/prisma`. |
| Email/password | Enabled; min length 8, max 128; `requireEmailVerification: false`; `revokeSessionsOnPasswordReset: true`; `sendResetPassword` sends an HTML email through `sendEmail()` and swallows/logs delivery failures. |
| Social | Google only, conditional on env pair, with `prompt: "select_account"`. |
| Session | `storeSessionInDatabase: true`; `expiresIn` 7 days; `updateAge` 24 h; `freshAge` 15 min. No `cookieCache` block is configured. |
| Rate limit | Enabled, 60 s window / 20 requests default, `storage: "database"` (backed by the `rateLimit` Prisma model). Custom rules exist for `/sign-in/email` (5), `/sign-up/email` (3), `/request-password-reset` (3), `/email-otp/send-verification-otp` (3), `/email-otp/verify-email` (5 per 10 s), `/email-otp/request-password-reset` (3), `/change-password` (5), `/delete-user` (2). |
| trustedOrigins | Deduped array of: `http://localhost:3000` only outside production, `appURL`, plus `TRUSTED_ORIGINS` split/trimmed/filtered. No mobile scheme is present today. |
| Account | `accountLinking.enabled: true`, trusted providers `credential` and `google`. |
| User | `deleteUser.enabled: true`; additional fields `role` (string, default `"user"`), `initialRole` (string, default `"user"`), `skinType` (string, values commented as oily/dry/combination/sensitive/normal), `onboardingCompleted` (boolean, default `false`). |
| Advanced | `useSecureCookies` only in production; IP tracking enabled with `x-forwarded-for`, `x-real-ip`, `x-client-ip` and IPv6 /64 grouping; background task handler logs rejected promises. |
| Database hooks | `user.create.before` copies a non-default `initialRole` into `role` — this is the signup role-elevation path used by the seller signup. |
| Plugins, in order | 1. `emailOTP` (6 digits, 300 s expiry, 5 attempts, own rate limit 3/60 s, custom HTML email by type); 2. `admin` (`defaultRole: "customer"`, `adminRoles: ["admin"]`, custom banned message); 3. `nextCookies()` — deliberately last. |

Exports: `auth`, `type Auth`, `type Session`.

### 2.3 Auth client and route handler

- `src/lib/auth-client.ts`: `createAuthClient` from `better-auth/react`, with `adminClient()` and `emailOTPClient()` plugins, no explicit `baseURL` (same-origin), and an inferred `Session` type. Grep found **no** `authClient.admin.*` or `authClient.emailOtp.*` usage anywhere in the web UI — those two client plugins are currently installed but unused; the web UI uses only email/password, Google social, password reset and sign out.
- `src/app/api/auth/[...all]/route.ts`: four lines — imports `auth`, imports `toNextJsHandler` from `better-auth/next-js`, exports `GET` and `POST` from that handler. Cookie writing on Server Actions/Route Handlers is handled by the `nextCookies()` plugin.
- `middleware.ts`: bypasses `_next`, `/uploads`, `/api`, and any path containing a dot. It performs a **cookie-presence-only** check (`better-auth.session_token` or `__Secure-better-auth.session_token`), with no validation and no role check. It redirects unauthenticated `/chat`, `/seller*` and `/admin*` requests to `/sign-in?callbackUrl=...`, and redirects authenticated users away from the four auth pages. Matcher lists only those page routes.

### 2.4 Server-side session helpers and guards

- `src/lib/session.ts`: defines `AuthSession`, `getUserRole()`, `getSession()` (uses `next/headers` `headers()`), `getSessionFromHeaders(requestHeaders)`, `getAdminSession()`, and `requireAdmin(requestHeaders)` (401 for no user, 403 for role ≠ `"admin"`). Only `requireAdmin` is used by an API route; the `headers()`-based helpers are used by page-level guards instead.
- Layout/page guards: `admin/layout.tsx` (admin only), `seller/layout.tsx` and `seller/page.tsx` (seller or admin), `chat/layout.tsx` (no admin/seller in chat), `shop/checkout/page.tsx` (client redirect to sign-in), plus role-based routing in `src/app/page.tsx`.
- Sign-out lives in three components (`user-profile-modal.tsx`, `admin-sidebar.tsx`, `seller-sidebar.tsx`), all calling `authClient.signOut()`.

### 2.5 The four auth pages

| Page | Observed behavior |
| --- | --- |
| `src/app/(auth)/sign-in/page.tsx` | Client component. `authClient.signIn.email({ email, password })`; on success `getSession()` and routes by `callbackUrl`, then `admin`, then `seller`, else `/`. Google button calls `authClient.signIn.social({ provider: "google", callbackURL })`. |
| `src/app/(auth)/sign-up/page.tsx` | Client component. Customer/seller role switch; `authClient.signUp.email({ name, email, password, initialRole: role })`; seller route on success if role is seller/admin. Google button uses `signIn.social` with callback `/`. |
| `src/app/(auth)/forgot-password/page.tsx` | Client-side email regex; `authClient.requestPasswordReset({ email, redirectTo: "/reset-password" })`; always shows a neutral "check your email" state. |
| `src/app/(auth)/reset-password/page.tsx` | Reads `token` from query string; local confirm/min-length checks; `authClient.resetPassword({ newPassword, token })`; success and invalid-link states. |

All four pages are Next.js/Tailwind DOM UI — they cannot be reused as screens in React Native; only the underlying auth calls and flows carry across conceptually.

### 2.6 Email and database wiring

- `src/lib/email.ts`: Resend-based `sendEmail({ to, subject, html })`; `RESEND_API_KEY`, `EMAIL_FROM` (default `Lucent <onboarding@resend.dev>`), `DEV_EMAIL_OVERRIDE`; in non-production it can redirect recipients and prefix subjects; delivery errors are logged with redacted recipient information. Also contains `sendNewOrderSellerEmail` for commerce mail.
- `src/lib/prisma.ts`: `PrismaClient` singleton cached on `globalThis` outside production; log levels `error`/`warn` in development.
- `prisma/schema.prisma`: datasource PostgreSQL via `DATABASE_URL`. Auth-relevant models: `User` (including `role`, `banned`, `banReason`, `banExpires`, `initialRole`, `skinType`, `onboardingCompleted`; `@@map("user")`), `Session` (token, expiresAt, ipAddress, userAgent, `impersonatedBy` for admin impersonation; `@@map("session")`), `Account` (provider/account ids, OAuth tokens, hashed password; `@@map("account")`), `Verification` (identifier/value/expiresAt; `@@map("verification")`), and `rateLimit` (key/count/lastRequest; `@@map("rateLimit")`). An `enum Role { CUSTOMER SELLER ADMIN }` exists but the app uses plain lowercase strings.

### 2.7 API route inventory (12 files, 19 handlers)

Public / no session check:

| Route | Handlers | Note |
| --- | --- | --- |
| `api/auth/[...all]` | GET, POST | Delegated to Better Auth; auth endpoints are inherently unauthenticated entry points. |
| `api/categories` | GET | Also auto-seeds six default categories. |
| `api/payment/khalti/return` | GET | Trust comes from Khalti `pidx` lookup and amount/status checks, not a user session. |
| `api/products` | GET | Public catalog listing/filtering. |
| `api/products/[slug]` | GET | Public product detail. |

Protected by a Better Auth session:

| Route | Handlers | Pattern / extra authorization |
| --- | --- | --- |
| `api/chat` | POST | Direct `auth.api.getSession({ headers: req.headers })` with try/catch; also its own in-memory 15 req/min IP rate limit; `runtime = "nodejs"`. |
| `api/orders` | POST, GET | Direct getSession; GET scopes orders by `session.user.id`; POST uses session name/email for Khalti. |
| `api/admin/stats` | GET | `requireAdmin(request.headers)` from `@/lib/session` → same `auth.api.getSession`, plus admin role check. |
| `api/products` | POST | Direct getSession + inline role check for seller/admin. |
| `api/products/[slug]` | PUT, DELETE | Direct getSession + inline ownership-or-admin check. |
| `api/seller/orders` | GET, PATCH | Direct getSession; PATCH has no role/ownership check before update. |
| `api/seller/profile` | GET, POST | Direct getSession; POST also writes `role: "seller"` directly to Prisma. |
| `api/seller/products` | GET | Direct getSession, scoped by user id. |
| `api/upload` | POST | Direct getSession; guard is `if (!session)` rather than `if (!session?.user)`; writes to local filesystem. |

Pattern observations: 8 of 9 protected files call `auth.api.getSession({ headers: request.headers })` identically; the ninth goes through `requireAdmin`, which ultimately calls the same function. **No API route uses `next/headers`.** Global middleware explicitly bypasses `/api`. This is the single most important fact for Option A: a session that arrives as an HTTP `Cookie` header on a Next.js route handler is resolved by the exact code that already exists.

### 2.8 Facts that differ from older docs in this folder

The earlier `AUTHENTICATION_AND_PAYMENT_ARCHITECTURE.md` and `REUSE_VS_BUILD_ANALYSIS.md` recommended adding a custom bearer-token layer and stated that the Khalti return route was missing. Current exploration found:

- `src/app/api/payment/khalti/return/route.ts` **does exist** and performs Khalti lookup/verification and redirects.
- The current official Better Auth Expo integration supplies `expoClient` + SecureStore cookie handling, so a hand-written bearer middleware is **not** what the official docs prescribe for Expo. The bearer plugin exists but its own docs call it a cautious, special-case alternative for APIs that cannot use cookies.
- Those earlier documents also assumed a session token would be returned in the sign-in response body; the explored code and official docs instead describe a `Set-Cookie` header / `set-auth-token` header flow.

These are recorded as factual discrepancies, not as a decision to change the earlier documents.

---

## 3. What exists in this app today — Expo side

### 3.1 Identity and platform config (`mobile/`)

- Package name `lucent-mobile`; entry `expo-router/entry`.
- Expo `~58.0.26`, React `19.3.0`, React Native `0.88.1`, `expo-router ~58.0.32`, `react-native-reanimated 4.7.1`, `@shopify/react-native-skia 2.14.0`. `expo-dev-client`, `expo-linking`, `expo-constants`, `expo-sensors`, fonts, blur, haptics, linear-gradient, splash-screen, build-properties, status-bar are present.
- `app.json`: name/slug `lucent`, **scheme `lucent`**, iOS bundle identifier and Android package `com.lucentnepal.app`, EAS project id and owner set, plugins for router/dev-client/splash/build-properties plus a local `withLowMemoryGradle.js` config plugin (limits Gradle workers/heap for EAS builds).
- Generated `android/` exists with an INTERNET permission and a `lucent://` / `exp+lucent://` browsable intent filter with `singleTask` launch mode. `ios/` does not exist (Continuous Native Generation applies; per `mobile/AGENTS.md`, generated native folders must never be hand-edited).
- `eas.json`: `development` (dev client, internal), `preview` (internal), `production` profiles.
- `mobile/AGENTS.md` requires versioned Expo docs for SDK 58 before writing Expo/EAS/RN code, `npx expo install` for packages, Expo Router with routes in `src/app/`, and lint/typecheck before completion.

### 3.2 Screens and components

`mobile/src/app/` contains:

- `_layout.tsx` — root stack, fonts, splash orchestration, gesture handler, safe area, reduce-motion handling, and a **simulated** 250 ms "session/data load" timeout that only drives the splash capsule.
- `index.tsx` — welcome screen with an interactive pH ruler and buttons to sign-up/sign-in.
- `(auth)/sign-in.tsx` — full native-styled sign-in form with local email/password state and validation; the `authClient.signIn.email` call is **commented out**; the Google button has no press handler.
- `(auth)/sign-up.tsx` — native sign-up form with customer/seller role switch and password strength meter; the `authClient.signUp.email` call is **commented out**; Google button has no press handler.
- `(auth)/forgot-password.tsx` — explicit placeholder screen stating password reset will be available once auth is connected.

Shared UI lives in `src/components/lucent/` (`ui.tsx`, `transition.tsx`, `theme.ts`, `decor.tsx`) and `src/theme/tokens.ts`; an elaborate splash feature lives under `src/features/splash/` (Skia/Reanimated scene, pH capsule, debug overlay). These are UI assets, not auth.

### 3.3 Auth/network/storage inventory (exhaustive grep result)

Present: commented-out `authClient` call sites, auth UI screens, local field validation, deep-link scheme declaration and generated Android filters.

Absent: `better-auth`, `@better-auth/expo`, `expo-secure-store`, `expo-network`, `expo-web-browser`, Google Sign-In packages, any state/query library; no `authClient` instance; no session hook or hydration; no secure storage usage; no `fetch` calls, no API base URL config, no env files; no protected-route guard, no sign-out, no password-reset implementation, no working social button, no runtime `Linking`/`exp://` handling. `expo-linking` and `expo-constants` are installed but never imported in `src/`.

So: the mobile app is a polished UI shell with the auth wiring intentionally left out. That is consistent with choosing Option A — the missing piece is a client of the existing Next.js backend, not a new auth system.

---

## 4. What the official documentation says

### 4.1 Better Auth in general

Better Auth is described as a framework-agnostic, universal authentication and authorization framework for TypeScript. It owns the server-side session, database rows, plugins and security enforcement; client libraries talk to it over HTTP. The docs explicitly say that for multiple clients (web + mobile) the recommended pattern is to centralize auth on the backend and have every client use the Better Auth client library pointed at that backend.

### 4.2 Next.js integration

- Mount the handler at `/api/auth/[...all]` using `toNextJsHandler(auth)` (the app already does exactly this); the default base path is `/api/auth`.
- The React client is created with `createAuthClient` from `better-auth/react`; the client uses nanostores for reactive state and better-fetch for requests.
- On the server, every endpoint is invocable through `auth.api.*` with request headers — this is how `getSession` works in Server Components, Server Actions and Route Handlers.
- RSC cannot set cookies, so the `nextCookies()` plugin is provided to set cookies automatically whenever a `Set-Cookie` header is present; it must be the last plugin.
- Route protection in Next.js 16 is done in `proxy.ts` (formerly middleware). The docs recommend only an optimistic cookie-existence check there via `getSessionCookie`, and doing real validation per page/route with `auth.api.getSession({ headers })` — because cookie presence alone is not secure.

### 4.3 Expo integration

The official Expo page is written for **Expo SDK 55 (React Native 0.83, React 19.2)** — note the version difference from this app (SDK 58 / RN 0.88.1 / React 19.3.0); `mobile/AGENTS.md` requires checking SDK-58 docs before writing Expo API code.

The documented shape:

- A Better Auth backend must exist first. The docs allow either a **separate server** or **Expo API Routes** to host it. For an app that already has a working Next.js backend, the docs' "configure a Better Auth backend" step is already satisfied by the Next.js server.
- Server side: install `better-auth` and `@better-auth/expo`, register the `expo()` plugin in the plugin array. The plugin's own source shows that in development it adds `exp://` to trusted origins, and on each request it can copy the `expo-origin` header into `origin` to bypass CORS origin checks (controlled by `disableOriginOverride`). It also handles SSO proxy redirects and injects cookies into non-HTTP redirect URLs used by `openAuthSessionAsync`.
- Client side: install `better-auth`, `@better-auth/expo` and `expo-secure-store`, plus `expo-network`; for social providers also `expo-linking`, `expo-web-browser`, `expo-constants`. Create the client from `better-auth/react` with `baseURL` pointing at the backend and register `expoClient` with a scheme, storage prefix and the `SecureStore` instance. The doc states two reasons this plugin matters: social auth flows inside the Expo web browser, and secure cookie management — it stores cookies securely and automatically attaches them to auth requests.
- Deep links: set the app scheme in `app.json` (this app has `lucent`) and add the scheme to `trustedOrigins`, e.g. `lucent://`. Multiple schemes and `lucent://*` wildcards are supported. Development-only patterns are documented for `exp://` with local IP ranges, with an explicit warning to use only app-specific schemes in production.
- Metro: SDK 53+ (including 55) enables package exports by default; do not disable package exports in a custom Metro config; clear cache after config changes.
- Session: `authClient.useSession()` works; on native the session is cached in SecureStore, which removes the need for a loading spinner on relaunch; `disableCache` turns that off.
- Authenticated requests to your own endpoints: retrieve the session cookie with `authClient.getCookie()` and set it as a `Cookie` header yourself, using `credentials: "omit"` because `include` can interfere with manually set cookies. The TRPC example attaches the cookie in the `headers()` callback of the HTTP link.
- Social sign-in: `authClient.signIn.social(...)` with a relative `callbackURL` is converted to a deep link by the Expo plugin; **on native it does not navigate automatically**, so the app must navigate after the call resolves. An alternative documented flow is native ID-token sign-in (`idToken` with Google/Apple/Facebook), e.g. using `@react-native-google-signin/google-signin`, where the device obtains the token and the server verifies it.
- Client options documented: `storage` (reuse one instance across clients), `scheme` (defaults to `app.json`), `disableCache`, `cookiePrefix` (single string or array; defaults to `better-auth`; important when third-party cookies or passkey challenge cookies are involved), `storagePrefix`. Server options documented: `disableOriginOverride` for Expo API-route CORS problems.

### 4.4 Sessions, cookies and cookies on native

- Better Auth uses traditional cookie-based sessions; the `session_token` cookie holds the server-side session identifier and is sent on every request. The session table stores token, user id, expiry, IP and user agent.
- Default expiry 7 days; `updateAge` extends expiry when the session is used; `freshAge` marks a session "fresh" for sensitive endpoints (default 1 day; this app sets 15 minutes; `0` disables the check).
- `storeSessionInDatabase: true` keeps sessions in the database even when secondary storage is configured. Without secondary storage the database is already the default store.
- `session.cookieCache` can avoid a DB hit per `getSession` by writing a short-lived signed `session_data` cookie. Strategies: `compact` (base64url + HMAC-SHA256, smallest, default), `jwt` (HS256, readable, interoperable), `jwe` (encrypted, largest, most secure). A caveat: revoked sessions can remain usable until the cache `maxAge` elapses; use a short `maxAge` or `disableCookieCache: true` for sensitive operations. This app does **not** enable `cookieCache`, so every session lookup reaches the database.
- Session management functions documented: `getSession`, `useSession`, `listSessions`, `revokeSession`, `revokeOtherSessions`, `revokeSessions`, `updateSession`, `changePassword(..., revokeOtherSessions: true)`, and `disableCookieCache` query option.
- Custom session fields (e.g. `role`, `skinType`) are not included in cached session data; the docs note type inference for custom fields does not work when server and client are separate projects.

### 4.5 trustedOrigins and origin checks

- The `baseURL` origin is trusted automatically. The `trustedOrigins` option accepts exact URLs, wildcards, custom schemes and a dynamic function of the request.
- Origin validation reads the `Origin` header (falling back to `Referer`) when cookies are present and rejects unknown origins with `INVALID_ORIGIN` / 403. This is the mechanism that makes an unlisted mobile origin fail.
- Matching rules from the source: for `http(s)` patterns the full origin is matched (paths/queries ignored); a host-less custom-scheme pattern such as `myapp://` or `exp://` trusts every host of that scheme; a host-bearing pattern must match that host exactly; wildcard paths after a custom scheme are supported; IP-wildcard hosts only match IPv4. `myapp://*` trusts all hosts and paths of `myapp://`.
- The docs also show `auth.$context.isTrustedOrigin(origin)` for validating origins in your own `auth.api` routes, and warn that callback URLs / `redirectTo` need separate validation.

### 4.6 Bearer plugin (documented alternative, not the Expo default)

The bearer plugin converts `Authorization: Bearer <token>` into a session cookie before Better Auth handlers run, and exposes the session token via a `set-auth-token` response header. Its documentation explicitly says to use it cautiously — only for APIs that don't support cookies or require Bearer tokens — and that improper implementation can lead to security vulnerabilities. The JWT plugin is the other alternative when a token must be verified by another service without a DB check.

### 4.7 Email OTP plugin (relevant because this app already has it)

Documented endpoints include `/email-otp/send-verification-otp`, `/email-otp/check-verification-otp`, `/sign-in/email-otp`, `/email-otp/verify-email`, `/email-otp/request-password-reset`, `/email-otp/reset-password`, plus change-email endpoints when enabled. OTP types: `sign-in`, `email-verification`, `forget-password`. Options include `otpLength`, `expiresIn`, `allowedAttempts`, `resendStrategy`, `storeOTP`, `disableSignUp`, `sendVerificationOnSignUp`. Sign-in OTP can auto-register an unknown email unless disabled; when it confirms a pre-existing unverified account, any existing password is removed and sessions are revoked. The docs recommend not awaiting email delivery on the request path (use background tasks / `waitUntil`) — this app's config awaits `sendEmail()` inside handlers but wraps it in a catch.

### 4.8 Prisma adapter

`prismaAdapter(prisma, { provider: "postgresql" })` is the documented setup. Schema is generated with the Better Auth CLI (`npx auth@latest generate` / `npx @better-auth/cli@latest generate --output prisma/schema.prisma`) and applied with Prisma migrations; re-run generation after adding or changing plugins. A key gotcha in the skill/docs: Better Auth uses ORM **model names**, not physical table names (`modelName: "user"` even when the table is `users`). The app handles this with `@@map(...)` and matching Prisma model names.

### 4.9 Expo SecureStore (official Expo SDK 58 reference)

- Encrypted key/value storage: Android Keystore-backed encrypted SharedPreferences; iOS Keychain (`kSecClassGenericPassword`). Included in Expo Go.
- Data persists across app restarts/updates. Android data does **not** survive uninstall; iOS Keychain data generally **does** survive reinstall with the same bundle id — an explicit caveat for account/session lifecycle design.
- Large payloads can be rejected by the platform; some iOS releases refused values above roughly 2048 bytes. Cookie strings are usually far smaller, but it is a documented limit.
- Config plugin options include `configureAndroidBackup` (Android auto-backup is configured to exclude SecureStore entries by default) and `faceIDPermission`; `keychainAccessible` defaults to `WHEN_UNLOCKED`; `requireAuthentication` has platform differences and is not supported in Expo Go when biometrics are available.
- App Store Connect asks for Export Compliance Information; the docs describe `ios.config.usesNonExemptEncryption: false` for apps using SecureStore.
- Install with `npx expo install expo-secure-store` (per `mobile/AGENTS.md` too), not a generic package-manager add.

---

## 5. Community and real-world reports

| Source | What was reported |
| --- | --- |
| r/better_auth — Expo + Next.js + BetterAuth monorepo | A minimal Turborepo example (Expo SDK 53, Next 15, Better Auth, shared TS code) was published; author called it early and open to feedback. Shows the combination is actively used. |
| Nexa Doc Hub — "Add a Mobile App to Your Next.js + Neon + Better Auth Web App" | Explicitly recommends the shared-backend model: "your Next.js app is the backend for both clients. Do not spin up a separate API or a second auth system for mobile." Describes the mobile client reading the session cookie with `getCookie()` and attaching it as a `Cookie` header with `credentials: "omit"`, and resolving the session in route handlers with `auth.api.getSession({ headers: request.headers })` — the same pattern already used in this repo. |
| GitHub discussion #6218 (multi-client SaaS) | Backend answer: Better Auth should live on the backend; all clients use its client libraries; mobile uses `expoClient` with SecureStore; web uses matching client plugins; CORS/`trustedOrigins` must allow the origins. |
| GitHub discussion #5336 / #5578 (separate frontend + backend) | Recurring cookie problem: server-to-server requests do not forward cookies automatically. Workarounds discussed were proxying `/api/auth` with Next.js rewrites so cookies persist on the frontend domain, or manually forwarding `Cookie`/`Set-Cookie` headers. This is a reason not to split the backend for this app. |
| GitHub discussion #9773 (cross-platform scaling) | A proposed pattern where frontends consume normalized backend endpoints instead of calling Better Auth clients directly; lists what the backend must own (config, plugins, OAuth, session validation, token refresh, RBAC, cookies, security). A design discussion, not an official requirement. |
| GitHub issue #3180 (Expo cookies → Next.js API 401) | Root cause identified as `@better-auth/expo` cookie-expiry parsing bugs (expires parsed as string, max-age treated as ms, `Expires` preferred over `Max-Age`), fixed in `@better-auth/expo` ≥ 1.2.9. Recommendation: use the official `expoClient` plugin with SecureStore, keep `expo()` and `nextCookies()` (last) on the server, use `overrideOrigin` for CORS issues. |
| GitHub issue #2493 (Expo + Next.js malformed headers) | Reported session retrieval failures around `cookieCache` on iOS; was closed. Some users in related threads prefer TanStack Query + `getSession` for reliability instead of relying only on the reactive session hook. |
| r/reactnative — "Has anyone tried Better-auth and expo together?" | Users report working setups (Elysia+Drizzle, monorepo+tRPC, Expo with Google auth), with a recurring note about session sync/hydration; one user used TanStack Query with `getSession` for reliability. |
| GitHub discussion #2314 (native apps) | Early discussion of bearer + JWT for native; one commenter gave up on auth libraries, another argued the plugin system should cover this. Illustrates that native token design has been a genuinely debated topic. |
| t3-oss/create-t3-turbo discussion #1386 | Community question about why people run two services when Expo API Routes exist; no definitive official answer in the thread. |
| r/nextjs — API routes vs separate backend | Opinion thread noting separate backends are often chosen when there is more than one client, though the docs do not state a direct recommendation. |

Overall community signal: shared backend with `expoClient` + SecureStore is the common working pattern; the main friction points are cookie expiry/version mismatches, CORS/origin configuration, session sync on native, and social/OAuth deep links.

---

## 6. Why Option A fits this repository (analysis, not a plan)

Facts that support the choice:

1. **The server is already multi-client-ready at the session layer.** All protected route handlers accept a session through `request.headers`; none depend on `next/headers`, Server Actions, or browser-only helpers. A `Cookie` header arriving over HTTPS is the same input those handlers already consume.
2. **There is one database and one set of auth tables.** Users, sessions, accounts, verification values and rate-limit counters live in the same PostgreSQL schema as products/orders. A second backend would either duplicate them or need shared-secret/shared-DB coordination.
3. **Business rules live in route handlers.** Orders, seller profile/product management, admin stats and chat are already HTTP endpoints. Duplicating them on a mobile-only server would create drift.
4. **The mobile app has no auth code to preserve.** There is no token storage, no auth client, no network layer — only UI with commented-out calls. Building a second auth system would add work rather than replace working code.
5. **The official Expo integration explicitly supports a separate backend pointed at by `baseURL`.** Choosing the existing Next.js server as that backend is the smallest architectural change.
6. **Costs of the alternative are visible in community threads:** duplicated config/migrations, cookie forwarding in server-to-server calls, and two deployments to keep in sync.

Trade-offs that remain true under Option A (informational):

- Mobile availability and latency are tied to the Next.js deployment.
- Native has no browser cookie jar; the solution is the documented client plugin + SecureStore + manual `Cookie` header for non-auth API calls, not browser `credentials: "include"`.
- Social/OAuth on device needs deep-link handling and native-specific client IDs; on native the social method does not auto-navigate.
- Anything implemented only as a Server Action is not callable from the mobile app; HTTP-surfaced logic is reusable, which is why the existing route handlers matter.
- `trustedOrigins` currently contains no mobile scheme, so deep-link/native origins are not yet recognized by the origin check.

---

## 7. Observations and suggestions

These are research notes and considerations, not an implementation plan.

### 7.1 Configuration facts worth knowing

- Role defaults are inconsistent across three places: user additional field default `"user"`, admin plugin `defaultRole: "customer"`, Prisma `User.role` default `"customer"`. Session role checks compare lowercase strings (`admin`, `seller`, `customer`). An `enum Role` exists in Prisma but is unused by the auth config.
- `role` can also be changed outside Better Auth: `api/seller/profile` POST writes `role: "seller"` directly via Prisma, and `scripts/set-admin-password.ts --make-admin` writes `role: "admin"` directly. Those paths bypass Better Auth's admin plugin hooks.
- `adminClient()` and `emailOTPClient()` are installed on the web client but no web UI calls them; all email-OTP plugin endpoints exist server-side and are unused by the web UI.
- `onboardingCompleted` and user `skinType` exist in config and schema but no page or API reads/writes them.
- Middleware checks only cookie presence; real authorization is done per page/route. The middleware bypasses `/api` entirely.
- `session.cookieCache` is not enabled, so each session lookup hits the database. The official docs describe cookie caching as the way to reduce that; it also changes revocation timing, so it is a trade-off rather than a free win.
- Email sending in the two Better Auth handlers is awaited and errors are caught/logged; the Email OTP docs recommend background delivery on serverless platforms to avoid timing attacks.
- `api/upload` writes to the local filesystem and has no size limit; `api/chat` has a separate in-memory rate limiter. Both are orthogonal to auth but relevant if mobile starts using them.

### 7.2 Suggestions (no order implied, no work breakdown)

- Treat the Next.js deployment URL as the canonical `baseURL` for the mobile client; keep the web client on same-origin. A single secret and a single set of auth tables then serve both.
- Make sure every origin the mobile app actually sends is represented in `trustedOrigins`: the app scheme and any development `exp://` origin are the categories the current config lacks. Keep development-only wildcard entries out of production.
- Prefer the officially documented Expo client/server plugins over a hand-rolled bearer middleware, because the cookie path reuses the existing `auth.api.getSession({ headers })` code untouched. Keep the bearer plugin in mind only as a documented fallback for APIs that genuinely cannot accept cookies.
- Keep `@better-auth/expo` and `better-auth` versions compatible and current; issue #3180 shows the practical cost of an older Expo plugin.
- Use SecureStore (not plain AsyncStorage) for anything session-related, and account for its documented platform differences: iOS keychain persistence across reinstall, Android loss on uninstall, and payload-size limits.
- Because the email-OTP plugin is already configured with signed-in/password-reset handlers and no web UI uses it, it is a natural fit for mobile flows where an emailed link would otherwise have to deep-link back into the app. Its documented semantics (auto-registration on sign-in OTP, password removal on unverified-account confirmation, attempt limits) should be understood before relying on it.
- For Google on device, the official docs offer both the browser flow with a deep-link callback and the native ID-token flow. The ID-token flow avoids depending on browser/cookie behaviour but needs provider client IDs configured for the iOS/Android apps.
- Session hydration on native is a known friction point in community reports; the official `expoClient` caches session data in SecureStore, and several practitioners use explicit `getSession` queries for reliability.
- Reconcile the older documents in this folder with the findings in section 2.8 so future readers are not sent toward a bearer middleware that the current official docs do not prescribe for Expo.

### 7.3 Suggestions specifically about documentation hygiene

- Record the chosen architecture (Option A) as a decision, and keep the earlier "bearer middleware" recommendation clearly marked as superseded research rather than deleting it silently.
- Record env var **names** only (as done here); never commit values.
- When any Expo-related work is eventually undertaken, re-read SDK 58 docs per `mobile/AGENTS.md` first; the Better Auth Expo page currently targets SDK 55.

---

## 8. Open questions / not verified in this pass

- Whether `BETTER_AUTH_URL` in the deployed environment is the public HTTPS domain (only names were inspected, not values).
- Whether the Google OAuth credentials in the environment are configured with the native bundle id/package and any required client IDs.
- Real-device behaviour of deep links and SecureStore for this app (no runtime testing was done).
- The Python FastAPI backend under `server/` was not audited; the chat proxy's auth pattern is recorded only at the Next.js layer.
- Migration SQL history beyond file names was not inspected.
- No code was executed and no app was launched; everything here is static research.

---

## 9. Sources

Official documentation:

- https://better-auth.com/docs/introduction
- https://better-auth.com/docs/integrations/next
- https://better-auth.com/docs/integrations/expo
- https://better-auth.com/docs/concepts/session-management
- https://better-auth.com/docs/plugins/bearer
- https://better-auth.com/docs/plugins/email-otp
- https://better-auth.com/docs/adapters/prisma
- https://better-auth.com/docs/reference/options
- https://better-auth.com/docs/reference/security
- https://docs.expo.dev/versions/v58.0.0/sdk/securestore/
- https://docs.expo.dev/llms.txt (SDK doc index required by `mobile/AGENTS.md`)
- Better Auth source on GitHub (via Context7): `packages/expo/src/index.ts`, `packages/better-auth/src/api/middlewares/origin-check.ts`, `packages/better-auth/src/auth/trusted-origins.ts`, `packages/better-auth/src/plugins/bearer/index.ts`, `packages/better-auth/src/plugins/email-otp/routes.ts`, `packages/better-auth/src/plugins/admin/admin.ts`, `packages/core/src/types/init-options.ts`

Community:

- https://www.reddit.com/r/better_auth/comments/1lyciwk/expo_nextjs_betterauth_in_a_monorepo/
- https://www.reddit.com/r/reactnative/comments/1ka11hz/has_anyone_tried_betterauth_and_expo_together/
- https://www.reddit.com/r/nextjs/comments/1th163n/is_it_a_good_idea_to_use_nextjs_api_routes_for/
- https://github.com/better-auth/better-auth/discussions/6218
- https://github.com/better-auth/better-auth/discussions/5578
- https://github.com/better-auth/better-auth/discussions/5336
- https://github.com/better-auth/better-auth/discussions/2314
- https://github.com/better-auth/better-auth/discussions/9773
- https://github.com/better-auth/better-auth/issues/3180
- https://github.com/better-auth/better-auth/issues/2493
- https://github.com/t3-oss/create-t3-turbo/discussions/1386
- https://www.nexadochub.com/playbooks/mobile-from-web-neon-better-auth

Local files inspected: `package.json`, `mobile/package.json`, `mobile/app.json`, `mobile/eas.json`, `mobile/AGENTS.md`, root `AGENTS.md`, `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/lib/session.ts`, `src/lib/email.ts`, `src/lib/prisma.ts`, `prisma/schema.prisma`, `middleware.ts`, all `src/app/(auth)/*/page.tsx`, all `src/app/api/**/route.ts`, selected page guards, `scripts/set-admin-password.ts`, `.env.example`, `.env.docker.example`, and the full `mobile/src` tree.
