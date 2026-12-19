# Project: AfroLink Phase 2 (MVP Opérationnel)

## Architecture
- **Monorepo topology (`pnpm@10.6.5` + `Turborepo`)**:
  - `supabase/`: PostgreSQL 15 + PostGIS + `pg_trgm` + `unaccent` + `pgcrypto` migrations (`0001..0008+`), `seed.sql`, and `pgTAP` RLS/RPC test suite (`supabase/tests/rls_authorization.test.sql`).
  - `scripts/`: Executable database continuity scripts (`db-backup.mjs`, `db-restore.mjs`, `db-rollback.mjs` + shell/PowerShell entrypoints) supporting both live `pg_dump`/`pg_restore`/SQL rollback and deterministic local snapshot verification.
  - `packages/`:
    - `config`: Zod-validated client/server env schemas, `assertServerRuntime`, WCAG design tokens.
    - `utils`: WGS-84 <-> GCJ-02 geodesy, PII/IP masking & redaction, AES-256-GCM field encryption (`ORG_REGISTRATION_ENCRYPTION_KEY`), `Idempotency-Key` validation, `AFL-YYYY-XXXXXX` tracking references, SHA-256 consent hashing.
    - `i18n`: `fr` / `en` public locales (`pt`, `zh-CN` admin/translation fallback), complete Phase 2 dictionaries, date formatting, localized content picker.
    - `schemas`: Zod contracts for all R1–R4 entities, API payloads, 6-vertical requests, 10-state transitions, max-2 consents, partner claims/credits/metrics, KYB, moderation, guides, notifications, analytics.
    - `domain`: 10-state lead lifecycle machine, trust rules independent of sponsoring (`evaluateEffectiveTrustLevel`, `isEligibleForLeadMatching`), coordinate/map adapters, JSON-LD (`LocalBusiness`, `Article`), `openNow` (`Asia/Shanghai`), search reformulations, marker clustering, trip sanitization & offline bundle, contact masking & review eligibility gates.
    - `observability`: Pseudonymized structured logger, PIPL-compliant analytics sanitizer (`FORBIDDEN_ANALYTICS_KEYS`), analytics sink & partner metrics rollup.
    - `auth`: Staff RBAC matrix + MFA `aal2` enforcement, Supabase SSR/JWT + signed local-test session resolver (`resolveRequestActor`), server-only `createServiceRoleClient`, org membership role checks (`owner`/`manager`/`staff`).
    - `database`: Server-only Drizzle schema covering all 47+ SQL tables + dual-mode repository layer (**Postgres/Drizzle** when `DATABASE_URL` is configured + **In-Memory Transactional Adapter** seeded with pilot Guangzhou/Foshan data when running without live Postgres, enforcing identical RLS actor isolation, credit ledger atomicity, idempotency deduplication, and contact masking).
    - `api-client`: Typed TanStack Query + fetch client enforcing `Idempotency-Key` and `X-Request-Id` across all `/api/v1/*` routes.
    - `ui-web` / `ui-mobile`: Reusable WCAG-compliant UI components.
  - `apps/web`: Next.js 15 App Router public & partner web app (`/[locale]`), responsive mobile-first PWA (`manifest.ts`, icons, `sw.js` offline Sourcing Trip support), `/api/v1/*` Route Handlers, SEO (`hreflang`, canonical, JSON-LD, dynamic `sitemap.ts`).
  - `apps/admin`: Next.js 15 Back-Office protected by `middleware.ts` + server-side staff RBAC + MFA `aal2`, `/api/admin/*` handlers (no direct client DB access), full `audit_logs` recording.
  - `apps/mobile`: Expo SDK 53 + Expo Router kept in sync with `@afrolink/schemas`, `@afrolink/api-client`, `@afrolink/i18n`, `@afrolink/ui-mobile` and passing `pnpm typecheck` + unit tests; primary mobile MVP delivery via `apps/web` mobile-first PWA (because no EAS/Apple/Google signing credentials or remote Supabase keys are provisioned).
- **External Service Strategy (No Remote Credentials)**:
  - Clean provider interfaces (`ContactVerificationProvider`, `NotificationTransport`, `PrivateDocumentStorage`, `AntivirusScanner`) with production Supabase/HTTP adapters and deterministic local/sandbox adapters (never bypassing domain/security rules).
  - Interactive map renders via a zero-external-CDN SVG/canvas clusterable map widget in `@afrolink/ui-web` synchronized with the listing list + single-shot geolocation opt-in / chosen reference point (zero continuous tracking) + Amap, Apple Maps, and Google Maps external deep links.

