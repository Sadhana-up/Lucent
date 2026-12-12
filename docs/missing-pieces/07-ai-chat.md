# 07 — AI assistant and chat (FastAPI + web/mobile UIs)

## A. Architecture and data flow today

```
Browser /chat  src/app/chat/page.tsx:382-855
  messages[], sessionIdRef (React ref only), uploadedImages[]
  POST /api/chat {session_id, message, images[]}      page.tsx:523-531
    ↓ Next.js route src/app/api/chat/route.ts
    IP rate limit 15/min (:11-27)
    auth.api.getSession() authenticates but DISCARDS user (:29-45)
    forward {session_id,message,images} + X-API-Key (:73-84)
    ↓ FastAPI server/main.py
    optional X-API-Key (disabled if env empty, :80-86), IP limit 30/min (:346-358)
    no session_id → create_session(user_id="web-client") (:361-367)
    images: base64 → save_artifact → _pending_images[sid] (:269-290)
    runner.run_async(user_id="web-client", session_id=<client>) (:304-310)
    ↓ ADK InMemoryRunner (:234): InMemorySession/Artifact/Memory services
    root_agent LlmAgent, gemini-3-flash-preview (:215-228)
    tools: SkillToolset(2 skills) + FunctionTool(search_products)
    before_model_callback injects images into last user msg (:116-178)
    ↓ SSE frames: session | reasoning | answer | error | done (:260-338)
  web parses page.tsx:54-70,546-577; mobile parses mobile/src/lib/api.ts:307-334
    ↓ search_products → read-only psycopg → Postgres (tools/product_search.py:22-56,118-330)
```

**Mobile:** `mobile/src/app/(app)/(tabs)/chat.tsx` → `api.streamChatMessage()` (`mobile/src/lib/api.ts:278-339`) posts to the same Next.js `/api/chat` with the Better Auth cookie; session id is React state only (`chat.tsx:74`); welcome text hardcoded (:64-71); product links become a native sheet with Add-to-cart (:142-149,466-471).

**Persistence reality:** all ADK services are in-process dicts (ADK itself warns the session service is "not suitable for multi-threaded production"). No chat/skin/wishlist models in `prisma/schema.prisma:17-274`. `User.skinType`/`onboardingCompleted` exist (:40-41) and are exposed in auth config (`src/lib/auth.ts:151-163`, mobile `auth-client.ts:39-40`) but never read/written by chat.

## B. Registered capabilities today

| Item | Where | Behavior |
|---|---|---|
| `search_products` FunctionTool | `main.py:220`; `tools/product_search.py:118-330` | Real read-only DB query. Filters: query, skin_concerns, skin_type, ingredients, category, min/max price, in_stock, limit (1–20). Returns prices, stock, strings, category/seller, `/shop/{slug}` URL, primary image. Orders by **effective price ASC** (:284-289). |
| `SkillToolset` | `main.py:213,220` | Prompt/resource loading (`list_skills`, `load_skill`, `load_skill_resource`, `run_skill_script`, `search_skills`) — not business logic. |
| skill `skin-analysis` | `server/skills/skin-analysis/SKILL.md` | Instructions only: image intake, condition identification, routine guidance, "never diagnose", escalation. |
| skill `product-search` | `server/skills/product-search/SKILL.md` | Documentation of the tool; claims "ranked by relevance" (:68) — implementation sorts by price. |
| `before_model_callback` | `main.py:116-178` | Loads pending image artifacts into the last user message. |
| `INSTRUCTION` | `server/system_instruction.py:1-116` | Persona, image workflow, mandatory skill+search calls, relative URL rule, safety guardrails. |

**Tools that do NOT exist:** profile get/update, skin analysis record, allergies/avoid list, wishlist, cart, order history, chat history/summary, human/dermatologist handoff, feedback, language selection.

---

## C. Findings

