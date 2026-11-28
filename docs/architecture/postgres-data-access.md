# Postgres data access (status and plan)

Before 2026-11-28 the web and admin API only ever used the in-memory store (`packages/database/src/repositories.ts`), whatever `AFROLINK_DB_MODE` said. This document describes the Postgres mode added since, what it covers, and the order for the rest.

## How it works

- The apps call `createDataAccess(ctx)` (`packages/database/src/data-access.ts`). It has the same groups and methods as `createRepositories`, but every method returns a Promise.
- `AFROLINK_DB_MODE` (or `AFROLINK_DATABASE_MODE`) selects the mode:
  - `memory` (default): the pilot seed in `seed-data.ts`, as before.
  - `postgres`: uses `DATABASE_URL`.
- **RLS is enforced by the database.** Each Postgres call runs in a transaction that switches to `anon` (visitor) or `authenticated` (signed-in actor) and sets `request.jwt.claims`, exactly like a Supabase API request (`postgres/client.ts`, `withRlsSession`). The connection's own privileges are never used for reads.
- **Same logic in both modes.** Ported read methods load a per-request snapshot of the rows the role may see (`postgres/snapshot.ts`). They then run the existing filtering, ranking and projection code on it, through `createRepositories({ store })`. Search, trust rules, masking and pagination therefore behave identically in both modes.
- **No silent fallback.** In Postgres mode, every method not yet ported throws `NOT_IMPLEMENTED` (HTTP 501). It never returns in-memory data.

The snapshot approach suits the pilot catalogue (tens to a few hundred listings). Beyond roughly 2,000 published listings, push the city, category and trust filters and the cursor pagination into SQL, using the existing FTS/trigram indexes, and keep only the ranking in the app.

## Ported (served from Postgres)

| Method | Used by |
|---|---|
| `catalog.searchListings`, `catalog.autocomplete`, `catalog.getBySlug` | home page, `/places/[slug]`, `/api/v1/catalog/*`, sitemap |
| `trust.listListingReviews` | `/api/v1/listings/[slug]/reviews` (GET) |
| `content.listPublishedGuides`, `content.getPublishedGuideBySlug` | `/guides`, `/guides/[slug]`, `/api/v1/guides*`, sitemap |
| `auth.requireStaffPermission` | admin guard (roles come from the verified session) |

## Verification

- `bash scripts/ci/verify-database.sh`: migrations, down-script round trips, seed, pgTAP (85).
- `packages/database/src/postgres/postgres.integration.test.ts`: 17 contract tests.
  - The same queries in memory and Postgres mode must return identical results: 6 searches in 2 languages, every listing detail, and guides.
  - Plus RLS checks: drafts and private tables are invisible to `anon`, and unported methods answer 501.
  - To run locally:
    ```bash
    KEEP_DB=1 bash scripts/ci/verify-database.sh
    AFROLINK_TEST_DATABASE_URL=postgres://postgres:verify-only@localhost:54330/postgres pnpm exec vitest run packages/database/src/postgres
    ```
- `node scripts/dev-postgres.mjs web 3002` runs the web app in Postgres mode against that database. Set `DATABASE_URL` to use the hosted project instead.

The contract tests found and fixed three data bugs:
- Migration `0010`: visitors could never see sponsored placements.
- `seed.sql`: the guide markdown stored a literal `\n`.
- `seed-data.ts`: opening hours differed from `seed.sql` for 6 listings.

## Not ported yet (in order)

1. **Accounts on Supabase Auth.** Postgres mode needs real `auth.users` rows: today's signed local session cookie carries user IDs that don't exist in the database. Wire `resolveRequestActor` to Supabase Auth JWTs, and load profile, staff roles (`user_roles`) and org memberships from the database.
2. **Account, favorites, trips, consents:** owner-only tables. Plain SQL under the `authenticated` role, with RLS as the guard. Shared trips go through `get_shared_trip_by_token`.
3. **Idempotency** (`idempotency_keys`), required by every mutation route.
4. **Requests and partners:** use the SQL RPCs for anything touching credits or the max-2 rule (`accept_assignment_and_debit_credits`, `refund_assignment_credits`, `credit_organization_wallet`, `enforce_request_assignment_guardrails`). Never write `credit_wallets` or `credit_ledger` directly.
5. **Trust and moderation, claims, KYB documents** (private storage bucket with signed URLs of at most 120 s), **notifications, analytics, audit logs.**
6. **Admin writes** (listings, guides, roles). These run as staff via `authenticated` plus `has_staff_role`, or through `SECURITY DEFINER` RPCs; never with the `service_role` key in the browser.

Known gap: `popularityScore` comes from `listing_metrics_daily`, which visitors may not read, so the "popular" sort falls back to relevance for anonymous users. A public aggregate (a view or RPC) would fix this.

## Hosted project

The hosted project matches the repository's public read path: `anon` sees the 8 listings, translations, contacts, hours and guides. It still needs the following, which have not been applied:
- migration `0010_public_sponsored_placements.sql`
- `supabase/hosted-sync/2026-11-28_guide_body_newlines.sql`
- `supabase/hosted-sync/0008c_sync_with_repo_0008.sql`

See `supabase/hosted-sync/README.md`.
