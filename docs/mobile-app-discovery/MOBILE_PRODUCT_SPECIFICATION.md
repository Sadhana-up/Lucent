# MOBILE_PRODUCT_SPECIFICATION.md

## 1. Mobile Product Scope

**Product:** Lucent Mobile — AI-powered skincare assistant for iOS and Android
**Platform:** Expo (React Native), TypeScript
**Target users:** Skincare consumers in Nepal and globally (initial focus Nepal based on existing payment/currency setup)
**Version:** v1.0 (MVP)

**In scope:**
- Authentication (register, login, logout, password reset, Google OAuth)
- Onboarding (skin profile, concerns, preferences, consent)
- AI chatbot with streaming (text + image input)
- Skin image capture and upload
- Product catalog (browse, search, filter, details)
- AI product recommendations from chat
- Shopping cart (server-persisted)
- Physical product checkout (Khalti)
- Order history
- User profile and settings
- Account deletion

**Out of scope for v1:**
- Seller dashboard
- Admin dashboard
- Subscriptions / premium AI tiers
- Apple In-App Purchase / Google Play Billing (no digital products)
- Push notifications (P2)
- Conversation history list (requires new backend work — P1 but can be v1.1)
- Favorites/saved products (P2)

## 2. User Personas

**Persona 1: Skincare Beginner (Primary)**
- Age 18-35, new to skincare routines
- Wants simple, guided recommendations
- May upload a selfie for AI analysis
- Price-sensitive, values clear explanations

**Persona 2: Skincare Enthusiast**
- Age 25-45, has existing routine
- Wants ingredient-level detail, conflict checking
- Compares products, tracks routine

**Persona 3: Acne-Prone User**
- Age 16-30, dealing with active acne
- Needs targeted product recommendations
- Wants routine guidance (AM/PM)

*Note: Personas inferred from existing product features (routine builder, concerns matrix, ingredient checker). No user research data found in repository.*

## 3. User Journeys

### Journey 1: First-time visitor to registered user
1. User opens app → Splash screen → App initialization
2. Session check: no valid token → Welcome screen
3. User taps "Get started" → Sign-up screen
4. User enters name, email, password, selects role (customer)
5. API: `POST /api/auth/sign-up/email` → Better Auth creates user + session
6. Session token stored in SecureStore
7. Redirect to onboarding

### Journey 2: Registration to onboarding completion
1. Onboarding screen 1: Welcome + value proposition
2. Onboarding screen 2: Skin type questionnaire (oily/dry/combination/sensitive/normal)
3. Onboarding screen 3: Skin concerns (multi-select: acne, dark spots, fine lines, dryness, redness, etc.)
4. Onboarding screen 4: Current routine (products used)
5. Onboarding screen 5: Allergies/sensitivities
6. Onboarding screen 6: Budget preference
7. Onboarding screen 7: Optional skin photograph (camera/gallery)
8. Onboarding screen 8: Consent + privacy (data usage, AI analysis disclaimer)
9. API: `POST /api/v1/mobile/onboarding` → updates user.skinType, user.onboardingCompleted
10. Redirect to home dashboard

### Journey 3: Starting a new AI conversation
1. Home dashboard → tap "AI Assistant" → Chat screen
2. API: `POST /api/chat` (via Next.js proxy) → FastAPI creates ADK session
3. SSE stream: session ID returned in first frame
4. AI sends greeting + suggested questions
5. User types message or attaches image
6. Streamed response rendered in real-time

### Journey 4: Uploading a skin photograph
1. Chat screen → tap "+" → Image picker (camera or gallery)
2. Permission: camera / photo library
3. Image preview → optional crop → attach to message
4. Image compressed, converted to base64
5. Send with message → API `/api/chat` with images array (max 3)
6. FastAPI `before_model_callback` injects image artifacts into LLM request
7. AI analyzes image in response

### Journey 5: Receiving product recommendations
1. AI analysis complete → AI calls `search_products` tool (via FastAPI)
2. Products returned with name, price, slug, image URL, why-it-fits explanation
3. Rendered as product cards in chat bubble
4. User taps product card → navigate to product detail screen
5. Product detail: full description, ingredients, usage, reviews, add to cart

### Journey 6: Adding to cart and checkout
1. Product detail → "Add to Cart" → API `POST /api/v1/mobile/cart`
2. Cart badge updates on home/tab bar
3. View cart → list items, adjust quantity, remove
4. Checkout → shipping address, phone (Nepali validation)
5. API `POST /api/orders` → creates order, initiates Khalti payment
6. Redirect to Khalti hosted checkout (WebView or browser)
7. Return to app → success/failed page

