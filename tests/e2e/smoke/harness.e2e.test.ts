import http from 'node:http';
import type { AddressInfo } from 'node:net';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { cookies, draftMode, headers } from 'next/headers';
import {
  forbidden,
  permanentRedirect,
  unauthorized,
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
  useSelectedLayoutSegment
} from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { createQualifiedRequestSchema } from '@afrolink/schemas';
import { maskContactValue, generateTrackingReference } from '@afrolink/utils';
import { runWithRequestContext } from '../helpers/shims/request-context';
import { parseNextNavigationError } from '../helpers/shims/next-navigation';
import {
  applyRedirectTransition,
  createE2EClient,
  generateIdempotencyKey,
  matchesConfigSourcePattern
} from '../helpers/driver';
import {
  mintSignedSessionCookie,
  SESSION_COOKIE_NAME,
  type SessionActorPayload,
  signInAsAdmin,
  signInAsPartner,
  signInAsUser,
  signInAsVisitor,
  verifySignedSessionCookie
} from '../helpers/auth';
import {
  assertNoLeakedPii,
  extractCanonical,
  extractHreflangs,
  extractHtmlLang,
  extractJsonLd,
  extractMetaTags
} from '../helpers/html';
import {
  expectApiError,
  expectCursorPage,
  expectJsonStatus,
  expectMaskedContact,
  expectTrackingRef,
  expectValidIdempotencyKey
} from '../helpers/assertions';
import {
  buildClaimPayload,
  buildConsentPayload,
  buildQualifiedRequestPayload,
  buildReportPayload,
  buildReviewPayload,
  buildTripPayload,
  PILOT_LISTINGS,
  uniqueIdempotencyKey
} from '../helpers/fixtures';

