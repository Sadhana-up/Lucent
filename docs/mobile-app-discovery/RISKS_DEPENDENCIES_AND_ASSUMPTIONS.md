# RISKS_DEPENDENCIES_AND_ASSUMPTIONS.md

## 1. Assumptions

| # | Assumption | Basis | Risk if Wrong |
|---|---|---|---|
| A1 | One full-time developer (40 hours/week) | Mission constraint | Timeline extends if fewer resources |
| A2 | 5 working days per week, 8 hours per day = 160 gross hours | Standard capacity | Actual capacity may be lower |
| A3 | 70% usable engineering capacity after meetings, code review, debugging, integration overhead | Industry standard | Net capacity ~112 hours; may be lower |
| A4 | Backend changes made by same developer (full-stack) | Single developer assumption | Backend work may block mobile work |
| A5 | Existing backend accessible at `CHAT_BACKEND_URL` and Next.js API at `BETTER_AUTH_URL` | Environment variables in docker-compose | Backend may not be reachable from mobile network |
| A6 | Khalti sandbox credentials available for payment testing | Required for payment verification | Cannot test payments end-to-end |
| A7 | Google Gemini API key available for AI chat testing | Required for chat | Cannot test AI responses |
| A8 | No Apple IAP / Google Play Billing in MVP | No digital subscriptions exist | If client wants digital products, scope expands |
| A9 | Seller and admin dashboards NOT in mobile MVP | Web-only features | If client requires them, scope expands significantly |
| A10 | Push notifications are POST-LAUNCH | No infrastructure exists | If client requires push, additional 32 hours |
| A11 | Existing web users can be reused on mobile | Same database, same auth | Account linking issues may arise |
| A12 | Expo SDK compatible with existing dependencies | Standard Expo RN | Native module conflicts possible |

---

## 2. Risk Register

| ID | Risk | Probability | Impact | Mitigation | Affected Week | Owner |
|----|------|-------------|--------|------------|---------------|-------|
| R1 | Better Auth cookie-only breaks on mobile | High | High | Add bearer token middleware Week 1 Day 3-4 | Week 1 | Developer |
| R2 | AI InMemoryRunner loses sessions on restart | High | High | MVP: single active chat, no persistence. Post-launch: DB-backed sessions | Week 2 | Developer |
| R3 | Image local FS not production-ready | High | Medium | MVP: use local FS with warning. Post-launch: S3/R2 migration | Week 3 | Developer |
| R4 | No payment verification endpoint | High | High | MVP: redirect to web checkout. Post-launch: server-side verify | Week 4 | Developer |
| R5 | FastAPI CORS `allow_origins=["*"]` | Medium | Medium | Restrict to known origins Week 1 Day 1 | Week 1 | Developer |
| R6 | Debug logging leaks PII in production | Medium | Medium | Disable in production Week 1 Day 1 | Week 1 | Developer |
| R7 | App Store rejection as "website wrapper" | Medium | High | Native camera, secure storage, offline cache | Week 4 | Developer |
| R8 | Khalti sandbox unavailable | Low | Medium | Test with mock; verify with production credentials post-launch | Week 4 | Developer |
| R9 | Scope exceeds capacity | High | High | Explicit MVP scope; defer non-critical features | All weeks | Product Lead |
| R10 | OAuth deep link configuration issues | Medium | Medium | Configure early; test on device simulators | Week 1 | Developer |
| R11 | Image upload file size limits | Medium | Medium | Add 10MB validation Week 1 | Week 3 | Developer |
| R12 | SSE streaming unstable on mobile networks | Medium | Medium | Implement retry; queue messages offline | Week 2 | Developer |
| R13 | Store review delays (Apple/Google) | Medium | Medium | Submit early; use TestFlight/closed testing | Week 4 | Developer |
| R14 | Third-party API rate limits (Gemini, Khalti) | Low | Medium | Implement retry with backoff; respect headers | Week 2-4 | Developer |
| R15 | Dependency conflicts (expo packages) | Medium | Medium | Test on real devices early; lock versions | Week 1-2 | Developer |

---

## 3. Dependencies

### Internal Dependencies (within project)