### AI-001 — No per-user identity; all users share one ADK user; client `session_id` trusted · P0 / L · Broken
- **Current state:** `api/chat/route.ts:32-45` authenticates but does not forward `session.user.id` (:79-83); `server/main.py:184-186` hardcodes `USER_ID="web-client"` for `create_session` (:363-365) and `run_async` (:305-310); `session_id` comes from the request body unvalidated (:254-257, :361) and is emitted in the first SSE frame (:267). `INTERNAL_API_KEY` auth disabled when env empty (:82-83; `.env.example:13` empty); CORS `allow_origins=["*"]` (:241-246).
- **Gap:** authenticated users can append to/read another user's conversation, including face photos; if port 8000 is reachable the Next.js auth/rate-limit layer is bypassed. Fix before any persistence work.
- **Implementation:** derive `user_id` server-side from the Better Auth cookie; scope sessions by `(app, user_id, session_id)`; verify ownership before resuming; require internal key and restrict CORS. **Dependencies:** SCHEMA-24, API-006, AI-002. **Acceptance:** a foreign `session_id` gets 403; unauthenticated FastAPI calls get 401; images are keyed by the real user id.

### AI-002 — Chat sessions/messages are process-local only · P0 / L · Missing
- **Current state:** `InMemoryRunner` (`main.py:234`) → in-memory session/artifact/memory services; no chat models in schema; `create_session` passes no `state` (:363-365); no callback touches `callback_context.state`; web session id in `useRef` (`chat/page.tsx:397,547-548`), mobile in `useState` (`chat.tsx:74`), both lost on reload; no history list/title generation; mobile "clear" only resets React state (:294-307), orphaning the server session; no retention/TTL/export/subject-deletion hook.
- **Implementation:** `ChatSession`/`ChatMessage`/`ChatAttachment`; ADK `DatabaseSessionService` (or Prisma-backed `BaseSessionService`) in Postgres; Redis only for rate limits/pending uploads; history/resume/delete UI both surfaces; retention job. **Dependencies:** AI-001. **Acceptance:** history survives restart; a deleted chat removes messages and attachments.

### AI-003 — No skin-profile tool; one unused scalar field · P1 / M · Missing/Partial
- **Current state:** schema has only `User.skinType`/`onboardingCompleted` (`schema.prisma:40-41`, `auth.ts:151-163`); no concerns/sensitivities/allergies/avoid-list/versioning. No onboarding route writes them (grep across `src/app/**` = none). Mobile pill selector is local state default "Combination" (`dashboard.tsx:26,42,397-414`) with text claiming it "tailors formulation suggestions" (:393-395) — Mock-Hardcoded. Agent is told to *guess* skin type from pixels (`system_instruction.py:41-45`) but has no persist tool; no questionnaire, confirmation-before-persist, source enum or versioning.
- **Implementation:** tools below (`get_skin_profile`, `update_skin_profile`), `SkinProfile`/`SkinAnalysis` models, onboarding quiz, two-phase confirmation. **Dependencies:** SCHEMA-02, BUY-007, MOB-003. **Acceptance:** the agent can determine and (after confirmation) save a skin type with source `quiz`/`image_analysis`; every change is a new version.

### AI-004 — No conversation-start or mid-conversation hydration · P1 / M · Missing
- **Current state:** request payload only `{session_id,message,images}` (`route.ts:47,79-83`; `main.py:254-257`); no profile/allergies/wishlist/orders/analyses/summary; `create_session` has no state; only callback touches images. Model sees static instructions + skills + text turns + current images; nothing personal.
- **Implementation:** hydration design below; refresh state after `update_skin_profile`/`record_skin_analysis` in the same turn; never put raw PII in tool args. **Dependencies:** AI-003, SCHEMA-23 (wishlist). **Acceptance:** a returning user gets personalized recommendations in the first message; changing an allergy immediately changes subsequent suggestions.

### AI-005 — Image pipeline functional but unguarded and non-persistent · P1 / L · Partial
- **Current state:** web FileReader→base64, max 3 client-side (`chat/page.tsx:437-469,799-815`); mobile ImagePicker base64 quality 0.7, max 3 (`chat.tsx:91-128,46`); server saves to ADK artifacts and injects via callback (`main.py:271-290,116-178`). **No consent** anywhere (searched `page.tsx`, `chat.tsx`, `skin-analysis-modal.tsx:241-264` — the dead modal instead claims "Processed privately in browser", false for chat uploads). No retention/deletion/TTL; images injected at `LlmRequest` level only, so follow-up turns have no image in history. No server-side quality/lighting check, MIME/size validation or count validation (`ChatRequest.images` at :249-257); `base64.b64decode` at :276 sits before the `try` at :304. Confidence is free-text prompt guidance only (`system_instruction.py:18-23`); modal scores are hardcoded (:340-364). Disclaimer is prompt-only (:63-94), no structured enforcement/escalation record.
- **Implementation:** signed multipart upload → private object key → explicit face-photo consent → quality check → structured findings JSON with confidence/disclaimer/escalation → `SkinAnalysis` + `ChatAttachment` with TTL. **Dependencies:** AI-001/002, API-025. **Acceptance:** a user can delete a photo and its analysis; a concerning condition always shows escalation advice and a "not a medical diagnosis" notice.

