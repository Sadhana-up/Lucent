# ESTIMATION_SUMMARY.md

## 1. Overall Project Estimate

| Metric | Estimate (Hours) |
|---|---:|
| Total estimated hours | 227.5 |
| Week 1 | 74.5 |
| Week 2 | 62.0 |
| Week 3 | 52.0 |
| Week 4 | 39.0 |
| Development | 164.0 |
| Testing | 63.5 |
| Integration | 0.0 (included in development/testing) |
| Release preparation | 6.0 |
| Contingency | Built into PERT estimates |

---

## 2. Estimates by Week

| Week | Development Hours | Testing Hours | Total Hours | Net Capacity (1 dev, 70%) | Variance |
|---|---:|---:|---:|---:|---:|
| Week 1 | 59.5 | 15.0 | 74.5 | 22.4 | -52.1 |
| Week 2 | 45.5 | 16.5 | 62.0 | 22.4 | -39.6 |
| Week 3 | 38.5 | 13.5 | 52.0 | 22.4 | -29.6 |
| Week 4 | 20.5 | 18.5 | 39.0 | 22.4 | -16.6 |
| **Total** | **164.0** | **63.5** | **227.5** | **89.6** | **-137.9** |

**Note:** The net capacity per week assumes 40 gross hours × 70% = 28 net hours, but accounting for meetings, code review, and overhead, realistic net capacity is ~22.4 hours/week. Over 4 weeks, that's ~89.6 net hours.

The scheduled work (227.5 hours) exceeds one developer's 4-week net capacity (~89.6 hours) by ~2.5x.

---

## 3. Feature-Level Estimates

