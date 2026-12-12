# EXISTING_CODEBASE_AUDIT.md

## 1. Repository Structure

```
/mnt/e/Lucent/
├── AGENTS.md                          # Next.js agent instructions
├── README.md                          # Project README (includes architecture diagram)
├── CHANGES.txt                        # Role-based auth change log (July 25, 2026)
├── CLAUDE.md                          # References AGENTS.md
├── package.json                       # Next.js 16, Better Auth v1.6.22, Prisma v6, Resend, Tailwind v4
├── next.config.ts                     # Next.js config (output: standalone, turbopack)
├── tsconfig.json                      # TypeScript config
├── eslint.config.mjs                  # ESLint config
├── components.json                    # shadcn/ui config (@base-ui/react)
├── globals-tokens.css                 # CSS design tokens
├── prisma.config.ts                   # Prisma config
├── Dockerfile                         # Multi-stage Next.js Docker build
├── docker-compose.yml                 # PostgreSQL + FastAPI + Next.js + Nginx
├── docker-entrypoint.sh               # Prisma migrate deploy + start Next.js
├── nginx/nginx.conf                   # Nginx reverse proxy (TLS termination)
├── nginx/Dockerfile
├── .env.example                       # Environment variable template
├── .env.docker.example                # Docker environment template
├── .gitignore
├── main.py                            # Placeholder (prints "Hello from lucent!")
├── middleware.ts                      # Next.js middleware (cookie-based session protection)
├── prisma/
│   ├── schema.prisma                  # Database schema (User, Session, Account, Product, Order, etc.)
│   ├── migrations/                    # 5 migration files
│   ├── seed.ts                        # Database seeder
│   └── seeders/                       # image-seeder.ts, product-seeder.ts, user-seeder.ts
├── server/                            # FastAPI chat backend (Google ADK)
│   ├── main.py                        # FastAPI app, ADK agent, SSE streaming endpoint
│   ├── system_instruction.py          # AI system prompt (skincare consultant persona)
│   ├── pyproject.toml                 # Python deps: google-adk, psycopg, python-dotenv
│   ├── uv.lock
│   ├── Dockerfile
│   ├── docker-entrypoint.sh
│   ├── tools/product_search.py        # Read-only product search (PostgreSQL ILIKE)
│   ├── skills/skin-analysis/SKILL.md  # ADK skill instructions
│   ├── skills/product-search/SKILL.md # ADK skill instructions
│   ├── adk_debug.log                  # ADK debug log
│   └── .dockerignore
├── src/                               # Next.js frontend source
│   ├── app/
│   │   ├── page.tsx                   # Landing page (hero, shop section, tools)
│   │   ├── layout.tsx                 # Root layout (fonts: Cormorant Garamond, Plus Jakarta Sans)
│   │   ├── globals.css                # Tailwind v4 + custom design system
│   │   ├── (auth)/                    # Auth route group
│   │   │   ├── sign-in/page.tsx       # Email + Google sign-in
│   │   │   ├── sign-up/page.tsx       # Email + Google sign-up (role selection)
│   │   │   ├── forgot-password/page.tsx
│   │   │   └── reset-password/page.tsx
│   │   ├── chat/                      # AI chat page (SSE streaming, image upload)
│   │   │   ├── page.tsx
│   │   │   └── layout.tsx             # Server-side auth guard
│   │   ├── shop/                      # E-commerce
│   │   │   ├── page.tsx               # Product listing (search, filter)
│   │   │   ├── cart/page.tsx          # Cart (localStorage only)
│   │   │   ├── checkout/page.tsx      # Checkout (Kalti redirect)
│   │   │   ├── checkout/success/page.tsx
│   │   │   ├── checkout/failed/page.tsx
│   │   │   ├── orders/page.tsx        # Order history
│   │   │   └── [slug]/page.tsx        # Product detail
│   │   ├── seller/                    # Seller dashboard
│   │   ├── admin/                     # Admin dashboard
│   │   ├── api/                       # API routes
│   │   │   ├── auth/[...all]/route.ts # Better Auth handler
│   │   │   ├── chat/route.ts          # SSE proxy to FastAPI
│   │   │   ├── products/route.ts      # Product CRUD
│   │   │   │   └── [slug]/route.ts
│   │   │   ├── categories/route.ts    # Categories (auto-seeds defaults)
│   │   │   ├── orders/route.ts        # Order creation + listing
│   │   │   ├── upload/route.ts        # Image upload (local FS)
│   │   │   ├── payment/khalti/        # (directory exists, route.ts missing)
│   │   │   ├── admin/stats/route.ts   # Admin dashboard stats
│   │   │   └── seller/{orders,products,profile}/route.ts
│   │   └── uploads/[filename]/route.ts # Serve uploaded images
│   ├── components/
│   │   ├── product-card.tsx
│   │   ├── image-upload.tsx
│   │   ├── skin-analysis-modal.tsx    # MOCKED: sample profiles, no real AI
│   │   ├── routine-builder.tsx        # MOCKED: hardcoded products, local state only
│   │   ├── concerns-matrix.tsx        # MOCKED: static ingredient data
│   │   ├── daily-checklist.tsx        # MOCKED: local state only
│   │   ├── skin-journey-slider.tsx    # MOCKED: static before/after images
│   │   ├── star-rating.tsx
│   │   ├── user-profile-modal.tsx     # Profile + sign out
│   │   ├── admin-sidebar.tsx
│   │   ├── seller-sidebar.tsx
│   │   └── ui/                        # @base-ui/react primitives (badge, button, card)
│   └── lib/
│       ├── auth.ts                    # Better Auth configuration (v1.6.22)
│       ├── auth-client.ts             # Better Auth React client
│       ├── prisma.ts                  # Prisma client singleton
│       ├── session.ts                 # Server-side session helpers
│       ├── email.ts                   # Resend email sender
│       ├── khalti.ts                  # Khalti payment client
│       ├── order-notifications.ts     # Seller order email notifications
│       ├── rate-limit.ts              # In-memory rate limiter (Next.js)
│       ├── utils.ts                   # cn(), formatCurrency(), Nepali phone validation
│       └── design-tokens.ts           # Design token constants
├── scripts/
│   ├── set-admin-password.ts          # Set password for existing user via better-auth/crypto
│   └── test-auth.mjs                  # Auth integration test script
├── Acne.ipynb                         # Colab notebook: YOLOv8 acne detection (NOT integrated)
└── skills-lock.json                   # Kilo skills lock file
```

