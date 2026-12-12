# MOBILE_TECHNICAL_ARCHITECTURE.md

## 1. Technology Assessment

| Technology | Version | Purpose | Already Exists? | Compatible with RN? | Essential? |
|---|---|---|---|---|---|
| Expo SDK | ~53 | Managed React Native workflow | No | Yes | Yes |
| React Native | ~0.79 | Native mobile framework | No | Yes | Yes |
| TypeScript | 5.x | Type safety | Yes (web) | Yes | Yes |
| Expo Router | ~4 | File-based routing | No | Yes | Yes |
| Better Auth | 1.6.22 | Authentication | Yes (web) | Partial | Yes |
| @better-auth/prisma-adapter | 1.6.22 | DB adapter | Yes (web) | No (Node-only) | Yes (backend) |
| TanStack Query | ~5 | Server state caching | No | Yes | Yes |
| Zustand | ~5 | Client UI state | No | Yes | Yes |
| React Hook Form | ~7 | Form management | No | Yes | Yes |
| Zod | ~3 | Validation schemas | No | Yes | Yes |
| NativeWind | ~4 | Tailwind-style styling for RN | No | Yes | Optional |
| FlashList | ~5 | List virtualization | No | Yes | Optional (product lists) |
| expo-secure-store | ~13 | Secure token storage | No | Yes | Yes |
| expo-image-picker | ~15 | Photo library access | No | Yes | Yes |
| expo-camera | ~16 | Camera access | No | Yes | Yes |
| expo-image-manipulator | ~13 | Image compression/crop | No | Yes | Yes |
| expo-notifications | ~14 | Push notifications | No | Yes | P2 |
| expo-file-system | ~10 | File operations | No | Yes | Yes |
| expo-linking | ~7 | Deep links | No | Yes | Yes |
| expo-web-browser | ~13 | OAuth web flows | No | Yes | Yes |
| Sentry | ~8 | Error monitoring | No | Yes | P2 |
| PostHog / Mixpanel | — | Analytics | No | Yes | P2 |

**Decision:** Do not use NativeWind — existing design system uses inline style objects + Tailwind CSS v4, which doesn't translate to RN. Use StyleSheet + centralized design tokens instead.

**Decision:** Do not use FlashList initially — product lists are small (<100 items). FlatList is sufficient. Add FlashList if performance issues arise.

## 2. Proposed Project Structure

```
mobile/                          # New Expo application (separate from web)
├── app/                         # Expo Router routes
│   ├── _layout.tsx              # Root layout (providers, theme, error boundary)
│   ├── index.tsx                # Splash / app init
│   ├── (auth)/
│   │   ├── _layout.tsx          # Auth stack layout (no tabs)
│   │   ├── welcome.tsx
│   │   ├── sign-in.tsx
│   │   ├── sign-up.tsx
│   │   ├── forgot-password.tsx
│   │   └── reset-password.tsx
│   ├── (onboarding)/
│   │   ├── _layout.tsx          # Onboarding stack layout
│   │   ├── welcome.tsx
│   │   ├── skin-type.tsx
│   │   ├── skin-concerns.tsx
│   │   ├── routine.tsx
│   │   ├── preferences.tsx
│   │   ├── skin-photo.tsx
│   │   ├── consent.tsx
│   │   └── complete.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx          # Tab bar layout
│   │   ├── home/
│   │   │   └── index.tsx
│   │   ├── assistant/
│   │   │   └── index.tsx
│   │   ├── products/
│   │   │   └── index.tsx
│   │   ├── cart/
│   │   │   └── index.tsx
│   │   └── profile/
│   │       └── index.tsx
│   ├── assistant/
│   │   └── [sessionId]/         # Conversation detail (nested stack)
│   │       └── index.tsx
│   ├── product/
│   │   └── [slug]/              # Product detail
│   │       └── index.tsx
│   ├── checkout/
│   │   └── index.tsx
│   ├── skin-analysis/
│   │   └── index.tsx
│   └── _layout.tsx              # Tabs root layout
├── components/                  # Reusable UI components
│   ├── ui/                      # Base primitives (Button, Card, Input, etc.)
│   ├── chat/                    # Chat-specific components
│   │   ├── MessageBubble.tsx
│   │   ├── MessageComposer.tsx
│   │   ├── StreamingIndicator.tsx
│   │   ├── ProductCard.tsx
│   │   └── ThinkingBlock.tsx
│   ├── commerce/                # Commerce components
│   │   ├── ProductCard.tsx
│   │   ├── ProductImageGallery.tsx
│   │   ├── CartItem.tsx
│   │   └── CheckoutSummary.tsx
│   ├── onboarding/              # Onboarding components
│   │   ├── StepIndicator.tsx
│   │   ├── SkinTypeSelector.tsx
│   │   └── ConcernSelector.tsx
│   └── layout/                  # Layout components
│       ├── TabBar.tsx
│       ├── AppHeader.tsx
│       └── SafeArea.tsx
├── features/                    # Feature-based modules
│   ├── auth/                    # Authentication logic
│   │   ├── authStore.ts         # Zustand auth state
│   │   ├── authClient.ts        # API wrapper
│   │   └── types.ts
│   ├── chat/                    # Chat logic
│   │   ├── chatStore.ts         # Zustand chat state
│   │   ├── api.ts               # Chat API calls
│   │   └── types.ts
│   ├── products/                # Product logic
│   │   ├── productStore.ts
│   │   ├── api.ts
│   │   └── types.ts
│   ├── cart/                    # Cart logic
│   │   ├── cartStore.ts
│   │   ├── api.ts
│   │   └── types.ts
│   └── onboarding/              # Onboarding logic
│       ├── onboardingStore.ts
│       ├── api.ts
│       └── types.ts
├── lib/                         # Shared utilities
│   ├── api.ts                   # Typed API client (fetch + AbortController)
│   ├── queryClient.ts           # TanStack Query client
│   ├── secureStore.ts           # expo-secure-store wrapper
│   ├── validation.ts            # Zod schemas
│   ├── designTokens.ts          # Colors, spacing, typography
│   ├── constants.ts             # App constants
│   └── utils.ts                 # Helper functions
├── hooks/                       # Custom hooks
│   ├── useAuth.ts
│   ├── useChat.ts
│   ├── useProducts.ts
│   ├── useCart.ts
│   └── useDeepLink.ts
├── assets/                      # Images, fonts, icons
│   ├── images/
│   ├── fonts/
│   └── icons/
├── types/                       # Global TypeScript types
│   ├── index.ts
│   └── api.ts
├── config/                      # Environment config
│   └── index.ts
├── __tests__/                   # Tests
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── app.json                     # Expo config
├── package.json
├── tsconfig.json
└── babel.config.js
```