## Code Layout
- `supabase/migrations/0001..0008_*.sql` — SQL schema, RLS, triggers, RPCs
- `supabase/seed.sql` — Pilot Guangzhou/Foshan & RBAC seed data
- `supabase/tests/rls_authorization.test.sql` — `pgTAP` security & RPC test suite
- `scripts/db-{backup,restore,rollback}.mjs` — Executable backup, restore, and rollback scripts
- `packages/{config,utils,i18n,schemas,domain,observability,auth,database,api-client,ui-web,ui-mobile}/src/**` — Shared packages & unit tests (`*.test.ts`)
- `apps/web/app/**` & `apps/web/public/**` — Public & Partner App Router pages, `/api/v1/**` routes, PWA assets, tests (`*.test.ts`/`*.test.tsx`)
- `apps/admin/app/**` — Back-Office App Router pages, `/api/admin/**` routes, middleware, tests (`*.test.ts`/`*.test.tsx`)
- `apps/mobile/{app,src}/**` — Expo Router app synced with shared API client/schemas + unit tests
- `tests/e2e/**` — Requirement-driven opaque-box E2E suite (Tiers 1–4) + Tier 5 adversarial tests (owned by E2E Testing Track & Final Milestone)
- `docs/api/openapi.yaml` & `docs/runbooks/database-backup-and-release-rollback.md` — API & operational documentation