## 2. Existing Product Features

### 2.1 Landing Page
- **Status:** [VERIFIED]
- **File:** `src/app/page.tsx`
- Hero section, "How it works" (4 steps), feature grid, interactive tools (analyzer/builder/matrix), shop CTA
- Role-based redirect after sign-in (admin → /admin, seller → /seller)

### 2.2 Authentication
- **Status:** [VERIFIED] Working
- **Files:** `src/lib/auth.ts`, `src/lib/auth-client.ts`, `src/app/(auth)/{sign-in,sign-up,forgot-password,reset-password}/page.tsx`, `src/app/api/auth/[...all]/route.ts`
- Email/password (min 8 chars, max 128)
- Email OTP sign-in and password reset (Better Auth `emailOTP` plugin)
- Google OAuth (conditional on `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`)
- Account linking (credential + google)
- Session: 7 days, stored in database, `updateAge` 24h, `freshAge` 15 min
- Rate limiting: database-backed (20 req/min default, stricter for auth endpoints)
- Role selection at signup (customer/seller), stored in `user.role`
- `nextCookies()` plugin — **cookie-based session handling** (web-only)

### 2.3 User Profile
- **Status:** [PARTIALLY IMPLEMENTED]
- **File:** `src/components/user-profile-modal.tsx`
- Shows name, email, avatar, role badge; sign-out button
- No edit profile, no skin profile management in UI

### 2.4 Onboarding
- **Status:** [MISSING]
- No dedicated onboarding flow exists
- User model has `skinType` and `onboardingCompleted` fields but no UI to set them
- Seed data sets `onboardingCompleted: true` and `skinType` for seeded users