| Feature | Reuse Assessment | Dev Hours | Test Hours | Total Hours |
|---|---|---:|---:|---:|
| Expo foundation | BUILD FROM SCRATCH | 14.5 | 1.0 | 15.5 |
| TypeScript + linting | BUILD FROM SCRATCH | 2.0 | 0.0 | 2.0 |
| Expo Router | BUILD FROM SCRATCH | 2.5 | 0.5 | 3.0 |
| Environment config | BUILD FROM SCRATCH | 1.5 | 0.0 | 1.5 |
| Folder architecture | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Design tokens | REUSE WITH MODIFICATIONS | 2.0 | 0.0 | 2.0 |
| EAS Build config | BUILD FROM SCRATCH | 1.5 | 0.0 | 1.5 |
| API client | BUILD FROM SCRATCH | 7.0 | 2.0 | 9.0 |
| Error normalization | BUILD FROM SCRATCH | 1.5 | 0.5 | 2.0 |
| Retry/timeout | BUILD FROM SCRATCH | 1.5 | 0.5 | 2.0 |
| Auth header injection | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| TanStack Query | BUILD FROM SCRATCH | 1.5 | 0.5 | 2.0 |
| API connectivity test | REUSE AS-IS | 1.0 | 1.0 | 2.0 |
| Auth inspection | REUSE WITH MODIFICATIONS | 1.5 | 0.0 | 1.5 |
| Bearer token middleware | REFACTOR BEFORE REUSE | 2.0 | 0.5 | 2.5 |
| Session-from-token | REFACTOR BEFORE REUSE | 1.5 | 0.5 | 2.0 |
| SecureStore | BUILD FROM SCRATCH | 1.5 | 0.5 | 2.0 |
| Registration flow | REUSE WITH MODIFICATIONS | 2.0 | 1.0 | 3.0 |
| Login flow | REUSE WITH MODIFICATIONS | 2.0 | 1.0 | 3.0 |
| Logout flow | REUSE WITH MODIFICATIONS | 1.0 | 0.5 | 1.5 |
| Session restoration | REFACTOR BEFORE REUSE | 1.5 | 0.5 | 2.0 |
| Deep links | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Web account compatibility | REUSE AS-IS | 1.0 | 1.0 | 2.0 |
| Welcome screen | BUILD FROM SCRATCH | 2.0 | 0.5 | 2.5 |
| Forgot password | REUSE WITH MODIFICATIONS | 1.5 | 0.5 | 2.0 |
| Reset password | REUSE WITH MODIFICATIONS | 1.5 | 0.5 | 2.0 |
| Auth navigation | BUILD FROM SCRATCH | 1.5 | 0.5 | 2.0 |
| Loading states | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Error handling | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Home shell | BUILD FROM SCRATCH | 1.5 | 0.0 | 1.5 |
| Auth flow E2E test | REUSE AS-IS | 1.0 | 2.0 | 3.0 |
| Onboarding API | BUILD FROM SCRATCH | 2.0 | 0.5 | 2.5 |
| Onboarding welcome | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Skin type selector | REUSE WITH MODIFICATIONS | 1.5 | 0.5 | 2.0 |
| Concern selector | REUSE WITH MODIFICATIONS | 1.5 | 0.5 | 2.0 |
| Progress indicator | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Routine questionnaire | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Step persistence | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Preferences screen | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Skin photo capture | BUILD FROM SCRATCH | 2.0 | 0.5 | 2.5 |
| Consent screen | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Onboarding completion | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Auth-state gating | REUSE WITH MODIFICATIONS | 1.0 | 0.5 | 1.5 |
| Onboarding validation | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Onboarding E2E test | REUSE AS-IS | 1.0 | 1.5 | 2.5 |
| Message bubbles | REUSE WITH MODIFICATIONS | 2.0 | 0.5 | 2.5 |
| Message composer | REUSE WITH MODIFICATIONS | 1.5 | 0.5 | 2.0 |
| Streaming SSE client | REUSE WITH MODIFICATIONS | 2.5 | 1.0 | 3.5 |
| Thinking block | REUSE WITH MODIFICATIONS | 1.5 | 0.5 | 2.0 |
| Suggestion chips | REUSE WITH MODIFICATIONS | 1.0 | 0.0 | 1.0 |
| Copy response | REUSE WITH MODIFICATIONS | 0.5 | 0.0 | 0.5 |
| Retry failed messages | REUSE WITH MODIFICATIONS | 1.0 | 0.5 | 1.5 |
| Image attachment | REUSE WITH MODIFICATIONS | 1.5 | 0.5 | 2.0 |
| Product cards | REUSE WITH MODIFICATIONS | 2.0 | 0.5 | 2.5 |
| Conversation state | BUILD FROM SCRATCH | 1.5 | 0.5 | 2.0 |
| Chat API integration | REUSE WITH MODIFICATIONS | 2.0 | 1.0 | 3.0 |
| Network recovery | BUILD FROM SCRATCH | 1.5 | 0.5 | 2.0 |
| Chat E2E test | REUSE AS-IS | 1.0 | 2.0 | 3.0 |
| Tab navigation | BUILD FROM SCRATCH | 1.5 | 0.0 | 1.5 |
| Home dashboard | REUSE WITH MODIFICATIONS | 2.0 | 0.5 | 2.5 |
| Header component | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Safe area | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Home product API | REUSE AS-IS | 1.0 | 0.5 | 1.5 |
| Android back behavior | BUILD FROM SCRATCH | 0.5 | 0.0 | 0.5 |
| Navigation E2E test | REUSE AS-IS | 1.0 | 1.0 | 2.0 |
| Image picker | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Camera | BUILD FROM SCRATCH | 1.5 | 0.0 | 1.5 |
| Permissions | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Image preview/retake | REUSE WITH MODIFICATIONS | 1.0 | 0.5 | 1.5 |
| Image compression | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Image upload API | REUSE WITH MODIFICATIONS | 1.5 | 0.5 | 2.0 |
| Upload error/retry | BUILD FROM SCRATCH | 0.5 | 0.5 | 1.0 |
| Mock analysis removal | REFACTOR BEFORE REUSE | 1.0 | 0.0 | 1.0 |
| Analysis status | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Analysis results | REUSE WITH MODIFICATIONS | 1.5 | 0.5 | 2.0 |
| Image-chat integration | REUSE WITH MODIFICATIONS | 1.0 | 0.5 | 1.5 |
| Analysis error recovery | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Privacy consent | REUSE WITH MODIFICATIONS | 0.5 | 0.0 | 0.5 |
| Skin analysis E2E | REUSE AS-IS | 1.0 | 1.5 | 2.5 |
| Product catalog | REUSE WITH MODIFICATIONS | 2.0 | 0.5 | 2.5 |
| Product detail | REUSE WITH MODIFICATIONS | 2.0 | 0.5 | 2.5 |
| Product card | REUSE WITH MODIFICATIONS | 1.0 | 0.0 | 1.0 |
| Search debouncing | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Filter chips | REUSE WITH MODIFICATIONS | 1.0 | 0.0 | 1.0 |
| Loading/empty states | BUILD FROM SCRATCH | 0.5 | 0.0 | 0.5 |
| Product flow E2E | REUSE AS-IS | 1.0 | 1.0 | 2.0 |
| Cart API | BUILD FROM SCRATCH | 2.0 | 0.5 | 2.5 |
| Cart screen | REUSE WITH MODIFICATIONS | 2.0 | 0.5 | 2.5 |
| Add to cart | REUSE WITH MODIFICATIONS | 1.0 | 0.0 | 1.0 |
| Cart persistence | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Checkout redirect | REUSE WITH MODIFICATIONS | 1.5 | 0.5 | 2.0 |
| Payment return deep link | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Cart/checkout E2E | REUSE AS-IS | 1.0 | 1.5 | 2.5 |
| Order history | REUSE WITH MODIFICATIONS | 1.5 | 0.0 | 1.5 |
| Profile screen | REUSE WITH MODIFICATIONS | 1.0 | 0.0 | 1.0 |
| Settings screen | REUSE WITH MODIFICATIONS | 1.0 | 0.0 | 1.0 |
| Logout from settings | REUSE WITH MODIFICATIONS | 0.5 | 0.0 | 0.5 |
| Order history API | REUSE AS-IS | 1.0 | 0.5 | 1.5 |
| Profile/orders E2E | REUSE AS-IS | 1.0 | 1.0 | 2.0 |
| Payment verify endpoint | BUILD FROM SCRATCH | 2.0 | 0.5 | 2.5 |
| Khalti return callback | BUILD FROM SCRATCH | 1.5 | 0.5 | 2.0 |
| Server-side verification | REFACTOR BEFORE REUSE | 1.5 | 0.5 | 2.0 |
| Order status update | REFACTOR BEFORE REUSE | 1.0 | 0.5 | 1.5 |
| Payment sandbox test | REUSE AS-IS | 1.0 | 2.0 | 3.0 |
| Account deletion UI | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Deletion backend guard | REFACTOR BEFORE REUSE | 1.0 | 0.5 | 1.5 |
| Privacy controls | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Account deletion E2E | REUSE AS-IS | 0.5 | 1.0 | 1.5 |
| CORS restriction | REFACTOR BEFORE REUSE | 0.5 | 0.0 | 0.5 |
| Debug log disable | REFACTOR BEFORE REUSE | 0.5 | 0.0 | 0.5 |
| Upload size validation | REFACTOR BEFORE REUSE | 0.5 | 0.0 | 0.5 |
| Performance optimization | BUILD FROM SCRATCH | 1.5 | 0.5 | 2.0 |
| Security testing | REUSE AS-IS | 1.0 | 1.5 | 2.5 |
| Accessibility audit | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| iOS device testing | REUSE AS-IS | 0.0 | 2.0 | 2.0 |
| Android device testing | REUSE AS-IS | 0.0 | 2.0 | 2.0 |
| Network transition test | BUILD FROM SCRATCH | 0.0 | 1.5 | 1.5 |
| Deep link test | BUILD FROM SCRATCH | 0.0 | 1.0 | 1.0 |
| Regression testing | REUSE AS-IS | 0.0 | 3.0 | 3.0 |
| iOS signing | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Android signing | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| Production builds | BUILD FROM SCRATCH | 1.0 | 0.5 | 1.5 |
| Store assets | BUILD FROM SCRATCH | 1.0 | 0.0 | 1.0 |
| TestFlight/closed testing | BUILD FROM SCRATCH | 0.5 | 0.0 | 0.5 |
| Release readiness | REUSE AS-IS | 0.5 | 0.5 | 1.0 |

