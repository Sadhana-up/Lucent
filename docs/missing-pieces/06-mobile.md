# 06 — Mobile app (Expo Router)

## A. Screen / navigation inventory

| Route / file | Purpose | State |
|---|---|---|
| `mobile/src/app/_layout.tsx:23-87` | Root providers: fonts, GestureHandler, SafeArea, CartProvider, native splash, Skia splash, root Stack | Real |
| `mobile/src/app/index.tsx:251-344` | Welcome pH ruler; Get started/Sign in | Real UI; profile value local-only (:262-264) |
| `mobile/src/features/splash/LucentSplash.tsx:32-181` | 5.6s animated pH-capsule splash, skippable | Real; "ready" simulated by 250ms timer (`_layout.tsx:42-44`) |
| `(auth)/sign-in.tsx:10-95` | Email/password + Google + forgot link | Real |
| `(auth)/sign-up.tsx:80-176` | Signup with customer/seller switch, password meter, Google | Real |
| `(auth)/forgot-password.tsx:12-113` | 3-step email OTP reset | Real |
| `(app)/_layout.tsx:7-28` | Session guard + Stack of 6 screens | Real |
| `(app)/home.tsx:3-5` | Redirect to tabs | Stub by design |
| `(app)/(tabs)/_layout.tsx:47-100` | 5 tabs: Shop, Brands, AI Skin, Cart, Account | Real |
| `(tabs)/index.tsx:42-468` | Catalog: search, categories, skin-type/price/sort modal, add-to-cart | Real API-backed |
| `(tabs)/shops.tsx:21-237` | Shop directory + verified toggle | Real API-backed |
| `(tabs)/chat.tsx:55-432` | AI chat SSE, reasoning, camera/library attach, product sheet | Real |
| `(tabs)/cart.tsx:24-372` | Cart, qty, summary, COD/Khalti checkout modal | Real API-backed |
| `(tabs)/dashboard.tsx:28-1047` | Account + seller hub + admin hub, skin pills, orders, KPIs | Real API-backed; skin local-only |
| `(app)/product/[slug].tsx:25-468` | Detail, gallery, reviews, submit modal | Real |
| `(app)/shop/[slug].tsx:20-263` | Shop detail + products | Real |
| `(app)/order/[id].tsx:22-272` | Status stepper + cancel (PENDING only) | Real |
| `(app)/seller/new-product.tsx:23-280` | Create product, image URL string | Real but thin |

No `not-found.tsx`, `+error.tsx`, error boundary or offline screen anywhere under `mobile/src/app`.

## B. Web ↔ mobile parity matrix (summary; root §3 has the condensed version)

Parity: auth, Google, password reset (different method), browse, search/filter/sort, product detail, reviews, cart persistence (mobile actually better: SecureStore), checkout Khalti/COD, order history/cancel, chat streaming, seller create, admin panel (mobile has one embedded in dashboard).

Gaps: onboarding/skin persistence (both partial), wishlist (both missing), saved addresses (web only), return/refund (web UI only), account profile edit (web only), seller edit/status (web only), image upload (web only), pagination (neither), push/in-app notifications (neither), account deletion/export (neither), routine demo (web only), SEO (web partial).

---

## C. Findings

### MOB-001 — Displayed price ≠ amount charged · P1 / M · Broken
- **Current state:** `cart-context.tsx:63,76` stores `effectivePrice` (discountPrice); `cart.tsx:38-39,185-212` computes subtotal + NPR 150 shipping; checkout sends only `{productId,quantity}` (`cart.tsx:59-65`). Server charges `product.price` with no shipping (`api/orders/route.ts:44-78`); Khalti uses that total.
- **Implementation:** server-side price/shipping calculation shared with web (BUY-001, SCHEMA-11/16). **Acceptance:** order total matches the in-app estimate.

### MOB-002 — Khalti handoff has no in-app return path · P1 / M · Broken
- **Current state:** `cart.tsx:81-83` calls `Linking.openURL(res.data.paymentUrl)`, then :85 navigates to order detail; cart cleared at :77. Return URL is the web route `/api/payment/khalti/return` (`api/orders/route.ts:104-113`). No `Linking.addEventListener`/`useLinking`/resolver in `mobile/src` (searched), no `paymentStatus` polling.
- **Gap:** after successful payment the app still shows UNPAID/PENDING until manual reload.
- **Implementation:** app-link return scheme + deep-link listener + polling/lookup + clear cart only on PAID. **Dependencies:** BUY-005/006, API-011. **Acceptance:** payment success updates the in-app order without leaving a stale state.