### 2.5 AI Chatbot
- **Status:** [PARTIALLY IMPLEMENTED]
- **Files:** `src/app/chat/page.tsx`, `src/app/api/chat/route.ts`, `server/main.py`, `server/system_instruction.py`
- SSE streaming via FastAPI `/chat/stream`, proxied through Next.js `/api/chat`
- Image upload: max 3 images, base64-encoded, sent to FastAPI
- ADK `InMemoryRunner` — sessions lost on server restart
- `USER_ID = "web-client"` hardcoded — **not multi-user**
- No conversation history, no list/resume API
- Reasoning (thought) blocks displayed separately from answers
- Suggested questions, copy response, retry on error
- Rate limit: 15 req/min per IP (in-memory)

### 2.6 Skin Analysis
- **Status:** [PARTIALLY IMPLEMENTED / MOCKED in UI]
- **Real AI:** FastAPI + Gemini vision via ADK `before_model_callback` injects image artifacts
- **UI mockup:** `src/components/skin-analysis-modal.tsx` uses hardcoded `SAMPLE_PROFILES` — no real AI integration
- Image upload via `/api/upload` to local filesystem
- No image analysis persistence, no analysis history
- No medical disclaimer in UI (only in system instruction)

### 2.7 Product Catalog
- **Status:** [VERIFIED] Working
- **Files:** `src/app/api/products/route.ts`, `src/app/api/categories/route.ts`, `src/app/shop/page.tsx`, `src/app/shop/[slug]/page.tsx`
- 11 categories, ~12 seeded products
- Search (title, description, skinConcerns), filter by category, skin type, price range
- Product images (ProductImage table), reviews, ratings
- Seller CRUD for products

### 2.8 Product Details
- **Status:** [VERIFIED] Working
- **File:** `src/app/shop/[slug]/page.tsx`
- Image gallery, price, discount, ingredients, usage instructions, skin concerns, reviews, add to cart

### 2.9 Shopping Cart
- **Status:** [PARTIALLY IMPLEMENTED]
- **File:** `src/app/shop/cart/page.tsx`
- **localStorage only** — `lucent_cart` key, not server-persisted
- Quantity adjustment, remove items, subtotal
- No cart merge on login, no cross-device cart

### 2.10 Checkout & Payments
- **Status:** [PARTIALLY IMPLEMENTED]
- **Files:** `src/app/shop/checkout/page.tsx`, `src/app/api/orders/route.ts`, `src/lib/khalti.ts`
- Khalti ePayment gateway (Nepal), NPR currency, amounts in paisa
- Server-side payment initiation, hosted checkout redirect
- Order created as PENDING/UNPAID before payment
- **No webhook verification endpoint** found (payment/khalti/ directory exists but no route.ts)
- Success/failed pages read order from API but don't verify payment status server-side
- Nepali phone validation required
- Shipping address required
- Free shipping (hardcoded)

### 2.11 Orders
- **Status:** [PARTIALLY IMPLEMENTED]
- **Files:** `src/app/api/orders/route.ts`, `src/app/shop/orders/page.tsx`
- Order creation with items, customer, shipping
- Order history for customer
- Seller views orders containing their products
- Seller can update order status
- Statuses: PENDING, CONFIRMED, SHIPPED, DELIVERED, CANCELLED
- Payment status: UNPAID, PAID (no REFUNDED, FAILED)

### 2.12 Seller Features
- **Status:** [PARTIALLY IMPLEMENTED]
- **Files:** `src/app/seller/`, `src/components/seller-sidebar.tsx`
- Seller dashboard, products management, orders, profile
- Store profile creation (storeName, storeSlug, bio, logo, banner, contactEmail, phone)
- Role upgraded to "seller" on profile creation

### 2.13 Admin Features
- **Status:** [PARTIALLY IMPLEMENTED]
- **Files:** `src/app/admin/`, `src/components/admin-sidebar.tsx`, `src/app/api/admin/stats/route.ts`
- Dashboard stats (users, products, orders, revenue)
- Role-based access (admin only)

### 2.14 Reviews
- **Status:** [PARTIALLY IMPLEMENTED]
- Review model exists (productId, userId, rating, comment)
- No review creation API found
- Reviews displayed on product detail page

