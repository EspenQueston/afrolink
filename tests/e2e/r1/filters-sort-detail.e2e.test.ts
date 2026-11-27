import { describe, expect, it } from 'vitest';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { createE2EClient, type E2EClient } from '../helpers/driver';
import { expectApiError, expectCursorPage, expectJsonStatus } from '../helpers/assertions';
import {
  assertNoLeakedPii,
  decodeHtmlEntities,
  extractCanonical,
  extractHreflangs,
  extractJsonLd
} from '../helpers/html';
import { PILOT_LISTINGS } from '../helpers/fixtures';

const SEED_XIAOBEI_HOTEL_SLUG = 'xiaobei-horizon-business-hotel';

interface ListingDetailItem extends ListingPublicSummary {
  description?: string;
  isOpenNow?: boolean;
  contacts?: Array<{
    channel: string;
    displayValue: string;
    isVerified: boolean;
  }>;
  hours?: Array<{
    dayOfWeek: number;
    opensAt: string | null;
    closesAt: string | null;
    isClosed: boolean;
  }>;
  trustSignals?: Array<{
    signalKey: string;
    publishedValue: string;
  }>;
  externalMapLinks?: {
    amapGaodeUrl: string;
    appleMapsUrl: string;
    googleMapsUrl: string;
  };
  reviews?: unknown[];
}

interface CatalogListItemWithOpenState extends ListingPublicSummary {
  isOpenNow?: boolean;
}

const FORBIDDEN_DETAIL_TOKENS = [
  '91440101MA59TEST88',
  'CONFIDENTIEL_NOTE_PRIVEE',
  'registration_no_encrypted',
  'registrationNoEncrypted'
] as const;

