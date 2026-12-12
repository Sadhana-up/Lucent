# MVP_VS_FULL_PRODUCT_SCOPE.md

## 1. MVP Scope — Four-Week Target

The four-week MVP is deliberately constrained. Based on the capacity analysis (227.5 hours of scheduled work vs ~112 net hours for one developer in 4 weeks), the MVP includes only features that can be realistically completed and tested.

### MVP Feature List

| Feature | Why in MVP | Existing Implementation | New Work Required | Acceptance Criteria |
|---|---|---|---|---|
| Expo app foundation | Required for all other work | None | New Expo project, Router, API client, design tokens | App builds on iOS/Android simulators; lint passes |
| Authentication | Core gate; existing backend is solid | Better Auth v1.6.22 (cookie-based) | Bearer token middleware, SecureStore, native UI | Register/login/logout/session restore work |
| Onboarding | Data collection for personalization | `skinType`, `onboardingCompleted` fields exist in schema | 7-step UI + API endpoint | Complete onboarding saves profile; returning users skip |
| Home dashboard | Main hub | Product API exists | New UI | Products display; recent chat accessible |
| AI chatbot | Core product experience | FastAPI SSE streaming works | Native UI + conversation state | Streamed responses; image attachments |
| Skin image capture | Core differentiator | Upload API exists (local FS) | Camera/gallery + compress + upload | Image uploaded; analysis returned |
| Product catalog | Commerce | GET `/api/products` works | New UI | Browse, search, filter products |
| Product detail | Commerce | GET `/api/products/[slug]` works | New UI | Full product info; add to cart |
| Shopping cart | Commerce prerequisite | localStorage only (web) | Server-persisted cart API + UI | Cart persists across sessions |
| Checkout (Khalti redirect) | Revenue | Khalti initiate works | Payment redirect + WebBrowser | Order created; payment initiated; confirmation |
| Order history | Post-purchase | GET `/api/orders` works | New UI | Past orders displayed |
| Profile / settings | Account management | Better Auth user model | New UI | View profile; logout |
| Account deletion | Store compliance requirement | Better Auth `deleteUser` enabled | UI + backend guard | Account deleted; SecureStore cleared |

### MVP Features Explicitly Deferred

| Feature | Reason for Deferral | Where It Goes |
|---|---|---|
| Conversation history list | Requires new backend conversation persistence API | Post-launch (v1.1) |
| Image cloud storage (S3/R2) | Local FS works for MVP but not production-scale | Post-launch or extended timeline |
| Server-side payment verification | Requires new backend verify endpoint | Post-launch or extended timeline |
| Push notifications | No infrastructure exists | Post-launch |
| Seller dashboard | Web-only; not needed for buyer MVP | Not in mobile scope |
| Admin dashboard | Web-only; not needed for buyer MVP | Not in mobile scope |
| Subscriptions / Apple IAP / Google Play Billing | No digital products exist | Post-launch |
| Favorites / saved products | Not core to MVP | Post-launch |
| Review creation | No creation API exists | Post-launch |
| Offline mode | No offline infrastructure | Post-launch |
| Advanced analytics | Not core to MVP | Post-launch |

---

## 2. Full Production Scope

The full production-ready product includes everything in the MVP plus:

| Feature | Description | Additional Backend Work | Additional Mobile Work | Est. Hours |
|---|---|---|---|---|
| Conversation persistence | DB-backed chat sessions; list/resume/delete conversations | Replace InMemoryRunner; conversation CRUD API | Conversation list UI; resume chat | 40 |
| Image cloud storage | Migrate upload to S3/R2/Cloudinary with signed URLs | Storage migration API | Signed URL upload flow | 20 |
| Server-side payment verification | Verify Khalti payments; webhook callback | Payment verify + return endpoints | Payment status polling | 24 |
| Push notifications | Expo Notifications; device token registration | Device token API; notification service | Permission handling; notification UI | 32 |
| Favorites / saved products | Save products for later | Favorites API | Favorites UI | 16 |
| Review creation | Rate and review products | Review creation API | Review UI | 16 |
| Subscription / premium AI | Digital subscriptions via Apple IAP / Google Play Billing | Entitlement API | Subscription UI; platform billing integration | 40 |
| Seller dashboard (mobile) | Manage products, orders | Existing seller API | Mobile seller UI | 40 |
| Offline mode | Cache data; queue mutations | Offline sync API | Offline UI indicators | 32 |
| Advanced analytics | User behavior tracking | Analytics events | Analytics integration | 16 |
| Multi-language support | i18n for non-English markets | None | i18n setup + translations | 24 |
| **Total Full Production** | | | | **316** |

---

## 3. Post-Launch Scope

Features that can safely wait until after launch:

| Feature | Rationale for Deferral |
|---|---|
| Push notifications | No infrastructure; requires APNs/FCM setup |
| Apple IAP / Google Play Billing | No digital products exist; physical products use Khalti |
| Subscriptions | No subscription model in codebase |
| Seller/admin mobile dashboards | Web-only features; mobile is buyer-focused |
| Conversation history list | Requires significant backend work; single active chat suffices for MVP |
| Image cloud storage | Local FS works for MVP; monitor storage usage |
| Favorites / saved products | Nice-to-have; not core to user journey |
| Review creation | No backend API; requires moderation |
| Offline mode | Adds complexity; network is generally available |
| Advanced analytics | Can be added via third-party SDK post-launch |
| Multi-language | Single market (Nepal) for MVP |

---

## 4. Scope Decision Rationale

### What Makes the Cut for MVP

Features are included if they meet ALL of:
1. Directly supports the core value proposition (AI skincare consultation + product purchase)
2. Has existing backend implementation that can be reused (reducing effort)
3. Is required for store compliance (account deletion) or basic functionality (auth, onboarding)

### What Stays Out

Features are deferred if they:
1. Require new backend infrastructure not yet built (push notifications, conversation persistence)
2. Are not core to the buyer experience (seller/admin dashboards)
3. Require third-party platform billing agreements (Apple IAP, Google Play Billing)
4. Are nice-to-have enhancements (favorites, reviews, advanced analytics)

---

## 5. Four-Week MVP Reality Check

**Scheduled work: 227.5 hours**
**One developer net capacity (160 × 70%): ~112 hours**
**Gap: ~115.5 hours (2x over capacity)**

### Options to Make Four Weeks Work

**Option A: Reduce MVP scope (Recommended for one developer)**
- Defer payment verification (use web checkout redirect in MVP)
- Defer image cloud storage (use local FS with production warning)
- Defer conversation persistence (single active chat only)
- Defer account deletion to post-launch (accept store rejection risk)
- Reduced scope: ~112 hours (fits one developer)

**Option B: Add second developer**
- Two developers: ~208 net hours (35% coordination overhead)
- Still short of 227.5 hours; would need to defer ~20 hours of work
- Timeline: 4 weeks feasible with scope trimming

**Option C: Extend timeline**
- One developer, 8-10 weeks: ~224-280 net hours
- Full scope achievable without cuts

### Recommended Path

**One developer, 4 weeks, reduced MVP:**
1. Weeks 1-2: Foundation, auth, onboarding, chat (core product)
2. Week 3: Product catalog, cart, basic checkout redirect
3. Week 4: QA, device testing, store builds
4. Deferred: Payment verification, cloud storage, conversation persistence, account deletion

**Post-launch (Weeks 5-8):**
- Payment verification backend
- Image cloud storage migration
- Conversation persistence
- Account deletion UI
- Push notifications
- Favorites