### 2.15 Image Upload
- **Status:** [PARTIALLY IMPLEMENTED]
- **File:** `src/app/api/upload/route.ts`
- Multipart upload to local filesystem (`process.cwd()/uploads`)
- Served via `src/app/uploads/[filename]/route.ts`
- No file size validation, no image optimization, no cloud storage
- No image deletion API

### 2.16 Email
- **Status:** [VERIFIED] Working
- **File:** `src/lib/email.ts`
- Resend provider
- Dev email override for testing
- Password reset, OTP, seller order notification templates

### 2.17 Rate Limiting
- **Status:** [PARTIALLY IMPLEMENTED]
- **Files:** `src/lib/rate-limit.ts` (Next.js, in-memory), `server/main.py` (FastAPI, in-memory)
- Next.js: 15 req/min per IP, in-memory Map
- FastAPI: 30 req/60s per IP, in-memory dict
- Better Auth: database-backed rate limiting on auth endpoints
- **Will not work across server instances**

## 3. Frontend Architecture

- **Framework:** Next.js 16 (App Router), React 19
- **Styling:** Tailwind CSS v4, inline style objects (`C` color constants in every component)
- **UI Library:** `@base-ui/react` (shadcn-style primitives: badge, button, card)
- **Icons:** lucide-react
- **Animations:** framer-motion
- **Markdown:** react-markdown + remark-gfm
- **Forms:** Uncontrolled/uncontrolled hybrid (useState), no React Hook Form, no Zod
- **State:** Local useState only, no global state management (no Zustand/Redux/Context)
- **Data fetching:** Native `fetch`, no TanStack Query, no SWR
- **Authentication client:** `better-auth/react` (`createAuthClient`)
- **Fonts:** Cormorant Garamond (serif), Plus Jakarta Sans (sans)

**Mobile compatibility of frontend code:** [LOW]. Heavy use of `window`, `document`, `localStorage`, `navigator.clipboard`, `URL.createObjectURL`, `FileReader` — all browser APIs unavailable in React Native. Components would need complete rewrite.

## 4. Backend Architecture

### 4.1 Next.js API Routes (Node.js)
All routes under `src/app/api/`. Authentication via `auth.api.getSession({ headers })` which reads `better-auth.session_token` cookie.

Routes:
| Route | Methods | Auth | Purpose |
|---|---|---|---|
| `/api/auth/[...all]` | GET, POST | Better Auth internal | Sign-in, sign-up, sign-out, session, OAuth callbacks |
| `/api/chat` | POST | Session cookie | SSE proxy to FastAPI chat backend |
| `/api/products` | GET, POST | Optional (POST: seller/admin) | Product listing + creation |
| `/api/products/[slug]` | GET, PUT, DELETE | Optional (PUT/DELETE: owner/admin) | Product CRUD |
| `/api/categories` | GET | None | Category listing (auto-seeds) |
| `/api/orders` | POST, GET | Session cookie | Order creation + customer order history |
| `/api/upload` | POST | Session cookie | Image upload to local FS |
| `/api/admin/stats` | GET | Admin role | Dashboard statistics |
| `/api/seller/orders` | GET, PATCH | Session cookie | Seller order management |
| `/api/seller/products` | GET | Session cookie | Seller product listing |
| `/api/seller/profile` | GET, POST | Session cookie | Seller profile CRUD |

### 4.2 FastAPI Chat Backend (Python)
- **File:** `server/main.py`
- Framework: FastAPI + Google ADK v2.6.0
- Model: `gemini-3-flash-preview` (code) / `gemini-flash-latest` (logs)
- Endpoint: `POST /chat/stream` — SSE streaming
- Auth: `X-API-Key` header (INTERNAL_API_KEY) — called server-to-server by Next.js only
- CORS: `allow_origins=["*"]` (wide open)
- Rate limiting: in-memory, per IP, 30 req/60s
- Sessions: `InMemoryRunner` — **in-memory only, lost on restart**
- User: `USER_ID = "web-client"` hardcoded — **single shared user**
- Image handling: ADK artifacts, base64 decoded, saved per session
- Tool: `search_products` (read-only PostgreSQL query via psycopg_async)
- Skills: skin-analysis, product-search (loaded from `server/skills/`)

## 5. Database Architecture