## Feature Inventory
Every Survey feature assigned a milestone (none unassigned).

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| F1 | SQL search vector, trigram & updated_at triggers | Auto-populate `listings.search_vector` (`listings`/`translations`/`aliases`), add `pg_trgm` indexes, attach `touch_updated_at` triggers | M1 | survey_2 |
| F2 | Account creation & deletion SQL/FK fixes | `auth.users` -> `profiles` trigger, `ON DELETE SET NULL` on `profiles(id)` FKs, `delete_user_account_and_anonymize` RPC | M1 | survey_2 |
| F3 | RLS security fixes & Storage policies | Fix `trip_items.private_note` anon leak (`get_shared_trip_by_token`), protect `profiles.is_blocked`, constrain `claims`/`reports` INSERTs, hide `organizations.registration_no_encrypted`, add `notifications`/`request_events`/`storage.objects` policies | M1 | survey_2 |
| F4 | Idempotency, credit refund/topup RPCs & max-2 cap | `idempotency_keys`, `contact_events`, `request_feedback`, `analytics_events` tables; fix `accept_assignment_and_debit_credits` (`credit_cost = 0` + key-assignment check); add `refund_assignment_credits`, `credit_organization_wallet`, max-2 active assignment trigger | M1 | survey_2 |
| F5 | Pilot seed data & expanded `pgTAP` suite | Seed permissions, category translations, pilot Guangzhou/Foshan orgs/listings/contacts/hours/trust_signals/guides/wallets; expand `rls_authorization.test.sql` | M1 | survey_2 |
| F6 | Config, crypto & tracked channel utils | Phase 2 env config keys, AES-256-GCM encryption (`ORG_REGISTRATION_ENCRYPTION_KEY`), `computeConsentTextHash`, WeChat/email tracked message builders, cursor helpers | M1 | survey_1, survey_2 |
| F7 | Backup, restore & rollback scripts + verification | Executable `scripts/db-{backup,restore,rollback}.mjs` + reproducible Vitest backup/restore/rollback tests & updated runbook | M1 | survey_1, survey_2 |
| F8 | Complete Phase 2 Zod contracts (`@afrolink/schemas`) | Schemas for R1 autocomplete/detail, R2 account/favorites/trips/offline, R3 6-vertical/OTP/consent/10-state/feedback, R4 claims/partner/credits/admin/KYB/moderation/guides/notifications/analytics | M2 | survey_1, survey_3 |
| F9 | Domain business rules (`@afrolink/domain`) | `isListingOpenNow` (`Asia/Shanghai`), search reformulations, marker clustering, `sanitizeSharedTrip`, `buildOfflineTripBundle`, `projectLeadForPartner` (masking + `[Ref: AFL-...]`), `assertRefundEligibility`, `assertReviewEligibility`, guide JSON-LD & `hreflang` | M2 | survey_1, survey_2 |
| F10 | Auth actor resolution & org RBAC (`@afrolink/auth`) | `resolveRequestActor` (JWT + `aal` + roles + org memberships + `is_blocked`), `createServiceRoleClient`, `hasOrgPermission`/`assertOrgPermission` | M2 | survey_2, survey_3 |
| F11 | Complete i18n (`fr`/`en`) & PIPL observability | Full `fr`/`en` dictionaries for R1–R4, legal, errors; analytics event sink & partner metrics rollup + unit tests | M2 | survey_1, survey_3 |
| F12 | Full Drizzle schema (47+ tables) & dual-mode repositories (`@afrolink/database`) | Map all tables in `schema.ts`; implement Postgres/Drizzle + In-Memory transactional repositories (Catalog PostGIS/FTS/sort, Account/Favorites/Trips, Requests/10-state/Consent/Verify, Partner/Credits/Refunds, Trust/Moderation, Guides, Notifications, Audit, Analytics, Idempotency) | M2 | survey_1, survey_2 |
| F13 | Complete API client & OpenAPI spec (`@afrolink/api-client`, `openapi.yaml`) | All R1–R4 client methods + filter/geo/sort/cursor params + mandatory `Idempotency-Key` + updated OpenAPI 3.1.0 | M2 | survey_1, survey_3 |
| F14 | Web UI component library (`@afrolink/ui-web`) | Accessible components: search + autocomplete, multi-facet filter bar, empty state suggestions, synchronized list/clusterable map, favorite/trip builder/reorder/offline export, 6-type request wizard + OTP + consent + timeline, partner widgets, consent banner | M3 | survey_1, survey_3 |
| F15 | Catalog search, filters, map, listing detail (`/api/v1/catalog/*`, `/[locale]`, `/places/[slug]`) | FTS/trigram search, autocomplete, all R1 filters & 4 sorts, list/map sync + clustering, single-shot distance/chosen point (no continuous tracking), external Amap/Apple/Google links, live contacts/hours/media/trust/reviews, report modal | M3 | survey_3 |
| F16 | User account, favorites, Sourcing Trip & offline PWA (`apps/web`) | Supabase/local auth (`/auth/sign-in`, `/auth/callback`), `/account` + deletion, `/saved` favorites & lists, `/trips/[id]` reorder/private note/share link, `/trips/share/[token]` read-only (no private note), offline export + PWA icons & `sw.js` | M3 | survey_3 |
| F17 | Qualified requests 6 verticals & 10-state lifecycle (`apps/web` + `/api/v1/requests/*`) | Interactive 6-type wizard (`/request`), `/requests/[id]` timeline, contact OTP verification, versioned consent (max 2 partners), partner contact masking before accept, tracked ref IDs, transitions across 10 states, Stage 10 feedback | M3 | survey_3 |
| F18 | Partner claim, onboarding, Partner Hub & verified reviews (`apps/web`) | `/claim/[slug]`, `/partner/**` (accept/decline with idempotent credit debit, status updates, credit ledger & balance, metrics, listing updates), eligible-interaction review submission & listing display | M3 | survey_3 |
| F19 | Public guides SEO, notifications, analytics, legal & `apps/mobile` alignment | `/guides` & `/guides/[slug]` (`fr`/`en`, `hreflang`, `Article` JSON-LD, dynamic `sitemap.ts`), `<html lang={locale}>`, per-page metadata, `/legal/{mentions,privacy,terms}`, `/consent`, notifications bell & API, analytics endpoint, `apps/mobile` API-client alignment + tests | M3 | survey_3 |
| F20 | Admin auth, MFA `aal2` & RBAC enforcement (`apps/admin`) | `middleware.ts` + server guard enforcing staff role + `aal2`, `/auth/sign-in`, `/auth/mfa`, zero direct DB access | M4 | survey_3 |
| F21 | Admin listing lifecycle & multilingual matrix (`apps/admin`) | `/listings` & `/api/admin/listings*`: create/edit, translations (`fr`/`en`/`pt`/`zh-CN`), publish/suspend/expire without direct DB access, audit log | M4 | survey_3 |
| F22 | Admin request assignment (1–2 partners) & invalidation/refund (`apps/admin`) | `/requests` & `/api/admin/requests*`: manual/semi-auto matching to 1–2 eligible partners (independent of sponsoring), objective invalidation + idempotent credit refund, credit wallet top-up | M4 | survey_3 |
| F23 | Admin KYB verification, moderation, guides CMS & audit logs (`apps/admin`) | `/verifications` (KYB + claims queue, `<=120s` signed URLs), `/moderation` (reports + eligible reviews), `/guides` (multilingual guide CMS), `/audit` (live `audit_logs` + role management) | M4 | survey_3 |
| F24 | Requirement-driven opaque-box E2E test suite (Tiers 1–4) | Independent `TEST_INFRA.md`, HTTP/UI E2E runner & full Tiers 1–4 suite covering all 23 features, publishing `TEST_READY.md` | E2E Track | survey_3 |
| F25 | Final verification & Tier 5 adversarial hardening | Pass 100% E2E Tiers 1–4, verify builds/typecheck/tests/pgTAP/backup-restore, execute Tier 5 Challenger coverage hardening | M5 | survey_1, survey_3 |