### AI-006 — `skin-analysis-modal.tsx` is a dead, fabricated "diagnostic engine" · P1 / M · Mock-Hardcoded
- **Current state:** only 3 references, all self-references (`skin-analysis-modal.tsx:95-100`); zero imports anywhere. Three `SAMPLE_PROFILES` with invented hydration/barrier/pigmentation scores and routines (:31-93); upload only creates an object URL (:142-153); "scanning" is `setInterval` fake progress with "Lucent Vision Engine v2.4" (:107-132,268-302); "Save to My Routine" just calls `onClose` (:430-438). Labels output "AI diagnosis"/"Dermatological AI Analysis" (:177,201,318,369), contradicting safety prompt.
- **Implementation:** wire to the real pipeline or delete; use "not a medical diagnosis" copy consistently. **Dependencies:** AI-005, DATA-030, XCUT-001. **Acceptance:** no unbacked diagnostic claim ships.

### AI-007 — Catalog search exists; personalization and commerce actions absent · P1 / M-L · Partial
- **Current state:** real DB-backed tool with concern/type/ingredient/text/category/price/stock filters (`product_search.py:118-250`) and mandatory use in prompt (`system_instruction.py:32-54`); clickable relative links parsed into a mobile product sheet (`chat.tsx:142-149,466-471`). Limits: free-text fields matched with 4 `ILIKE` patterns (:178-225), no synonym control, no exclude-ingredient or certification filter, no fit score/explanation; agent cannot add to cart/wishlist; AM/PM routine and conflict flags exist only in a static demo (`routine-builder.tsx:42-101`, wired at `home-client.tsx:395`). Prompt both prefers ingredient-level advice (:25-30) and demands marketplace links (:34-54) with no sponsored-ranking policy.
- **Implementation:** normalized catalog (SCHEMA-07/08) + extended tool + cart/wishlist/routine tools. **Dependencies:** SCHEMA-07/08, AI-004. **Acceptance:** agent can explain *why* a product fits, exclude a saved allergen, build a routine from real products and add items to the cart via tools.

### AI-008 — Error/fallback states incomplete · P2 / S · Broken/Partial
- **Current state:** web `fetch` never checks `res.ok` (`chat/page.tsx:523-532`) → 429/502 JSON read as a stream → empty assistant bubble; backend emits `error` frames (`main.py:334-336`) handled by both clients (`page.tsx:574-580`, `api.ts:319,334`); `finally:yield done` covers only the `try` from :304 — image prep failures escape; no retry/backoff/timeout/circuit breaker.
- **Implementation:** check HTTP status, retry with backoff, wrap the whole stream, friendlier fallbacks. **Acceptance:** a Gemini outage produces a visible error and retry, never an empty bubble.

### AI-009 — Rate limiting per-IP, duplicated, in-memory · P2 / S/M · Partial
- **Current state:** Next.js 15/min per IP (`lib/rate-limit.ts:10-13`; hardcoded header "15" at `chat/route.ts:22,112`), FastAPI 30/min per IP (`main.py:40-41,346-358`); both reset on restart/per-process; `rateLimit` Prisma model unused by them; no per-user quota or image-turn cost control.
- **Implementation:** shared persistent store, per-user quota, heavier limit for image turns. **Acceptance:** quotas survive restart; headers report actual limits.

