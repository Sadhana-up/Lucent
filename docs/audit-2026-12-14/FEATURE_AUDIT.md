# Feature Audit

**Date:** 2026-12-14
**Method:** static inspection of routes, screens, API handlers and libraries; representative runtime checks. Status is evidence-based, not "a component exists".

Status legend: **WORKING** · **PARTIAL** · **BROKEN** · **MOCKED** · **MISSING** · **UNVERIFIED**

## Feature matrix

| Feature | Web | Mobile | Backend | Database | Status | Problem |
|---|---|---|---|---|---|---|
| Email/password sign-up & sign-in | WORKING | WORKING | WORKING | WORKING | WORKING | No email verification (`requireEmailVerification:false`) |
| Google OAuth | WORKING | WORKING | WORKING | WORKING | PARTIAL | iOS guideline 4.8 parity missing; account-linking risk |
| Password reset | WORKING | WORKING (OTP) | WORKING | WORKING | WORKING | — |
| Session persistence | WORKING | WORKING | WORKING | WORKING | WORKING | Secure cookies in prod; SecureStore on mobile |
| Onboarding / skin profile | PARTIAL | WORKING | WORKING | WORKING | PARTIAL | Web ignores save failure and always navigates (`onboarding-client.tsx:56-83`) |
| Onboarding gate | WORKING (`proxy.ts`) | WORKING (`(app)/_layout.tsx:32`) | n/a | n/a | WORKING | Web gate is middleware-level only |
| Product browse/search/filter | PARTIAL | WORKING | WORKING | WORKING | PARTIAL | Web listing hides API errors as "no results"; product pages client-only (no SEO metadata) |
| Product detail & reviews | PARTIAL | WORKING | WORKING | WORKING | PARTIAL | Review write is a find-then-create race |
| Wishlist | PARTIAL | WORKING | WORKING | WORKING | PARTIAL | Web collapses errors to "empty" |
| Server cart | PARTIAL | WORKING | WORKING | WORKING | PARTIAL | Web optimistic updates have no rollback; PATCH accepts NaN |
| Checkout (COD) | WORKING | WORKING | WORKING | WORKING | WORKING | Strongest flow: idempotent, server-priced, atomic stock |
| Order list / detail | PARTIAL | WORKING | WORKING | WORKING | PARTIAL | Web list hides errors; seller GET returns full order incl. customer email |
| Order cancel | WORKING | WORKING | WORKING | WORKING | WORKING | Stock released once, idempotent |
| Returns / refunds | WORKING | WORKING | WORKING | WORKING | PARTIAL | Single-seller seller can self-approve refund; multi-seller admin-only |
| COD cash collection | WORKING | WORKING | WORKING | WORKING | WORKING | Idempotent, parent `PAID` only when all collected |
| Seller product CRUD | WORKING | WORKING | WORKING | WORKING | PARTIAL | Image replacement outside transaction; unvalidated status/category |
| Seller order fulfilment | WORKING | WORKING | WORKING | WORKING | PARTIAL | Unverified seller profile still gets order PII |
| Seller verification | WORKING | WORKING | WORKING | WORKING | WORKING | Admin-only promotion |
| Admin users/sellers/orders/categories/audit | WORKING | MISSING | WORKING | WORKING | PARTIAL | Mobile registers `admin/index` in the stack but no admin screen file exists |
| Impersonation | WORKING | PARTIAL | WORKING | WORKING | PARTIAL | Banner present; all behaviour not exercised |
| Notifications inbox | WORKING | WORKING | WORKING | WORKING | WORKING | REST inbox + unread badge; no push |
| AI chat advisor | WORKING | WORKING | WORKING | WORKING | PARTIAL | No stop-generation; AI-content reporting missing; in-memory limiter/pending images not multi-worker safe |
| AI chat history | WORKING | WORKING | WORKING | WORKING | PARTIAL | Session ownership is enforced by ADK `(app,user,session)` key; error detail forwarded to client |
| Daily routine builder | WORKING | WORKING | WORKING | WORKING | WORKING | Real API, ownership checks |
| Image upload | WORKING | WORKING | WORKING | WORKING | WORKING | Validated, re-encoded, persistent volume |
| Account/profile/addresses | WORKING | WORKING | WORKING | WORKING | WORKING | User-scoped |
| Account deletion | WORKING | WORKING | WORKING | WORKING | PARTIAL | In-app only; no public web deletion page (Play requires it); AI cleanup no-ops when chat backend unset |
| Delivery location map / geocode | WORKING | WORKING | WORKING | WORKING | PARTIAL | Geocode rate limiter is in-memory and key trusts `x-forwarded-for` |
| Privacy policy / terms / legal pages | MISSING | MISSING | n/a | n/a | MISSING | Footer links are `#`; no route exists |
| Error boundaries / 404 pages | MISSING | PARTIAL (`+not-found`, ErrorBoundary) | n/a | n/a | PARTIAL | Web has no `error.tsx`/`not-found.tsx` |
| Push notifications | MISSING | MISSING | MISSING | n/a | MISSING | Not required for MVP; email + inbox only |
| Online payments | MISSING | MISSING | MISSING | Retained columns | MISSING (by design) | COD-only MVP; legacy Khalti columns retained |
| Analytics / crash reporting | MISSING | MISSING | MISSING | n/a | MISSING | No Sentry/analytics; server logs only |

## Vibe-coded failure patterns found

- `onPress={() => {}}` on the chat sheet backdrop (`mobile/src/app/(app)/(tabs)/chat.tsx:644`) — intentional press-swallow, not a bug.
- Silent failure paths: web onboarding, cart mutation, wishlist, orders list, dashboard (`console.error` only).
- Dead legal links presented as real navigation (`home-client.tsx`).
- A registered mobile route with no screen file (`admin/index` in `(app)/_layout.tsx:64`).
- Placeholder image path that does not exist (`/placeholder-product.png`, `shop/cart/page.tsx:184`).
- Metadata favicon pointing at a file that is not served (`layout.tsx:38`).

No TODO/FIXME/mock product arrays were found in the sampled production paths; the app is mostly wired to real APIs.