**ORM:** Prisma v6 with `@prisma/adapter-pg` (PostgreSQL)

**Schema** (`prisma/schema.prisma`):

| Model | Fields | Relationships |
|---|---|---|
| User | id, name, email, emailVerified, image, role, banned, banReason, banExpires, createdAt, updatedAt, initialRole, skinType, onboardingCompleted | sessions, accounts, sellerProfile, orders, reviews |
| Session | id, userId, token, expiresAt, ipAddress, userAgent, createdAt, updatedAt, impersonatedBy | user |
| Account | id, userId, accountId, providerId, accessToken, refreshToken, ..., password | user |
| Verification | id, identifier, value, expiresAt, createdAt, updatedAt | — |
| SellerProfile | id, userId, storeName, storeSlug, bio, logo, banner, contactEmail, phone, isVerified | user, products |
| Category | id, name, slug, description, image | products |
| Product | id, sellerId, categoryId, title, slug, description, price, discountPrice, stock, skinType, skinConcerns, ingredients, usageInstructions, status | seller, category, images, orderItems, reviews |
| ProductImage | id, productId, url, isPrimary | product |
| Order | id, orderNumber, customerId, status, totalAmount, shippingAddress, contactPhone, notes, paymentProvider, paymentStatus, paymentRef, paymentTxnId, paidAt | customer, items |
| OrderItem | id, orderId, productId, quantity, price | order, product |
| Review | id, productId, userId, rating, comment, createdAt | product, user |
| rateLimit | id, key, count, lastRequest | — |

**Migrations** (5 files):
1. `20260731154840_init` — initial schema
2. `20260731163647_add_admin_plugin_and_initialrole` — drops and recreates tables (destroys data!)
3. `20260801071926_add_admin_plugin_and_initialrole` — adds onboardingCompleted, skinType
4. `20260803160700_add_rate_limit_table` — adds rateLimit table
5. `20261011000000_add_payment_fields` — adds payment fields to Order, backfills paymentStatus=PAID

**Index gaps:** No index on `Order.paymentTxnId`, no composite indexes for common query patterns.

## 6. AI Architecture

**Pipeline:** User input → Next.js `/api/chat` → FastAPI `/chat/stream` → Google ADK → Gemini → SSE response → Next.js → Client

**Key limitations:**
- `InMemoryRunner` — sessions lost on server restart (no persistence)
- `USER_ID = "web-client"` — all users share one conversation namespace
- No conversation ID association with actual database users
- No conversation listing, deletion, or export API
- Images stored as ADK artifacts (in-memory artifact service), not linked to database records
- No token usage tracking, no cost tracking
- No conversation summarization or context window management

**System instruction** (`server/system_instruction.py`): Skincare consultant persona with explicit guardrails (no diagnosis, no prescription, no outcome promises, escalation for serious conditions).

## 7. Authentication (Better Auth v1.6.22)

**Configuration** (`src/lib/auth.ts`):
- Provider: emailAndPassword (enabled, no email verification required)
- Social: Google (conditional)
- Plugin: emailOTP (6-digit OTP, 5 min expiry, 5 attempts)
- Plugin: admin (RBAC, defaultRole: customer, adminRoles: [admin])
- Plugin: nextCookies (cookie-based session)
- Session: 7 days expiry, storeSessionInDatabase: true
- Rate limiting: database storage, custom rules per endpoint
- User additionalFields: role, initialRole, skinType, onboardingCompleted
- Database hooks: user.create.before (role assignment from initialRole)
- Trusted origins: localhost:3000 (dev), appURL, TRUSTED_ORIGINS env
- Advanced: secure cookies in production, IP tracking enabled

**Mobile compatibility:** [NOT COMPATIBLE]. `nextCookies()` plugin ties sessions to browser cookies. Better Auth's standard API endpoints set `Set-Cookie` headers. Expo/React Native cannot automatically handle cookies the way a browser does. A token-based (Authorization: Bearer) flow is needed for mobile.

## 8. Payments