### MOB-003 — Skin profile / onboarding is local-only and mislabeled · P1 / M · Mock/Partial
- **Current state:** `dashboard.tsx:42` `useState('Combination')`, text at :393-395 claims it "tailors formulation suggestions across the app", hardcoded "pH 5.5 Optimal" at :388-390; `index.tsx:262-264` welcome ruler also local. `auth-client.ts:39-40` declares `skinType`/`onboardingCompleted` but no screen reads/writes them; `api.ts` has no profile method.
- **Implementation:** shared onboarding quiz + `PATCH /api/skin-profile` + hydrate catalog filter from the saved profile. **Dependencies:** SCHEMA-02, BUY-007, AI-003. **Acceptance:** selection persists and changes recommendations after restart.

### MOB-004 — No return/refund flow on order detail · P1 / M · Missing
- **Current state:** `order/[id].tsx:98-99` models only `PENDING→…→DELIVERED/CANCELLED`; cancel button :256-268; `types.ts:99-119` `Order` lacks `refundStatus`/`returnRequestedAt`. Web equivalent exists (`order-detail-client.tsx:87,380-400`).
- **Implementation:** same action API as BUY-002 + UI states + updated types. **Dependencies:** API-002, SCHEMA-17. **Acceptance:** delivered orders offer request-return/refund with visible status.

### MOB-005 — No saved-address book · P2 / M · Missing
- **Current state:** `cart.tsx:31-33,259-268` has one free-text address + phone; no `/api/addresses` call (endpoints exist at `src/app/api/addresses/`); no account/profile screen to manage addresses (`dashboard.tsx` has none).
- **Implementation:** address list/create/edit screens + picker in checkout. **Dependencies:** BUY-012, SCHEMA-22. **Acceptance:** a saved default address pre-fills checkout.

### MOB-006 — Seller product editing/status absent · P2 / S · Missing
- **Current state:** `api.ts:127-132` defines `updateProduct` but no screen calls it; `dashboard.tsx:628-681` offers only add (:633-639) and delete (:671-677); no edit route in `(app)/_layout.tsx:21-26`.
- **Implementation:** edit screen + status toggle reusing `/api/products/[slug]`. **Dependencies:** SELL-001/012. **Acceptance:** mobile seller can rename/reprice/archive a product.

### MOB-007 — Seller image is a raw URL string · P2 / M · Partial
- **Current state:** `seller/new-product.tsx:38,179-186` collects `imageUrl`, posts `images:[imageUrl]` (:77-79); `expo-image-picker` used only in chat (`chat.tsx:20,91-128`); `/api/upload` exists but mobile never calls it.
- **Implementation:** use expo-image-picker + multipart upload + compression. **Dependencies:** SELL-003, API-016. **Acceptance:** camera/gallery images are uploaded and displayed without external hosting.

### MOB-008 — Network failures render as "no data"; no offline handling · P2 / S · Broken/Partial
- **Current state:** loaders catch with `console.error` only: `index.tsx:85-90`, `shops.tsx:40-45`, `product/[slug].tsx:51-55`, `shop/[slug].tsx:37-41`, `order/[id].tsx:39-43`, `dashboard.tsx:99-104`. `expo-network` is installed (`mobile/package.json:23`) but never imported (grep = 0).
- **Implementation:** error state + retry per screen; offline banner via NetInfo. **Acceptance:** offline users see an explicit offline message, not an empty catalog.

### MOB-009 — Cookie fallback sends an invalid Cookie header · P2 / S · Broken (low impact)
- **Current state:** `api.ts:30-37` primary `authClient.getCookie()` valid (confirmed in `@better-auth/expo/dist/client.js:287-289`); fallback `SecureStore.getItemAsync('lucent_cookie')` returns the raw JSON cookie map, not a formatted `name=value` header. Only triggers before a session exists.
- **Implementation:** delete the fallback or format cookies properly. **Acceptance:** no invalid header is ever sent.

### MOB-010 — Social sign-in navigation not tied to session result · P2 / S · Unverified
- **Current state:** `sign-in.tsx:40-55` and `sign-up.tsx:117-131` call `signIn.social()` then unconditionally `nav.replace('/(app)/home')`. Installed expo client awaits the session cookie before resolving (`@better-auth/expo/dist/client.js:312-339`), but on cancel it returns with no error and no explicit callback handler in `mobile/src`.
- **Implementation:** check `result.type`/session before navigating; deep-link callback. **Acceptance:** cancellation stays on the sign-in screen.

### MOB-011 — Chat photo permission asymmetry / payload size · P2 / S · Partial
- **Current state:** `chat.tsx:91-104` `pickFromLibrary` never calls `requestMediaLibraryPermissionsAsync()` (camera path does at :108-117); `base64:true, quality:0.7` (:97-99,121-123), up to 3 images (:46), raw base64 sent (:194); HEIC `mime_type` forced to `image/jpeg` (:83-85) without conversion; no byte cap.
- **Implementation:** request permissions, server-side byte/MIME validation (API-025), compression and progress UI. **Acceptance:** permission denial is handled gracefully; oversized images are rejected with a clear message.