```
W1D1 (Architecture) → W1D2 (Expo foundation) → W1D3 (API client) → W1D4 (Auth) → W1D5 (Auth UI)
                                                    ↓
                                              W2D1 (Onboarding API) → W2D2 (Onboarding UI)
                                                    ↓
                                              W2D3 (Chat UI) → W2D4 (Chat API) → W2D5 (Home/Nav)
                                                    ↓
                                              W3D1 (Camera/Image) → W3D2 (Skin Analysis)
                                                    ↓
                                              W3D3 (Product Catalog) → W3D4 (Cart/Checkout)
                                                    ↓
                                              W3D5 (Orders/Profile)
                                                    ↓
                                              W4D1 (Payment Verify) → W4D2 (Account Deletion)
                                                    ↓
                                              W4D3 (Security/Perf) → W4D4 (Device Testing)
                                                    ↓
                                              W4D5 (Store Builds/Release)
```

### External Dependencies

| Dependency | Purpose | Status | Risk if Unavailable |
|---|---|---|---|
| PostgreSQL database | User, session, product, order data | Existing | Cannot run app |
| Next.js API (port 3000) | Auth, products, orders, upload | Existing | Mobile cannot authenticate or fetch data |
| FastAPI chat backend (port 8000) | AI chat streaming | Existing | Chatbot does not work |
| Google Gemini API | AI model for skin analysis | External (API key required) | Chat responses fail |
| Khalti payment gateway | Physical product payments | External (sandbox/prod) | Checkout cannot be tested/completed |
| Apple Developer Program | iOS app distribution | External (paid) | Cannot submit to App Store |
| Google Play Console | Android app distribution | External (paid) | Cannot submit to Google Play |
| Expo / EAS Build | App building and distribution | External | Cannot build production binaries |
| `expo-secure-store` | Token storage | npm package | Cannot persist sessions |
| `expo-image-picker` / `expo-camera` | Image capture | npm packages | Cannot capture skin photos |

### Dependency Graph (Mermaid)

```mermaid
graph TD
    A[W1D1 Architecture] --> B[W1D2 Expo Foundation]
    B --> C[W1D3 API Client]
    C --> D[W1D4 Auth Backend + SecureStore]
    D --> E[W1D5 Auth UI + Navigation]
    E --> F[W2D1 Onboarding API]
    F --> G[W2D2 Onboarding UI]
    G --> H[W2D3 Chat UI]
    H --> I[W2D4 Chat API]
    I --> J[W2D5 Home Dashboard + Tabs]
    J --> K[W3D1 Camera + Image]
    K --> L[W3D2 Skin Analysis]
    L --> M[W3D3 Product Catalog]
    M --> N[W3D4 Cart + Checkout]
    N --> O[W3D5 Orders + Profile]
    O --> P[W4D1 Payment Verification]
    P --> Q[W4D2 Account Deletion]
    Q --> R[W4D3 Security + Performance]
    R --> S[W4D4 Device Testing]
    S --> T[W4D5 Store Builds + Release]

    style A fill:#e1f5e1
    style T fill:#e1f5e1
    style R1 fill:#ffcccc
    style R4 fill:#ffcccc
    style R9 fill:#ffcccc
```

---

## 4. Critical Path

The critical path (tasks that must complete sequentially and cannot be parallelized without adding resources):

```
W1D1 (Architecture, 12h)
→ W1D2 (Expo Foundation, 13h)
→ W1D3 (API Client, 13h)
→ W1D4 (Auth Integration, 21h)
→ W1D5 (Auth UI, 15.5h)
→ W2D1 (Onboarding API, 11.5h)
→ W2D2 (Onboarding UI, 11.5h)
→ W2D3 (Chat UI, 14.5h)
→ W2D4 (Chat API, 14.5h)
→ W2D5 (Home + Nav, 10h)
→ W3D1 (Camera/Image, 9.5h)
→ W3D2 (Skin Analysis, 10h)
→ W3D3 (Product Catalog, 11.5h)
→ W3D4 (Cart + Checkout, 13h)
→ W3D5 (Orders + Profile, 8h)
→ W4D1 (Payment Verify, 11h)
→ W4D2 (Account Deletion, 5h)
→ W4D3 (Security/Perf, 7.5h)
→ W4D4 (Device Testing, 9.5h)
→ W4D5 (Store Builds, 6h)

Total critical path: 227.5 hours
```

