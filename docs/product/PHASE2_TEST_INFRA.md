# E2E Test Infra: AfroLink Phase 2 (MVP Opérationnel)

## Test Philosophy
- **Opaque-box, requirement-driven**: All tests derive strictly from `ORIGINAL_REQUEST.md` (R1–R4, Sections 5.3–5.12, Section 22 Acceptance Criteria) and the public HTTP/SSR/CLI contracts in `PROJECT.md`. No test reads or depends on internal repository/service implementation details.
- **Methodology**:
  - **Category-Partition** (Tier 1: >=5 happy-path equivalence-class tests per feature area)
  - **Boundary Value Analysis & Negative Testing** (Tier 2: >=5 boundary/invalid-input/authorization/idempotency tests per feature area)
  - **Pairwise Combinatorial Testing** (Tier 3: >=23 cross-feature interactions across R1–R4)
  - **Real-World Workload Testing** (Tier 4: >=12 full Guangzhou/Foshan buyer, partner, and admin journeys)
- **Dual Execution Mode**:
  - **Route/SSR Mode (default)**: Exercises `apps/web` (`/api/v1/*`, `/[locale]/*`, `sitemap.ts`, `manifest.ts`) and `apps/admin` (`/api/admin/*`, `middleware.ts`, admin pages) through standard Web `Request`/`Response` invocations in deterministic local memory mode, plus child-process execution of `scripts/db-{backup,restore,rollback}.mjs`.
  - **Live HTTP Mode**: Activated when `E2E_BASE_URL` / `E2E_ADMIN_BASE_URL` are provided, running the identical test suite over real HTTP.

## Feature Inventory
| # | Feature Area | Source (Requirement & PROJECT.md) | Tier 1 | Tier 2 | Tier 3 |
|---|--------------|-----------------------------------|-------:|-------:|:------:|
| F1/F15a | Full-text search, autocomplete & empty-state suggestions | R1, Sec 5.3, Sec 22.1, F1, F15 | >=5 | >=5 | ✓ |
| F15b | Multi-facet filters, 4 sorts & listing detail (address, check date, trust) | R1, Sec 5.3–5.4, Sec 22.1, F9, F15 | >=5 | >=5 | ✓ |
| F15c | Synchronized list/map, clustering, single-shot distance & external map links | R1, Sec 5.4, F9, F15 | >=5 | >=5 | ✓ |
| F2/F16a | User account creation, profile update & deletion/anonymization | R2, Sec 22.2, F2, F10, F16 | >=5 | >=5 | ✓ |
| F16b | Favorites & custom saved lists | R2, Sec 5.5, Sec 22.2, F16 | >=5 | >=5 | ✓ |
| F3/F16c | Sourcing Trip (create, stages, reorder, private note privacy, share link, offline PWA) | R2, Sec 5.5, Sec 22.2, F3, F9, F16 | >=5 | >=5 | ✓ |
| F17a | Qualified requests across 6 verticals (sourcing, freight, interp, office, housing, company) | R3, Sec 5.6, F8, F17 | >=5 | >=5 | ✓ |
| F17b | Contact OTP verification, versioned consent & max-2 partner cap | R3, Sec 5.6, Sec 22.3, F4, F6, F17 | >=5 | >=5 | ✓ |
| F17c | 10-state lifecycle, contact masking before accept, `[Ref: AFL-...]` & Stage 10 feedback | R3, Sec 5.6, Sec 22.3–22.4, F6, F9, F17 | >=5 | >=5 | ✓ |
| F4/F18a | Partner claim, onboarding, accept/decline & idempotent credit ledger/metrics | R4, Sec 5.7, Tech AC #5, F4, F18 | >=5 | >=5 | ✓ |
| F18b | Eligible-interaction-only verified reviews & abuse reports | R4, Sec 5.8, Sec 22.4, F3, F9, F18 | >=5 | >=5 | ✓ |
| F11/F19 | Guides SEO (`/guides/[slug]`, `fr`/`en`, `hreflang`, JSON-LD, sitemap), legal, consent, notifications & PIPL analytics | R4, Sec 5.9/5.11, Sec 22.5, F11, F19 | >=5 | >=5 | ✓ |
| F20 | Admin auth, MFA `aal2` & staff RBAC guard (no direct DB access) | R4, Sec 5.12, F3, F10, F20 | >=5 | >=5 | ✓ |
| F21 | Admin listing lifecycle (publish/suspend/expire) & multilingual matrix | R4, Sec 5.12, Sec 22.4, F21 | >=5 | >=5 | ✓ |
| F22 | Admin request assignment (1–2 partners), objective invalidation, credit refund & top-up | R3, R4, Sec 5.12, Sec 22.4, F4, F22 | >=5 | >=5 | ✓ |
| F23 | Admin KYB verification (`<=120s` signed URLs), moderation queue, guides CMS & audit logs | R4, Sec 5.12, F3, F23 | >=5 | >=5 | ✓ |
| F5/F7 | Continuity scripts (`db-backup`, `db-restore`, `db-rollback`), pilot seed & RLS contracts | Tech AC #4, #6, F5, F7 | >=5 | >=5 | ✓ |

