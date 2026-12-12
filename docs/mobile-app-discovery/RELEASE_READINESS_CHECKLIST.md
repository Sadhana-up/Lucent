# RELEASE_READINESS_CHECKLIST.md

## Pre-Production Checklist

### Code Quality
- [ ] TypeScript strict mode enabled, no `any` types in production code
- [ ] ESLint passing with zero errors
- [ ] All API responses validated (Zod or manual)
- [ ] Error boundaries at route level
- [ ] Global unhandled promise rejection handler
- [ ] Console.log statements removed or gated behind `__DEV__`

### Authentication
- [ ] Bearer token auth implemented for all mobile API calls
- [ ] Session token stored in `expo-secure-store`
- [ ] Sign up, sign in, sign out working end-to-end
- [ ] Session restoration on app launch working
- [ ] Expired session (401) → redirect to sign-in
- [ ] Google OAuth via deep link working (if enabled)
- [ ] Forgot password → reset password flow working
- [ ] Account deletion flow working (Better Auth deleteUser + UI)

### Payments
- [ ] Server-persisted cart working (not localStorage)
- [ ] Checkout: shipping address, phone validation, order creation
- [ ] Khalti payment initiation working (sandbox)
- [ ] Payment verification via `/epayment/lookup/` working
- [ ] Payment return/deep link handling working
- [ ] Order confirmation screen displaying correct data
- [ ] Order history screen displaying past orders
- [ ] Failed payment → order stays UNPAID, retry available
- [ ] Duplicate purchase prevention (idempotency via pidx)

### AI Chat
- [ ] SSE streaming responses working on mobile networks
- [ ] Message sending (text) working
- [ ] Image attachment (max 3) working
- [ ] Image upload to `/api/upload` working
- [ ] Product recommendation cards rendering in chat
- [ ] Product card tap → product detail navigation
- [ ] Retry failed messages working
- [ ] Copy response working
- [ ] Error states for network failures

### Onboarding
- [ ] All 7 onboarding steps functional
- [ ] Optional steps skippable
- [ ] Skin profile saved to database
- [ ] Consent obtained before image upload
- [ ] Onboarding completion redirects to home

### Commerce
- [ ] Product catalog with search and filters
- [ ] Product detail with all fields (price, ingredients, usage, reviews)
- [ ] Add to cart working
- [ ] Cart quantity adjustment and removal
- [ ] Checkout flow complete

### UI/UX
- [ ] All screens render on iPhone SE (small), iPhone 14 (medium), iPhone 15 Pro Max (large)
- [ ] All screens render on Android small, medium, large devices
- [ ] Safe areas handled (notch, home indicator, status bar)
- [ ] Touch targets ≥ 44pt (iOS) / 48dp (Android)
- [ ] Color contrast ≥ 4.5:1 normal text, ≥ 3:1 large text
- [ ] VoiceOver / TalkBack labels on all interactive elements
- [ ] Reduced motion respected
- [ ] Loading states (skeletons) on all data screens
- [ ] Empty states with action buttons
- [ ] Error states with retry buttons

### Security
- [ ] HTTPS only (no HTTP in production)
- [ ] CORS restricted (not `["*"]`)
- [ ] Debug logging disabled in production
- [ ] File size validation on upload (10MB max)
- [ ] File type validation (images only)
- [ ] Authorization header validation on all protected endpoints
- [ ] No PII in logs
- [ ] Rate limiting configured (not just in-memory for production)
- [ ] Deep link validation

### Privacy
- [ ] Camera permission requested at runtime with rationale
- [ ] Photo library permission requested at runtime with rationale
- [ ] Consent screen before AI image analysis
- [ ] Privacy policy linked in settings
- [ ] Terms of service linked in settings
- [ ] Account deletion available in settings
- [ ] Data minimization (only collect needed fields)
- [ ] Image deletion capability (if user uploads images)

### Performance
- [ ] App launch time < 3 seconds
- [ ] Image upload completes within reasonable time
- [ ] Chat streaming starts within 2 seconds
- [ ] Product catalog loads within 2 seconds
- [ ] No memory leaks on chat screen (long conversations)

### Device Testing
- [ ] iOS: iPhone SE, iPhone 14, iPhone 15 Pro Max
- [ ] iOS: iOS 15, 16, 17, 18
- [ ] Android: Pixel, Samsung, Xiaomi (various screen densities)
- [ ] Android: API 23 (min), API 34 (target)
- [ ] Network: WiFi, 4G, 3G, offline → online transitions
- [ ] Background/foreground transitions
- [ ] App termination and restart

### Store Compliance — Apple App Store
- [ ] App Store Connect app created
- [ ] App name, subtitle, description prepared
- [ ] Screenshots: iPhone 6.5", 5.5", iPad
- [ ] App icon: 1024x1024
- [ ] Privacy manifest (`PrivacyInfo.xcprivacy`) created
- [ ] Required-reason API declarations (camera, photo library)
- [ ] Privacy label data types declared
- [ ] Reviewer test account credentials provided
- [ ] Sign in with Apple (if Google OAuth offered)
- [ ] Account deletion flow (App Store Review Guideline 5.1.1)
- [ ] Minimum functionality (not just a website)
- [ ] Age rating determined
- [ ] Category selected

### Store Compliance — Google Play
- [ ] Google Play Console app created
- [ ] App name, short description, full description prepared
- [ ] Screenshots: phone, 7-inch tablet, 10-inch tablet
- [ ] App icon: 512x512
- [ ] Data Safety section completed
- [ ] Target API level: 34 (Android 14)
- [ ] Privacy policy URL provided
- [ ] Account deletion flow available
- [ ] Content rating questionnaire completed
- [ ] Closed testing track set up
- [ ] Permissions declared in manifest (camera, photos, internet)

### Build & Release
- [ ] iOS signing certificates and provisioning profiles configured
- [ ] Android signing keystore configured
- [ ] EAS Build configured for iOS and Android
- [ ] `app.json` with correct bundle ID, package name, scheme
- [ ] Environment variables for production set
- [ ] TestFlight internal testing completed
- [ ] Google Play closed testing completed
- [ ] Crash monitoring (Sentry) configured
- [ ] Release notes prepared

### Rollback Plan
- [ ] Previous version available for immediate rollback
- [ ] Database migration backward-compatible
- [ ] API versioning strategy documented
- [ ] Feature flags for critical features (if applicable)

## Sign-Off

| Role | Name | Signature | Date |
|---|---|---|---|
| Product Manager | | | |
| Tech Lead | | | |
| Security Engineer | | | |
| QA Lead | | | |

**Release blocked if:** Any P0 item unchecked, any store compliance item unchecked, any security blocker present.