## Milestones
| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | SQL Hardening, Seed, `pgTAP`, Utils & Continuity Scripts | `supabase/migrations/0008*`, `supabase/seed.sql`, `supabase/tests/rls_authorization.test.sql`, `packages/config`, `packages/utils`, `scripts/db-{backup,restore,rollback}.mjs` + tests | none | DONE (a94d24f8; `0008`, `seed.sql`, `pgTAP` 81 assertions, `config`, `utils`, `scripts/db-*`, 31/31 Vitest pass) |
| M2 | Contracts, Domain, Auth, Observability & Dual-Mode Database | `packages/{schemas,domain,auth,i18n,observability,database,api-client}`, `docs/api/openapi.yaml` + comprehensive unit/integration tests | M1 | DONE |
| M3 | Public Web, Partner Portal, Web UI & Mobile Alignment | `packages/ui-web`, `apps/web` (all `/[locale]/*` pages, `/api/v1/*` routes, PWA, SEO/legal, tests), `packages/ui-mobile`, `apps/mobile` alignment + tests | M2 | DONE |
| M4 | Back-Office Administration (`apps/admin`) | `apps/admin` (middleware + MFA `aal2`/RBAC, `/api/admin/*`, `/dashboard`, `/listings`, `/requests`, `/verifications`, `/moderation`, `/guides`, `/audit`, `/bookings`, `/billing`) | M2 | DONE |
| E2E | E2E Testing Track (Opaque-Box Tiers 1–4) | `TEST_INFRA.md`, opaque-box E2E test harness & Tiers 1–4 test suite | none (parallel) | DONE (`21/21` suites, `241/241` E2E tests verified on `896627d`) |
| M5 | Verticals B2B & Meituan, Partner Plans & Store Compliance (merged) | Freight/Sourcing/Interpreters (WSM-HC + unified currency), Meituan Hotels/Restaurants, Offices/Advisory, KYB uploads, Expo Push, `partner_subscriptions`, P1 compliance, security hardening | M3, M4 | DONE (`main` @ `e52c338`) |
| M6 | Production Cloud Go-Live & Store Releases | Custom domain HTTPS, Resend domain verification, `AFROLINK_ENV=production` (`postgres`/`supabase`/`live`), Play Store `.aab`, App Store `.ipa`, China APK | M5 | PENDING — see [PRODUCTION_READINESS.md](../PRODUCTION_READINESS.md) |

## Interface Contracts

### `@afrolink/database` Dual-Mode Repository Factory
```ts
export type DatabaseExecutionMode = 'postgres' | 'memory';
export interface RepositoryContext {
  mode: DatabaseExecutionMode;
  actor: RequestActor | null; // null = anonymous visitor
  requestIp?: string;
  requestId?: string;
}
export function createRepositories(ctx: RepositoryContext): {
  catalog: CatalogRepository;
  account: AccountRepository;
  requests: RequestRepository;
  partners: PartnerRepository;
  trust: TrustModerationRepository;
  content: ContentRepository;
  notifications: NotificationRepository;
  audit: AuditRepository;
  analytics: AnalyticsRepository;
  idempotency: IdempotencyRepository;
};
```
- **Error Handling**: Typed `DomainError` (`code`: `'UNAUTHORIZED' | 'FORBIDDEN' | 'MFA_REQUIRED' | 'NOT_FOUND' | 'CONFLICT' | 'VALIDATION_ERROR' | 'IDEMPOTENCY_CONFLICT' | 'INSUFFICIENT_CREDITS' | 'RATE_LIMITED'`, `httpStatus`, `message`, `details?`).

