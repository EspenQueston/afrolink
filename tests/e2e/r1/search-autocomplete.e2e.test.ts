import { describe, expect, it } from 'vitest';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { createE2EClient, type E2EClient } from '../helpers/driver';
import { expectApiError, expectCursorPage, expectJsonStatus } from '../helpers/assertions';
import { assertNoLeakedPii, decodeHtmlEntities } from '../helpers/html';
import { PILOT_LISTINGS } from '../helpers/fixtures';

const SEED_EXTRA_LISTINGS = {
  xiaobeiHotel: {
    id: '33333333-3333-4333-8333-333333333305',
    slug: 'xiaobei-horizon-business-hotel'
  },
  pazhouCoworking: {
    id: '33333333-3333-4333-8333-333333333306',
    slug: 'pazhou-trade-coworking-hub'
  },
  chanchengAdvisory: {
    id: '33333333-3333-4333-8333-333333333308',
    slug: 'chancheng-pearl-delta-business-advisory'
  }
} as const;

interface AutocompleteSuggestion {
  label?: string;
  title?: string;
  query?: string;
  kind?: string;
  slug?: string;
  cityCode?: string;
  categoryKey?: string;
}

interface AutocompleteResponse {
  suggestions?: AutocompleteSuggestion[];
  items?: AutocompleteSuggestion[];
}

interface CatalogSearchResponse {
  items: ListingPublicSummary[];
  nextCursor: string | null;
  suggestions?: unknown[];
  reformulations?: unknown[];
}

const FORBIDDEN_PRIVATE_TOKENS = [
  '91440101MA59TEST88',
  'CONFIDENTIEL_NOTE_PRIVEE',
  'CONFIDENTIEL_NOTE_FRET',
  'registration_no_encrypted',
  'registrationNoEncrypted',
  'suspended-draft-placeholder'
] as const;

function extractMainContent(html: string): string {
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const scoped = mainMatch?.[1] ?? html;
  return scoped
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, '')
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, '');
}