### Journey 7: Logging out and back in
1. Settings → "Sign out" → API `POST /api/auth/sign-out`
2. SecureStore cleared → redirect to welcome
3. Sign in → email/password → session restored → home dashboard

### Journey 8: Password recovery
1. Sign-in → "Forgot password?" → email entry
2. API `POST /api/auth/request-password-reset` → OTP/reset email
3. Click link → reset password screen with token
4. API `POST /api/auth/reset-password` → new password set
5. Auto sign-in after reset

### Journey 9: Account deletion
1. Settings → "Delete account" → confirmation dialog
2. API `DELETE /api/auth/delete-user` (Better Auth deleteUser plugin)
3. SecureStore cleared → welcome screen

## 4. Information Architecture

```
app/
  _layout.tsx                 # Root layout (providers, theme)
  index.tsx                   # Splash / app init (session check)
  (auth)/                     # Auth route group (no tab bar)
    welcome.tsx               # Welcome screen
    sign-in.tsx               # Login (email + Google)
    sign-up.tsx               # Registration (role selection)
    forgot-password.tsx       # Password reset request
    reset-password.tsx        # Password reset with token
  (onboarding)/               # Onboarding route group
    welcome.tsx               # Onboarding welcome
    skin-type.tsx             # Skin type questionnaire
    skin-concerns.tsx         # Concerns multi-select
    routine.tsx               # Current routine
    preferences.tsx           # Budget, allergies
    skin-photo.tsx            # Optional photo upload
    consent.tsx               # Consent + privacy
    complete.tsx              # Onboarding done
  (tabs)/                     # Main tab navigation
    _layout.tsx               # Tab bar layout
    home/index.tsx            # Home dashboard (quick actions, recent)
    assistant/index.tsx       # AI chat screen
    products/index.tsx        # Product catalog (search, filter)
    cart/index.tsx            # Shopping cart
    profile/index.tsx         # Profile + settings
  chat/[sessionId]/           # Conversation detail (nested stack from assistant)
  product/[slug]/             # Product detail
  checkout/                   # Checkout flow
  skin-analysis/              # Dedicated skin analysis flow
  onboarding-complete/        # Onboarding completion redirect
```

**Navigation decisions:**
- **Expo Router** with file-based routing — matches existing Next.js App Router mental model, reduces learning curve
- **Auth route group** `(auth)` — no tab bar, full-screen modals
- **Onboarding route group** `(onboarding)` — linear flow, no tab bar, back navigation disabled on consent step
- **Tabs route group** `(tabs)` — bottom tab bar for main app sections
- **Nested stacks** — chat and product detail are nested stacks within tabs
- **Modal screens** — image picker preview, confirmation dialogs
- **Deep links** — `lucent://product/[slug]`, `lucent://chat/[sessionId]`

**Android back behavior:** Standard hardware back within stacks; exit app confirmation on home tab.
**iOS navigation behavior:** Native swipe-to-go-back, large titles where appropriate.

## 5. Screen Inventory

### A. Application Entry & Authentication

| Screen | Purpose | Entry | Exit | API Deps |
|---|---|---|---|---|
| Splash | App init, session check | App launch | Welcome or Home | `GET /api/auth/get-session` |
| Welcome | Intro, sign in / sign up | Splash | Sign-in / Sign-up | None |
| Sign In | Email/password + Google login | Welcome, Forgot password | Home (on role redirect) | `POST /api/auth/sign-in/email`, `POST /api/auth/sign-in/social` |
| Sign Up | Registration with role selection | Welcome | Onboarding or Home | `POST /api/auth/sign-up/email` |
| Forgot Password | Request reset link | Sign in | Reset password | `POST /api/auth/request-password-reset` |
| Reset Password | Set new password with token | Forgot password email link | Sign in | `POST /api/auth/reset-password` |

### B. Onboarding

| Screen | Purpose | Entry | Exit | API Deps |
|---|---|---|---|---|
| Onboarding Welcome | Value prop, get started | Sign up | Skin type | None |
| Skin Type | Select skin type | Welcome | Skin concerns | `POST /api/v1/mobile/onboarding` (partial) |
| Skin Concerns | Multi-select concerns | Skin type | Routine | `POST /api/v1/mobile/onboarding` (partial) |
| Current Routine | Products currently used | Skin concerns | Preferences | `POST /api/v1/mobile/onboarding` (partial) |
| Preferences | Budget, allergies, lifestyle | Routine | Skin photo | `POST /api/v1/mobile/onboarding` (partial) |
| Skin Photo | Optional camera/gallery upload | Preferences | Consent | `POST /api/upload` |
| Consent | Data usage, AI disclaimer, terms | Skin photo | Complete | None (local acceptance) |
| Onboarding Complete | Success, enter app | Consent | Home | `POST /api/v1/mobile/onboarding` (final) |