### `@afrolink/auth` Actor Resolution
```ts
export interface RequestActor {
  userId: string;
  email?: string;
  aal: 'aal1' | 'aal2';
  isBlocked: boolean;
  staffRoles: StaffRoleKey[];
  orgMemberships: Array<{ organizationId: string; role: 'owner' | 'manager' | 'staff' }>;
}
export async function resolveRequestActor(request: Request): Promise<RequestActor | null>;
export function assertStaffPermission(actor: RequestActor | null, permission: StaffPermission): RequestActor;
export function assertOrgPermission(actor: RequestActor | null, organizationId: string, minRoles?: Array<'owner' | 'manager' | 'staff'>): RequestActor;
```
- **Session Transport**: Supports Supabase SSR cookies / `Authorization: Bearer <jwt>` AND HMAC-signed dev/local session cookies (`afrolink_session`, signed with `WEBHOOK_SIGNING_SECRET` when `AFROLINK_ENV !== 'production'` or local auth mode is active) so auth/MFA `aal2`/RBAC works identically in production Supabase and local/CI test environments without remote credentials.

### HTTP `/api/v1/*` & `/api/admin/*` Contracts
- Every mutating endpoint (`POST`, `PUT`, `PATCH`, `DELETE`) REQUIRES header `Idempotency-Key` (12–128 chars via `normalizeIdempotencyKey`), stored scoped by `(actorId ?? 'anon', method, path, key)` with payload hash verification (`409 IDEMPOTENCY_CONFLICT` on key reuse with different body; replay cached response on identical retry).
- `apps/web` routes under `/api/v1/`:
  - `GET /api/v1/catalog/listings`, `GET /api/v1/catalog/autocomplete`, `GET /api/v1/catalog/listings/[slug]`
  - `GET/POST /api/v1/listings/[slug]/reviews`, `POST /api/v1/reports`
  - `POST /api/v1/auth/session`, `DELETE /api/v1/auth/session`, `GET /api/v1/me`, `PATCH /api/v1/me`, `POST /api/v1/me/delete`
  - `GET/POST /api/v1/consents`
  - `GET/POST/DELETE /api/v1/favorites`
  - `GET/POST /api/v1/trips`, `GET/PATCH/DELETE /api/v1/trips/[id]`, `POST /api/v1/trips/[id]/items`, `PATCH /api/v1/trips/[id]/reorder`, `GET /api/v1/trips/share/[token]`, `GET /api/v1/trips/[id]/offline`
  - `GET/POST /api/v1/requests`, `GET /api/v1/requests/[id]`, `POST /api/v1/requests/[id]/verify-contact`, `POST /api/v1/requests/[id]/consent`, `POST /api/v1/requests/[id]/transition`, `POST /api/v1/requests/[id]/feedback`
  - `POST /api/v1/claims`
  - `GET /api/v1/partner/assignments`, `POST /api/v1/partner/assignments/[id]/accept`, `POST /api/v1/partner/assignments/[id]/decline`, `POST /api/v1/partner/assignments/[id]/status`, `GET /api/v1/partner/credits`, `GET /api/v1/partner/metrics`, `GET/PATCH /api/v1/partner/listings`
  - `GET /api/v1/guides`, `GET /api/v1/guides/[slug]`
  - `GET/PATCH /api/v1/notifications`, `POST /api/v1/analytics/events`
- `apps/admin` routes under `/api/admin/`:
  - `POST/DELETE /api/admin/auth/session`, `POST /api/admin/auth/mfa`
  - `GET/POST /api/admin/listings`, `PATCH /api/admin/listings/[id]`, `POST /api/admin/listings/[id]/status`
  - `GET /api/admin/requests`, `POST /api/admin/requests/[id]/assign`, `POST /api/admin/requests/[id]/invalidate-refund`
  - `GET /api/admin/verifications`, `POST /api/admin/verifications/[caseId]/decide`, `GET /api/admin/verifications/documents/[docId]/signed-url`
  - `GET /api/admin/moderation`, `POST /api/admin/moderation/decide`
  - `GET/POST /api/admin/guides`, `PATCH /api/admin/guides/[slug]`
  - `POST /api/admin/credits/topup`
  - `GET /api/admin/audit`, `POST /api/admin/roles`