### AI-010 — No feedback, human handoff or multilingual support · P2 / M · Missing
- **Current state:** web offers only copy (`chat/page.tsx:721-730`), mobile none; no thumbs up/down persistence; "see a dermatologist" is text only (`system_instruction.py:73-83`); no language detection/i18n; `INSTRUCTION` English-only; mobile persona hardcodes "Namaste"/"Nepal's climate" (`chat.tsx:68`).
- **Implementation:** message feedback field (in ChatMessage spec), `handoff_to_dermatologist` tool/ticket, i18n prompt variants. **Acceptance:** feedback is stored and reviewable; a handoff creates a trackable ticket.

### AI-011 — Skin-type/cart "personalization" is cosmetic on both clients · P2 / S/M · Mock-Hardcoded
- **Current state:** mobile `selectedSkinType` never leaves the component (`dashboard.tsx:42,397-414`); mobile home passes it to a separate local filter (`index.tsx:68`); web shop filter is local state (`shop/page.tsx:68`). No link to `User.skinType`.
- **Implementation:** same profile source for filter and agent (AI-003/004). **Acceptance:** changing the saved profile changes both catalog and chat behavior.

### AI-012 — Documentation/tooling drift · P3 / S · Partial
- **Current state:** `server/README.md` empty; `server/.env.example:15-18` accurately documents read-only DB; `_build_ilike_conditions()` dead code duplicating inline logic (`product_search.py:64-93` vs :178-225); SKILL.md:68 claims relevance ranking but sort is price ASC. No tests/evals for the agent (grep outside node_modules/.venv = none).
- **Implementation:** document tools, remove dead helper, add an eval set (query → expected products, allergy conflict, disclaimer). **Acceptance:** CI runs the eval set.

---

## D. Full AI agent spec

### Persistence (Postgres is source of truth; Redis only for counters/staging)

```prisma
enum SkinType { DRY OILY COMBINATION NORMAL SENSITIVE UNKNOWN }
enum ProfileSource { SELF_REPORTED IMAGE_ANALYSIS QUIZ AGENT_INFERRED }
enum ChatRole { USER ASSISTANT TOOL SYSTEM }

model ChatSession {
  id String @id @default(cuid()); userId String; title String?; summary String? @db.Text
  createdAt DateTime @default(now()); updatedAt DateTime @updatedAt
  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  messages ChatMessage[]
  @@index([userId, updatedAt])
}
model ChatMessage {
  id String @id @default(cuid()); sessionId String; role ChatRole; content String @db.Text
  reasoning String? @db.Text; toolCalls Json?; feedback String?; createdAt DateTime @default(now())
  session ChatSession @relation(fields: [sessionId], references: [id], onDelete: Cascade)
  attachments ChatAttachment[]
  @@index([sessionId, createdAt])
}
model ChatAttachment {
  id String @id @default(cuid()); messageId String; objectKey String; mimeType String; bytes Int
  consentAt DateTime; expiresAt DateTime?
  message ChatMessage @relation(fields: [messageId], references: [id], onDelete: Cascade)
}
model SkinProfile {                          // append-only version history
  id String @id @default(cuid()); userId String; version Int
  skinType SkinType?; concerns String[]; sensitivities String[]; allergies String[]; avoidList String[]
  confidence Float?; source ProfileSource; notes String? @db.Text
  confirmedByUser Boolean @default(false); createdAt DateTime @default(now())
  @@unique([userId, version])
}
model SkinAnalysis {
  id String @id @default(cuid()); userId String; profileId String?; sessionId String?
  findings Json; disclaimerShown Boolean @default(false); createdAt DateTime @default(now())
}
```

Replace `InMemoryRunner` with ADK `DatabaseSessionService` (or a thin Prisma-backed `BaseSessionService`) keyed by `(app_name, authenticated_user_id, session_id)`. Add `GET /api/chat/sessions`, `GET /api/chat/sessions/:id`, `DELETE …`, `POST …/clear`, `PATCH /api/chat/messages/:id/feedback`, `DELETE /api/chat/attachments/:id`, plus a retention job. Web: persistent history sidebar + New/Delete chat. Mobile: history list replacing the local-only reset button.

### Tool input/output schemas