### C. Main Application

| Screen | Purpose | Entry | Exit | API Deps |
|---|---|---|---|---|
| Home Dashboard | Quick actions, recent chat, recommended products | Tabs | Assistant, Products, Profile | `GET /api/products`, `GET /api/orders` |
| AI Assistant | Chat interface | Tabs | Product detail | `POST /api/chat` |
| Conversation Detail | Continue existing chat | Assistant (nested) | Product detail | `POST /api/chat` |
| Product Catalog | Browse, search, filter | Tabs | Product detail | `GET /api/products`, `GET /api/categories` |
| Product Detail | Full product info, add to cart | Catalog, Assistant | Cart | `GET /api/products/[slug]` |
| Shopping Cart | Review, modify, checkout | Tabs, Product detail | Checkout | `GET /api/v1/mobile/cart`, `POST /api/v1/mobile/cart` |
| Profile / Settings | Account, skin profile, logout | Tabs | Sign in | `GET /api/v1/mobile/cart` |

### D. Commerce

| Screen | Purpose | Entry | Exit | API Deps |
|---|---|---|---|---|
| Checkout | Shipping info, confirm payment | Cart | Success/Failed | `POST /api/orders` |
| Payment (Khalti) | Hosted checkout | Checkout | Success/Failed | External (Khalti) |
| Order Confirmation | Success details | Payment | Home, Orders | `GET /api/orders` |
| Payment Failed | Error, retry | Payment | Cart, Shop | — |
| Order History | Past orders | Profile | Order detail | `GET /api/orders` |

### E. Settings & Account Management

| Screen | Purpose | Entry | Exit | API Deps |
|---|---|---|---|---|
| Profile | Personal info, skin profile | Settings | — | — |
| Skin Profile Management | Edit skin type, concerns | Profile | — | `POST /api/v1/mobile/onboarding` |
| Notification Preferences | Push, email toggles | Settings | — | — |
| Privacy Settings | Data export, deletion | Settings | — | `DELETE /api/auth/delete-user` |
| Logout | Sign out | Settings | Welcome | `POST /api/auth/sign-out` |
| Help & Support | FAQ, contact | Settings | — | — |
| Terms of Service | Legal | Settings | — | — |
| Privacy Policy | Legal | Settings | — | — |

## 6. Screen-by-Screen Specifications

### 6.1 Splash Screen
- **Purpose:** App initialization, session restoration
- **Layout:** Centered logo, loading indicator
- **Logic:** On mount, check SecureStore for session token; if valid, validate with `/api/auth/get-session`; route to Home or Welcome
- **States:** Loading → Home/Welcome
- **API:** `GET /api/auth/get-session` (with Bearer token)

### 6.2 Sign In Screen
- **Purpose:** Authenticate existing user
- **Layout:** Two-column (branding left, form right on tablet; single column on mobile)
- **Fields:** Email, Password, "Forgot password?" link, Google sign-in button
- **Validation:** Email format, password min 8 chars
- **States:** Initial, Loading, Error, Success
- **API:** `POST /api/auth/sign-in/email`, social: `POST /api/auth/sign-in/social`
- **On success:** Store token in SecureStore, check role, route accordingly

### 6.3 Sign Up Screen
- **Purpose:** Register new account
- **Fields:** Name, Email, Password, Role selector (Customer/Seller), Google sign-up
- **Validation:** Password min 8, email unique (server-validated)
- **API:** `POST /api/auth/sign-up/email` (with `initialRole` additionalField)

### 6.4 Onboarding Screens (7 steps)
- **Progress indicator** (step X of 7)
- **Optional steps** marked clearly; photo upload optional
- **Consent screen** with explicit AI disclaimer: "This is AI-generated guidance, not medical diagnosis"
- **API:** `POST /api/v1/mobile/onboarding` — upserts user.skinType, user.onboardingCompleted

### 6.5 Home Dashboard
- **Layout:** Header with profile avatar, quick action cards (Start consultation, Browse products, View cart), recent conversation chip, recommended products row
- **API:** `GET /api/products` (featured), `GET /api/orders` (recent)