export function registerSearchAutocompleteSuite(
  createClient: () => E2EClient = () => createE2EClient()
): void {
  describe('R1 (F1/F15a) — Full-Text Search, Autocomplete & Empty-State Suggestions', () => {
    describe('Tier 1 — Category-Partition Happy Paths', () => {
      it('T1.1 searches by business name and description in fr and en locales', async () => {
        const client = createClient();

        const frRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?q=Sahel+Pearl&locale=fr'
        );
        const frBody = expectJsonStatus<CatalogSearchResponse>(frRes, 200);
        const frPage = expectCursorPage<ListingPublicSummary>(frBody);
        expect(frPage.items.length).toBeGreaterThanOrEqual(1);
        const sahelFr = frPage.items.find(
          (item) => item.slug === PILOT_LISTINGS.sahelPearl.slug
        );
        expect(sahelFr).toBeDefined();
        expect(sahelFr?.title.length).toBeGreaterThan(0);
        expect(sahelFr?.summary.length).toBeGreaterThan(0);

        const enRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?q=consolidation&locale=en'
        );
        const enBody = expectJsonStatus<CatalogSearchResponse>(enRes, 200);
        const enPage = expectCursorPage<ListingPublicSummary>(enBody);
        expect(enPage.items.length).toBeGreaterThanOrEqual(1);
        expect(enPage.items.some((item) => item.slug === PILOT_LISTINGS.sahelPearl.slug)).toBe(
          true
        );
      });

      it('T1.2 matches listings via alias, transliteration, and unaccented terms', async () => {
        const client = createClient();

        const jiananRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?q=Jianan&locale=en'
        );
        const jiananPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus<CatalogSearchResponse>(jiananRes, 200)
        );
        expect(
          jiananPage.items.some((item) => item.slug === PILOT_LISTINGS.canaanMarket.slug)
        ).toBe(true);

        const louvreRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?q=Louvre&locale=fr'
        );
        const louvrePage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus<CatalogSearchResponse>(louvreRes, 200)
        );
        expect(
          louvrePage.items.some((item) => item.slug === PILOT_LISTINGS.koraFoshan.slug)
        ).toBe(true);

        const shijingRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?q=Shijing&locale=fr'
        );
        const shijingPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus<CatalogSearchResponse>(shijingRes, 200)
        );
        expect(
          shijingPage.items.some((item) => item.slug === PILOT_LISTINGS.sahelPearl.slug)
        ).toBe(true);

        const marcheUnaccentedRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?q=Marche&locale=fr'
        );
        const marcheUnaccentedPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus<CatalogSearchResponse>(marcheUnaccentedRes, 200)
        );
        expect(
          marcheUnaccentedPage.items.some(
            (item) => item.slug === PILOT_LISTINGS.canaanMarket.slug
          )
        ).toBe(true);

        const aerienUnaccentedRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?q=aerien&locale=fr'
        );
        const aerienUnaccentedPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus<CatalogSearchResponse>(aerienUnaccentedRes, 200)
        );
        expect(
          aerienUnaccentedPage.items.some(
            (item) => item.slug === PILOT_LISTINGS.sahelPearl.slug
          )
        ).toBe(true);
      });

      it('T1.3 searches by service tags and district names across Guangzhou', async () => {
        const client = createClient();

        const denimRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?q=Denim&locale=fr'
        );
        const denimPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus<CatalogSearchResponse>(denimRes, 200)
        );
        expect(
          denimPage.items.some((item) => item.slug === PILOT_LISTINGS.canaanMarket.slug)
        ).toBe(true);

        const pazhouRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?q=Pazhou&locale=en'
        );
        const pazhouPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus<CatalogSearchResponse>(pazhouRes, 200)
        );
        expect(
          pazhouPage.items.some(
            (item) =>
              item.slug === PILOT_LISTINGS.linguaBridge.slug ||
              item.slug === SEED_EXTRA_LISTINGS.pazhouCoworking.slug
          )
        ).toBe(true);

        const xiaobeiRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?q=Xiaobei&locale=fr'
        );
        const xiaobeiPage = expectCursorPage<ListingPublicSummary>(
          expectJsonStatus<CatalogSearchResponse>(xiaobeiRes, 200)
        );
        expect(
          xiaobeiPage.items.some(
            (item) =>
              item.slug === PILOT_LISTINGS.canaanMarket.slug ||
              item.slug === SEED_EXTRA_LISTINGS.xiaobeiHotel.slug
          )
        ).toBe(true);
      });

      it('T1.4 returns controlled autocomplete suggestions bounded by limit', async () => {
        const client = createClient();

        const res = await client.webRequest(
          'GET',
          '/api/v1/catalog/autocomplete?q=Cana&locale=fr&limit=5'
        );
        const body = expectJsonStatus<AutocompleteResponse>(res, 200);
        const list = body.suggestions ?? body.items;
        expect(Array.isArray(list)).toBe(true);
        if (!list) return;

        expect(list.length).toBeGreaterThanOrEqual(1);
        expect(list.length).toBeLessThanOrEqual(5);

        const hasMatch = list.some((entry) => {
          const text = `${entry.label ?? ''} ${entry.title ?? ''} ${entry.query ?? ''} ${entry.slug ?? ''}`.toLowerCase();
          return (
            text.includes('canaan') ||
            entry.slug === PILOT_LISTINGS.canaanMarket.slug
          );
        });
        expect(hasMatch).toBe(true);

        for (const entry of list) {
          const displayLabel = entry.label ?? entry.title ?? entry.query;
          expect(typeof displayLabel).toBe('string');
          expect((displayLabel ?? '').length).toBeGreaterThan(0);
        }
      });

      it('T1.5 scopes autocomplete suggestions to requested pilot city', async () => {
        const client = createClient();

        const res = await client.webRequest(
          'GET',
          '/api/v1/catalog/autocomplete?q=Paz&city=guangzhou&locale=en'
        );
        const body = expectJsonStatus<AutocompleteResponse>(res, 200);
        const list = body.suggestions ?? body.items;
        expect(Array.isArray(list)).toBe(true);
        if (!list) return;

        expect(list.length).toBeGreaterThanOrEqual(1);
        expect(list.every((item) => item.cityCode === undefined || item.cityCode === 'guangzhou')).toBe(
          true
        );
        expect(
          list.some((item) => {
            const text = `${item.label ?? ''} ${item.title ?? ''} ${item.query ?? ''} ${item.slug ?? ''}`.toLowerCase();
            return text.includes('pazhou') || text.includes('amina');
          })
        ).toBe(true);
      });

      it('T1.6 renders SSR search matches and helpful empty-state reformulations on /[locale]/app (explore)', async () => {
        const client = createClient();

        const matchPage = await client.webPage('/fr/app?q=Canaan');
        expect(matchPage.status).toBe(200);
        expect(matchPage.html).toContain(PILOT_LISTINGS.canaanMarket.slug);

        const emptyPage = await client.webPage('/fr/app?q=aucunresultat999xyz');
        expect(emptyPage.status).toBe(200);
        assertNoLeakedPii(emptyPage.html, FORBIDDEN_PRIVATE_TOKENS);

        const mainHtml = decodeHtmlEntities(extractMainContent(emptyPage.html))
          .toLowerCase()
          .replaceAll('aucunresultat999xyz', '');
        const hasUsefulEmptyState =
          mainHtml.includes('?q=') ||
          mainHtml.includes('empty-state') ||
          /\baucun(?:e)?\b/.test(mainHtml) ||
          mainHtml.includes('no result') ||
          mainHtml.includes('suggestion') ||
          mainHtml.includes('reformul') ||
          mainHtml.includes('réessayer') ||
          mainHtml.includes('reessayer');
        expect(hasUsefulEmptyState).toBe(true);
      });
    });

    describe('Tier 2 — Boundary, Security & Negative Cases', () => {
      it('T2.1 returns empty cursor page with non-empty reformulation suggestions for unmatched query', async () => {
        const client = createClient();

        const res = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?q=xyznonexistentterm99999&locale=fr'
        );
        const body = expectJsonStatus<CatalogSearchResponse>(res, 200);
        const page = expectCursorPage<ListingPublicSummary>(body);
        expect(page.items).toEqual([]);
        expect(page.nextCursor).toBeNull();

        const hints = body.suggestions ?? body.reformulations;
        expect(Array.isArray(hints)).toBe(true);
        expect((hints ?? []).length).toBeGreaterThanOrEqual(1);
      });

      it('T2.2 enforces autocomplete query length bounds and controlled cap on short queries', async () => {
        const client = createClient();

        const tooLongRes = await client.webRequest(
          'GET',
          `/api/v1/catalog/autocomplete?q=${'a'.repeat(121)}&locale=fr`
        );
        expect([400, 422]).toContain(tooLongRes.status);
        expectApiError(tooLongRes, tooLongRes.status, [
          'INVALID_QUERY_PARAMETERS',
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);

        const shortRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/autocomplete?q=a&locale=fr'
        );
        if (shortRes.status === 200) {
          const body = expectJsonStatus<AutocompleteResponse>(shortRes, 200);
          const list = body.suggestions ?? body.items ?? [];
          expect(Array.isArray(list)).toBe(true);
          expect(list.length).toBeLessThanOrEqual(10);
        } else {
          expect([400, 422]).toContain(shortRes.status);
          expectApiError(shortRes, shortRes.status, [
            'INVALID_QUERY_PARAMETERS',
            'VALIDATION_ERROR',
            'VALIDATION_FAILED'
          ]);
        }
      });

      it('T2.3 rejects search query exceeding 120 characters with 400 or 422', async () => {
        const client = createClient();

        const res = await client.webRequest(
          'GET',
          `/api/v1/catalog/listings?q=${'b'.repeat(121)}&locale=fr`
        );
        expect([400, 422]).toContain(res.status);
        expectApiError(res, res.status, [
          'INVALID_QUERY_PARAMETERS',
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);
      });

      it('T2.4 neutralizes SQL-injection and XSS payloads across API and SSR search', async () => {
        const client = createClient();
        const sqliQuery = encodeURIComponent("' OR 1=1 --");
        const xssRaw = '<script>alert(1)</script>';
        const xssQuery = encodeURIComponent(xssRaw);

        const sqliSearchRes = await client.webRequest(
          'GET',
          `/api/v1/catalog/listings?q=${sqliQuery}&locale=fr`
        );
        expect([200, 400, 422]).toContain(sqliSearchRes.status);
        expect(sqliSearchRes.rawBody.toLowerCase()).not.toContain('syntax error at or near');

        const sqliAutoRes = await client.webRequest(
          'GET',
          `/api/v1/catalog/autocomplete?q=${sqliQuery}&locale=fr`
        );
        expect([200, 400, 422]).toContain(sqliAutoRes.status);

        const xssSsrPage = await client.webPage(`/fr/app?q=${xssQuery}`);
        expect([200, 400, 422]).toContain(xssSsrPage.status);
        expect(xssSsrPage.html).not.toContain(xssRaw);
      });

      it('T2.5 rejects out-of-bounds autocomplete limit and invalid pilot city', async () => {
        const client = createClient();

        const zeroLimitRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/autocomplete?q=Sahel&limit=0&locale=fr'
        );
        expect([400, 422]).toContain(zeroLimitRes.status);
        expectApiError(zeroLimitRes, zeroLimitRes.status, [
          'INVALID_QUERY_PARAMETERS',
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);

        const highLimitRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/autocomplete?q=Sahel&limit=100&locale=fr'
        );
        expect([400, 422]).toContain(highLimitRes.status);
        expectApiError(highLimitRes, highLimitRes.status, [
          'INVALID_QUERY_PARAMETERS',
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);

        const badCityRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/autocomplete?q=Sahel&city=shenzhen&locale=fr'
        );
        expect([400, 422]).toContain(badCityRes.status);
        expectApiError(badCityRes, badCityRes.status, [
          'INVALID_QUERY_PARAMETERS',
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);
      });

      it('T2.6 excludes unpublished/suspended listings and leaks zero private PII tokens', async () => {
        const client = createClient();

        const searchRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?locale=fr&limit=50'
        );
        const searchBody = expectJsonStatus<CatalogSearchResponse>(searchRes, 200);
        const page = expectCursorPage<ListingPublicSummary>(searchBody);
        expect(
          page.items.every(
            (item) => item.trustLevel !== 'suspended' && item.trustLevel !== 'expired'
          )
        ).toBe(true);
        assertNoLeakedPii(searchRes.rawBody, FORBIDDEN_PRIVATE_TOKENS);

        const autoRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/autocomplete?q=Sahel&locale=fr'
        );
        expect(autoRes.status).toBe(200);
        assertNoLeakedPii(autoRes.rawBody, FORBIDDEN_PRIVATE_TOKENS);

        const pageRes = await client.webPage('/fr/app?q=Sahel');
        expect(pageRes.status).toBe(200);
        assertNoLeakedPii(pageRes.html, FORBIDDEN_PRIVATE_TOKENS);
      });
    });
  });
}

if (process.env.AFROLINK_E2E_FACTORY_ONLY !== '1') {
  registerSearchAutocompleteSuite();
}