```ts
get_skin_profile(user_id: string) -> {
  profile: {version, skinType, concerns[], sensitivities[], allergies[], avoidList[],
            confidence, source, confirmedByUser, notes} | null,
  recentAnalyses: Array<{id, createdAt, findings, disclaimerShown}>,
  updatedAt: string | null
}

update_skin_profile(args: {
  user_id: string,                 // INJECTED by server, never from model/client
  skin_type?: SkinType,
  concerns?: string[],
  sensitivities?: string[],
  allergies?: string[],
  avoid_list?: string[],
  confidence?: number,             // 0..1
  source: "self_reported" | "image_analysis" | "quiz" | "agent_inferred",
  notes?: string,
  confirmation_token?: string      // two-phase: propose → user confirms → commit
}) -> {profile, requiresConfirmation: boolean, confirmationToken?: string}

record_skin_analysis(args: {
  user_id, session_id, attachment_ids[], findings[], confidence_by_finding{},
  disclaimer_shown: boolean, escalation_advice?: string
}) -> {analysisId}

search_products(args: { /* existing fields */
  exclude_ingredients?: string[], certifications?: string[],
  sort_by?: "price_asc" | "price_desc" | "fit", fit_reasons?: boolean
}) -> {products: [{..., fitScore, fitReasons[], conflicts[]}], total}

build_routine(args: {user_id, concerns[], budget?, am_pm: "AM"|"PM"|"BOTH"})
  -> {steps: [{productId, slot, why}], conflicts[], totalPrice}

add_to_cart / add_to_wishlist  // user_id from server tool context, NEVER a tool argument
handoff_to_dermatologist(args: {reason, urgency}) -> {ticketId | referralText}
```

`update_skin_profile` **must be two-phase**: the agent proposes values; the UI shows a confirmation card (especially for allergies/sensitivities); only a confirmed token persists a new version. The FastAPI service calls `PATCH /api/skin-profile` / `GET /api/skin-profile/history` with the verified Better Auth session forwarded by the Next.js proxy (server-to-server key + session validation); it must never trust a client-supplied user id.

### Hydration design
1. On `create_session`, build `state` from `get_skin_profile`, last N analyses, allergies/avoid-list, wishlist ids, recent `OrderItem` product ids and a rolling `summary`; pass `create_session(..., state=...)`.
2. Render a compact "USER CONTEXT" block into `INSTRUCTION` via `before_model_callback`: skin type + confidence + source, active concerns, **allergies/avoid list first**, wishlist/purchase history, prior-chat summary.
3. Invalidate/refresh state after any `update_skin_profile` or `record_skin_analysis` commit in the same turn.
4. Never place raw PII (email, address, phone) in tool arguments or model context.

### Guided questionnaire (agent flow when the user is unsure)
Ask: how skin feels 30 minutes after cleansing (tight → dry, shiny T-zone → combination/oily), pore visibility and shine by afternoon, reaction history to fragrance/actives, current routine and sunscreen use, climate, pregnancy/prescription retinoids (safety gate). Summarize answers, show the inferred type + confidence, then call the two-phase `update_skin_profile` with `source: "quiz"` after confirmation.

### Image flow
Signed upload → private object storage with `objectKey` → consent checkbox with retention notice → quality/lighting signal (model-verified) → structured JSON `{condition,severity,confidence,location}` → disclaimer + escalation rule persisted in `SkinAnalysis` → per-photo records and progress timeline. Delete or wire `skin-analysis-modal.tsx`.

---

## Searched-and-absent list
`get_skin_profile`, `update_skin_profile`, `skinProfile`, `SkinProfile`, `SkinAnalysis`, quiz/questionnaire keys, source enum — `server/*.py`, `server/skills/**`, schema, both apps. `allerg`, `sensitiv`, `avoid`, `wishlist` (only unrelated marketing copy in `concerns-matrix.tsx:129-131`). `ChatSession`, `ChatMessage`, message/tool-call/title/feedback persistence. History list/resume/delete UI (`chat/page.tsx:382-855`, `chat.tsx:55-431`; `/api/chat` is POST-only). Image consent/retention/deletion/quality/MIME limits. Structured confidence/medical-disclaimer enforcement. `add_to_cart`, `add_to_wishlist`, `build_routine`, `handoff`, feedback, `multilingual`, `i18n`, `locale`. Onboarding route writing skin fields. Any import of `SkinAnalysisModal`. Agent tests/evals.