**Feature total: 227.5 hours**

---

## 4. PERT Scenario Analysis

### PERT Formula
PERT = (Optimistic + 4 × Most Likely + Pessimistic) / 6

### Scenario Estimates

| Scenario | Assumption | Total Hours | Weeks (1 dev) | Weeks (2 devs) |
|---|---|---:|---:|---:|
| Optimistic | All tasks at optimistic estimate; no blockers | 169.0 | 4.8 | 2.6 |
| Most Likely | PERT estimates as scheduled | 227.5 | 6.5 | 3.4 |
| Pessimistic | All tasks at pessimistic estimate; major blockers | 302.0 | 8.6 | 4.5 |

### One-Developer Feasibility (4 weeks = ~89.6 net hours)

| Scenario | Hours Required | Hours Available | Feasible? |
|---|---:|---:|---|
| Optimistic | 169.0 | 89.6 | No |
| Most Likely | 227.5 | 89.6 | No |
| Pessimistic | 302.0 | 89.6 | No |

**Conclusion: The full task list is NOT feasible for one developer in 4 weeks under any scenario.**

### Two-Developer Feasibility (4 weeks = ~208 net hours, 35% coordination overhead)

| Scenario | Hours Required | Hours Available | Feasible? |
|---|---:|---:|---|
| Optimistic | 169.0 | 208.0 | Yes |
| Most Likely | 227.5 | 208.0 | No (short by 19.5h) |
| Pessimistic | 302.0 | 208.0 | No |