## 3. Shared Packages Assessment

The web codebase is **not set up as a monorepo with shared packages**. There is no `packages/` directory. All code is in `src/` (web) and `server/` (FastAPI).

### 3.1 What Can Be Shared

| Asset | Reusable? | How |
|---|---|---|
| Design tokens (colors, spacing, radius) | Yes (adapted) | Extract from `globals-tokens.css` and `src/lib/design-tokens.ts` into `mobile/lib/designTokens.ts` as JS constants |
| Product type shapes | Yes (partial) | Redefine as TypeScript interfaces in `mobile/types/api.ts` matching API responses |
| Order type shapes | Yes (partial) | Same as above |
| User type shape | Yes (partial) | Same as above |

### 3.2 What Cannot Be Shared

| Asset | Reason |
|---|---|
| Prisma schema / client | Node-only, database-side |
| Better Auth server config | Node-only |
| Next.js API route handlers | Node-only |
| React components (web) | Use DOM APIs (`window`, `document`, `localStorage`) |
| Tailwind CSS v4 | Not compatible with React Native |
| `@base-ui/react` | Web-only |
| `next/navigation` | Web-only |
| `react-markdown` | Can work in RN with `react-native-render-html` but needs different rendering |

### 3.3 Recommendation

Do not create a shared npm package yet. Duplicate the minimal TypeScript interfaces needed for API contracts. If the mobile app matures and type drift becomes a problem, extract to a shared package (e.g., `@lucent/api-types`).

## 4. State and Data Architecture

### 4.1 State Classification

| State Type | Tool | Persistence | Examples |
|---|---|---|---|
| Server state | TanStack Query | No (cache only) | Products, orders, user profile, chat messages |
| Client UI state | Zustand | No | Chat input text, selected images, UI toggles, modals |
| Auth state | Zustand + SecureStore | Yes (token) | Session token, user, isAuthenticated |
| Onboarding state | Zustand + SecureStore | Yes (partial) | Completed steps, form data |
| Chat state | Zustand | Yes (messages) | Messages, session ID, streaming status |
| Upload state | Zustand + local state | No | Upload progress, image previews |
| Cart state | TanStack Query + server | Yes (server) | Cart items, quantities |
| Entitlement state | — | N/A | No subscriptions in v1 |

### 4.2 Data Flow

```
User Action → Component → Zustand (UI state) → TanStack Query (server state)
                                          ↓
                                  API Client (fetch + Bearer token)
                                          ↓
                                  Next.js API / FastAPI
                                          ↓
                                  PostgreSQL / Gemini
```

### 4.3 TanStack Query Configuration