### MOB-012 — No push notifications · P1 / M · Missing
- **Current state:** `expo-notifications` absent from `mobile/package.json:5-37`; no permission request, token registration or UI. Discovery docs explicitly defer it (`docs/mobile-app-discovery/EXECUTIVE_SUMMARY.md:51-56`).
- **Implementation:** push token registration endpoint + order-status notifications (API-020). **Acceptance:** a buyer receives a push on shipment/delivery/refund.

### MOB-013 — No account deletion or data export · P2 / M · Missing
- **Current state:** server enables `user.deleteUser` (`auth.ts:137-139`) with rate limit (:104); no screen calls `authClient.deleteUser`; only sign-out (`dashboard.tsx:116-128`).
- **Implementation:** settings screen with deletion confirmation and export job. **Dependencies:** SCHEMA-20, BUY-013. **Acceptance:** deletion/export works and respects order-history retention.

### MOB-014 — No biometric/app-lock · P2 / S · Missing
- **Current state:** no `expo-local-authentication` in `package.json`; no `LocalAuthentication` reference in source. **Implementation:** optional biometric unlock storing a flag. **Acceptance:** enabled users unlock with biometrics.

### MOB-015 — Store-readiness gaps · P2 / M · Partial
- **Current state:** `mobile/app.json:44-46` sets `usesCleartextTraffic:true`, Android builds limited to `arm64-v8a` (breaks x86 emulators); `app.json:30` ships `expo-dev-client` in production plugins; no privacy-policy URL in metadata (static text at `sign-up.tsx:172`); `eas.json:13-15` production `submit` empty. Two untracked APKs in working tree (repo hygiene only).
- **Implementation:** store config cleanup, policy URL, EAS submit IDs, CI artifact handling. **Acceptance:** a production build submits with valid metadata.

### MOB-016 — Splash startup artificially long · P3 / S · Mock
- **Current state:** root layout `:42-44` simulates loading with `setTimeout(250)`; splash `minDuration=5600` (`LucentSplash.tsx:34`, `:74`).
- **Implementation:** tie readiness to real bootstrap; reduce min duration. **Acceptance:** cold start reaches the welcome screen in <2s when already authenticated.

### MOB-017 — Admin/seller panels shipped on mobile despite plan · P2 / M · Scope/Partial
- **Current state:** `dashboard.tsx:36-38` picks tabs by `user.role`; `:313-374` role switcher; `:688-939` full admin hub (ban, role change, verify sellers, create categories); `:494-683` seller hub. Server guarded by `requireAdmin` (`api/admin/stats/route.ts:3-7`). Discovery doc recommends seller/admin out of scope for v1 (`EXECUTIVE_SUMMARY.md:52-54`).
- **Implementation:** decide scope; if kept, recheck every action after ADMIN-001/005 fixes. **Acceptance:** no client-side role switcher can escalate privileges.

### MOB-018 — No pagination; unbounded lists · P2 / M · Partial
- **Current state:** `index.tsx:321-336`, `shops.tsx:210-223` render all rows; `api.ts:86-101` sends no page/cursor; server returns all products (`api/products/route.ts:41-61`); no `onEndReached`.
- **Implementation:** API-017 + `onEndReached`. **Acceptance:** catalog loads in pages of 20.

### MOB-019 — Dead API surface / inconsistent navigation · P3 / S · Partial
- **Current state:** `api.ts:127-132` `updateProduct` and `:166-175` `getReviews` unused; `chat.tsx:427` pushes `/product/${slug}` while other screens use `/(app)/product/${slug}` (`index.tsx:133`) — runtime resolution Unverified.
- **Implementation:** use or delete; normalize navigation paths. **Acceptance:** all product links resolve on device.

---

## Searched-and-absent list
`wishlist|heart|bookmark|save for later`, return/refund UI/types (only "Return to Catalogue" text), `/api/addresses` usage, `/api/profile` usage, skin persistence/onboardingCompleted writes, `expo-notifications`/push/device token, `expo-local-authentication`/biometric, `deleteUser`/export, `Linking.addEventListener`/`useLinking`/`resolveLink`, `expo-network`/`NetInfo`/offline banner, `onEndReached`/pagination params, ImagePicker outside chat, `/api/upload` call, `updateProduct`/`getReviews` callers, `not-found.tsx`/`+error.tsx`/ErrorBoundary, Terms/Privacy navigation, EAS submit config. Cart persistence via SecureStore is a **strength** (`cart-context.tsx:28,35-57`), as is the auth cookie in SecureStore (`auth-client.ts:28-32`).