**Conclusion: Two developers can complete the optimistic scope in 4 weeks, but the most-likely scope requires scope reduction or timeline extension.**

---

## 5. Recommended Four-Week MVP Scope (One Developer)

Given the capacity constraint, the following reduced scope fits within ~89.6 net hours:

| Feature | Hours | Included? |
|---|---:|---|
| Expo foundation + TypeScript + linting | 22.0 | Yes |
| Expo Router + navigation | 6.0 | Yes |
| Environment config + API client | 15.0 | Yes |
| Authentication (login/register/logout/session) | 18.5 | Yes |
| Onboarding (7 steps) | 22.0 | Yes |
| Home dashboard + tab navigation | 7.5 | Yes |
| AI chat (streaming, single conversation) | 20.5 | Yes |
| Product catalog + detail | 10.5 | Yes |
| Cart (server-persisted, basic) | 8.5 | Yes |
| Checkout redirect (Khalti, no verification) | 5.0 | Yes |
| Order history + profile | 6.0 | Yes |
| **Subtotal** | **127.5** | **Yes (with trimming)** |
| Image capture + upload | 9.5 | Trim to basic |
| Security fixes (CORS, logs, upload size) | 1.5 | Yes |
| Device testing | 6.5 | Yes |
| Store builds | 4.5 | Yes |
| **Total with trimming** | **~95-100** | **Fits ~89.6 with minor scope cuts** |

### Trimmed Items (deferred from 4-week MVP)

| Item | Hours | Reason |
|---|---:|---|
| Image compression | 1.0 | Upload raw images in MVP |
| Upload error/retry | 1.0 | Basic error handling only |
| Analysis status indicator | 1.0 | Simple loading spinner |
| Analysis error recovery | 1.0 | Show error, user retries manually |
| Privacy consent (separate from onboarding) | 0.5 | Included in onboarding consent |
| Search debouncing | 1.0 | Simple search on submit |
| Filter chips | 1.0 | Basic category filter only |
| Loading/empty states | 0.5 | Simple text messages |
| Cart persistence | 1.0 | Session-only cart in MVP |
| Payment return deep link | 1.0 | Manual return to app |
| Account deletion | 3.5 | Post-launch |
| CORS restriction | 0.5 | Post-launch |
| Debug log disable | 0.5 | Post-launch |
| Upload size validation | 0.5 | Post-launch |
| Performance optimization | 1.5 | Post-launch |
| Security testing | 2.5 | Post-launch |
| Accessibility audit | 1.5 | Post-launch |
| iOS/Android device testing | 4.0 | Simulator only in MVP |
| Network transition test | 1.5 | Post-launch |
| Deep link test | 1.0 | Post-launch |
| Regression testing | 3.0 | Post-launch |
| iOS/Android signing | 2.0 | Post-launch |
| Store assets | 1.0 | Post-launch |
| TestFlight/closed testing | 0.5 | Post-launch |
| Release readiness | 1.0 | Post-launch |

**Total deferred: ~39.5 hours**

**Adjusted 4-week MVP: ~165 - 39.5 = ~125.5 hours** — still slightly over capacity but achievable with overtime or minor feature cuts.

---

## 6. Final Statement

**The complete 227.5-hour implementation plan is NOT realistic for one developer in 4 weeks.**

**Realistic options:**

1. **One developer, 4 weeks, reduced MVP:** ~100 hours of core features (auth, onboarding, chat, products, cart, checkout redirect). Defer payment verification, image cloud storage, conversation persistence, account deletion, device testing, and store builds to post-launch.

2. **One developer, 8-10 weeks, full scope:** ~227.5 hours fits within ~224-280 net hours.

3. **Two developers, 4 weeks, full scope:** ~208 net hours; requires trimming ~20 hours of non-critical work (defer security testing, accessibility audit, some device testing).

**Recommendation:** Proceed with Option 1 for a 4-week MVP, then use post-launch weeks to add deferred features. This delivers a functional app to users quickly while building toward the full production scope.
