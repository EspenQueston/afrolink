import { describe, expect, it } from 'vitest';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { approximateDistanceMeters, wgs84ToGcj02 } from '@afrolink/utils';
import { createE2EClient, type E2EClient } from '../helpers/driver';
import { expectApiError, expectCursorPage, expectJsonStatus } from '../helpers/assertions';
import { decodeHtmlEntities } from '../helpers/html';
import { PILOT_LISTINGS } from '../helpers/fixtures';

const SAHEL_PEARL_WGS84 = { lat: 23.2015, lng: 113.2412 };

function parseCoordinatesFromLink(
  html: string,
  pattern: RegExp,
  latFirst: boolean
): { lat: number; lng: number } | null {
  const match = html.match(pattern);
  if (!match) return null;
  const first = Number.parseFloat(match[1] ?? '');
  const second = Number.parseFloat(match[2] ?? '');
  if (!Number.isFinite(first) || !Number.isFinite(second)) {
    return null;
  }
  return latFirst ? { lat: first, lng: second } : { lat: second, lng: first };
}

export function registerMapProximitySuite(
  createClient: () => E2EClient = () => createE2EClient()
): void {
  describe('R1 (F15c) — Synchronized List/Map, Marker Clustering, Proximity & External Map Links', () => {
    describe('Tier 1 — Category-Partition Happy Paths', () => {
      it('T1.1 computes single-shot proximity within radiusMeters from Yuexiu Xiaobei', async () => {
        const client = createClient();

        const res = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?lat=23.1445&lng=113.2775&radiusMeters=10000&sortBy=proximity&locale=fr'
        );
        const page = expectCursorPage<ListingPublicSummary>(expectJsonStatus(res, 200));
        expect(page.items.length).toBeGreaterThanOrEqual(1);

        for (const item of page.items) {
          expect(typeof item.distanceMeters).toBe('number');
          if (typeof item.distanceMeters === 'number') {
            expect(item.distanceMeters).toBeGreaterThanOrEqual(0);
            expect(item.distanceMeters).toBeLessThanOrEqual(10000);
          }
        }

        for (let i = 0; i < page.items.length - 1; i += 1) {
          const current = page.items[i]?.distanceMeters;
          const next = page.items[i + 1]?.distanceMeters;
          if (typeof current === 'number' && typeof next === 'number') {
            expect(current).toBeLessThanOrEqual(next);
          }
        }

        expect(
          page.items.some((item) => item.slug === PILOT_LISTINGS.canaanMarket.slug)
        ).toBe(true);
        expect(
          page.items.some((item) => item.slug === PILOT_LISTINGS.koraFoshan.slug)
        ).toBe(false);
      });

      it('T1.2 ranks listings from a chosen reference point in Foshan Lecong', async () => {
        const client = createClient();

        const res = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?lat=22.9564&lng=113.0972&radiusMeters=15000&sortBy=proximity&locale=en'
        );
        const page = expectCursorPage<ListingPublicSummary>(expectJsonStatus(res, 200));
        expect(page.items.length).toBeGreaterThanOrEqual(1);

        const first = page.items[0];
        expect(first).toBeDefined();
        expect(first?.slug).toBe(PILOT_LISTINGS.koraFoshan.slug);
        if (typeof first?.distanceMeters === 'number') {
          expect(first.distanceMeters).toBeLessThan(1000);
        }

        expect(
          page.items.some((item) => item.slug === PILOT_LISTINGS.sahelPearl.slug)
        ).toBe(false);
        expect(
          page.items.some((item) => item.slug === PILOT_LISTINGS.linguaBridge.slug)
        ).toBe(false);
      });

      it('T1.3 exposes consistent WGS-84 and GCJ-02 Mainland China coordinates', async () => {
        const client = createClient();

        const res = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?locale=fr&limit=50'
        );
        const page = expectCursorPage<ListingPublicSummary>(expectJsonStatus(res, 200));
        expect(page.items.length).toBeGreaterThanOrEqual(1);

        for (const item of page.items) {
          expect(item.coordinatesWgs84.lat).toBeGreaterThan(22);
          expect(item.coordinatesWgs84.lat).toBeLessThan(24);
          expect(item.coordinatesWgs84.lng).toBeGreaterThan(112);
          expect(item.coordinatesWgs84.lng).toBeLessThan(114);

          expect(item.coordinatesGcj02).not.toBeNull();
          if (item.coordinatesGcj02) {
            const expectedGcj = wgs84ToGcj02(item.coordinatesWgs84);
            expect(Math.abs(item.coordinatesGcj02.lat - expectedGcj.lat)).toBeLessThan(
              0.001
            );
            expect(Math.abs(item.coordinatesGcj02.lng - expectedGcj.lng)).toBeLessThan(
              0.001
            );
            const offsetMeters = approximateDistanceMeters(
              item.coordinatesWgs84,
              item.coordinatesGcj02
            );
            expect(offsetMeters).toBeGreaterThan(150);
            expect(offsetMeters).toBeLessThan(900);
          }
        }
      });

      it('T1.4 renders synchronized list/map markup and marker clustering on /[locale]/app (explore)', async () => {
        const client = createClient();

        const page = await client.webPage('/fr/app?city=guangzhou');
        expect(page.status).toBe(200);

        const lower = page.html.toLowerCase();
        expect(page.html).toContain(PILOT_LISTINGS.sahelPearl.slug);
        expect(page.html).toContain(PILOT_LISTINGS.canaanMarket.slug);

        const hasMapRegionWithLabel =
          /role="region"[^>]*aria-label="[^"]*(?:carte|map|cluster|guangzhou|foshan)[^"]*"/i.test(
            page.html
          ) ||
          /aria-label="[^"]*(?:carte|map|cluster|guangzhou|foshan)[^"]*"[^>]*role="region"/i.test(
            page.html
          );
        const hasMapContainer =
          lower.includes('data-testid="catalog-map"') ||
          lower.includes('catalog-map') ||
          lower.includes('map-cluster') ||
          lower.includes('data-map-') ||
          hasMapRegionWithLabel;
        expect(hasMapContainer).toBe(true);

        const hasMarkerOrCluster =
          lower.includes('cluster') ||
          lower.includes('data-cluster') ||
          lower.includes('data-marker') ||
          lower.includes('marker');
        expect(hasMarkerOrCluster).toBe(true);
      });

      it('T1.5 renders Amap, Apple Maps, and Google Maps external deep links on listing detail page', async () => {
        const client = createClient();

        const frPage = await client.webPage(
          `/fr/places/${PILOT_LISTINGS.sahelPearl.slug}`
        );
        expect(frPage.status).toBe(200);
        const frDecodedHtml = decodeHtmlEntities(frPage.html);
        expect(frDecodedHtml).toContain('https://uri.amap.com/marker?position=');
        expect(frDecodedHtml).toContain('coordinate=gaode');
        expect(frDecodedHtml).toContain('https://maps.apple.com/?ll=');
        expect(frDecodedHtml).toContain('https://www.google.com/maps/search/?api=1&query=');

        const enPage = await client.webPage(
          `/en/places/${PILOT_LISTINGS.canaanMarket.slug}`
        );
        expect(enPage.status).toBe(200);
        const enDecodedHtml = decodeHtmlEntities(enPage.html);
        expect(enDecodedHtml).toContain('https://uri.amap.com/marker?position=');
        expect(enDecodedHtml).toContain('https://maps.apple.com/?ll=');
        expect(enDecodedHtml).toContain('https://www.google.com/maps/search/?api=1&query=');
      });

      it('T1.6 enforces zero continuous location tracking and strict geolocation Permissions-Policy', async () => {
        const client = createClient();

        const homePage = await client.webPage('/fr');
        expect(homePage.status).toBe(200);
        const homePolicy = homePage.headers.get('permissions-policy') ?? '';
        expect(homePolicy).toContain('geolocation=(self)');
        expect(homePolicy).not.toContain('geolocation=*');
        expect(homePage.html).not.toContain('watchPosition');

        const detailPage = await client.webPage(
          `/fr/places/${PILOT_LISTINGS.sahelPearl.slug}`
        );
        expect(detailPage.status).toBe(200);
        const detailPolicy = detailPage.headers.get('permissions-policy') ?? '';
        expect(detailPolicy).toContain('geolocation=(self)');
        expect(detailPage.html).not.toContain('watchPosition');
      });
    });

    describe('Tier 2 — Boundary, Security & Negative Cases', () => {
      it('T2.1 rejects out-of-range or non-numeric coordinates with 400 or 422', async () => {
        const client = createClient();
        const invalidUrls = [
          '/api/v1/catalog/listings?lat=91&lng=113.2',
          '/api/v1/catalog/listings?lat=-90.1&lng=113.2',
          '/api/v1/catalog/listings?lat=23.1&lng=181',
          '/api/v1/catalog/listings?lat=23.1&lng=-180.5',
          '/api/v1/catalog/listings?lat=notanumber&lng=113.2'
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

      it('T2.2 rejects incomplete coordinate pairs (lat without lng or lng without lat)', async () => {
        const client = createClient();

        const latOnly = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?lat=23.14&sortBy=proximity'
        );
        expect([400, 422]).toContain(latOnly.status);
        expectApiError(latOnly, latOnly.status, [
          'INVALID_QUERY_PARAMETERS',
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);

        const lngOnly = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?lng=113.27&sortBy=proximity'
        );
        expect([400, 422]).toContain(lngOnly.status);
        expectApiError(lngOnly, lngOnly.status, [
          'INVALID_QUERY_PARAMETERS',
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);
      });

      it('T2.3 validates radiusMeters boundaries (200..50000 accepted, outside rejected)', async () => {
        const client = createClient();

        for (const badRadius of [199, 50001, -100]) {
          const res = await client.webRequest(
            'GET',
            `/api/v1/catalog/listings?lat=23.1445&lng=113.2775&radiusMeters=${badRadius}`
          );
          expect([400, 422]).toContain(res.status);
          expectApiError(res, res.status, [
            'INVALID_QUERY_PARAMETERS',
            'VALIDATION_ERROR',
            'VALIDATION_FAILED'
          ]);
        }

        const minOk = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?lat=23.1445&lng=113.2775&radiusMeters=200'
        );
        expectCursorPage<ListingPublicSummary>(expectJsonStatus(minOk, 200));

        const maxOk = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?lat=23.1445&lng=113.2775&radiusMeters=50000'
        );
        const maxPage = expectCursorPage<ListingPublicSummary>(expectJsonStatus(maxOk, 200));
        expect(maxPage.items.length).toBeGreaterThanOrEqual(1);
      });

      it('T2.4 returns empty items for reference point outside Guangdong corridor', async () => {
        const client = createClient();

        const res = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?lat=48.8566&lng=2.3522&radiusMeters=10000&locale=fr'
        );
        const page = expectCursorPage<ListingPublicSummary>(expectJsonStatus(res, 200));
        expect(page.items).toEqual([]);
        expect(page.nextCursor).toBeNull();
      });

      it('T2.5 preserves GCJ-02 vs WGS-84 datum separation in external map links', async () => {
        const client = createClient();

        const page = await client.webPage(
          `/fr/places/${PILOT_LISTINGS.sahelPearl.slug}`
        );
        expect(page.status).toBe(200);

        const expectedGcj = wgs84ToGcj02(SAHEL_PEARL_WGS84);
        const amapPoint = parseCoordinatesFromLink(
          page.html,
          /uri\.amap\.com\/marker\?position=([0-9.-]+),([0-9.-]+)/,
          false
        );
        const applePoint = parseCoordinatesFromLink(
          page.html,
          /maps\.apple\.com\/\?ll=([0-9.-]+),([0-9.-]+)/,
          true
        );
        const googlePoint = parseCoordinatesFromLink(
          page.html,
          /google\.com\/maps\/search\/\?(?:[^"']*?&(?:amp;)?)?query=([0-9.-]+),([0-9.-]+)/,
          true
        );

        expect(amapPoint).not.toBeNull();
        expect(applePoint).not.toBeNull();
        expect(googlePoint).not.toBeNull();
        if (!amapPoint || !applePoint || !googlePoint) return;

        expect(Math.abs(amapPoint.lat - expectedGcj.lat)).toBeLessThan(0.002);
        expect(Math.abs(amapPoint.lng - expectedGcj.lng)).toBeLessThan(0.002);
        expect(Math.abs(applePoint.lat - expectedGcj.lat)).toBeLessThan(0.002);
        expect(Math.abs(applePoint.lng - expectedGcj.lng)).toBeLessThan(0.002);

        expect(Math.abs(googlePoint.lat - SAHEL_PEARL_WGS84.lat)).toBeLessThan(0.002);
        expect(Math.abs(googlePoint.lng - SAHEL_PEARL_WGS84.lng)).toBeLessThan(0.002);

        expect(approximateDistanceMeters(amapPoint, googlePoint)).toBeGreaterThan(150);
      });

      it('T2.6 enforces 405 Method Not Allowed on POST to SSR map/detail pages and blocks watchPosition', async () => {
        const client = createClient();

        const homePost = await client.webRequest('POST', '/fr', {
          body: { lat: 23.14, lng: 113.27 }
        });
        expect(homePost.status).toBe(405);
        expect(homePost.headers.get('allow') ?? '').toContain('GET');

        const detailPost = await client.webRequest(
          'POST',
          `/fr/places/${PILOT_LISTINGS.sahelPearl.slug}`,
          { body: {} }
        );
        expect(detailPost.status).toBe(405);
        expect(detailPost.headers.get('allow') ?? '').toContain('GET');

        const catalogRes = await client.webRequest(
          'GET',
          '/api/v1/catalog/listings?locale=fr'
        );
        expect(catalogRes.status).toBe(200);
        expect(catalogRes.rawBody).not.toContain('watchPosition');
      });
    });
  });
}

if (process.env.AFROLINK_E2E_FACTORY_ONLY !== '1') {
  registerMapProximitySuite();
}
