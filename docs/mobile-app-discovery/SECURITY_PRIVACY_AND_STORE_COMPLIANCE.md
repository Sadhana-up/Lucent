# SECURITY_PRIVACY_AND_STORE_COMPLIANCE.md

## 1. Security Audit

### 1.1 API Authentication & Authorization

| Control | Current State | Mobile Requirement | Gap |
|---|---|---|---|
| Session auth | Cookie-based (`nextCookies` plugin) | Bearer token | [BLOCKER] Must add header-based auth |
| Session storage | Database (PostgreSQL) | Same | [REUSE] |
| Session expiry | 7 days | Same | [REUSE] |
| Token refresh | `updateAge: 24h` | Re-auth after expiry | [REUSE] |
| Route protection | Next.js middleware (cookie) | Middleware + Bearer check | [P1] Add bearer support |
| Role-based access | `getUserRole`, `requireAdmin` | Same logic, header-based | [P1] |

### 1.2 Token Storage

| Platform | Current | Recommended |
|---|---|---|
| Web | `better-auth.session_token` cookie (HttpOnly, Secure in prod) | N/A (web unchanged) |
| Mobile | N/A | `expo-secure-store` (iOS Keychain / Android EncryptedSharedPreferences) |

### 1.3 TLS & Network

| Control | Current State | Requirement |
|---|---|---|
| TLS termination | Nginx (TLS 1.2/1.3) on `lucentnepal.com` | Mobile must use HTTPS only |
| Certificate | Let's Encrypt (via /etc/letsencrypt) | Same certificate for API domain |
| Certificate pinning | Not implemented | Not required for v1 (standard TLS sufficient) |
| CORS | `allow_origins=["*"]` on FastAPI | [P1] Restrict to known origins |

### 1.4 Input Validation

| Area | Current State | Gap |
|---|---|---|
| Auth | Better Auth built-in (min 8 char password, email format) | [REUSE] |
| Checkout | Nepali phone validation, address required | [REUSE] but needs server-persisted cart validation |
| Chat | Message required, max 3 images | [REUSE] |
| Upload | File type check (image/), no size limit | [P1] Add max file size (10MB) |
| Product creation | Basic field validation | [NOT REQUIRED] for mobile buyer |

### 1.5 Dependency Vulnerabilities

Not scanned — no `npm audit` or `snyk` configuration found. [P2] Run `npm audit` and `uv pip audit` before release.

### 1.6 Sensitive Logging

- `server/main.py` logs session_id, message (truncated to 80 chars), image count — **no PII logged** [VERIFIED]
- `adk_debug.log` contains full LLM request/response including user messages — **PII exposure risk** [P1] Disable debug logging in production
- Next.js console.log in API routes — minimal [OK]

### 1.7 Image Upload Authorization

| Control | Current State | Gap |
|---|---|---|
| Auth required | Yes (session check) | [REUSE] but needs bearer support |
| File type validation | Yes (`image/`) | [REUSE] |
| File size validation | No | [P1] Add 10MB limit |
| Image content validation | No | [P2] Virus scan / malware check |
| Storage | Local filesystem | [BLOCKER] Move to cloud storage |
| Access control | Public URL (`/uploads/[filename]`) | [P1] Signed URLs or private bucket |

### 1.8 Deep-Link Security

| Risk | Mitigation |
|---|---|
| Deep link spoofing | Verify token with server after OAuth callback |
| Payment callback tampering | Server-side verification with Khalti lookup (never trust client) |
| URL parameter injection | Validate all query params |

### 1.9 AI Prompt Injection

| Risk | Current State | Mitigation |
|---|---|---|
| User input injection | System instruction sets guardrails | [REUSE] system instruction (`server/system_instruction.py`) |
| Image-based injection | No image sanitization | [P2] Basic image validation |
| Tool abuse | `search_products` is read-only | [REUSE] read-only tool |

### 1.10 Third-Party Service Exposure

| Service | Data Shared | Risk |
|---|---|---|
| Google Gemini | User messages, images | [P1] Review Gemini data handling policy |
| Resend | Email addresses | Low (transactional only) |
| Khalti | Order amount, customer info | Medium (PCI scope — Khalti handles card data) |
| Pexels (seed only) | None at runtime | N/A |

## 2. Sensitive Skincare Information

### 2.1 Data Classification

| Data Type | Sensitive? | Legal Category | Retention |
|---|---|---|---|
| Email, name, password | Yes | Personal data (GDPR/privacy laws) | Until account deletion |
| Skin photographs | **Yes** | Biometric/health-related (potential) | Until user deletion |
| Skin type, concerns | **Yes** | Health-related (potential) | Until account deletion |
| Current products used | Yes | Personal preference | Until account deletion |
| Shipping address, phone | Yes | Personal data | Until order fulfillment complete |
| Payment data | **Yes** | Financial data | Not stored (Kalti handles) |

### 2.2 Privacy Obligations

The client targets Nepal (`.com.np` domain, NPR currency, Nepali phone validation) but may have global users. Applicable frameworks:

