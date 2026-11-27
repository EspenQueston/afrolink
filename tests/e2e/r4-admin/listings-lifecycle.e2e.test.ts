import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient } from '../helpers/driver';
import { signInAsAdmin, signInAsUser } from '../helpers/auth';
import { expectApiError, expectCursorPage, expectJsonStatus } from '../helpers/assertions';
import { PILOT_LISTINGS, uniqueIdempotencyKey } from '../helpers/fixtures';
import {
  buildAdminListingPayload,
  buildMultilingualTranslationsMatrix,
  expectAdminAuthDenied,
  extractItemId,
  extractListingObject
} from './admin-fixtures';

describe('F21: Admin Listing Lifecycle & Multilingual Matrix Opaque-Box E2E Suite', () => {
  describe('Tier 1 — Happy Path Lifecycle, Multilingual Matrix & Public Catalog Sync', () => {
    it('lists and filters pilot & admin listings with cursor pagination via GET /api/admin/listings', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'f21-list@afrolink.test' }, { role: 'editor' });

      const allRes = await client.adminRequest('GET', '/api/admin/listings');
      const allPage = expectCursorPage<{
        id: string;
        slug: string;
        cityCode: string;
        status: string;
      }>(expectJsonStatus(allRes, 200));
      expect(allPage.items.length).toBeGreaterThanOrEqual(4);
      expect(allPage.items.some((item) => item.slug === PILOT_LISTINGS.sahelPearl.slug)).toBe(true);

      const foshanRes = await client.adminRequest(
        'GET',
        '/api/admin/listings?city=foshan&status=published'
      );
      const foshanPage = expectCursorPage<{
        slug: string;
        cityCode: string;
        status: string;
      }>(expectJsonStatus(foshanRes, 200));
      expect(foshanPage.items.length).toBeGreaterThanOrEqual(1);
      expect(foshanPage.items.every((item) => item.cityCode === 'foshan')).toBe(true);
    });

    it('creates a draft listing via POST /api/admin/listings without exposing it in public catalog search', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'f21-create@afrolink.test' }, { role: 'editor' });

      const payload = buildAdminListingPayload();
      const slug = String(payload.slug);

      const createRes = await client.adminRequest('POST', '/api/admin/listings', {
        body: payload,
        idempotencyKey: uniqueIdempotencyKey('f21-create-draft')
      });
      const createdBody = expectJsonStatus(createRes, 201);
      const listing = extractListingObject(createdBody);
      expect(listing.slug).toBe(slug);
      expect(listing.status).toBe('draft');

      // Draft MUST NOT appear in public catalog search or public detail
      const publicListRes = await client.webRequest(
        'GET',
        `/api/v1/catalog/listings?q=${encodeURIComponent(slug)}&locale=fr`
      );
      const publicPage = expectCursorPage<{ slug: string }>(
        expectJsonStatus(publicListRes, 200)
      );
      expect(publicPage.items.some((item) => item.slug === slug)).toBe(false);

      const publicDetailRes = await client.webRequest(
        'GET',
        `/api/v1/catalog/listings/${slug}?locale=fr`
      );
      expectApiError(publicDetailRes, 404, ['LISTING_NOT_FOUND', 'NOT_FOUND']);
    });

    it('updates multilingual translation matrix (fr, en, pt, zh-CN) via PATCH /api/admin/listings/[id]', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'f21-patch@afrolink.test' }, { role: 'editor' });

      const createPayload = buildAdminListingPayload();
      const createRes = await client.adminRequest('POST', '/api/admin/listings', {
        body: createPayload,
        idempotencyKey: uniqueIdempotencyKey('f21-patch-create')
      });
      const listingId = extractItemId(expectJsonStatus(createRes, 201));

      const matrix = buildMultilingualTranslationsMatrix('Matrix-V2');
      const patchRes = await client.adminRequest('PATCH', `/api/admin/listings/${listingId}`, {
        body: {
          commonName: 'AfroLink Multilingual Desk',
          spokenLanguages: ['fr', 'en', 'pt', 'zh-CN'],
          translations: matrix
        },
        idempotencyKey: uniqueIdempotencyKey('f21-patch-matrix')
      });
      const patched = extractListingObject(expectJsonStatus(patchRes, 200));
      expect(patched.id).toBe(listingId);

      const listAfterRes = await client.adminRequest(
        'GET',
        `/api/admin/listings?q=${encodeURIComponent(String(createPayload.slug))}`
      );
      const listAfter = expectCursorPage<{
        id: string;
        translations?: Record<string, { title?: string }>;
        spokenLanguages?: string[];
      }>(expectJsonStatus(listAfterRes, 200));
      const found = listAfter.items.find((item) => item.id === listingId);
      expect(found).toBeDefined();
      if (found?.translations) {
        expect(found.translations.fr?.title).toContain('Matrix-V2');
        expect(found.translations.en?.title).toContain('Matrix-V2');
        expect(found.translations.pt?.title).toContain('Matrix-V2');
        expect(found.translations['zh-CN']?.title).toContain('Matrix-V2');
      }
    });

    it('publishes a listing via POST /api/admin/listings/[id]/status so it appears in public /api/v1/catalog/listings', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'f21-publish@afrolink.test' }, { role: 'editor' });

      const payload = buildAdminListingPayload({
        translations: buildMultilingualTranslationsMatrix('PubSync')
      });
      const slug = String(payload.slug);

      const createRes = await client.adminRequest('POST', '/api/admin/listings', {
        body: payload,
        idempotencyKey: uniqueIdempotencyKey('f21-pub-create')
      });
      const listingId = extractItemId(expectJsonStatus(createRes, 201));

      const publishRes = await client.adminRequest(
        'POST',
        `/api/admin/listings/${listingId}/status`,
        {
          body: { action: 'publish', reason: 'Vérification initiale complétée pour mise en ligne.' },
          idempotencyKey: uniqueIdempotencyKey('f21-pub-status')
        }
      );
      const published = extractListingObject(expectJsonStatus(publishRes, 200));
      expect(published.status).toBe('published');

      // Appears in public catalog list and localized detail endpoints
      const publicSearch = await client.webRequest(
        'GET',
        `/api/v1/catalog/listings?q=${encodeURIComponent(slug)}&locale=fr`
      );
      const publicPage = expectCursorPage<{ slug: string }>(
        expectJsonStatus(publicSearch, 200)
      );
      expect(publicPage.items.some((item) => item.slug === slug)).toBe(true);

      const detailFr = expectJsonStatus<{ item: { slug: string; title: string } }>(
        await client.webRequest('GET', `/api/v1/catalog/listings/${slug}?locale=fr`),
        200
      );
      expect(detailFr.item.title).toContain('PubSync');

      const detailEn = expectJsonStatus<{ item: { slug: string; title: string } }>(
        await client.webRequest('GET', `/api/v1/catalog/listings/${slug}?locale=en`),
        200
      );
      expect(detailEn.item.title).toContain('PubSync');
    });

    it('suspends and expires published listings so they disappear from public search and emit audit_logs', async () => {
      const adminClient = createE2EClient();
      await signInAsAdmin(adminClient, { email: 'f21-audit@afrolink.test' }, { role: 'admin' });

      // Listing 1: publish then suspend
      const payload1 = buildAdminListingPayload();
      const slug1 = String(payload1.slug);
      const id1 = extractItemId(
        expectJsonStatus(
          await adminClient.adminRequest('POST', '/api/admin/listings', {
            body: payload1,
            idempotencyKey: uniqueIdempotencyKey('f21-susp-c1')
          }),
          201
        )
      );
      expectJsonStatus(
        await adminClient.adminRequest('POST', `/api/admin/listings/${id1}/status`, {
          body: { action: 'publish' },
          idempotencyKey: uniqueIdempotencyKey('f21-susp-p1')
        }),
        200
      );
      expectJsonStatus(
        await adminClient.adminRequest('POST', `/api/admin/listings/${id1}/status`, {
          body: { action: 'suspend', reason: 'Signalement vérifié en cours de contrôle.' },
          idempotencyKey: uniqueIdempotencyKey('f21-susp-s1')
        }),
        200
      );

      // Listing 2: publish then expire
      const payload2 = buildAdminListingPayload();
      const slug2 = String(payload2.slug);
      const id2 = extractItemId(
        expectJsonStatus(
          await adminClient.adminRequest('POST', '/api/admin/listings', {
            body: payload2,
            idempotencyKey: uniqueIdempotencyKey('f21-exp-c2')
          }),
          201
        )
      );
      expectJsonStatus(
        await adminClient.adminRequest('POST', `/api/admin/listings/${id2}/status`, {
          body: { action: 'publish' },
          idempotencyKey: uniqueIdempotencyKey('f21-exp-p2')
        }),
        200
      );
      expectJsonStatus(
        await adminClient.adminRequest('POST', `/api/admin/listings/${id2}/status`, {
          body: { action: 'expire', reason: 'Contrôle annuel expiré sans renouvellement.' },
          idempotencyKey: uniqueIdempotencyKey('f21-exp-e2')
        }),
        200
      );

      // Neither suspended nor expired listing may appear in public catalog
      for (const hiddenSlug of [slug1, slug2]) {
        const publicList = expectCursorPage<{ slug: string }>(
          expectJsonStatus(
            await adminClient.webRequest(
              'GET',
              `/api/v1/catalog/listings?q=${encodeURIComponent(hiddenSlug)}&locale=fr`
            ),
            200
          )
        );
        expect(publicList.items.some((item) => item.slug === hiddenSlug)).toBe(false);

        const publicDetail = await adminClient.webRequest(
          'GET',
          `/api/v1/catalog/listings/${hiddenSlug}?locale=fr`
        );
        expectApiError(publicDetail, 404, ['LISTING_NOT_FOUND', 'NOT_FOUND']);
      }

      // Both transitions must appear in audit_logs
      const auditPage = expectCursorPage<{ resourceId: string; action: string }>(
        expectJsonStatus(await adminClient.adminRequest('GET', '/api/admin/audit'), 200)
      );
      expect(auditPage.items.some((e) => e.resourceId === id1)).toBe(true);
      expect(auditPage.items.some((e) => e.resourceId === id2)).toBe(true);
    });
  });

  describe('Tier 2 — Invalid Transitions, Validation, Idempotency Conflicts & RBAC', () => {
    it('rejects unknown status actions and invalid lifecycle transitions (archived -> published)', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'f21-trans@afrolink.test' }, { role: 'editor' });

      const listingId = extractItemId(
        expectJsonStatus(
          await client.adminRequest('POST', '/api/admin/listings', {
            body: buildAdminListingPayload(),
            idempotencyKey: uniqueIdempotencyKey('f21-bad-trans-c')
          }),
          201
        )
      );

      const unknownActionRes = await client.adminRequest(
        'POST',
        `/api/admin/listings/${listingId}/status`,
        {
          body: { action: 'fly_to_mars' },
          idempotencyKey: uniqueIdempotencyKey('f21-bad-action')
        }
      );
      expect([400, 422]).toContain(unknownActionRes.status);
      expectApiError(unknownActionRes, unknownActionRes.status, [
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);

      // Archive then attempt invalid transition back to published
      expectJsonStatus(
        await client.adminRequest('POST', `/api/admin/listings/${listingId}/status`, {
          body: { action: 'archive', reason: 'Fermeture définitive.' },
          idempotencyKey: uniqueIdempotencyKey('f21-archive')
        }),
        200
      );

      const archivedToPublished = await client.adminRequest(
        'POST',
        `/api/admin/listings/${listingId}/status`,
        {
          body: { action: 'publish' },
          idempotencyKey: uniqueIdempotencyKey('f21-arch-pub')
        }
      );
      expect([400, 409, 422]).toContain(archivedToPublished.status);
      expectApiError(archivedToPublished, archivedToPublished.status, [
        'CONFLICT',
        'VALIDATION_ERROR',
        'INVALID_TRANSITION'
      ]);
    });

    it('rejects missing Idempotency-Key (400) across POST, PATCH, and status endpoints', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'f21-nokey@afrolink.test' }, { role: 'editor' });

      const createNoKey = await client.adminRequest('POST', '/api/admin/listings', {
        body: buildAdminListingPayload(),
        omitIdempotencyKey: true
      });
      expectApiError(createNoKey, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);

      const patchNoKey = await client.adminRequest(
        'PATCH',
        `/api/admin/listings/${PILOT_LISTINGS.sahelPearl.id}`,
        {
          body: { commonName: 'No Key Patch' },
          omitIdempotencyKey: true
        }
      );
      expectApiError(patchNoKey, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);

      const statusNoKey = await client.adminRequest(
        'POST',
        `/api/admin/listings/${PILOT_LISTINGS.sahelPearl.id}/status`,
        {
          body: { action: 'publish' },
          omitIdempotencyKey: true
        }
      );
      expectApiError(statusNoKey, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);
    });

    it('enforces Idempotency-Key replay (no duplicate) and 409 IDEMPOTENCY_CONFLICT on mutated body', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'f21-idem@afrolink.test' }, { role: 'editor' });

      const key = uniqueIdempotencyKey('f21-idem-create');
      const payload = buildAdminListingPayload();

      const firstRes = await client.adminRequest('POST', '/api/admin/listings', {
        body: payload,
        idempotencyKey: key
      });
      const firstId = extractItemId(expectJsonStatus(firstRes, 201));

      // Identical replay returns original resource without creating duplicate
      const replayRes = await client.adminRequest('POST', '/api/admin/listings', {
        body: payload,
        idempotencyKey: key
      });
      expect([200, 201]).toContain(replayRes.status);
      const replayId = extractItemId(expectJsonStatus(replayRes, replayRes.status));
      expect(replayId).toBe(firstId);

      // Different payload with same key MUST return 409 IDEMPOTENCY_CONFLICT
      const conflictRes = await client.adminRequest('POST', '/api/admin/listings', {
        body: { ...payload, officialName: 'Different Company Name' },
        idempotencyKey: key
      });
      expectApiError(conflictRes, 409, ['IDEMPOTENCY_CONFLICT', 'CONFLICT']);
    });

    it('denies unauthorized staff roles, aal1 editors, and non-staff users on listing mutations', async () => {
      const payload = buildAdminListingPayload();

      for (const role of ['moderator', 'verifier', 'sales'] as const) {
        const roleClient = createE2EClient();
        await signInAsAdmin(roleClient, { email: `f21-${role}@afrolink.test` }, { role });
        expectAdminAuthDenied(
          await roleClient.adminRequest('POST', '/api/admin/listings', { body: payload }),
          ['FORBIDDEN']
        );
        expectAdminAuthDenied(
          await roleClient.adminRequest(
            'POST',
            `/api/admin/listings/${PILOT_LISTINGS.sahelPearl.id}/status`,
            { body: { action: 'suspend' } }
          ),
          ['FORBIDDEN']
        );
      }

      const aal1Editor = createE2EClient();
      await signInAsAdmin(
        aal1Editor,
        { email: 'f21-aal1-editor@afrolink.test' },
        { role: 'editor', mfaVerified: false }
      );
      expectAdminAuthDenied(
        await aal1Editor.adminRequest('POST', '/api/admin/listings', { body: payload }),
        ['MFA_REQUIRED', 'FORBIDDEN', 'UNAUTHORIZED']
      );

      const userClient = createE2EClient();
      await signInAsUser(userClient, { email: 'f21-user@afrolink.test' });
      expectAdminAuthDenied(
        await userClient.adminRequest('POST', '/api/admin/listings', { body: payload }),
        ['FORBIDDEN', 'UNAUTHORIZED']
      );
    });

    it('rejects unsupported locales, empty translation title/summary, and out-of-range coordinates', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'f21-val@afrolink.test' }, { role: 'editor' });

      const badCoordsRes = await client.adminRequest('POST', '/api/admin/listings', {
        body: buildAdminListingPayload({ coordinatesWgs84: { lat: 99, lng: 250 } }),
        idempotencyKey: uniqueIdempotencyKey('f21-bad-coords')
      });
      expect([400, 422]).toContain(badCoordsRes.status);
      expectApiError(badCoordsRes, badCoordsRes.status, [
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);

      const badLocaleRes = await client.adminRequest(
        'PATCH',
        `/api/admin/listings/${PILOT_LISTINGS.sahelPearl.id}`,
        {
          body: {
            translations: {
              de: {
                title: 'Ungültige Sprache',
                summary: 'Nicht unterstütztes Gebietsschema.',
                description: 'Beschreibung',
                addressTranslated: 'Adresse'
              }
            }
          },
          idempotencyKey: uniqueIdempotencyKey('f21-bad-locale')
        }
      );
      expect([400, 422]).toContain(badLocaleRes.status);
      expectApiError(badLocaleRes, badLocaleRes.status, [
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);

      const emptyTitleRes = await client.adminRequest(
        'PATCH',
        `/api/admin/listings/${PILOT_LISTINGS.sahelPearl.id}`,
        {
          body: {
            translations: {
              fr: {
                title: '',
                summary: '',
                description: '',
                addressTranslated: 'Guangzhou'
              }
            }
          },
          idempotencyKey: uniqueIdempotencyKey('f21-empty-title')
        }
      );
      expect([400, 422]).toContain(emptyTitleRes.status);
      expectApiError(emptyTitleRes, emptyTitleRes.status, [
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);
    });

    it('returns 404 NOT_FOUND for nonexistent listing UUIDs on PATCH and status endpoints', async () => {
      const client = createE2EClient();
      await signInAsAdmin(client, { email: 'f21-404@afrolink.test' }, { role: 'editor' });

      const missingId = crypto.randomUUID();
      const patchMissing = await client.adminRequest(
        'PATCH',
        `/api/admin/listings/${missingId}`,
        {
          body: { commonName: 'Nonexistent' },
          idempotencyKey: uniqueIdempotencyKey('f21-404-patch')
        }
      );
      expectApiError(patchMissing, 404, ['NOT_FOUND', 'LISTING_NOT_FOUND']);

      const statusMissing = await client.adminRequest(
        'POST',
        `/api/admin/listings/${missingId}/status`,
        {
          body: { action: 'publish' },
          idempotencyKey: uniqueIdempotencyKey('f21-404-status')
        }
      );
      expectApiError(statusMissing, 404, ['NOT_FOUND', 'LISTING_NOT_FOUND']);
    });
  });
});