### Continuity Scripts Contract (`scripts/`)
- `node scripts/db-backup.mjs --out <dir> [--mode pg|snapshot]` -> produces timestamped backup artifact + SHA-256 checksum manifest.
- `node scripts/db-restore.mjs --in <artifact> [--target <db_or_state>]` -> restores and verifies table/row/checksum integrity.
- `node scripts/db-rollback.mjs --to <migration_or_snapshot> [--verify]` -> executes/verifies rollback cleanly.

---

## Completed Vertical Expansions Merged into Phase 2 Tracking (`main` @ `e52c338`)

> [!NOTE]
> The standalone planning documents `freight-sourcing-interpreters-plan.md` and `meituan-hotels-restaurants-plan.md` were **100% implemented, verified, and merged below** on 2026-12-19 so Phase 2 has a single consolidated tracking file. For remaining **production Go-Live** items (domain, Resend domain verification, Play Store, App Store), see [PRODUCTION_READINESS.md](../PRODUCTION_READINESS.md).

### A. Piliers B2B : Freight, Sourcing & Interprètes — **TERMINÉ ✅**

- **Algorithme & Tarification (`@afrolink/domain`, `@afrolink/schemas`) :**
  - Schémas Zod stricts : `freightProfileSchema` (`currency`, `cityRates`, `tariffGrid`, `africaOffices`), `sourcingProfileSchema`, `interpreterProfileSchema` + tests (`packages/schemas/src/b2b-profiles.test.ts`).
  - Algorithme **WSM-HC** (contraintes dures + score composite pondéré `M_fit 35%`, `T_trust 25%`, `R_rating 15%`, `P_price 15%`, `D_geo 10%`) et calculateurs déterministes (`packages/domain/src/b2b-matching.ts`, `b2b-matching.test.ts`).
  - Moteur unifié **1 pays = 1 devise locale** (`packages/domain/src/freight-pricing.ts`) avec filtres 1 ligne **Pays → Ville → Mode** (`Air Cargo`, `Express`, `Sea LCL`).
  - **`sea_fcl` / `Sea FCL` intégralement supprimé** sur les schémas, seeds, Web/PWA, Mobile, Admin et Supabase Cloud (`761ea08`).
- **Catalogue (11 fiches B2B dans `seed-data.ts`, `pilot-listings.ts` & Supabase Cloud) :**
  - **5 transitaires complets** (tous dotés de `currency`, `cityRates` et `tariffGrid` natifs depuis `5ebe4bb`) : *Krichda Services* (FCFA), *ISA Logistics* (USD/XAF/XOF), *Sahel Pearl Cargo* (XOF/XAF), *AirBridge Cargo Shenzhen* (USD/XOF) et *Atlantic Port Maritime* (XAF/USD/XOF).
  - **3 bureaux Sourcing & Contrôle Qualité** (commission `%`, MOQ, inspection QC).
  - **3 interprètes** (paires de langues, tarif journalier ville / hors ville).
- **Vues dédiées & Mini-modals directs (`/api/v1/bookings` + alerte Resend) :**
  - Web/PWA : `freight-detail-view.tsx`, `sourcing-detail-view.tsx`, `interpreter-detail-view.tsx`.
  - Mobile : `mobile-freight-section.tsx`, `mobile-sourcing-section.tsx`, `mobile-interpreter-section.tsx` (parité 1:1 PWA).
- **Admin Panel (`apps/admin`) :**
  - `admin-b2b-profile-editor.tsx` (4ᵉ onglet contextuel CRUD : corridors, devise ISO, ville, grille tarifaire produit, services Sourcing/QC, langues & tarifs Interprètes) + filtres B2B dans `/bookings`.

### B. Hôtels, Appartements & Restaurants (Modèle Meituan) — **TERMINÉ ✅**