| Framework | Applicability | Requirement |
|---|---|---|
| GDPR (EU) | If EU users | Consent, right to erasure, data minimization, DPA with AI provider |
| CCPA/CPCA (California) | If CA users | Right to know, delete, opt-out |
| Nepal IT Act 2006 | Primary market | Data protection, breach notification |
| HIPAA | Not applicable (not a covered entity) | N/A — but skincare photos may be health-related |

### 2.3 Recommendations

| Control | Implementation | Priority |
|---|---|---|
| Consent before image upload | Explicit consent screen in onboarding | P0 |
| Data minimization | Only collect fields needed for recommendations | P0 |
| Image deletion | API to delete user's uploaded images | P1 |
| Account deletion | Better Auth `deleteUser` + UI flow | P1 |
| Encryption at rest | PostgreSQL encryption (cloud provider) | P1 |
| Encryption in transit | TLS 1.2+ (already via Nginx) | REUSE |
| AI provider data review | Review Gemini terms for training data usage | P1 |
| Privacy policy | Update for mobile app data practices | P0 |
| Privacy manifest (iOS) | Required by Apple for data collection | P0 |
| Data Safety section (Google Play) | Required by Google | P0 |

## 3. Apple App Store Compliance

| Requirement | Status | Action |
|---|---|---|
| Minimum functionality | App must offer more than a website | [P0] Native features: camera, push notifications, secure storage |
| Privacy manifest | Required for iOS 17+ | [P0] Create `PrivacyInfo.xcprivacy` |
| Required-reason API declarations | Camera, photo library, user defaults | [P0] Declare in app store connect |
| Sign in with Apple | Required if offering third-party social login | [P1] If Google OAuth offered, must offer Apple Sign-In |
| Account deletion | Required (App Store Review Guideline 5.1.1) | [P0] Implement account deletion flow |
| In-app purchase | Required for digital content/subscriptions | N/A (physical products only in v1) |
| Camera permission | NSCameraUsageDescription | [P0] Add to Info.plist |
| Photo library | NSPhotoLibraryUsageDescription | [P0] Add to Info.plist |
| App tracking (ATT) | If using IDFA/ads | N/A (no ads in v1) |
| Privacy label | Data collection disclosure | [P0] Complete in App Store Connect |
| Reviewer access | Test account for review | [P0] Provide demo credentials |
| Screenshots | iPhone + iPad sizes | [P0] Create app store assets |

### 3.1 Apple-Specific Risks

| Risk | Mitigation |
|---|---|
| App rejected as "just a website" | Native camera, secure storage, push notifications, offline cache |
| No Sign in with Apple (if Google offered) | Add Apple Sign-In via Better Auth `apple` provider |
| No account deletion | Implement `DELETE /api/auth/delete-user` UI flow |
| Privacy manifest missing | Create before submission |

## 4. Google Play Compliance

| Requirement | Status | Action |
|---|---|---|
| Target API level | Android 14 (API 34) | [P0] Configure in `build.gradle` |
| Data Safety section | Required | [P0] Complete in Play Console |
| Account deletion | Required | [P0] Implement account deletion flow |
| Play Billing | Required for digital content/subscriptions | N/A (physical products only) |
| Permissions | Runtime permissions for camera, photos | [P0] Request at runtime |
| Privacy policy | Required | [P0] Link in Play Console |
| App access | Accessibility not required | N/A |
| Testing | Internal/closed testing track | [P0] Set up closed testing |

## 5. Required Remediation

| # | Item | Priority | File(s) |
|---|------|----------|---------|
| 1 | Add Bearer token auth for mobile | P0 | `src/middleware.ts`, `src/lib/session.ts` |
| 2 | Restrict CORS on FastAPI | P1 | `server/main.py:242` |
| 3 | Disable debug logging in production | P1 | `server/main.py:90-97` |
| 4 | Add file size validation on upload | P1 | `src/app/api/upload/route.ts` |
| 5 | Move image storage to cloud (S3/R2) | P1 | `src/app/api/upload/route.ts` |
| 6 | Implement account deletion UI flow | P1 | Mobile settings + Better Auth deleteUser |
| 7 | Add payment verification endpoint | P0 | `src/app/api/v1/mobile/payment/verify/route.ts` |
| 8 | Privacy manifest (iOS) | P0 | `ios/Lucent/PrivacyInfo.xcprivacy` |
| 9 | Data Safety section (Google Play) | P0 | Play Console |
| 10 | Account deletion endpoint verification | P0 | Better Auth `deleteUser` plugin |

## 6. Release Blockers

| Blocker | Reason |
|---|---|
| No mobile-compatible authentication | Better Auth cookie-only cannot be used by Expo |
| No payment verification | Orders created but payment status never confirmed server-side |
| No account deletion flow | App Store/Google Play requirement |
| Image storage on local filesystem | Won't work in production/mobile |
| FastAPI CORS wide open | Security risk |
| Debug logging contains PII | Privacy risk in production |
