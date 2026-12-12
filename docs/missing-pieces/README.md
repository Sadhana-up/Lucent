# MISSING_PIECES — detail index

These files hold the full, evidence-backed findings behind [`MISSING_PIECES.md`](../../MISSING_PIECES.md) at the repository root. Read that file first for the executive summary, repo map, feature matrix, SCHEMA-xx verdicts, proposed API list, roadmap and appendix.

| File | Contents |
|---|---|
| [01-data-model.md](01-data-model.md) | SCHEMA-01…24 expanded, `DATA-028…030`, Section-5 domain-data coverage, full Prisma snippets + migration notes |
| [02-api.md](02-api.md) | Full endpoint inventory (39 endpoints), unmatched calls, `API-001…027` |
| [03-web-buyer.md](03-web-buyer.md) | `BUY-001…020` |
| [04-web-seller.md](04-web-seller.md) | `SELL-001…012` (catalog deep-dive first) |
| [05-web-admin.md](05-web-admin.md) | `ADMIN-001…012` |
| [06-mobile.md](06-mobile.md) | `MOB-001…019`, screen inventory, parity matrix |
| [07-ai-chat.md](07-ai-chat.md) | `AI-001…012`, architecture/data-flow, tool inventory, full AI agent spec |
| [08-seeder.md](08-seeder.md) | `SEED-001…016`, coverage matrix, full seeder redesign spec |
| [09-cross-cutting.md](09-cross-cutting.md) | `XCUT-001…027`, competitive benchmark with URLs, ranked differentiators |

**Conventions:** Severity **P0** blocks launch · **P1** needed for credible MVP · **P2** important · **P3** differentiator. Effort **S/M/L**. Status **Missing / Partial / Broken / Mock-Hardcoded / Unverified**. Aliases list duplicate IDs from other workstreams — treat the primary ID as canonical. Static analysis only; nothing was executed against a live database or device.

---

## Follow-up implementation status (2026-11-27)

The working tree now implements part of Phase 1. The original findings above are the audit baseline; the list below is the current state.

**Done and verified**
- `SCHEMA-*` / `DATA-028`: a migration (`prisma/migrations/20261127120000_align_schema_with_current_models`) now brings a fresh DB from the committed migration history to the current schema (cart/wishlist/recent/audit/order-event tables, decimal money, snapshots, Restrict cascades). It backfills order-line snapshots and dedupes legacy reviews before adding constraints. Clean-DB `migrate deploy` + `migrate diff` both report no drift.
- `ADMIN-001`, `SELL-007`, `API-007`, `ADMIN-002`: signup no longer accepts `initialRole`; `POST /api/products` requires an existing **verified** seller profile; public product GET filters unverified sellers; unverified sellers' seeded products are DRAFT.
- `BUY-007`, `SCHEMA-02` (partial): all sign-in/sign-up paths (email, Google, OTP) plus a server-side guard in `proxy.ts` send un-onboarded customers to `/onboarding`; onboarding is a server page wrapping a client form.
- `SCHEMA-19`, `API-009`, `API-002`, `API-022`: stock is claimed atomically; expired unpaid reservations are cancelled and stock released by a throttled lazy sweep on `GET /api/products`; buyer cancel releases reserved stock once.
- `BUY-004`, `SCHEMA-23`, `XCUT-024` (partial): server-side cart/wishlist with a wishlist button on product cards and `/shop/wishlist`.
- `BUY-007` / `XCUT-015` (partial): saved skin type/concerns now re-rank dashboard recommendations.
- Dead mock components (routine builder, concerns matrix, skin-analysis modal, journey slider, daily checklist and other zero-import modules) were removed rather than left as fake UI. Fake 5.0 ratings, "Dermatologist Approved" and "Fast Verified Shipping" claims were removed.
- `next.config.ts` no longer sets `typescript.ignoreBuildErrors`.
- **Daily Routine Builder (new)**: persisted `Routine` / `RoutineStep` / `RoutineCompletion` models + migration
  (`20261127130000_add_daily_routines`), catalog-backed API under `/api/routines`, and `/shop/routine`
  with AM/PM steps, profile-based starter routine, ingredient-conflict audit, daily check-offs, streak,
  reorder, notes, suggestions and "add all to cart". Every "Routine Builder" link in the navbar,
  buyer dashboard and landing page now points to `/shop/routine`.

**Still open (see the finding IDs for detail)**
- Mobile (`MOB-001…019`) and AI/chat (`AI-001…012`) are untouched; chat remains single-tenant and in-memory.
- Row statuses/roles remain strings (no enums/checks); no per-product SEO, legal/help pages or cookie consent.
- Payments/refunds remain DB-only; no webhook, Khalti refund, COD notification or shipping/tax in totals.
- Seeder ops debt (production guard, reset command, three category fixtures, CI drift check) remains.

**Verification commands**
```bash
npx prisma validate
npx prisma migrate deploy            # fresh DB; then `npx prisma migrate status`
npx tsc --noEmit
npm run build
npm run verify:onboarding            # assert-based, cleans up after itself
npm run verify:seller               # dev DB only; mutates then removes test rows
npm run verify:reservations          # run on an isolated DB (sweeps all expired unpaid orders)
npm run verify:routines              # isolated DB recommended; creates then removes test rows
```
All three verify scripts were executed successfully; `npm run build` passes with TypeScript errors enabled. Runtime behaviour (browser flows, live Khalti/Gemini) was not exercised.
