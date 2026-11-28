import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDataAccess } from '../data-access';
import { isDomainError } from '../errors';
import { resetMemoryStore } from '../memory-store';
import { closeSqlClient, withRlsSession } from './client';

/**
 * Contract tests: the same queries must return the same results in memory mode (pilot
 * seed in seed-data.ts) and postgres mode (supabase/seed.sql loaded under RLS).
 * Needs a database built from supabase/migrations + seed.sql, e.g.
 *   KEEP_DB=1 bash scripts/ci/verify-database.sh
 *   AFROLINK_TEST_DATABASE_URL=postgres://postgres:verify-only@localhost:54330/postgres pnpm test
 */
const DB_URL = process.env.AFROLINK_TEST_DATABASE_URL;

describe.skipIf(!DB_URL)('postgres data access (contract with memory mode)', () => {
  const memory = () => createDataAccess({ mode: 'memory', actor: null });
  const pg = () => createDataAccess({ mode: 'postgres', actor: null });
  let admin: postgres.Sql;

  beforeAll(() => {
    process.env.DATABASE_URL = DB_URL;
    resetMemoryStore();
    admin = postgres(DB_URL!, { prepare: false, max: 1 });
  });

  afterAll(async () => {
    await closeSqlClient();
    await admin.end({ timeout: 5 });
  });

  const comparable = (items: Array<Record<string, unknown>>) =>
    items
      .map((i) => ({
        id: i.id,
        slug: i.slug,
        title: i.title,
        summary: i.summary,
        categoryKey: i.categoryKey,
        cityCode: i.cityCode,
        districtSlug: i.districtSlug,
        addressZh: i.addressZh,
        addressTranslated: i.addressTranslated,
        trustLevel: i.trustLevel,
        isSponsoredPlacement: i.isSponsoredPlacement,
        lastCheckedAt: i.lastCheckedAt,
        spokenLanguages: [...(i.spokenLanguages as string[])].sort(),
        priceBand: i.priceBand,
        coordinatesWgs84: i.coordinatesWgs84
      }))
      .sort((a, b) => String(a.id).localeCompare(String(b.id)));

  const queries = [
    {},
    { city: 'foshan' as const },
    { category: 'freight' as const },
    { q: 'canaan' },
    { q: 'fret' },
    { trustLevels: ['identity_checked' as const] }
  ];

  for (const locale of ['fr', 'en'] as const) {
    for (const query of queries) {
      it(`[${locale}] searchListings(${JSON.stringify(query)}) matches memory mode`, async () => {
        const [m, p] = await Promise.all([
          memory().catalog.searchListings(query, locale),
          pg().catalog.searchListings(query, locale)
        ]);
        expect(p.totalCount).toBe(m.totalCount);
        expect(comparable(p.items)).toEqual(comparable(m.items));
      });
    }
  }

  it('getBySlug returns the same listing detail for every pilot listing', async () => {
    const slugs = (await memory().catalog.searchListings({ limit: 50 }, 'fr')).items.map((i) => i.slug);
    expect(slugs.length).toBeGreaterThan(0);
    for (const slug of slugs) {
      const [m, p] = await Promise.all([
        memory().catalog.getBySlug(slug, 'fr'),
        pg().catalog.getBySlug(slug, 'fr')
      ]);
      expect(p).not.toBeNull();
      expect(p!.title).toBe(m!.title);
      expect(p!.addressZh).toBe(m!.addressZh);
      expect(p!.trustLevel).toBe(m!.trustLevel);
      expect(p!.isSponsoredPlacement).toBe(m!.isSponsoredPlacement);
      expect([...p!.contacts].sort((a, b) => a.channel.localeCompare(b.channel))).toEqual(
        [...m!.contacts].sort((a, b) => a.channel.localeCompare(b.channel))
      );
      expect(p!.hours).toEqual(m!.hours);
      expect(p!.trustSignals.map((s) => s.signalKey).sort()).toEqual(
        m!.trustSignals.map((s) => s.signalKey).sort()
      );
    }
  });

  it('published guides match memory mode', async () => {
    const [m, p] = await Promise.all([
      memory().content.listPublishedGuides('fr'),
      pg().content.listPublishedGuides('fr')
    ]);
    expect(p.items.map((g) => g.slug).sort()).toEqual(m.items.map((g) => g.slug).sort());
    const slug = m.items[0]!.slug;
    const [gm, gp] = await Promise.all([
      memory().content.getPublishedGuideBySlug(slug, 'en'),
      pg().content.getPublishedGuideBySlug(slug, 'en')
    ]);
    expect(gp?.title).toBe(gm?.title);
    expect(gp?.bodyMdx).toBe(gm?.bodyMdx);
  });

  it('RLS: anonymous reads never see draft listings', async () => {
    const draftSlug = `rls-draft-probe-${Date.now()}`;
    await admin`
      insert into public.listings (primary_category_id, slug, official_name, status, trust_status,
                                   city_code, district_id, address_zh, location)
      select primary_category_id, ${draftSlug}, 'RLS draft probe', 'draft', 'unclaimed',
             city_code, district_id, address_zh, location
      from public.listings limit 1`;
    try {
      const all = await pg().catalog.searchListings({ limit: 50 }, 'fr');
      expect(all.items.some((i) => i.slug === draftSlug)).toBe(false);
      expect(await pg().catalog.getBySlug(draftSlug, 'fr')).toBeNull();
      // The same row is visible to the privileged connection, so the filter is RLS, not the query.
      const [row] = await admin`select count(*)::int as n from public.listings where slug = ${draftSlug}`;
      expect(row!.n).toBe(1);
    } finally {
      await admin`delete from public.listings where slug = ${draftSlug}`;
    }
  });

  it('RLS: anonymous sessions cannot read private tables', async () => {
    const counts = await withRlsSession(null, async (tx) => {
      const [r] = await tx<{ requests: number; ledger: number; audit: number }[]>`
        select (select count(*)::int from public.service_requests) as requests,
               (select count(*)::int from public.credit_ledger) as ledger,
               (select count(*)::int from public.audit_logs) as audit`;
      return r!;
    });
    expect(counts).toEqual({ requests: 0, ledger: 0, audit: 0 });
    const [ledger] = await admin`select count(*)::int as n from public.credit_ledger`;
    expect(ledger!.n).toBeGreaterThan(0);
  });

  it('methods not yet ported fail loudly with 501 instead of using memory data', async () => {
    const err = await pg()
      .account.listTrips()
      .catch((e: unknown) => e);
    expect(isDomainError(err)).toBe(true);
    expect((err as { httpStatus: number }).httpStatus).toBe(501);
  });
});