describe('E2E-M1 Harness Smoke Suite (Phase 1 Baseline)', () => {
  describe('1. Environment Setup', () => {
    it('loads deterministic local env defaults compatible with @afrolink/config', () => {
      expect(process.env.AFROLINK_ENV).toBe('local');
      expect(process.env.AFROLINK_DATABASE_MODE).toBe('memory');
      expect(process.env.AFROLINK_AUTH_MODE).toBe('local');
      expect(process.env.WEBHOOK_SIGNING_SECRET).toBeTruthy();
      expect(process.env.ORG_REGISTRATION_ENCRYPTION_KEY?.length).toBeGreaterThanOrEqual(32);
      expect(process.env.NEXT_PUBLIC_MAP_PROVIDER).toBe('osm_dev');
    });
  });

  describe('2. Route Mode — Web API Routes (/api/v1/*)', () => {
    it('GET /api/v1/catalog/listings returns Guangzhou/Foshan pilot listings with cursor page', async () => {
      const client = createE2EClient({ mode: 'route' });
      const res = await client.webRequest('GET', '/api/v1/catalog/listings?locale=fr');
      const body = expectJsonStatus<unknown>(res, 200);
      const page = expectCursorPage<{
        slug: string;
        cityCode: string;
        isSponsoredPlacement: boolean;
      }>(body);

      expect(page.items.length).toBeGreaterThanOrEqual(4);
      expect(page.items.map((i) => i.slug)).toContain(PILOT_LISTINGS.sahelPearl.slug);
      expect(page.items.map((i) => i.slug)).toContain(PILOT_LISTINGS.koraFoshan.slug);
    });

    it('GET /api/v1/catalog/listings?city=foshan filters by Foshan and preserves sponsored flag', async () => {
      const client = createE2EClient({ mode: 'route' });
      const res = await client.webRequest(
        'GET',
        '/api/v1/catalog/listings?city=foshan&locale=en'
      );
      const page = expectCursorPage<{
        slug: string;
        cityCode: string;
        isSponsoredPlacement: boolean;
      }>(expectJsonStatus(res, 200));

      expect(page.items.length).toBeGreaterThanOrEqual(1);
      const kora = page.items.find((i) => i.slug === PILOT_LISTINGS.koraFoshan.slug);
      expect(kora).toBeDefined();
      expect(kora?.cityCode).toBe('foshan');
      expect(kora?.isSponsoredPlacement).toBe(true);
    });

    it('GET /api/v1/catalog/listings/[slug] returns English localized detail + GCJ-02 coordinates and 404 on unknown slug', async () => {
      const client = createE2EClient({ mode: 'route' });
      const okRes = await client.webRequest(
        'GET',
        `/api/v1/catalog/listings/${PILOT_LISTINGS.sahelPearl.slug}?locale=en`
      );
      const okBody = expectJsonStatus<{
        item: {
          slug: string;
          title: string;
          coordinatesGcj02: { lat: number; lng: number } | null;
        };
      }>(okRes, 200);

      expect(okBody.item.slug).toBe(PILOT_LISTINGS.sahelPearl.slug);
      expect(okBody.item.title).toContain('West & Central Africa');
      expect(okBody.item.coordinatesGcj02).not.toBeNull();

      const missingRes = await client.webRequest(
        'GET',
        '/api/v1/catalog/listings/non-existent-guangzhou-place'
      );
      expectApiError(missingRes, 404, ['LISTING_NOT_FOUND', 'NOT_FOUND']);
    });

    it('POST /api/v1/requests creates draft with AFL-YYYY-XXXXXX tracking ref and enforces Idempotency-Key & validation', async () => {
      const client = createE2EClient({ mode: 'route' });
      await signInAsUser(client, { email: 'smoke-requester@afrolink.test' });
      const payload = buildQualifiedRequestPayload('freight');

      const okRes = await client.webRequest('POST', '/api/v1/requests', {
        body: payload
      });
      const okBody = expectJsonStatus<{
        id: string;
        referenceCode: string;
        status: string;
        idempotencyKey: string;
      }>(okRes, 201);

      expect(okBody.status).toBe('draft');
      expectTrackingRef(okBody.referenceCode);
      expectValidIdempotencyKey(okBody.idempotencyKey);

      const missingKeyRes = await client.webRequest('POST', '/api/v1/requests', {
        body: payload,
        omitIdempotencyKey: true
      });
      expectApiError(missingKeyRes, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);

      const invalidBodyRes = await client.webRequest('POST', '/api/v1/requests', {
        body: { requestType: 'freight', summaryNeed: 'short' }
      });
      expectApiError(invalidBodyRes, 422, ['VALIDATION_FAILED', 'VALIDATION_ERROR']);
    });
  });

  describe('3. Route Mode — SSR Pages, Redirects, SEO & Admin Routes', () => {
    it('renders /fr and /en with metadata, canonical, hreflangs, security headers, and zero leaked PII', async () => {
      const client = createE2EClient({ mode: 'route' });

      const frPage = await client.webPage('/fr');
      expect(frPage.status).toBe(200);
      expect(extractHtmlLang(frPage.html)).toBe('fr');
      expect(extractCanonical(frPage.html)).toBe('http://localhost:3000/fr');
      expect(extractHreflangs(frPage.html)).toEqual([
        { hreflang: 'fr', href: 'http://localhost:3000/fr' },
        { hreflang: 'en', href: 'http://localhost:3000/en' },
        { hreflang: 'zh-CN', href: 'http://localhost:3000/zh-CN' }
      ]);
      const frMeta = extractMetaTags(frPage.html);
      expect(frMeta.title).toContain('AfroLink');
      expect(frMeta.description).toBeTruthy();
      expect(frPage.headers.get('x-content-type-options')).toBe('nosniff');
      expect(frPage.headers.get('x-frame-options')).toBe('DENY');
      assertNoLeakedPii(frPage.html, ['CONFIDENTIEL_NOTE_PRIVEE', '91440101MA59TEST88']);

      const enPage = await client.webPage('/en');
      expect(enPage.status).toBe(200);
      expect(extractCanonical(enPage.html)).toBe('http://localhost:3000/en');
      expect(
        enPage.html.includes('Sahel Pearl Cargo') ||
          enPage.html.includes('ISA Logistics') ||
          enPage.html.includes('Krichda Services')
      ).toBe(true);
    });

    it('renders /fr/places/[slug] with LocalBusiness JSON-LD and returns 404 for unknown place', async () => {
      const client = createE2EClient({ mode: 'route' });
      const detailPage = await client.webPage(
        `/fr/places/${PILOT_LISTINGS.sahelPearl.slug}`
      );
      expect(detailPage.status).toBe(200);

      const jsonLd = extractJsonLd(detailPage.html);
      expect(jsonLd.length).toBeGreaterThanOrEqual(1);
      expect(jsonLd[0]?.['@type']).toBe('LocalBusiness');
      expect(jsonLd[0]?.name).toContain('Sahel Pearl');

      const notFoundPage = await client.webPage('/fr/places/does-not-exist-999');
      expect(notFoundPage.status).toBe(404);
    });

    it('handles / 307 redirect to /fr both manually and with followRedirects', async () => {
      const client = createE2EClient({ mode: 'route' });

      const manualRes = await client.webPage('/');
      expect(manualRes.status).toBe(307);
      expect(manualRes.location).toBe('/fr');

      const followedRes = await client.webPage('/', { followRedirects: true });
      expect(followedRes.status).toBe(200);
      expect(extractCanonical(followedRes.html)).toBe('http://localhost:3000/fr');
    });

    it('serves /sitemap.xml, /manifest.webmanifest, and /robots.txt', async () => {
      const client = createE2EClient({ mode: 'route' });

      const sitemapRes = await client.webRequest('GET', '/sitemap.xml');
      expect(sitemapRes.status).toBe(200);
      expect(sitemapRes.text()).toContain(PILOT_LISTINGS.sahelPearl.slug);
      expect(sitemapRes.text()).toContain('hreflang="fr"');
      expect(sitemapRes.text()).toContain('hreflang="en"');

      const manifestRes = await client.webRequest('GET', '/manifest.webmanifest');
      const manifest = expectJsonStatus<{
        short_name: string;
        start_url: string;
      }>(manifestRes, 200);
      expect(manifest.short_name).toBe('AfroLink');
      expect(manifest.start_url).toBe('/fr/app'); // installed web app opens the app experience

      const robotsRes = await client.webRequest('GET', '/robots.txt');
      expect(robotsRes.status).toBe(200);
      expect(robotsRes.text()).toContain('User-Agent: *');
      expect(robotsRes.text()).toContain('Disallow: /api/');
    });

    it('renders admin /dashboard and / 307 redirect with X-Robots-Tag noindex header', async () => {
      const client = createE2EClient({ mode: 'route' });
      await signInAsAdmin(client, { email: 'smoke-admin@afrolink.test' }, { role: 'admin', mfaVerified: true });

      const dashboard = await client.adminPage('/dashboard');
      expect(dashboard.status).toBe(200);
      expect(dashboard.headers.get('x-robots-tag')).toBe(
        'noindex, nofollow, noarchive'
      );
      expect(dashboard.html).toContain('Guangzhou');

      const rootRedirect = await client.adminPage('/');
      expect(rootRedirect.status).toBe(307);
      expect(rootRedirect.location).toBe('/dashboard');
      expect(rootRedirect.headers.get('x-robots-tag')).toBe(
        'noindex, nofollow, noarchive'
      );
    });
  });

  describe('4. HTTP Mode — In-Process Wire Adapter & Sandbox-Safe Loopback', () => {
    function handleWireRequest(
      reqUrl: URL,
      method: string,
      reqHeaders: Headers,
      bodyStr: string
    ): { status: number; headers: Headers; body: string } {
      const resHeaders = new Headers({ 'content-type': 'application/json' });

      if (reqUrl.pathname === '/login' && method === 'POST') {
        resHeaders.append(
          'set-cookie',
          'afrolink_session=http-session-token-123; Path=/; HttpOnly'
        );
        return {
          status: 200,
          headers: resHeaders,
          body: JSON.stringify({
            ok: true,
            idempotencyKey: reqHeaders.get('idempotency-key')
          })
        };
      }

      if (reqUrl.pathname === '/admin/session' && method === 'POST') {
        resHeaders.append(
          'set-cookie',
          'admin_only=secret-admin-val; Path=/admin; HttpOnly'
        );
        return {
          status: 200,
          headers: resHeaders,
          body: JSON.stringify({ ok: true })
        };
      }

      if (reqUrl.pathname === '/whoami' || reqUrl.pathname === '/admin/whoami') {
        return {
          status: 200,
          headers: resHeaders,
          body: JSON.stringify({
            cookie: reqHeaders.get('cookie'),
            idempotencyKey: reqHeaders.get('idempotency-key')
          })
        };
      }

      if (reqUrl.pathname === '/logout' && method === 'POST') {
        resHeaders.append('set-cookie', 'afrolink_session=; Path=/; Max-Age=0');
        return {
          status: 200,
          headers: resHeaders,
          body: JSON.stringify({ ok: true })
        };
      }

      if (reqUrl.pathname === '/set-stale' && method === 'POST') {
        resHeaders.append('set-cookie', 'stale_token=abc; Path=/');
        return {
          status: 200,
          headers: resHeaders,
          body: JSON.stringify({ ok: true })
        };
      }

      if (reqUrl.pathname === '/expire-stale' && method === 'POST') {
        resHeaders.append(
          'set-cookie',
          'stale_token=; Path=/; Expires=Wed, 01 Jan 2020 00:00:00 GMT'
        );
        return {
          status: 200,
          headers: resHeaders,
          body: JSON.stringify({ ok: true })
        };
      }

      if (reqUrl.pathname === '/redirect-hop') {
        resHeaders.set('location', '/whoami');
        resHeaders.append('set-cookie', 'hop_cookie=passed; Path=/');
        return {
          status: 307,
          headers: resHeaders,
          body: ''
        };
      }

      if (reqUrl.pathname === '/redirect-post' && method === 'POST') {
        resHeaders.set('location', '/echo');
        resHeaders.append('set-cookie', 'hop_cookie=passed; Path=/');
        return {
          status: 307,
          headers: resHeaders,
          body: ''
        };
      }

      if (reqUrl.pathname === '/echo' && method === 'POST') {
        return {
          status: 200,
          headers: resHeaders,
          body: JSON.stringify({
            method,
            cookie: reqHeaders.get('cookie'),
            hasIdempotencyKey: reqHeaders.has('idempotency-key'),
            idempotencyKey: reqHeaders.get('idempotency-key'),
            body: bodyStr ? (JSON.parse(bodyStr) as unknown) : null
          })
        };
      }

      return {
        status: 404,
        headers: resHeaders,
        body: JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Not found' } })
      };
    }

    function createWireFetchImpl(): typeof globalThis.fetch {
      return async (input, init) => {
        const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
        const reqUrl = new URL(urlStr);
        const method = (init?.method ?? 'GET').toUpperCase();
        const reqHeaders = new Headers(init?.headers);
        const bodyStr = typeof init?.body === 'string' ? init.body : '';
        const out = handleWireRequest(reqUrl, method, reqHeaders, bodyStr);
        return new Response(out.body, {
          status: out.status,
          headers: out.headers
        });
      };
    }

    function isSandboxTcpRestrictionError(err: unknown): boolean {
      let current: unknown = err;
      for (let depth = 0; depth < 5 && current && typeof current === 'object'; depth += 1) {
        const record = current as { code?: unknown; cause?: unknown };
        if (record.code === 'EACCES' || record.code === 'EPERM') {
          return true;
        }
        current = record.cause;
      }
      return false;
    }

    it('exercises full HTTP mode client pipeline deterministically via fetchImpl in any sandbox', async () => {
      const client = createE2EClient({
        mode: 'http',
        baseUrl: 'http://web-wire.afrolink.local',
        adminBaseUrl: 'http://admin-wire.afrolink.local',
        fetchImpl: createWireFetchImpl()
      });

      // Login sets cookie & auto Idempotency-Key
      const loginRes = await client.webRequest('POST', '/login', {
        body: { email: 'buyer@example.com' }
      });
      const loginJson = expectJsonStatus<{ ok: boolean; idempotencyKey: string }>(
        loginRes,
        200
      );
      expect(loginJson.ok).toBe(true);
      expectValidIdempotencyKey(loginJson.idempotencyKey);
      expect(client.cookieJar.get('afrolink_session')).toBe('http-session-token-123');

      // Subsequent request carries cookie automatically
      const whoRes = await client.webRequest('GET', '/whoami');
      const whoJson = expectJsonStatus<{ cookie: string | null }>(whoRes, 200);
      expect(whoJson.cookie).toContain('afrolink_session=http-session-token-123');

      // omitIdempotencyKey: true omits header
      const echoNoKey = await client.webRequest('POST', '/echo', {
        body: { ping: 1 },
        omitIdempotencyKey: true
      });
      const echoJson = expectJsonStatus<{ hasIdempotencyKey: boolean }>(echoNoKey, 200);
      expect(echoJson.hasIdempotencyKey).toBe(false);

      // 307 manual redirect vs followRedirects with POST preservation & hop_cookie
      const manualRedir = await client.webPage('/redirect-hop');
      expect(manualRedir.status).toBe(307);
      expect(manualRedir.location).toBe('/whoami');

      const followedPostRedir = await client.webRequest('POST', '/redirect-post', {
        body: { step: 'preserved' },
        followRedirects: true
      });
      const followedPostJson = expectJsonStatus<{
        method: string;
        cookie: string | null;
        body: { step: string } | null;
      }>(followedPostRedir, 200);
      expect(followedPostJson.method).toBe('POST');
      expect(followedPostJson.body).toEqual({ step: 'preserved' });
      expect(followedPostJson.cookie).toContain('hop_cookie=passed');

      // Origin & Path=/admin cookie scoping: admin cookie does not leak to web '/' or admin '/whoami'
      await client.adminRequest('POST', '/admin/session', {});
      const webWhoAfterAdmin = await client.webRequest('GET', '/whoami');
      const webWhoJson = expectJsonStatus<{ cookie: string | null }>(webWhoAfterAdmin, 200);
      expect(webWhoJson.cookie ?? '').not.toContain('admin_only');

      const adminNonMatchingPath = await client.adminRequest('GET', '/whoami');
      const adminNonMatchingJson = expectJsonStatus<{ cookie: string | null }>(
        adminNonMatchingPath,
        200
      );
      expect(adminNonMatchingJson.cookie ?? '').not.toContain('admin_only');

      const adminMatchingPath = await client.adminRequest('GET', '/admin/whoami');
      const adminMatchingJson = expectJsonStatus<{ cookie: string | null }>(
        adminMatchingPath,
        200
      );
      expect(adminMatchingJson.cookie).toContain('admin_only=secret-admin-val');

      // Max-Age=0 deletes cookie from jar
      await client.webRequest('POST', '/logout', {});
      expect(client.cookieJar.has('afrolink_session')).toBe(false);

      // Past Expires (non-1970, e.g. 2020) deletes cookie from jar
      await client.webRequest('POST', '/set-stale', {});
      expect(client.cookieJar.get('stale_token')).toBe('abc');
      await client.webRequest('POST', '/expire-stale', {});
      expect(client.cookieJar.has('stale_token')).toBe(false);
    });

    it('runs live ephemeral node:http loopback when TCP sockets are permitted (skips only on EACCES/EPERM)', async (ctx) => {
      const server = http.createServer((req, res) => {
        const reqUrl = new URL(req.url ?? '/', 'http://127.0.0.1');
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => {
          const reqHeaders = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') {
              reqHeaders.set(k, v);
            } else if (Array.isArray(v)) {
              reqHeaders.set(k, v.join(', '));
            }
          }
          const out = handleWireRequest(
            reqUrl,
            (req.method ?? 'GET').toUpperCase(),
            reqHeaders,
            Buffer.concat(chunks).toString('utf8')
          );
          res.statusCode = out.status;
          const outSetCookies =
            typeof (out.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie === 'function'
              ? (out.headers as Headers & { getSetCookie: () => string[] }).getSetCookie()
              : [];
          for (const [k, v] of out.headers.entries()) {
            if (k.toLowerCase() !== 'set-cookie') {
              res.setHeader(k, v);
            }
          }
          if (outSetCookies.length > 0) {
            res.setHeader('Set-Cookie', outSetCookies);
          }
          res.end(out.body);
        });
      });

      let listening = false;
      try {
        try {
          await new Promise<void>((resolve, reject) => {
            server.once('error', reject);
            server.listen(0, '127.0.0.1', () => {
              server.off('error', reject);
              resolve();
            });
          });
          listening = true;
        } catch (err) {
          if (isSandboxTcpRestrictionError(err)) {
            ctx.skip();
            return;
          }
          throw err;
        }

        const address = server.address() as AddressInfo;
        const serverBaseUrl = `http://127.0.0.1:${address.port}`;

        // Probe loopback connect before running assertions
        try {
          const probe = await globalThis.fetch(`${serverBaseUrl}/whoami`);
          await probe.text();
        } catch (err) {
          if (isSandboxTcpRestrictionError(err)) {
            ctx.skip();
            return;
          }
          throw err;
        }

        // Loopback TCP is permitted — run full unguarded assertions
        const client = createE2EClient({
          mode: 'http',
          baseUrl: serverBaseUrl,
          adminBaseUrl: serverBaseUrl
        });

        const loginRes = await client.webRequest('POST', '/login', {
          body: { email: 'buyer@example.com' }
        });
        const loginJson = expectJsonStatus<{ ok: boolean; idempotencyKey: string }>(
          loginRes,
          200
        );
        expect(loginJson.ok).toBe(true);
        expectValidIdempotencyKey(loginJson.idempotencyKey);
        expect(client.cookieJar.get('afrolink_session')).toBe('http-session-token-123');

        const whoRes = await client.webRequest('GET', '/whoami');
        const whoJson = expectJsonStatus<{ cookie: string | null }>(whoRes, 200);
        expect(whoJson.cookie).toContain('afrolink_session=http-session-token-123');

        const echoNoKey = await client.webRequest('POST', '/echo', {
          body: { ping: 1 },
          omitIdempotencyKey: true
        });
        const echoJson = expectJsonStatus<{ hasIdempotencyKey: boolean }>(echoNoKey, 200);
        expect(echoJson.hasIdempotencyKey).toBe(false);

        const followedRedir = await client.webRequest('GET', '/redirect-hop', {
          followRedirects: true
        });
        const followedJson = expectJsonStatus<{ cookie: string | null }>(followedRedir, 200);
        expect(followedJson.cookie).toContain('hop_cookie=passed');

        await client.webRequest('POST', '/logout', {});
        expect(client.cookieJar.has('afrolink_session')).toBe(false);
      } finally {
        if (listening) {
          await new Promise<void>((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
          });
        }
      }
    });
  });

  describe('5. Auth, Assertions, HTML Parser & Fixture Contracts', () => {
    it('mints and verifies HMAC afrolink_session cookies and rejects tampered tokens', async () => {
      const token = mintSignedSessionCookie({
        userId: 'user-1',
        email: 'admin@afrolink.test',
        aal: 'aal2',
        isBlocked: false,
        staffRoles: ['admin'],
        orgMemberships: []
      });

      const verified = verifySignedSessionCookie(token);
      expect(verified?.userId).toBe('user-1');
      expect(verified?.aal).toBe('aal2');
      expect(verified?.staffRoles).toEqual(['admin']);

      const tampered = `${token.slice(0, -4)}xxxx`;
      expect(verifySignedSessionCookie(tampered)).toBeNull();

      const client = createE2EClient({ mode: 'route' });
      const visitor = signInAsVisitor(client);
      expect(visitor.actor).toBeNull();
      expect(client.cookieJar.size).toBe(0);

      const userSession = await signInAsUser(client, {
        email: 'buyer@afrolink.test',
        mode: 'cookie'
      });
      expect(userSession.cookieValue).toBeTruthy();
      expect(client.cookieJar.get(SESSION_COOKIE_NAME)).toBe(userSession.cookieValue);

      const partnerSession = await signInAsPartner(client, {
        email: 'partner@afrolink.test',
        organizationId: '44444444-4444-4444-8444-444444444401',
        mode: 'cookie'
      });
      expect(partnerSession.actor?.orgMemberships[0]?.organizationId).toBe(
        '44444444-4444-4444-8444-444444444401'
      );

      const adminAal1 = await signInAsAdmin(
        client,
        { email: 'verifier@afrolink.test' },
        { mfaVerified: false, role: 'verifier', mode: 'cookie' }
      );
      expect(adminAal1.actor?.aal).toBe('aal1');
      expect(adminAal1.actor?.staffRoles).toEqual(['verifier']);
    });

    it('supports dual-shape expectApiError, tracking refs, masked contacts, and PII leak detection', () => {
      const dummyHeaders = new Headers();
      const phase1Res = {
        status: 400,
        ok: false,
        headers: dummyHeaders,
        cookies: {},
        rawBody: JSON.stringify({ error: 'VALIDATION_FAILED', message: 'Bad input' }),
        json: <R = unknown>() =>
          ({ error: 'VALIDATION_FAILED', message: 'Bad input' }) as R,
        text: () => ''
      };
      const phase2Res = {
        status: 403,
        ok: false,
        headers: dummyHeaders,
        cookies: {},
        rawBody: JSON.stringify({
          error: { code: 'MFA_REQUIRED', message: 'AAL2 required' }
        }),
        json: <R = unknown>() =>
          ({ error: { code: 'MFA_REQUIRED', message: 'AAL2 required' } }) as R,
        text: () => ''
      };

      expect(expectApiError(phase1Res, 400, 'VALIDATION_FAILED').code).toBe(
        'VALIDATION_FAILED'
      );
      expect(expectApiError(phase2Res, 403, ['FORBIDDEN', 'MFA_REQUIRED']).code).toBe(
        'MFA_REQUIRED'
      );

      expectTrackingRef(generateTrackingReference('AFL'));
      expectValidIdempotencyKey(generateIdempotencyKey('smoke'));
      expectValidIdempotencyKey(uniqueIdempotencyKey('test'));

      const rawPhone = '+8613800138000';
      const maskedPhone = maskContactValue(rawPhone);
      expectMaskedContact(maskedPhone, rawPhone);

      const rawEmail = 'buyer@example.com';
      const maskedEmail = maskContactValue(rawEmail);
      expectMaskedContact(maskedEmail, rawEmail);

      expect(() =>
        assertNoLeakedPii({ note: 'SECRET_NOTE_ABC' }, ['SECRET_NOTE_ABC'])
      ).toThrow();
      assertNoLeakedPii({ note: 'Public summary' }, ['SECRET_NOTE_ABC']);
    });

    it('builds valid payloads for all 6 request verticals and trust/trip fixtures', () => {
      const verticals = [
        'sourcing',
        'freight',
        'interpretation',
        'office',
        'accommodation',
        'business_support'
      ] as const;

      for (const vertical of verticals) {
        const payload = buildQualifiedRequestPayload(vertical);
        const parsed = createQualifiedRequestSchema.safeParse(payload);
        expect(parsed.success, `Expected valid ${vertical} fixture`).toBe(true);
      }

      const consent = buildConsentPayload('55555555-5555-4555-8555-555555555501');
      expect(consent.maxRecipients).toBe(2);
      expect(consent.explicitConsentAccepted).toBe(true);

      const trip = buildTripPayload();
      expect(trip.items.length).toBe(2);
      expect(trip.items[0]?.privateNote).toBeTruthy();

      const claim = buildClaimPayload(PILOT_LISTINGS.sahelPearl.id);
      expect(claim.listingId).toBe(PILOT_LISTINGS.sahelPearl.id);

      const review = buildReviewPayload(
        PILOT_LISTINGS.sahelPearl.id,
        '66666666-6666-4666-8666-666666666601'
      );
      expect(review.comment.length).toBeGreaterThanOrEqual(20);

      const report = buildReportPayload(PILOT_LISTINGS.canaanMarket.id);
      expect(report.description.length).toBeGreaterThanOrEqual(10);
    });

    it('exercises Next.js shims (headers, cookies, navigation, Link, Image) cleanly inside AsyncLocalStorage context', async () => {
      const responseCookies: Array<{ name: string; value: string }> = [];
      await runWithRequestContext(
        {
          url: new URL('http://localhost:3000/fr/places/sahel-pearl-logistics-baiyun?city=guangzhou'),
          pathname: '/fr/places/sahel-pearl-logistics-baiyun',
          params: { locale: 'fr', slug: 'sahel-pearl-logistics-baiyun' },
          headers: new Headers({ 'x-test-header': 'afrolink-e2e' }),
          requestCookies: new Map([['locale_pref', 'fr']]),
          responseCookies
        },
        async () => {
          const h = await headers();
          expect(h.get('x-test-header')).toBe('afrolink-e2e');

          const c = await cookies();
          expect(c.get('locale_pref')?.value).toBe('fr');
          c.set('visited', '1', { httpOnly: true, path: '/' });
          expect(c.has('visited')).toBe(true);
          expect(responseCookies.some((entry) => entry.name === 'visited')).toBe(true);

          const dm = await draftMode();
          expect(dm.isEnabled).toBe(false);

          expect(usePathname()).toBe('/fr/places/sahel-pearl-logistics-baiyun');
          expect(useSearchParams().get('city')).toBe('guangzhou');
          expect(useParams()).toEqual({ locale: 'fr', slug: 'sahel-pearl-logistics-baiyun' });
          expect(useSelectedLayoutSegment()).toBe('fr');
          expect(() => useRouter().push('/en')).not.toThrow();

          try {
            forbidden();
          } catch (err) {
            expect(parseNextNavigationError(err)).toEqual({
              kind: 'http_fallback',
              status: 403
            });
          }
          try {
            unauthorized();
          } catch (err) {
            expect(parseNextNavigationError(err)).toEqual({
              kind: 'http_fallback',
              status: 401
            });
          }
          try {
            permanentRedirect('/en');
          } catch (err) {
            expect(parseNextNavigationError(err)).toEqual({
              kind: 'redirect',
              location: '/en',
              status: 308
            });
          }
        }
      );

      const linkHtml = renderToStaticMarkup(
        React.createElement(
          Link,
          { href: { pathname: '/fr/places/test', query: { tab: 'info' } }, prefetch: false },
          'Voir'
        )
      );
      expect(linkHtml).toBe('<a href="/fr/places/test?tab=info">Voir</a>');

      const imgHtml = renderToStaticMarkup(
        React.createElement(Image, {
          src: '/icon-192.png',
          alt: 'AfroLink',
          width: 192,
          height: 192,
          priority: true
        })
      );
      expect(imgHtml).toContain('src="/icon-192.png"');
      expect(imgHtml).toContain('alt="AfroLink"');
    });
  });

  describe('6. Adversarial Remediation Guards (HTML, Driver, Auth, Fixtures)', () => {
    it('detects HTML-entity encoded PII leaks, handles undefined safely, and parses unquoted self-closing attrs', () => {
      expect(() =>
        assertNoLeakedPii('<p>O&#x27;Reilly Secret &amp; Token</p>', [
          "O'Reilly Secret & Token"
        ])
      ).toThrow();

      expect(() =>
        assertNoLeakedPii('<p>&quot;SECRET_QUOTED&quot; &lt;tag&gt;</p>', [
          '"SECRET_QUOTED" <tag>'
        ])
      ).toThrow();

      expect(() => assertNoLeakedPii(undefined, ['SECRET'])).not.toThrow();

      const meta = extractMetaTags(
        '<head><title>A &#x27;B&#x27; &#x2F; C &#64; D</title><meta name=robots content=noindex/></head>'
      );
      expect(meta.title).toBe("A 'B' / C @ D");
      expect(meta.robots).toBe('noindex');
    });

    it('handles malformed percent-encoding, POST /fr 405 guard, 307 method preservation, and :param(regex) patterns', async () => {
      const client = createE2EClient({ mode: 'route' });

      const malformedApi = await client.webRequest(
        'GET',
        '/api/v1/catalog/listings/%E0%A4%A'
      );
      expect([400, 404]).toContain(malformedApi.status);

      const malformedPage = await client.webPage('/fr/places/%E0%A4%A');
      expect([400, 404]).toContain(malformedPage.status);

      const postPage = await client.webRequest('POST', '/fr', { body: { x: 1 } });
      expect(postPage.status).toBe(405);
      expect(postPage.headers.get('allow')).toContain('GET');

      // 307/308 preserve method & body across redirects; 301/302/303 downgrade to GET
      expect(applyRedirectTransition(307, 'POST', '{"ok":true}')).toEqual({
        method: 'POST',
        body: '{"ok":true}'
      });
      expect(applyRedirectTransition(308, 'POST', '{"ok":true}')).toEqual({
        method: 'POST',
        body: '{"ok":true}'
      });
      expect(applyRedirectTransition(302, 'POST', '{"ok":true}')).toEqual({
        method: 'GET',
        body: undefined
      });

      expect(matchesConfigSourcePattern('/fr/places/test', '/:locale(fr|en)/:path*')).toBe(
        true
      );
      expect(matchesConfigSourcePattern('/de/places/test', '/:locale(fr|en)/:path*')).toBe(
        false
      );
    });

    it('preserves UUID uniqueness on 130-char idempotency key prefixes', () => {
      const longPrefix = 'x'.repeat(130);
      const u1 = uniqueIdempotencyKey(longPrefix);
      const u2 = uniqueIdempotencyKey(longPrefix);
      expectValidIdempotencyKey(u1);
      expectValidIdempotencyKey(u2);
      expect(u1).not.toBe(u2);

      const g1 = generateIdempotencyKey(longPrefix);
      const g2 = generateIdempotencyKey(longPrefix);
      expectValidIdempotencyKey(g1);
      expectValidIdempotencyKey(g2);
      expect(g1).not.toBe(g2);
    });

    it('rejects malformed session payloads and fails closed when admin login=200 + mfa=404', async () => {
      const emptyObjToken = mintSignedSessionCookie(
        {} as unknown as SessionActorPayload
      );
      expect(verifySignedSessionCookie(emptyObjToken)).toBeNull();

      const stringExpToken = mintSignedSessionCookie({
        userId: 'user-1',
        aal: 'aal2',
        isBlocked: false,
        staffRoles: ['admin'],
        orgMemberships: [],
        exp: '9999999999' as unknown as number
      });
      expect(verifySignedSessionCookie(stringExpToken)).toBeNull();

      const adminClient = createE2EClient({
        mode: 'http',
        adminBaseUrl: 'http://admin-wire.afrolink.local',
        fetchImpl: async (input) => {
          const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
          if (url.endsWith('/api/admin/auth/session')) {
            return new Response(JSON.stringify({ ok: true }), {
              status: 200,
              headers: {
                'content-type': 'application/json',
                'set-cookie': 'afrolink_session=aal1-only; Path=/'
              }
            });
          }
          return new Response(
            JSON.stringify({ error: { code: 'NOT_FOUND', message: 'No MFA route' } }),
            { status: 404, headers: { 'content-type': 'application/json' } }
          );
        }
      });

      await expect(
        signInAsAdmin(
          adminClient,
          { email: 'admin@afrolink.test' },
          { mfaVerified: true, mode: 'auto' }
        )
      ).rejects.toThrow(/404/);
    });
  });
});
