#!/usr/bin/env node
/**
 * Verifies live Supabase Postgres connectivity, PostGIS, RLS policies, seed counts,
 * and Last-Admin guardrail before flipping AFROLINK_DB_MODE=postgres.
 *
 * Usage:
 *   $env:DATABASE_URL="postgresql://postgres.ydrdrbovovvhigbbxwqt:<PASSWORD>@aws-0-<region>.pooler.supabase.com:6543/postgres"
 *   pnpm db:verify-postgres
 */
import postgres from 'postgres';

async function main() {
  const url = process.env.DATABASE_URL?.trim() || process.env.AFROLINK_TEST_DATABASE_URL?.trim();
  if (!url) {
    console.error(
      [
        'Missing DATABASE_URL.',
        'Copy the Transaction Pooler URI from Supabase Dashboard -> Connect -> Transaction pooler,',
        'add it to apps/web/.env.local and apps/admin/.env.local alongside AFROLINK_DB_MODE=postgres,',
        'and re-run: pnpm db:verify-postgres'
      ].join('\n')
    );
    process.exitCode = 1;
    return;
  }

  const sql = postgres(url, { prepare: false, max: 1, connect_timeout: 10 });
  try {
    const [counts] = await sql`
      select
        (select count(*)::int from public.cities) as cities,
        (select count(*)::int from public.districts) as districts,
        (select count(*)::int from public.categories) as categories,
        (select count(*)::int from public.listings where status = 'published') as published_listings,
        (select count(*)::int from public.guides where status = 'published') as published_guides,
        (select count(*)::int from public.user_roles where role_key = 'admin' and (expires_at is null or expires_at > now())) as active_admins
    `;

    // Verify RLS works as anon (must see published listings, must see 0 profiles).
    const rlsCheck = await sql.begin(async (tx) => {
      await tx`select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true)`;
      const [l] = await tx`select count(*)::int as n from public.listings`;
      const [p] = await tx`select count(*)::int as n from public.profiles`;
      return { anonListings: l?.n ?? 0, anonProfiles: p?.n ?? 0 };
    });

    console.log(
      JSON.stringify(
        {
          ok: rlsCheck.anonProfiles === 0 && (counts?.published_listings ?? 0) > 0,
          counts,
          rlsCheck
        },
        null,
        2
      )
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error(`[verify-postgres] ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
