# OPEN_QUESTIONS_AND_DECISIONS.md

## 1. Business Decisions

| # | Question | Why It Matters | Dependent Implementation Decisions |
|---|---|---|---|
| B1 | What is the primary target market for the mobile app? (Nepal-only vs. global) | Determines currency, payment provider, language, tax handling | Payment provider selection (Khalti is Nepal-only), currency formatting, SMS/phone validation |
| B2 | Will the mobile app include seller/admin dashboards? | Affects scope, navigation, feature set | Route structure, role-based screens, Phase 9+ scope |
| B3 | Will digital subscriptions or premium AI features be offered? | Determines if Apple IAP / Google Play Billing needed | Payment architecture, RevenueCat evaluation, entitlement system |
| B4 | What is the pricing model for physical products? (NPR only or multi-currency) | Affects checkout, payment provider | Khalti configuration, currency conversion, tax calculation |
| B5 | Is there a budget for third-party services (Sentry, RevenueCat, cloud storage)? | Affects tool selection | Error monitoring, subscription billing, image storage |
| B6 | What is the expected user scale (MAU)? | Affects infrastructure decisions | Rate limiting (in-memory vs Redis), database connections, caching |

## 2. Product Decisions

| # | Question | Why It Matters | Dependent Implementation Decisions |
|---|---|---|---|
| P1 | Which onboarding questions are required vs optional? | Affects onboarding completion rate and data quality | Onboarding flow design, validation rules, database nullability |
| P2 | Should the AI chatbot be available before onboarding completion? | Affects user experience and data completeness | Route guards, feature gating, default skin profile |
| P3 | Should product recommendations from chat be saved automatically? | Affects user retention and revisit behavior | Favorites feature, recommendation persistence |
| P4 | Should there be a "skin analysis" standalone flow separate from chat? | Affects navigation structure | Separate screen vs integrated in chat |
| P5 | What is the maximum number of images per analysis? | Affects upload UX, backend limits, cost | Image validation, AI cost, UI design |
| P6 | Should users be able to delete individual conversations? | Affects data control and privacy | Conversation API, UI for deletion |
| P7 | Should cart persist across app reinstalls? | Affects cart architecture | Server-persisted cart (yes) vs local-only |

## 3. Technical Decisions

| # | Question | Why It Matters | Dependent Implementation Decisions |
|---|---|---|---|
| T1 | Use Better Auth Expo integration vs custom bearer token middleware? | Affects auth complexity, security, maintenance | Auth implementation approach, session handling, OAuth flow |
| T2 | Move image storage from local FS to S3/R2/Cloudinary? | Affects production readiness, mobile compatibility | Upload API, image serving, CDN, signed URLs |
| T3 | Replace FastAPI InMemoryRunner with DB-backed session persistence? | Affects conversation reliability, multi-user support | Chat architecture, conversation API, data model |
| T4 | Use TanStack Query vs simple fetch + Zustand? | Affects caching, offline behavior, complexity | State management, data fetching patterns |
| T5 | Use NativeWind (Tailwind for RN) vs StyleSheet + design tokens? | Affects styling consistency, development speed | Styling approach, component library |
| T6 | Add pagination to product API now or later? | Affects performance with large catalogs | API design, mobile list components |
| T7 | Use Expo Go for development or development builds? | Affects development workflow, native module access | Development setup, CI/CD |
| T8 | Implement push notifications in v1 or post-launch? | Affects user engagement, complexity | Expo Notifications, device token backend, FCM/APNs setup |

## 4. Payment Decisions

| # | Question | Why It Matters | Dependent Implementation Decisions |
|---|---|---|---|
| Pay1 | Keep Khalti for physical products in v1? | Affects payment integration scope, geographic reach | Payment provider, checkout flow, currency |
| Pay2 | Implement Khalti webhook verification? | Affects payment reliability, order status accuracy | Webhook endpoint, idempotency, retry logic |
| Pay3 | Support Apple IAP / Google Play Billing for any digital products? | Affects store compliance, revenue split | Payment architecture, RevenueCat evaluation |
| Pay4 | Handle refunds through Khalti or custom? | Affects customer service, operational overhead | Refund API, Khalti refund integration |
| Pay5 | What is the minimum order amount for Khalti? | Affects checkout validation | Cart validation, error messages |

## 5. Legal/Privacy Decisions

| # | Question | Why It Matters | Dependent Implementation Decisions |
|---|---|---|---|
| L1 | Which privacy laws apply? (GDPR, CCPA, Nepal IT Act) | Affects consent, data rights, disclosures | Privacy policy, consent flows, data deletion |
| L2 | Are skin photographs classified as biometric/health data? | Affects consent requirements, retention, security | Image handling, retention policy, encryption |
| L3 | Does the AI provider (Google Gemini) allow training on user data? | Affects privacy disclosures, user trust | AI data handling review, opt-out options |
| L4 | Is a privacy manifest required for iOS? | Affects App Store submission | PrivacyInfo.xcprivacy, data type declarations |
| L5 | Is account deletion legally required in target markets? | Affects feature scope | Account deletion API, UI flow |
| L6 | Is a medical disclaimer required prominently? | Affects UI design, liability | Disclaimer placement, wording, AI responses |

## 6. Design Decisions

| # | Question | Why It Matters | Dependent Implementation Decisions |
|---|---|---|---|
| D1 | Preserve exact web colors/branding or adapt for mobile? | Affects brand consistency, development effort | Design token extraction, component styling |
| D2 | Use bottom tab bar or bottom sheet navigation? | Affects information architecture | Route structure, user flow |
| D3| Support dark mode? | Affects theming, component variants | Theme system, color tokens |
| D4| Use custom fonts or system fonts? | Affects bundle size, brand consistency | Font loading, typography scale |
| D5| Animation complexity (framer-motion equivalents in RN)? | Affects performance, development effort | Animation library (Reanimated, LayoutAnimation) |

## 7. Infrastructure Decisions

| # | Question | Why It Matters | Dependent Implementation Decisions |
|---|---|---|---|
| I1 | Use Redis for rate limiting instead of in-memory? | Affects multi-instance deployment, reliability | Rate limiter implementation, infrastructure |
| I2 | Use cloud storage (S3/R2) for images? | Affects mobile compatibility, scalability | Upload API, CDN, signed URLs |
| I3 | Use EAS Build or self-hosted CI/CD? | Affects release process, code signing | Build pipeline, store submission |
| I4 | Use Expo Updates for OTA patches? | Affects update frequency, store review avoidance | Update strategy, versioning |

---

## How to Resolve

Each question should be answered by the client or product team before the corresponding phase begins. Unresolved questions block:

- **P0 questions** (B1-B6, T1-T3, Pay1-Pay2, L1-L6, I1-I2): Block Phase 1-3
- **P1 questions** (P1-P7, T4-T8, Pay3-Pay5, D1-D5, I3-I4): Block Phase 4-8
- **P2 questions**: Block Phase 9-13

## Verification Methods

- Business decisions: Client meeting, product requirements document
- Technical decisions: Proof-of-concept spike, architecture review
- Payment decisions: Provider documentation review, sandbox testing
- Legal/privacy decisions: Legal counsel review, privacy policy draft
- Design decisions: Design review, stakeholder approval
- Infrastructure decisions: Infrastructure review, cost estimation