### 6.6 AI Assistant (Chat)
- **Layout:** Header (AI Skincare Advisor), message area (scrollable), input area (text + image attach + send)
- **Message bubbles:** User (right, green gradient), AI (left, white with border)
- **Streaming:** Typing indicator, character-by-character appearance, reasoning block (collapsible)
- **Image attachments:** Thumbnail preview, remove option, max 3 images
- **Suggested chips:** Below empty state or after response
- **Product cards:** Inline in AI response, tap → product detail
- **API:** `POST /api/chat` (SSE)

### 6.7 Product Catalog
- **Layout:** Search bar, filter chips (category, skin type), product grid (2 columns)
- **Product card:** Image, title, brand/store, price, discount badge, skin type tag, concerns tags, rating, "View details"
- **States:** Loading, Empty (no matches), Error
- **API:** `GET /api/products`, `GET /api/categories`

### 6.8 Product Detail
- **Layout:** Image gallery (primary + thumbnails), title, store, rating, price, description, ingredients, usage instructions, skin concerns tags, quantity selector, Add to Cart button
- **API:** `GET /api/products/[slug]`

### 6.9 Shopping Cart
- **Layout:** List of cart items (image, title, qty, price), subtotal, shipping (free), checkout button
- **Persistence:** Server-persisted (replaces localStorage)
- **API:** `GET /api/v1/mobile/cart`, `POST /api/v1/mobile/cart`, `DELETE /api/v1/mobile/cart/[itemId]`

### 6.10 Checkout
- **Steps:** Shipping → Review → Pay
- **Fields:** Address, city, province, postal code, contact phone (Nepali validation)
- **Payment:** Redirect to Khalti hosted checkout
- **API:** `POST /api/orders`

### 6.11 Profile / Settings
- **Layout:** List of settings options, sign out at bottom (destructive)
- **Sections:** Personal info, Skin profile, Notifications, Privacy, Legal, Logout, Delete account
- **API:** `POST /api/auth/sign-out`, `DELETE /api/auth/delete-user`

## 7. Component Inventory

### Navigation Components
- App header (with back, title, actions)
- Bottom tab bar (5 tabs: Home, Assistant, Products, Cart, Profile)
- Tab badges (cart count)
- Back button (chevron left)
- Deep link handler

### Chat Components
- Message bubble (user / assistant)
- AI avatar, user avatar
- Message composer (textarea + attach + send)
- Attachment button (image)
- Camera button
- Streaming indicator (animated dots)
- Typing indicator
- Suggested prompt chips
- Recommendation carousel (horizontal product cards)
- Product recommendation card
- Thinking/reasoning block (collapsible)
- Copy button
- Retry control
- Error message
- Image lightbox (modal)

### Skincare Components
- Skin type selector (segmented control)
- Skin concern selector (multi-select chips)
- Skin profile card
- Onboarding step indicator
- Consent text with disclaimer

### Commerce Components
- Product card
- Product image gallery
- Price display (with discount)
- Quantity selector (stepper)
- Cart item
- Checkout summary
- Address card
- Payment method indicator (Khalti)
- Order status badge

### General Components
- Text input (with validation states)
- Password input (toggle visibility)
- Search input
- Dropdown / picker
- Radio group
- Checkbox
- Switch
- Button (primary, outline, ghost, destructive, premium)
- Card (glass, elevated)
- Bottom sheet
- Toast
- Skeleton loader
- Empty state
- Error state
- Modal / dialog

## 8. UI States Coverage

For every major screen and component:

| State | Description |
|---|---|
| Initial | Default empty state before data loads |
| Loading | Skeleton loaders, spinners |
| Loaded | Full content rendered |
| Empty | "No results" with action button |
| Error | Retry button, error message |
| Offline | "No connection" banner, queue actions |
| Disabled | Button disabled during submission |
| Success | Confirmation, checkmark animation |
| Permission denied | Camera/photos permission rationale |

## 9. Design Priorities (First Screens to Design)

1. **Splash + Welcome** — app entry point
2. **Sign In / Sign Up** — authentication gate
3. **Onboarding** (all 7 steps) — data collection for personalization
4. **Home Dashboard** — main hub
5. **AI Assistant (Chat)** — core product experience
6. **Product Catalog + Detail** — commerce
7. **Shopping Cart + Checkout** — conversion
8. **Profile / Settings** — account management

## 10. Accessibility Requirements

- Touch targets minimum 44x44 pt (iOS) / 48x48 dp (Android)
- Minimum contrast ratio 4.5:1 for normal text, 3:1 for large text
- Dynamic Type support (iOS text scaling)
- TalkBack / VoiceOver labels on all interactive elements
- Reduced motion support
- Color not used as sole means of conveying information
- Screen reader announcements for streaming messages, errors, loading states