**Provider:** Khalti ePayment (Nepal)
**Files:** `src/lib/khalti.ts`, `src/app/api/orders/route.ts`
**Currency:** NPR (amounts in paisa: 1 NPR = 100 paisa)
**Flow:**
1. Client POSTs to `/api/orders` with items, address, phone
2. Server creates Order (PENDING/UNPAID), calls Khalti `/epayment/initiate/`
3. Server returns `paymentUrl` to client
4. Client redirects browser to Khalti hosted checkout
5. Khalti redirects back to `/api/payment/khalti/return` (endpoint referenced but **route.ts not found** in codebase)
6. Success page shows order confirmation (payment not server-verified)

**Issues:**
- No webhook verification endpoint
- Payment status not verified server-side after return
- No refund API
- No idempotency key
- Nepal-only (Khalti)
- Physical products only

## 9. Storage

**Images:** Local filesystem (`process.cwd()/uploads`), served statically via `/uploads/[filename]`
**Product images:** Seeded from Pexels API, stored in `public/seed/products/`
**No cloud storage** (no S3/R2/Cloudinary)
**No image optimization** (no resizing, compression, CDN)

## 10. Infrastructure

| Component | Technology | Notes |
|---|---|---|
| Database | PostgreSQL 16 (Docker) | `postgres:16-alpine` |
| Backend | FastAPI + Google ADK | Python 3.13, `uv` package manager |
| Frontend | Next.js 16 | Node 20, standalone output |
| Reverse proxy | Nginx | TLS termination, `lucentnepal.com` |
| Email | Resend | Dev override available |
| Payments | Khalti | Nepal, sandbox/production |
| AI | Google Gemini | Via Google ADK |
| Deployment | Docker Compose | 4 services (db, fastapi, nextjs, nginx) |
| Migrations | Prisma migrate deploy | Run at container startup |

## 11. Existing Tests

- `scripts/test-auth.mjs` — manual auth integration test (sign-up, sign-in, session, sign-out)
- No Jest, Vitest, Playwright, or Cypress configuration found
- No unit tests, no component tests, no E2E tests
- No API contract tests

## 12. Broken and Incomplete Features

| Feature | Issue | Severity | File |
|---|---|---|---|
| AI conversation persistence | InMemoryRunner, lost on restart | High | `server/main.py:233` |
| AI multi-user support | `USER_ID = "web-client"` hardcoded | High | `server/main.py:185` |
| Mobile authentication | Cookie-only (nextCookies plugin) | High | `src/lib/auth.ts:244` |
| Image storage | Local filesystem only | High | `src/app/api/upload/route.ts:23` |
| Payment verification | No webhook/return verification | High | `src/app/api/payment/khalti/` (missing route.ts) |
| Cart persistence | localStorage only | Medium | `src/app/shop/cart/page.tsx:35` |
| Rate limiting | In-memory, not distributed | Medium | `src/lib/rate-limit.ts`, `server/main.py:69` |
| CORS | `allow_origins=["*"]` on FastAPI | Medium | `server/main.py:242` |
| Email verification | Not required | Low | `src/lib/auth.ts:40` |
| Account deletion UI | Better Auth enabled but no UI flow | Low | `src/lib/auth.ts:129-131` |
| Subscription model | Not implemented | Low | — |
| Push notifications | Not implemented | Low | — |
| Conversation history API | Not implemented | Medium | — |
| Review creation API | Not implemented | Low | — |
| Seller dashboard in mobile | Not applicable (web-only) | Low | `src/app/seller/` |
| Admin dashboard in mobile | Not applicable (web-only) | Low | `src/app/admin/` |
| Skin analysis modal | MOCKED (sample profiles only) | Medium | `src/components/skin-analysis-modal.tsx` |
| Routine builder | MOCKED (hardcoded products) | Medium | `src/components/routine-builder.tsx` |
| Concerns matrix | MOCKED (static data) | Medium | `src/components/concerns-matrix.tsx` |
| Daily checklist | MOCKED (local state only) | Low | `src/components/daily-checklist.tsx` |
| Skin journey slider | MOCKED (static images) | Low | `src/components/skin-journey-slider.tsx` |
| Payment/khalti route | Directory exists, route.ts missing | High | `src/app/api/payment/khalti/` |
| Acne.ipynb | Colab notebook, NOT integrated | Low | `Acne.ipynb` |
