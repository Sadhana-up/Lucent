# 05 — Web app: admin dashboard

### ADMIN-001 — Any anonymous user can self-assign `admin` at sign-up · P0 / S · Broken
- **Current state:** signup sends `initialRole` from the customer/seller toggle (`src/app/(auth)/sign-up/page.tsx:40-53`) but Better Auth's `/sign-up/email` body schema allows arbitrary extra keys (`node_modules/better-auth/dist/api/routes/sign-up.mjs:13-22`), `initialRole` is an input additionalField (`src/lib/auth.ts:146-150`; `node_modules/better-auth/dist/db/schema.mjs:110-114`), and the create hook copies any non-`"user"` value into `role` (`auth.ts:188-193`). A direct POST with `initialRole:"admin"` produces a working admin. No allowlist/invite/approval.
- **Gap:** the entire admin surface is self-service; verification and moderation cannot be trusted. Verified statically against installed Better Auth source; runtime not executed (Unverified at runtime, high confidence).
- **Implementation:** remove `initialRole` from the signup input path (`input:false` or drop the field), whitelist values in the hook, create sellers only via an approved application, use Better Auth `setRole` for promotion. **Dependencies:** SCHEMA-01, API-005, SELL-007. **Acceptance:** a signup with `initialRole:"admin"` yields role `customer`; only an authenticated admin can promote.

### ADMIN-002 — Seller verification is a boolean toggle, not a workflow · P1 / L · Missing
- **Current state:** `SellerProfile.isVerified Boolean` only (`schema.prisma:111`); admin flips it with one PATCH (`api/admin/sellers/route.ts:29-53`; `admin/page.tsx:172-189,467-538`). No draft/submitted/in review/needs info/rejected/suspended states, documents/certifications, resubmission, rejection reasons, expiry, reviewer attribution or history. Seller profile creation saves only store fields (`api/seller/profile/route.ts:32-101`). Badge appears publicly immediately.
- **Implementation:** `SellerVerification` + `SellerDocument` models, seller application form, admin review queue, publication gate. **Dependencies:** SCHEMA-05, DATA-029. **Acceptance:** each state transition has an actor, timestamp and optional reason; unverified sellers cannot publish.

### ADMIN-003 — Ban/unban bypasses Better Auth admin plugin · P1 / M · Broken
- **Current state:** UI sends `banned:!banned` with hardcoded `"Suspended by Administrator"` (`admin/page.tsx:211-231`); API writes `banned`/`banReason` directly (`api/admin/users/route.ts:57-88`). Plugin `banUser` also deletes user sessions and checks self-ban (`node_modules/better-auth/dist/plugins/admin/routes.mjs:518,523`); plugin `unbanUser` clears reason+expiry (:464-472). `banExpires` never set. Existing 7-day sessions (`auth.ts:83-88`) are Unverified at runtime but appear likely to persist after a raw ban.
- **Implementation:** wire plugin endpoints; add ban-expiry and reason inputs; show ban state in user detail. **Dependencies:** SCHEMA-03, API-005, ADMIN-006. **Acceptance:** ban revokes sessions immediately; unban clears all ban fields.

### ADMIN-004 — `POST /api/categories` has no auth; GET mutates DB · P1 / S · Broken
- **Current state:** `api/categories/route.ts:39-73` no session/admin check; GET auto-seeds 6 defaults (:13-36); no edit/delete endpoints (full inventory in `02-api.md`).
- **Implementation:** `requireAdmin` + shared fixture + CRUD. **Dependencies:** API-003, SEED-006. **Acceptance:** anonymous POST = 401; taxonomy is editable only by admin.

### ADMIN-005 — Role management unsafe and lossy · P1 / M · Partial/Broken
- **Current state:** UI toggles only `admin ↔ customer` (`admin/page.tsx:612-618`): promoting a seller destroys their seller role; self-demotion possible. PATCH accepts any role string (`api/admin/users/route.ts:63-72`); plugin `setRole` unused; plugin has no `roles` config (`auth.ts:248-253`), so only default `admin`/`user` exist; `enum Role` dead code. No last-admin protection/audit.
- **Implementation:** canonical roles, allowlist, multi-role or separate `isSeller` flag, last-admin guard, audit log. **Dependencies:** SCHEMA-01, ADMIN-001. **Acceptance:** promoting a seller to admin preserves store ownership; last admin cannot be demoted.

### ADMIN-006 — All Better Auth admin capabilities exist as endpoints but have no UI/wrapper · P1 / M · Missing
- **Current state:** plugin mounted via `api/auth/[...all]/route.ts:1-4` exposes ban/unban, list-users, get-user, create/update/remove-user, set-user-password, list-user-sessions, revoke session(s), impersonate/stop-impersonating, has-permission (`node_modules/better-auth/dist/plugins/admin/routes.mjs:43,80,130,228,319,398,444,497,548,619,658,701,744,793,858`). `authClient` loads `adminClient()` (`src/lib/auth-client.ts:1-6`) but zero call sites exist. `Session.impersonatedBy` in schema (:60) never shown/revoked.
- **Implementation:** admin API wrapper + UI actions (user detail, session list/revoke, impersonate banner, forced password reset). **Dependencies:** SCHEMA-03, API-005/024. **Acceptance:** every listed capability is reachable and auditable from the dashboard.