## Test Architecture
- **Test runner**: Dedicated Vitest E2E config (`tests/e2e/vitest.e2e.config.ts`) invoked via `pnpm test:e2e` (`vitest run --config tests/e2e/vitest.e2e.config.ts`), isolated from `pnpm test` (`vitest.config.ts` excludes `tests/e2e/**`).
- **Typecheck**: `pnpm typecheck` executes `turbo run typecheck && pnpm typecheck:e2e` (`tsc -p tests/e2e/tsconfig.json --noEmit`).
- **Harness modules (`tests/e2e/helpers/`)**:
  - `setup.ts` (deterministic local/memory env defaults), `driver.ts` (`createE2EClient`, `'route'` + `'http'` + injectable `fetchImpl`, `ScopedCookieJar`, auto `Idempotency-Key`), `auth.ts` (`signInAsVisitor`, `signInAsUser`, `signInAsPartner`, `signInAsAdmin`), `html.ts` (`extractHtmlLang`, `extractHreflangs`, `extractCanonical`, `extractJsonLd`, `extractMetaTags`, `assertNoLeakedPii`), `assertions.ts`, `fixtures.ts`, `shims/*`.
- **Pass/fail semantics**: Standard Vitest exit code `0` when all assertions pass; deterministic per-test isolation via fresh cookie jars and unique idempotency keys.
- **Directory layout**:
  - `tests/e2e/vitest.e2e.config.ts`
  - `tests/e2e/tsconfig.json` & `tests/e2e/env.d.ts`
  - `tests/e2e/helpers/` (`setup.ts`, `driver.ts`, `auth.ts`, `html.ts`, `assertions.ts`, `fixtures.ts`, `shims/*`)
  - `tests/e2e/smoke/` (harness & runner verification)
  - `tests/e2e/r1/` (search, filters, sort, map, listing detail)
  - `tests/e2e/r2/` (account, favorites, Sourcing Trip, share, offline/PWA)
  - `tests/e2e/r3/` (6-vertical requests, OTP, consent, max-2, masking, 10-state, feedback)
  - `tests/e2e/r4-public/` (partner claim/hub/credits, eligible reviews, guides SEO, legal, notifications, PIPL analytics)
  - `tests/e2e/r4-admin/` (admin MFA/RBAC, listings, assignment, refund, KYB, moderation, guides CMS, audit)
  - `tests/e2e/continuity/` (backup, restore, rollback scripts & RLS policy/seed checks)
  - `tests/e2e/tier3/` (cross-feature pairwise combinations)
  - `tests/e2e/tier4/` (real-world Guangzhou/Foshan journeys)

## Real-World Application Scenarios (Tier 4)
| # | Scenario | Features Exercised | Complexity |
|---|----------|--------------------|------------|
| 1 | West African electronics buyer in Guangzhou: search -> filter -> map -> favorite -> Sourcing Trip -> share (no private note) -> offline export | F1, F3, F9, F15, F16 | High |
| 2 | Textile importer sourcing request -> OTP verify -> versioned consent -> admin assign 2 partners -> masking check -> accept + credit debit -> 10-state completion -> Stage 10 feedback -> eligible review | F4, F6, F9, F17, F18, F22 | High |
| 3 | Freight & customs partner onboarding: claim listing -> upload KYB -> admin `aal2` review signed URL -> approve -> wallet top-up -> accept lead (idempotent replay) -> metrics update | F3, F4, F18, F20, F23 | High |
| 4 | Invalidated lead & credit refund workflow: unverified/fake lead flagged -> admin objective invalidation -> idempotent credit refund -> audit log verification | F4, F9, F22, F23 | Medium |
| 5 | Blocked user & unauthorized role escalation defense: blocked user denied -> `aal1` admin denied -> `support` denied publish -> `moderator` vs `admin` boundaries | F3, F10, F20, F21, F23 | High |
| 6 | Multilingual SEO & guide discovery journey: `/fr/guides/[slug]` -> `hreflang` switch `/en/guides/[slug]` -> `Article` JSON-LD -> `sitemap.xml` -> legal/consent -> follow-through to request | F11, F19 | Medium |
| 7 | Admin listing lifecycle: create multilingual listing (`fr`/`en`/`pt`/`zh-CN`) -> publish -> appears in search -> suspend -> disappears from public search -> expire -> audit trail | F15, F21, F23 | High |
| 8 | Account deletion & GDPR/PIPL anonymization: user creates favorites, trips, requests, reviews -> deletes account -> PII anonymized, private data unreachable, audit retained | F2, F3, F11, F16 | High |
| 9 | Multi-vertical corporate setup bundle: company accompaniment + office + business housing + interpretation requests across Guangzhou/Foshan with distinct vertical payloads | F8, F17 | Medium |
| 10 | Abuse report & moderation loop: visitor reports inaccurate listing -> admin moderation queue -> decision recorded -> listing trust/status updated -> audit log | F3, F18, F23 | Medium |
| 11 | Continuity & disaster recovery drill: `db-backup.mjs` -> mutate/corrupt state -> `db-restore.mjs` -> `db-rollback.mjs --verify` with checksum verification | F7 | Medium |
| 12 | Partner decline & second-partner reassignment within max-2 cap: Partner A declines -> no credit debit -> Partner B accepts -> credit debited once -> contact revealed with `[Ref: AFL-...]` | F4, F6, F17, F18, F22 | High |

## Coverage Thresholds
- Tier 1: >=5 happy-path tests per feature area (total >=85)
- Tier 2: >=5 boundary/invalid-input/security tests per feature area (total >=85)
- Tier 3: >=23 pairwise cross-feature combination tests
- Tier 4: >=12 realistic Guangzhou/Foshan application scenarios
- Total target: >=205 opaque-box E2E tests
