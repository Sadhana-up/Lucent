# App Store Compliance

**Research date:** 2026-12-14 (policies checked against official sources at that date)
**Scope:** Google Play (Android) and Apple App Store (iOS) for `com.lucentnepal.app`.
**Caveat:** Play Console / App Store Connect were not accessible in this environment, so account-level status is UNVERIFIED. Policy requirements below come from official documentation researched today.

---

## Google Play

Official sources:
- Target API level: https://developer.android.com/google/play/requirements/target-sdk and https://support.google.com/googleplay/android-developer/answer/11926878
- New personal account testing: https://support.google.com/googleplay/android-developer/answer/14151465
- Account deletion: https://support.google.com/googleplay/android-developer/answer/13327111
- Data safety: https://support.google.com/googleplay/android-developer/answer/10787469
- AI-generated content: https://support.google.com/googleplay/android-developer/answer/13985936
- Sensitive permissions: https://support.google.com/googleplay/android-developer/answer/15976041

| # | Requirement | Policy ref | Status | Missing work | Rejection risk | Evidence | Fix |
|---|---|---|---|---|---|---|---|
| GP-1 | Target Android 16 / API 36 for new apps & updates (since 2026-08-31) | target-sdk | UNVERIFIED | Confirm `targetSdkVersion` after `expo prebuild` | Blocks submission if below 36 | `mobile/app.json` has no explicit target; Expo SDK 58 default not verified | Run prebuild and check `android/app/build.gradle`; set via `expo-build-properties` if needed |
| GP-2 | New personal account: closed test with **12 testers opted in ≥14 continuous days** before production access | 14151465 | UNVERIFIED | Recruit 12 testers, run closed track 14+ days, apply for production | Blocks production access entirely | No Play Console access here | Plan the testing window in the runbook |
| GP-3 | Privacy policy URL in Play Console and accessible in app | User Data policy | **FAIL** | Write and host policy; link in app | Blocks submission | No privacy page exists (`src` search) | Add `/privacy` + in-app link |
| GP-4 | Account deletion: in-app path **and** public web link resource | 13327111 | **PARTIAL** | In-app deletion exists (`DELETE /api/account`, mobile `/delete-account`); public web page missing | Blocks submission | `src/lib/account-deletion.ts`, `mobile/src/app/(app)/delete-account.tsx`; no public page | Add `/account-deletion` web page |
| GP-5 | Data safety form complete and accurate (location, photos, personal info, app activity, chat messages, files) | 10787469 | **MISSING** | Complete in Play Console | Blocks submission | App collects location, photos, chat, email, orders | Fill from the data inventory in `INFRASTRUCTURE_AND_BACKEND_AUDIT.md` |
| GP-6 | Content rating questionnaire | Play policy | **MISSING** | Complete | Blocks submission | — | Complete in console |
| GP-7 | Target audience & ads declaration | Play policy | **MISSING** | Declare no ads; audience 18+/13+ decision | Blocks submission | No ad SDK in `package.json` | Complete in console |
| GP-8 | App access instructions / reviewer credentials | Play policy | **MISSING** | Provide demo buyer (and seller/admin if reviewed) | Review cannot test → rejection | Auth-gated app | Provide a seeded demo account |
| GP-9 | Sensitive permissions declarations (CAMERA, ACCESS_FINE_LOCATION, photo access) | 15976041 | **MISSING** | Declare and justify; ensure core functionality | Rejection/removal if unjustified | `expo-location`, `expo-image-picker` plugins in `app.json` | Declare in console; keep strings accurate |
| GP-10 | AI-generated content safeguards: in-app reporting/flagging of offensive output | 13985936 | **MISSING** | Add report/flag UI for AI responses | Policy violation | `server/main.py` streams AI text; no report endpoint in `src/app/api` | Add report action + storage + review path |
| GP-11 | UGC policy for public reviews (reporting, moderation) | User Data/UGC | **PARTIAL** | Review reporting/moderation absent | Possible rejection | `src/app/api/products/[slug]/reviews/route.ts` | Add report + moderation |
| GP-12 | App bundle (AAB), Play App Signing | Play policy | UNVERIFIED | Configure EAS submit + signing | Blocks upload | `eas.json` submit empty | Configure `eas submit` |
| GP-13 | Store listing assets (icon 512, feature graphic, screenshots, descriptions) | Play policy | **MISSING** | Produce assets | Blocks submission | No listing assets in repo | Create before submission |
| GP-14 | Health/financial/VPN/government services may require an **organization** developer account | Play policy update | UNVERIFIED | Determine if skin-health advice counts as "health" | Could block a personal account | Search result: Google notification requiring org accounts for health | Confirm with Play support before investing |
| GP-15 | 64-bit / device compatibility | Play policy | **PARTIAL** | arm64-only release | Limits devices | `app.json` `buildArchs: ["arm64-v8a"]` | Decide if 32-bit support is needed |
| GP-16 | No dev-only functionality in release | Play policy | **FAIL** | Remove `expo-dev-client` from release | Rejection/suspension risk | `mobile/app.json:30` | See MOB-02 |

