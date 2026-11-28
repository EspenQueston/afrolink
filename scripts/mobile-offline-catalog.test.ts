import { describe, expect, it } from 'vitest';
import { createInitialSeedListings } from '../packages/database/src/seed-data';
import { PILOT_LISTINGS_SNAPSHOT } from '../apps/mobile/src/data/pilot-listings';

/**
 * The mobile app keeps an offline snapshot of the pilot catalogue because it may not
 * import the server-only @afrolink/database package (ADR 0003). This test fails when
 * the snapshot drifts from the server seed, so offline mode never shows a wrong
 * address, trust level or sponsored label.
 */
describe('mobile offline catalogue snapshot', () => {
  const published = createInitialSeedListings().filter((l) => l.status === 'published');
  const bySlug = new Map(published.map((l) => [l.slug, l]));

  for (const locale of ['fr', 'en'] as const) {
    it(`[${locale}] contains every published pilot listing exactly once`, () => {
      const slugs = PILOT_LISTINGS_SNAPSHOT[locale].map((l) => l.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
      expect([...slugs].sort()).toEqual(published.map((l) => l.slug).sort());
    });

    it(`[${locale}] matches the seed for safety-critical fields`, () => {
      for (const item of PILOT_LISTINGS_SNAPSHOT[locale]) {
        const seed = bySlug.get(item.slug);
        expect(seed, item.slug).toBeDefined();
        if (!seed) continue;
        expect(item.id).toBe(seed.id);
        expect(item.categoryKey).toBe(seed.categoryKey);
        expect(item.cityCode).toBe(seed.cityCode);
        expect(item.districtSlug).toBe(seed.districtSlug);
        expect(item.addressZh).toBe(seed.addressZh);
        expect(item.coordinatesWgs84).toEqual(seed.coordinatesWgs84);
        expect(item.trustLevel).toBe(seed.trustStatus);
        expect(item.isSponsoredPlacement).toBe(seed.isSponsoredPlacement);
        expect(item.title).toBe(seed.translations[locale]?.title);
      }
    });
  }
});