### Parallelizable Work

The following tasks can run in parallel with the critical path:

| Parallel Task | Can Run Alongside | Hours |
|---|---|---|
| Design system setup (W1D2-T7) | W1D2-T1 to W1D2-T6 | 2h |
| Linting/formatting (W1D2-T8) | W1D2-T1 to W1D2-T9 | 1h |
| EAS Build config (W1D2-T9) | W1D2-T1 to W1D2-T8 | 1.5h |
| Retry/timeout logic (W1D3-T3) | W1D3-T1 to W1D3-T6 | 1.5h |
| TanStack Query (W1D3-T5) | W1D3-T1 to W1D3-T6 | 1.5h |
| Google OAuth (W1D4-T9) | W1D4-T1 to W1D4-T10 | 1.5h |
| Loading states (W1D5-T5) | W1D5-T1 to W1D5-T8 | 1h |
| Error handling (W1D5-T6) | W1D5-T1 to W1D5-T8 | 1h |
| Image compression (W3D1-T5) | W3D1-T1 to W3D1-T7 | 1h |
| Search debouncing (W3D3-T4) | W3D3-T1 to W3D3-T7 | 1h |
| Cart persistence (W3D4-T4) | W3D4-T1 to W3D4-T7 | 1h |
| CORS restriction (W4D3-T1) | W4D3-T1 to W4D3-T6 | 0.5h |
| Debug log fix (W4D3-T2) | W4D3-T1 to W4D3-T6 | 0.5h |
| File size validation (W4D3-T3) | W4D3-T1 to W4D3-T6 | 0.5h |

### Critical Path Bottlenecks

1. **Authentication (Week 1 Day 4)**: All subsequent work depends on authenticated API calls. Any delay here blocks everything.
2. **Chat API integration (Week 2 Day 4)**: Core product feature; all chat UI depends on it.
3. **Server-persisted cart (Week 3 Day 1)**: Checkout depends on cart API.
4. **Payment verification (Week 4 Day 1)**: Cannot be tested without Khalti sandbox credentials.

---

## 5. Unresolved Decisions Requiring Client Input

| # | Decision | Why It Matters | Dependent Work | Deadline |
|---|----------|----------------|----------------|----------|
| D1 | Target market (Nepal-only vs global) | Determines currency, payment provider, language | Payment architecture, localization | Week 1 Day 1 |
| D2 | Include seller/admin dashboards in mobile? | Affects scope, navigation, feature set | Route structure, role-based screens | Week 1 Day 2 |
| D3 | Digital subscriptions / premium AI? | Determines if Apple IAP / Google Play Billing needed | Payment architecture, RevenueCat eval | Week 1 Day 2 |
| D4 | Push notifications in MVP? | Affects Week 4 scope | Expo Notifications setup | Week 1 Day 2 |
| D5 | Image cloud storage provider (S3/R2/Cloudinary)? | Affects upload API migration | Week 3 Day 1 image work | Week 1 Day 3 |
| D6 | Khalti production credentials available? | Affects payment testing | Week 4 Day 1 payment verification | Week 4 Day 1 |
| D7 | Account deletion required for MVP launch? | Store compliance requirement | Week 4 Day 2 account deletion | Week 3 Day 5 |

---

## 6. Constraint Summary

| Constraint | Value | Implication |
|---|---|---|
| Timeline | 4 weeks (20 working days) | Insufficient for full 374-hour scope |
| Developer count | 1 (assumed) | ~112 net hours available |
| Budget | Not specified | May limit third-party services (Sentry, RevenueCat) |
| Target platforms | iOS + Android | Requires two code-signing setups |
| Backend | Existing Next.js + FastAPI | Must not break web functionality |
| Authentication | Better Auth v1.6.22 | Cookie-only; needs bearer token for mobile |
| Payments | Khalti (Nepal only) | Geographic limitation for MVP |