### ADMIN-007 — Analytics are scalars with misleading labels · P2 / M · Partial
- **Current state:** 8 metric cards + two 8-row lists (`api/admin/stats/route.ts:28-104`; `admin/page.tsx:258-269,348-460`). Revenue includes cancelled/unpaid orders (:36-40,98); `revenueExcludingCancelled` returned but unused by UI. "REALTIME" chip (:388) is hardcoded; data fetched once (:113-130). No time series, signups/GMV/conversion trend, top sellers/products, cohorts/retention, export or date filter.
- **Implementation:** analytics endpoints with date ranges + charts; use the correct revenue field; remove REALTIME label or add polling. **Dependencies:** SCHEMA-16, XCUT-025. **Acceptance:** GMV excludes cancelled/unpaid orders and matches order financials.

### ADMIN-008 — One failed stats request removes all tabs · P2 / S · Broken
- **Current state:** `admin/page.tsx:113-130,326-340,340-721` renders the whole page behind a successful stats fetch; failure shows only "Admin privileges required or request failed". Seller/user fetches swallow errors (:136-158); mutation failures (`res.ok===false`, e.g. 403) show no notification (:173-231); success banner is the only feedback (:108-111,318-324).
- **Implementation:** independent panel error states + toast/notification on mutation failure. **Acceptance:** a failed stats call does not hide user/seller management.

### ADMIN-009 — User directory lacks detail/filter/pagination/activity · P2 / S · Partial
- **Current state:** rows not clickable (`admin/page.tsx:583-631`); API supports `?role=` (`api/admin/users/route.ts:11-17`) but UI never sends it; `findMany` returns all users; no banned-only filter; `banReason` selected (:33) but unused; no verification status in table; activity limited to `_count.orders` (:43-45; reviews count fetched but not rendered).
- **Implementation:** detail route, filters, server pagination, activity view (orders, spend, reviews, products, verification state). **Dependencies:** ADMIN-006. **Acceptance:** admin can open a user and see all related activity and sessions.

### ADMIN-010 — Seeded admin cannot log in out of the box · P2 / S · Partial/Unverified
- **Current state:** `prisma/seed.ts:87-99` creates `admin@lucent.dev` with role admin but no credential Account/password; it suggests Forgot Password (:116-117), but `sendEmail()` no-ops without `RESEND_API_KEY` (`src/lib/email.ts:29-32`; `.env.example:34` empty). `npm run db:set-password <email> <pw> [--make-admin]` creates the account (`scripts/set-admin-password.ts:33-58`, bypassing hooks with `--make-admin` at :56-58).
- **Implementation:** seeder creates credential accounts with a documented dev password via `hashPassword()` (SEED-001). **Acceptance:** a fresh `seed` + sign-in works without email delivery.

### ADMIN-011 — No moderation, disputes, payouts, taxonomy, banners, announcements, audit log or AI usage · P1 / L · Missing
- **Current state:** `src/app/admin/**` contains only `layout.tsx` and `page.tsx`; `src/app/api/admin/**` only stats/users/sellers. Products default `ACTIVE` (`schema.prisma:149`), Review has only `isVerified` (:255) and no Report model, refunds are seller-only (`api/seller/orders/route.ts:176-246`), no payout/commission models, no category PUT/DELETE, no review DELETE/PATCH, no admin refund endpoint. Chat prompts are logged to console only (`api/chat/route.ts:57-61`) — no privacy-conscious aggregated AI usage view.
- **Implementation:** add the endpoints in root §7 and respective models/UI; aggregated AI metrics (messages/users/analysis counts only, no raw prompts). **Acceptance:** every moderation action has a queue, a decision and an audit entry.

### ADMIN-012 — No 403 UX · P3 / S · Partial
- **Current state:** signed-in non-admin requesting `/admin` is redirected to `/sign-in?callbackUrl=/admin` (`admin/layout.tsx:15-19`), then middleware sends them to `/` (`middleware.ts:31-37`); callbackUrl is not honoured in that case.
- **Implementation:** dedicated forbidden page with "request access" info. **Acceptance:** non-admins see a clear 403 rather than a redirect loop.

---

## Searched-and-absent list
`src/app/admin/**` = layout + page only; `src/app/api/admin/**` = stats/users/sellers only. No `admin/users/[id]`, `sellers/[id]`, `orders`, `reviews`, `moderation`, `settings`, `audit`, `analytics` routes. Terms with zero implementation: `verification status/workflow`, `submitted`, `in review`, `needs info`, `rejected`, `suspended`, `rejectionReason`, `resubmit`, `document`, `certif`, `license`, `gst`, `registration`, `application`; `authClient.admin.`, `auth.api.banUser`, `unbanUser`, `listSessions`, `revokeSessions`, `revokeUserSession`, `impersonateUser`, `stopImpersonating`, `setUserPassword`, `createUser`, `setRole`, `hasPermission` (only plugin config/import); `rolePermissions`, `affiliation`, `roles:` config (only `adminRoles:["admin"]`); `report`, `flag`, `moderation`, `dispute`, `payout`, `commission`, `audit log`, `banner` (platform), `promotion`, `announcement`, `ai usage`, `tokenUsage`, `GMV`, `conversion`, `top sellers`. No fake data arrays — metrics/lists are real Prisma queries; hardcoded items are UI copy only.