---

## Apple App Store

Official sources:
- App Review Guidelines: https://developer.apple.com/app-store/review/guidelines/
- Third-party SDK requirements: https://developer.apple.com/support/third-party-SDK-requirements
- Privacy manifest files: https://developer.apple.com/documentation/bundleresources/privacy-manifest-files
- App privacy in App Store Connect: https://developer.apple.com/help/app-store-connect/reference/app-information/app-privacy

| # | Requirement | Guideline | Status | Missing work | Rejection risk | Evidence | Fix |
|---|---|---|---|---|---|---|---|
| AS-1 | Complete, working app with no crashes or dev-only UI (2.1) | 2.1 | **FAIL** | Remove dev client; fix production API URL; test on device | High | `mobile/app.json:30`, `mobile/eas.json` production has no env | MOB-01..03 |
| AS-2 | Privacy policy URL in App Store Connect **and** in-app link | 5.1.1(i) | **FAIL** | Host policy, link in app | Blocks review | No privacy page | Add policy + in-app link |
| AS-3 | App Privacy disclosures (nutrition label) in App Store Connect | 5.1.1 | **MISSING** | Complete all data categories | Blocks submission | Collects email, photos, location, health-ish profile, chat | Complete from data inventory |
| AS-4 | Privacy manifest + required-reason APIs + third-party SDK manifests | 5.1.1/5.1.2 | **MISSING** | Add `PrivacyInfo.xcprivacy` (app) and ensure SDK manifests (Expo pods) | Submission rejection | No privacy manifest in repo | Add via config plugin/prebuild; verify `expo-doctor` |
| AS-5 | Account deletion in app | 5.1.1(v) | **PASS** | — | None | `/delete-account` screen + `DELETE /api/account` | Keep |
| AS-6 | Login services: third-party login needs an equivalent privacy-focused option | 4.8 | **FAIL** | Add Sign in with Apple or drop Google login on iOS | Rejection | Google OAuth in `auth.ts:75-85`; no Apple provider | Add Apple sign-in |
| AS-7 | Permission purpose strings (camera/photos/location) | 5.1.1 | **PASS** | Confirm final strings after prebuild | Low | `app.json` plugins provide them | Keep |
| AS-8 | Reviewer demo account / login instructions | 2.1 | **MISSING** | Provide demo credentials | Rejection ("unable to log in") | Auth-gated | Provide in App Store Connect |
| AS-9 | Public UGC (product reviews) needs filtering, reporting, blocking, contact | 1.2 | **PARTIAL** | Add reporting/blocking/moderation and contact info | Possible rejection | Public reviews exist | Add report/block + moderation |
| AS-10 | Medical/health advice disclaimer and data-use limits | 5.1.3, 1.4.1 | **PARTIAL** | Add clear disclaimer that AI advice is not medical care; no ads use of health data | Rejection/legal | AI skin advice; no disclaimer found | Add disclaimer in chat/product UI and policy |
| AS-11 | Physical goods payments are outside IAP | 3.1.3 | **PASS** | COD only | None | COD checkout | Keep; do not add IAP |
| AS-12 | Age rating in App Store Connect | 2.3.1 | **MISSING** | Complete | Blocks submission | — | Complete |
| AS-13 | Screenshots, app preview, description, keywords, support URL | 2.3 | **MISSING** | Produce metadata | Blocks submission | No assets | Create |
| AS-14 | iOS minimum version and device support | 2.1 | UNVERIFIED | Determine Expo SDK 58 minimum iOS | Compatibility | `supportsTablet:true` | Test on the minimum OS |
| AS-15 | No tracking → ATT not required | 5.1.2 | **PASS (assumed)** | Declare no tracking | None | No ad/analytics SDK found | Keep it that way or add ATT |
| AS-16 | Background modes only if used | 2.5.4 | **PASS** | None configured | None | `app.json` | Keep |
| AS-17 | Push notifications only if used | 4.5.4 | **N/A** | Not implemented | None | No expo-notifications | Optional post-launch |

---

## Compliance verdict

- **Google Play:** blocked by privacy policy, web deletion page, Data safety, content rating, store listing, reviewer access, AI-content reporting, and the 12-tester/14-day gate. Target API 36 and the health-app organization question must be confirmed early because they can change the whole timeline.
- **Apple:** blocked by privacy policy, App Privacy answers, privacy manifest, Guideline 4.8 login parity, dev-client/cleartext release config, reviewer demo account, age rating and metadata.

None of these requires an application rewrite. They are a combination of small code additions (legal pages, reporting, Apple login, metadata) and process/account work (store declarations, testing tracks, screenshots).