export function registerFiltersSortDetailSuite(
  createClient: () => E2EClient = () => createE2EClient()
): void {
  describe('R1 (F15b) — Multi-Facet Filters, 4 Sort Modes & Listing Detail', () => {
    describe('Tier 1 — Category-Partition Happy Paths', () => {
      it('T1.1 filters accurately by city, district, category, language, trust level, and maxPriceBand', async () => {
        const client = createClient();

        const marketRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?city=guangzhou&district=yuexiu-xiaobei&category=markets&locale=fr'
        );
        const marketPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus(marketRes, 200)
        );
        expect(marketPage.items.length).toBeGreaterThanOrEqual(1);
        expect(
          marketPage.items.every(
            (item) =>
              item.cityCode === 'guangzhou' &&
              item.districtSlug === 'yuexiu-xiaobei' &&
              item.categoryKey === 'markets'
          )
        ).toBe(true);
        expect(
          marketPage.items.some((item) => item.slug === PILOT_LISTINGS.canaanMarket.slug)
        ).toBe(true);

        const ptRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?languages=pt&locale=en'
        );
        const ptPage = expectCursorPage<ListingPublicSummary>(expectJsonStatus(ptRes, 200));
        expect(ptPage.items.length).toBeGreaterThanOrEqual(1);
        expect(ptPage.items.every((item) => item.spokenLanguages.includes('pt'))).toBe(true);
        expect(ptPage.items.some((item) => item.slug === PILOT_LISTINGS.koraFoshan.slug)).toBe(
          true
        );

        const trustRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?trustLevels=performance_observed&locale=fr'
        );
        const trustPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus(trustRes, 200)
        );
        expect(trustPage.items.length).toBeGreaterThanOrEqual(1);
        expect(
          trustPage.items.every((item) => item.trustLevel === 'performance_observed')
        ).toBe(true);

        const budgetRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?maxPriceBand=2&locale=fr'
        );
        const budgetPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus(budgetRes, 200)
        );
        expect(budgetPage.items.length).toBeGreaterThanOrEqual(1);
        expect(
          budgetPage.items.every(
            (item) => item.priceBand === null || item.priceBand <= 2
          )
        ).toBe(true);
      });

      it('T1.2 filters deterministic openNow=true listings (24/7 hotel in Asia/Shanghai)', async () => {
        const client = createClient();

        const unfilteredRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?locale=fr&limit=50'
        );
        const unfilteredPage = expectCursorPage<CatalogListItemWithOpenState>(
          expectJsonStatus(unfilteredRes, 200)
        );

        const openRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?openNow=true&locale=fr&limit=50'
        );
        const openPage = expectCursorPage<CatalogListItemWithOpenState>(
          expectJsonStatus(openRes, 200)
        );
        expect(openPage.items.length).toBeGreaterThanOrEqual(1);
        expect(openPage.items.length).toBeLessThanOrEqual(unfilteredPage.items.length);
        expect(
          openPage.items.some((item) => item.slug === SEED_XIAOBEI_HOTEL_SLUG)
        ).toBe(true);
        expect(
          openPage.items.every(
            (item) => item.isOpenNow === undefined || item.isOpenNow === true
          )
        ).toBe(true);
      });

      it('T1.3 supports all 4 sortBy modes with monotonic ordering invariants', async () => {
        const client = createClient();

        for (const sortBy of ['relevance', 'popular_useful'] as const) {
          const res = await client.webRequest(
            'GET',
            `/api/v1/catalog/listings?sortBy=${sortBy}&locale=fr`
          );
          const page = expectCursorPage<ListingPublicSummary>(expectJsonStatus(res, 200));
          expect(page.items.length).toBeGreaterThanOrEqual(1);
        }

        const recentRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?sortBy=recently_checked&locale=fr&limit=20'
        );
        const recentPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus(recentRes, 200)
        );
        expect(recentPage.items.length).toBeGreaterThanOrEqual(2);
        for (let i = 0; i < recentPage.items.length - 1; i += 1) {
          const current = recentPage.items[i];
          const next = recentPage.items[i + 1];
          if (current?.lastCheckedAt && next?.lastCheckedAt) {
            expect(Date.parse(current.lastCheckedAt)).toBeGreaterThanOrEqual(
              Date.parse(next.lastCheckedAt)
            );
          }
        }

        const proxRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?lat=23.1445&lng=113.2775&radiusMeters=50000&sortBy=proximity&locale=fr'
        );
        const proxPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus(proxRes, 200)
        );
        expect(proxPage.items.length).toBeGreaterThanOrEqual(2);
        for (let i = 0; i < proxPage.items.length - 1; i += 1) {
          const current = proxPage.items[i];
          const next = proxPage.items[i + 1];
          expect(typeof current?.distanceMeters).toBe('number');
          expect(typeof next?.distanceMeters).toBe('number');
          if (
            typeof current?.distanceMeters === 'number' &&
            typeof next?.distanceMeters === 'number'
          ) {
            expect(current.distanceMeters).toBeLessThanOrEqual(next.distanceMeters);
          }
        }
      });

      it('T1.4 paginates disjoint pages using opaque cursor', async () => {
        const client = createClient();

        const page1Res = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?limit=2&locale=fr'
        );
        const page1 = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus(page1Res, 200)
        );
        expect(page1.items.length).toBe(2);
        expect(typeof page1.nextCursor).toBe('string');
        if (!page1.nextCursor) return;

        const page2Res = await client.webRequest(
          'GET',
          `/api/v1/catalog/listings?limit=2&cursor=${encodeURIComponent(page1.nextCursor)}&locale=fr`
        );
        const page2 = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus(page2Res, 200)
        );
        expect(page2.items.length).toBeGreaterThanOrEqual(1);

        const page1Slugs = new Set(page1.items.map((item) => item.slug));
        const page1Ids = new Set(page1.items.map((item) => item.id));
        for (const item of page2.items) {
          expect(page1Slugs.has(item.slug)).toBe(false);
          expect(page1Ids.has(item.id)).toBe(false);
        }
      });

      it('T1.5 returns complete listing detail API with independent trust vs sponsoring', async () => {
        const client = createClient();

        const sahelRes = await client.webRequest(
          'GET',
          `/api/v1/catalog/listings/${PILOT_LISTINGS.sahelPearl.slug}?locale=fr`
        );
        const sahelBody = expectJsonStatus<{
          item: ListingDetailItem;
          reviews?: unknown[];
        }>(sahelRes, 200);
        expect(sahelBody.item.slug).toBe(PILOT_LISTINGS.sahelPearl.slug);
        expect(sahelBody.item.addressZh.length).toBeGreaterThan(2);
        expect(sahelBody.item.addressTranslated.length).toBeGreaterThan(2);
        expect(sahelBody.item.lastCheckedAt).not.toBeNull();
        expect(Array.isArray(sahelBody.item.contacts)).toBe(true);
        expect((sahelBody.item.contacts ?? []).length).toBeGreaterThanOrEqual(1);
        expect(Array.isArray(sahelBody.item.hours)).toBe(true);
        expect((sahelBody.item.hours ?? []).length).toBe(7);
        expect(Array.isArray(sahelBody.item.trustSignals)).toBe(true);
        expect((sahelBody.item.trustSignals ?? []).length).toBeGreaterThanOrEqual(1);
        const detailReviews = sahelBody.item.reviews ?? sahelBody.reviews;
        if (detailReviews !== undefined) {
          expect(Array.isArray(detailReviews)).toBe(true);
        }
        expect(sahelBody.item.externalMapLinks?.amapGaodeUrl).toContain('uri.amap.com');
        expect(sahelBody.item.externalMapLinks?.appleMapsUrl).toContain('maps.apple.com');
        expect(sahelBody.item.externalMapLinks?.googleMapsUrl).toContain('google.com/maps');

        const koraRes = await client.webRequest(
          'GET',
          `/api/v1/catalog/listings/${PILOT_LISTINGS.koraFoshan.slug}?locale=en`
        );
        const koraBody = expectJsonStatus<{
          item: ListingDetailItem;
          reviews?: unknown[];
        }>(koraRes, 200);
        expect(koraBody.item.isSponsoredPlacement).toBe(true);
        expect(koraBody.item.trustLevel).toBe('identity_checked');
        const koraReviews = koraBody.item.reviews ?? koraBody.reviews;
        if (koraReviews !== undefined) {
          expect(Array.isArray(koraReviews)).toBe(true);
        }
      });

      it('T1.6 renders SSR listing detail with LocalBusiness JSON-LD, address, check date, trust & SEO tags', async () => {
        const client = createClient();

        const frPage = await client.webPage(
          `/fr/places/${PILOT_LISTINGS.sahelPearl.slug}`
        );
        expect(frPage.status).toBe(200);
        const jsonLd = extractJsonLd(frPage.html);
        const localBusiness = jsonLd.find((block) => block['@type'] === 'LocalBusiness');
        expect(localBusiness).toBeDefined();
        expect(typeof localBusiness?.name).toBe('string');
        expect(localBusiness?.address).toBeDefined();
        expect(localBusiness?.geo).toBeDefined();

        const canonical = extractCanonical(frPage.html);
        expect(canonical).toContain(PILOT_LISTINGS.sahelPearl.slug);
        const hreflangs = extractHreflangs(frPage.html);
        expect(hreflangs.some((entry) => entry.hreflang === 'fr')).toBe(true);
        expect(hreflangs.some((entry) => entry.hreflang === 'en')).toBe(true);
        expect(frPage.html).toContain('广州市');

        const frDecodedLower = decodeHtmlEntities(frPage.html).toLowerCase();
        expect(
          frDecodedLower.includes('2026-10-18') ||
            frDecodedLower.includes('18 oct') ||
            frDecodedLower.includes('18/10/2026') ||
            frDecodedLower.includes('dernier contrôle')
        ).toBe(true);
        expect(
          frDecodedLower.includes('performance_observed') ||
            frDecodedLower.includes('réactivité commerciale observée') ||
            frDecodedLower.includes('trust') ||
            frDecodedLower.includes('confiance')
        ).toBe(true);

        const enKoraPage = await client.webPage(
          `/en/places/${PILOT_LISTINGS.koraFoshan.slug}`
        );
        expect(enKoraPage.status).toBe(200);
        const enKoraDecodedLower = decodeHtmlEntities(enKoraPage.html).toLowerCase();
        expect(enKoraDecodedLower).toContain('sponsored');
        expect(enKoraPage.html).toContain('佛山市');
        expect(
          enKoraDecodedLower.includes('2026-09-25') ||
            enKoraDecodedLower.includes('sep 25, 2026') ||
            enKoraDecodedLower.includes('25 sep') ||
            enKoraDecodedLower.includes('last verified') ||
            enKoraDecodedLower.includes('last checked')
        ).toBe(true);
        expect(
          enKoraDecodedLower.includes('identity_checked') ||
            enKoraDecodedLower.includes('legal identity verified') ||
            enKoraDecodedLower.includes('identity verified')
        ).toBe(true);
      });
    });

    describe('Tier 2 — Boundary, Security & Negative Cases', () => {
      it('T2.1 rejects invalid enum values for city, category, languages, trustLevels, and sortBy', async () => {
        const client = createClient();
        const invalidUrls = [
          '/api/v1/catalog/listings?city=shenzhen',
          '/api/v1/catalog/listings?category=crypto',
          '/api/v1/catalog/listings?languages=xx',
          '/api/v1/catalog/listings?trustLevels=gold_vip',
          '/api/v1/catalog/listings?sortBy=cheapest'
        ];

        for (const url of invalidUrls) {
          const res = await client.webRequest('GET', url);
          expect([400, 422]).toContain(res.status);
          expectApiError(res, res.status, [
            'INVALID_QUERY_PARAMETERS',
            'VALIDATION_ERROR',
            'VALIDATION_FAILED'
          ]);
        }
      });

      it('T2.2 rejects out-of-bounds maxPriceBand and limit parameters', async () => {
        const client = createClient();
        const outOfBoundsUrls = [
          '/api/v1/catalog/listings?maxPriceBand=0',
          '/api/v1/catalog/listings?maxPriceBand=5',
          '/api/v1/catalog/listings?limit=0',
          '/api/v1/catalog/listings?limit=51',
          '/api/v1/catalog/listings?limit=-1'
        ];

        for (const url of outOfBoundsUrls) {
          const res = await client.webRequest('GET', url);
          expect([400, 422]).toContain(res.status);
          expectApiError(res, res.status, [
            'INVALID_QUERY_PARAMETERS',
            'VALIDATION_ERROR',
            'VALIDATION_FAILED'
          ]);
        }
      });

      it('T2.3 rejects malformed and oversized pagination cursors with 400 or 422', async () => {
        const client = createClient();

        const malformedRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?cursor=bad!cursor$$$'
        );
        expect([400, 422]).toContain(malformedRes.status);
        expectApiError(malformedRes, malformedRes.status, [
          'INVALID_QUERY_PARAMETERS',
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);

        const oversizedRes = await client.webRequest(
          'GET',
          `/api/v1/catalog/listings?cursor=${'x'.repeat(260)}`
        );
        expect([400, 422]).toContain(oversizedRes.status);
        expectApiError(oversizedRes, oversizedRes.status, [
          'INVALID_QUERY_PARAMETERS',
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);
      });

      it('T2.4 parses openNow=false without boolean coercion bug and rejects openNow=maybe', async () => {
        const client = createClient();

        const unfilteredRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?locale=fr&limit=50'
        );
        const unfilteredPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus(unfilteredRes, 200)
        );

        const openTrueRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?openNow=true&locale=fr&limit=50'
        );
        const openTruePage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus(openTrueRes, 200)
        );

        const openFalseRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?openNow=false&locale=fr&limit=50'
        );
        const openFalsePage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus(openFalseRes, 200)
        );
        expect(openFalsePage.items.length).toBe(unfilteredPage.items.length);
        if (unfilteredPage.items.length > openTruePage.items.length) {
          expect(openFalsePage.items.length).toBeGreaterThan(openTruePage.items.length);
        }

        const invalidOpenRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?openNow=maybe&locale=fr'
        );
        expect([400, 422]).toContain(invalidOpenRes.status);
        expectApiError(invalidOpenRes, invalidOpenRes.status, [
          'INVALID_QUERY_PARAMETERS',
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);
      });

      it('T2.5 returns 404 on unknown listing slug and safe 400/404 on malformed slug', async () => {
        const client = createClient();

        const apiMissing = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings/non-existent-slug-999'
        );
        expectApiError(apiMissing, 404, ['LISTING_NOT_FOUND', 'NOT_FOUND']);

        const apiMalformed = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings/%E0%A4%A'
        );
        expect([400, 404]).toContain(apiMalformed.status);

        const ssrMissing = await client.webPage('/fr/places/non-existent-slug-999');
        expect(ssrMissing.status).toBe(404);
      });

      it('T2.6 keeps unpublished/suspended slugs unreachable and omits private PII fields', async () => {
        const client = createClient();

        const unpubApi = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings/suspended-draft-placeholder'
        );
        expectApiError(unpubApi, 404, ['LISTING_NOT_FOUND', 'NOT_FOUND']);

        const unpubSsr = await client.webPage('/fr/places/suspended-draft-placeholder');
        expect(unpubSsr.status).toBe(404);

        const detailApi = await client.webRequest(
          'GET',
          `/api/v1/catalog/listings/${PILOT_LISTINGS.sahelPearl.slug}?locale=fr`
        );
        expect(detailApi.status).toBe(200);
        assertNoLeakedPii(detailApi.rawBody, FORBIDDEN_DETAIL_TOKENS);

        const detailSsr = await client.webPage(
          `/fr/places/${PILOT_LISTINGS.sahelPearl.slug}`
        );
        expect(detailSsr.status).toBe(200);
        assertNoLeakedPii(detailSsr.html, FORBIDDEN_DETAIL_TOKENS);
      });
    });
  });
}

if (process.env.AFROLINK_E2E_FACTORY_ONLY !== '1') {
  registerFiltersSortDetailSuite();
}