- **Schémas & Catalogue (3 logements + 3 restaurants dans `seed-data.ts`, `pilot-listings.ts` & Supabase Cloud) :**
  - `accommodationProfile` (`propertyType`, `foreignGuestRegistration` 涉外登记, `checkIn`/`checkOut`, `amenities`, `units[]`, politique d'hôtel) et `restaurantProfile` (`cuisineTags`, `halalCertified`, `avgSpendCny`, `privateRoomAvailable`, `dishes[]`, horaires & créneaux modifiables) + tests (`packages/schemas/src/meituan-profiles.test.ts`).
  - 6 fiches enrichies/créées : *Xiaobei Horizon Business Hotel*, *Pazhou Pearl Serviced Apartments*, *Lecong Trade Suites & Hotel*, *Table Teranga Xiaobei*, *Sanyuanli Dakar Grill & Lounge*, *Addis & Atlas Business Dining*.
- **Vues dédiées & Réservation directe (`/api/v1/bookings` + popup contacts directs + alerte Resend) :**
  - Web/PWA : `accommodation-detail-view.tsx` (multi-chambres, calendrier entrée ≥ 12h / sortie ≤ 14h, politiques) et `restaurant-detail-view.tsx` (plats phares FR/EN + chinois, réservation ≤ 1 mois).
  - Mobile : `mobile-accommodation-section.tsx`, `mobile-restaurant-section.tsx` (parité 1:1 PWA).
  - Extension Offices & Business Services : CTA rapide `bookingType: 'office'` avec avertissement légal/bancaire honnête.
- **Filtres 1-clic & Admin Panel (`apps/admin`) :**
  - Sous-filtres Meituan (Web & Mobile) : `Hôtels`, `Appartements`, `Passeport OK`, `≤ ¥300/nuit`, `Mensuel`, `Halal`, etc. + badges prix `¥/nuit` & `¥/pers`.
  - `admin-meituan-profile-editor.tsx` (4ᵉ onglet CRUD : chambres, plats, politiques hôtel, horaires et créneaux restaurants) + filtres dans `/bookings`.

### C. Autres Jalons Complétés Après Phase 2 Initiale (`main` @ `e52c338`)

- **Partenaires, KYB & Plans B2B (`b6be1af`, `08f92ea`, `1cbb091`, `0021950`) :**
  - Buckets Supabase Storage `kyb-documents` (privé, ≤ 120s) & `partner-media` (public), upload direct Web/Mobile, QR WeChat réels (`wechatQrUrl`), 3 KPIs de visibilité honnêtes.
  - Table Supabase `public.partner_subscriptions` (RLS), 4 plans (`Starter $0`, `Verified $79`, `Growth $199`, `Business $399`) en carrousel mobile 2 colonnes avec flèches `‹`/`›`, alerte Resend Admin, activation 1-clic dans `/billing` (`sales:manage_credits`), rate-limiting & auth `401` sur `GET`.
- **Notifications Push & Conformité P1 (`5ebe4bb`) :**
  - Tables `user_push_tokens` & `notification_preferences`, fan-out Expo Push avec fallback silencieux Chine.
  - Portail web de suppression de compte (`/[locale]/legal/delete-account`), politique de confidentialité FR/EN mise à jour, permissions caméra iOS/Android, `eas.json` `production` (`.aab`, HTTPS strict).
- **UI/UX & Navigation Unifiée (`ff9d7b2`, `c5ae84f`, `4c37d2b`, `540255b`, `e52c338`) :**
  - Pages Auth émeraude pur animées (Web, Mobile, Admin) sans menu/footer, fix autofill sombre & logo Admin (`179` places).
  - Barre inférieure unifiée PWA & Mobile : `Accueil · Explorer · + Devis · Itinéraire · Moi` (`Favoris` déplacé façon Dianping dans `/account` & `Moi`).
  - Menu déroulant `Province Guangdong ▾` & cartes 2 colonnes compactes sur Mobile `Explorer`.
  - Fix `usePathname()` dans `SiteShell` (plus aucun saut pleine largeur à la navigation desktop).
  - `zh-CN` volontairement désactivé pour le moment (`PUBLIC_LOCALES = ['fr', 'en']`).

### D. Vérification & Tests Actuels
- `pnpm typecheck` : **14/14 packages + E2E — 0 erreur**
- `pnpm test` : **20/20 fichiers, 83/83 tests unitaires réussis** *(17 tests Postgres exécutés dans le CI Docker)*
- `pnpm test:e2e` : **21/21 suites, 241/241 tests E2E réussis** *(baseline `896627d`)*
- GitHub CI (`.github/workflows/ci.yml`) connecté à `origin/main` (`https://github.com/EspenQueston/afrolink.git`).