| Setting | Value | Rationale |
|---|---|---|
| `staleTime` | 5 minutes | Product data doesn't change frequently |
| `gcTime` | 10 minutes | Cache cleanup |
| `retry` | 3 | Transient network failures |
| `refetchOnWindowFocus` | false | Mobile doesn't have window focus events in same way |
| `refetchOnReconnect` | true | Important for mobile network transitions |
| Cache invalidation | On mutation | Invalidate products after cart change, orders after checkout |

### 4.4 Offline Strategy

- **Read-only cache:** TanStack Query caches serve stale data when offline
- **Write queue:** Mutations (cart add, chat message) are queued locally and synced on reconnect
- **Chat offline:** Show "You appear to be offline" banner; messages queued locally
- **No full offline mode** for v1 — core AI features require network

### 4.5 Image Upload Flow

1. User selects image via `expo-image-picker`
2. Optional compression via `expo-image-manipulator` (max 1024px, quality 0.8)
3. Convert to base64
4. Send to `POST /api/upload` as multipart/form-data
5. Server returns image URLs
6. URLs attached to chat message or product

### 4.6 API Client Design

```typescript
// mobile/lib/api.ts
export class ApiClient {
  private baseURL: string;
  
  async request<T>(input: RequestInfo, init?: RequestInit): Promise<T> {
    const token = await SecureStore.getItem('session_token');
    const headers = {
      ...init?.headers,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    
    try {
      const res = await fetch(`${this.baseURL}${input}`, {
        ...init,
        headers,
        signal: controller.signal,
      });
      clearTimeout(timeout);
      
      if (!res.ok) {
        if (res.status === 401) {
          // Clear token, redirect to sign-in
          await SecureStore.deleteItem('session_token');
        }
        throw new ApiError(await res.text(), res.status);
      }
      return res.json();
    } finally {
      clearTimeout(timeout);
    }
  }
}
```

**Features:**
- 30-second timeout on all requests
- `AbortController` for request cancellation on unmount
- Automatic Bearer token injection from SecureStore
- 401 → auto logout
- Error normalization to `{ error: string, status: number }`

### 4.7 Environment Configuration

| Variable | Dev | Staging | Production |
|---|---|---|---|
| `EXPO_PUBLIC_API_URL` | `http://localhost:3000` | `https://api-staging.lucentnepal.com` | `https://api.lucentnepal.com` |
| `EXPO_PUBLIC_CHAT_API_BASE` | `/api/chat` | `/api/chat` | `/api/chat` |
| `EXPO_PUBLIC_AUTH_REDIRECT_URL` | `lucent://auth/callback` | `lucent://auth/callback` | `lucent://auth/callback` |

Stored in `app.json` under `extra` and accessed via `expo-constants`.

### 4.8 Monitoring & Error Handling

| Tool | Purpose | Priority |
|---|---|---|
| Sentry (expo-sentry) | Crash reporting, error tracking | P2 |
| Expo Updates | OTA updates | P2 |
| Logto / custom logging | API request logging | P2 |

**Error boundaries:**
- React error boundary at route level
- Global error handler for unhandled promises
- TanStack Query error boundary for failed queries
- Chat-specific error handling (retry, partial streaming)

## 5. Backend Changes Required for Mobile

| Change | File | Description |
|---|---|---|
| Bearer token auth middleware | `src/middleware.ts`, `src/lib/session.ts` | Check `Authorization: Bearer` header alongside cookie |
| Mobile onboarding endpoint | `src/app/api/v1/mobile/onboarding/route.ts` (new) | Update user skinType, onboardingCompleted |
| Server-persisted cart | `src/app/api/v1/mobile/cart/route.ts` (new) | CRUD for cart items |
| Payment verification | `src/app/api/v1/mobile/payment/verify/route.ts` (new) | Verify Khalti payment via lookup API |
| Khalti return callback | `src/app/api/payment/khalti/return/route.ts` (new) | Handle Khalti redirect |
| Deep link trusted origins | `src/lib/auth.ts:108` | Add mobile app domain |
| Image storage migration | `src/app/api/upload/route.ts` | Move from local FS to S3/R2 (P1) |
| Conversation persistence | `server/main.py` | Replace InMemoryRunner with DB-backed (P1) |

## 6. Build & Release Configuration

| Setting | Value |
|---|---|
| Bundle identifier (iOS) | `com.lucent.app` |
| Package name (Android) | `com.lucent.app` |
| Scheme | `lucent` (for deep links) |
| iOS deployment target | iOS 15+ |
| Android min SDK | 23 (Android 6.0) |
| Android target SDK | 34 (Android 14) |
| Code push | Expo Updates (EAS Update) |
