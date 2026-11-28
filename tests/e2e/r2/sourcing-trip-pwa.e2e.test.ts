import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient, type E2EClient } from '../helpers/driver';
import {
  applySessionCookie,
  mintSignedSessionCookie,
  signInAsUser,
  signInAsVisitor
} from '../helpers/auth';
import { expectApiError, expectJsonStatus } from '../helpers/assertions';
import {
  assertNoLeakedPii,
  decodeHtmlEntities,
  extractHtmlLang
} from '../helpers/html';
import {
  buildTripPayload,
  PILOT_LISTINGS,
  uniqueIdempotencyKey
} from '../helpers/fixtures';

interface TripItemRecord {
  id: string;
  listingId?: string;
  listing_id?: string;
  slug?: string;
  sortOrder?: number;
  sort_order?: number;
  privateNote?: string;
  private_note?: string;
  addressZh?: string;
  address_zh?: string;
  addressTranslated?: string;
  coordinatesWgs84?: { lat: number; lng: number };
  trustLevel?: string;
  lastCheckedAt?: string | null;
}

interface TripRecord {
  id: string;
  userId?: string;
  user_id?: string;
  title: string;
  startDate?: string;
  endDate?: string;
  shareToken?: string;
  isPublicReadonly?: boolean;
  items: TripItemRecord[];
  trip?: TripRecord;
}

interface OfflineTripBundle {
  id?: string;
  tripId?: string;
  title: string;
  startDate?: string;
  endDate?: string;
  items?: TripItemRecord[];
  stages?: TripItemRecord[];
}

interface ManifestJson {
  name?: string;
  short_name?: string;
  start_url?: string;
  display?: string;
  icons?: Array<{ src: string; sizes?: string; type?: string }>;
}

function unwrapTrip(body: TripRecord): TripRecord {
  return body.trip ?? body;
}

function getItemListingId(item: TripItemRecord): string | undefined {
  return item.listingId ?? item.listing_id;
}

function getItemSortOrder(item: TripItemRecord): number | undefined {
  return item.sortOrder ?? item.sort_order;
}

export function registerSourcingTripPwaSuite(
  createClient: () => E2EClient = () => createE2EClient()
): void {
  describe('R2 (F3/F16c) — Sourcing Trip, Read-Only Share Privacy & Offline PWA', () => {
    describe('Tier 1 — Category-Partition Happy Paths', () => {
      it('T1.1 creates a Sourcing Trip with private notes and returns private notes only to the owner', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `trip-create-${userId.slice(0, 8)}@afrolink.test`
        });

        const payload = buildTripPayload();
        const createRes = await client.webRequest('POST', '/api/v1/trips', {
          body: payload
        });
        const created = unwrapTrip(expectJsonStatus<TripRecord>(createRes, 201));
        expect(created.id).toBeDefined();
        expect(created.title).toBe(payload.title);
        expect(created.items.length).toBe(2);

        const ownerGet = await client.webRequest('GET', `/api/v1/trips/${created.id}`);
        const ownedTrip = unwrapTrip(expectJsonStatus<TripRecord>(ownerGet, 200));
        expect(ownedTrip.items[0]?.privateNote).toContain('CONFIDENTIEL_NOTE_PRIVEE');
        expect(ownedTrip.items[1]?.privateNote).toContain('CONFIDENTIEL_NOTE_FRET');

        const listRes = await client.webRequest('GET', '/api/v1/trips');
        const listBody = expectJsonStatus<{ items: TripRecord[] }>(listRes, 200);
        expect(listBody.items.some((t) => t.id === created.id)).toBe(true);
      });

      it('T1.2 adds a stage and reorders stages via PATCH /api/v1/trips/[id]/reorder', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `trip-reorder-${userId.slice(0, 8)}@afrolink.test`
        });

        const createRes = await client.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload()
        });
        const created = unwrapTrip(expectJsonStatus<TripRecord>(createRes, 201));

        const addStageRes = await client.webRequest(
          'POST',
          `/api/v1/trips/${created.id}/items`,
          {
            body: {
              listingId: PILOT_LISTINGS.koraFoshan.id,
              sortOrder: 2,
              privateNote: 'CONFIDENTIEL_KORA_NOTE'
            }
          }
        );
        expect([200, 201]).toContain(addStageRes.status);

        const beforeReorderRes = await client.webRequest(
          'GET',
          `/api/v1/trips/${created.id}`
        );
        const beforeTrip = unwrapTrip(
          expectJsonStatus<TripRecord>(beforeReorderRes, 200)
        );
        expect(beforeTrip.items.length).toBe(3);

        const item0 = beforeTrip.items[0];
        const item1 = beforeTrip.items[1];
        const item2 = beforeTrip.items[2];
        expect(item0 && item1 && item2).toBeDefined();
        if (!item0 || !item1 || !item2) return;

        const targetOrderIds = [item2.id, item0.id, item1.id];
        const reorderRes = await client.webRequest(
          'PATCH',
          `/api/v1/trips/${created.id}/reorder`,
          { body: { itemIds: targetOrderIds } }
        );
        expect(reorderRes.status).toBe(200);

        const afterReorderRes = await client.webRequest(
          'GET',
          `/api/v1/trips/${created.id}`
        );
        const afterTrip = unwrapTrip(expectJsonStatus<TripRecord>(afterReorderRes, 200));
        const sorted = [...afterTrip.items].sort(
          (a, b) => (getItemSortOrder(a) ?? 0) - (getItemSortOrder(b) ?? 0)
        );
        expect(sorted.map((item) => item.id)).toEqual(targetOrderIds);
        expect(sorted.map((item) => getItemListingId(item))).toEqual([
          getItemListingId(item2),
          getItemListingId(item0),
          getItemListingId(item1)
        ]);
      });

      it('T1.3 enables read-only share link and strips privateNote, private_note, and owner PII from JSON API', async () => {
        const ownerClient = createClient();
        const ownerId = crypto.randomUUID();
        const ownerEmail = `share-owner-${ownerId.slice(0, 8)}@afrolink.test`;
        await signInAsUser(ownerClient, { userId: ownerId, email: ownerEmail });

        const createRes = await ownerClient.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload()
        });
        const created = unwrapTrip(expectJsonStatus<TripRecord>(createRes, 201));

        const toggleRes = await ownerClient.webRequest(
          'PATCH',
          `/api/v1/trips/${created.id}`,
          { body: { isPublicReadonly: true } }
        );
        const toggled = unwrapTrip(expectJsonStatus<TripRecord>(toggleRes, 200));
        const shareToken = toggled.shareToken ?? created.shareToken;
        expect(typeof shareToken).toBe('string');
        if (!shareToken) return;

        const visitorClient = createClient();
        signInAsVisitor(visitorClient);
        const shareRes = await visitorClient.webRequest(
          'GET',
          `/api/v1/trips/share/${shareToken}`
        );
        const shared = unwrapTrip(expectJsonStatus<TripRecord>(shareRes, 200));

        expect(shared.title).toBe('Mission Sourcing Guangzhou & Lecong');
        expect(shared.items.length).toBe(2);
        expect('userId' in shared).toBe(false);
        expect('user_id' in shared).toBe(false);

        for (const item of shared.items) {
          expect('privateNote' in item).toBe(false);
          expect('private_note' in item).toBe(false);
          expect('userId' in item).toBe(false);
          expect('user_id' in item).toBe(false);
        }

        assertNoLeakedPii(shareRes.rawBody, [
          'CONFIDENTIEL_NOTE_PRIVEE',
          'CONFIDENTIEL_NOTE_FRET',
          ownerEmail,
          ownerId
        ]);
      });

      it('T1.4 renders public SSR /fr/trips/share/[token] without leaking private notes or owner PII', async () => {
        const ownerClient = createClient();
        const ownerId = crypto.randomUUID();
        const ownerEmail = `share-ssr-${ownerId.slice(0, 8)}@afrolink.test`;
        await signInAsUser(ownerClient, { userId: ownerId, email: ownerEmail });

        const createRes = await ownerClient.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload()
        });
        const created = unwrapTrip(expectJsonStatus<TripRecord>(createRes, 201));

        const toggleRes = await ownerClient.webRequest(
          'PATCH',
          `/api/v1/trips/${created.id}`,
          { body: { isPublicReadonly: true } }
        );
        const toggled = unwrapTrip(expectJsonStatus<TripRecord>(toggleRes, 200));
        const shareToken = toggled.shareToken ?? created.shareToken;
        expect(typeof shareToken).toBe('string');
        if (!shareToken) return;

        const visitorClient = createClient();
        signInAsVisitor(visitorClient);
        const sharePage = await visitorClient.webPage(`/fr/trips/share/${shareToken}`);
        expect(sharePage.status).toBe(200);
        expect(extractHtmlLang(sharePage.html)).toBe('fr');
        expect(decodeHtmlEntities(sharePage.html)).toContain(
          'Mission Sourcing Guangzhou & Lecong'
        );
        expect(sharePage.html).toContain('广州市');

        assertNoLeakedPii(sharePage.html, [
          'CONFIDENTIEL_NOTE_PRIVEE',
          'CONFIDENTIEL_NOTE_FRET',
          'privateNote',
          'private_note',
          ownerEmail,
          ownerId
        ]);
      });

      it('T1.5 exports offline essential bundle with Chinese addresses, coordinates, trust & check date', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `trip-offline-${userId.slice(0, 8)}@afrolink.test`
        });

        const createRes = await client.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload()
        });
        const created = unwrapTrip(expectJsonStatus<TripRecord>(createRes, 201));

        const offlineRes = await client.webRequest(
          'GET',
          `/api/v1/trips/${created.id}/offline`
        );
        const bundle = expectJsonStatus<OfflineTripBundle>(offlineRes, 200);
        expect(bundle.title).toBe('Mission Sourcing Guangzhou & Lecong');
        const stages = bundle.items ?? bundle.stages ?? [];
        expect(stages.length).toBe(2);

        const firstStage = stages[0];
        expect(firstStage).toBeDefined();
        expect(firstStage?.addressZh ?? firstStage?.address_zh).toBeDefined();
        expect(firstStage?.coordinatesWgs84).toBeDefined();
        expect(firstStage?.trustLevel).toBeDefined();
        expect(firstStage?.lastCheckedAt).toBeDefined();
      });

      it('T1.6 serves valid PWA manifest (and service worker in http mode)', async () => {
        const client = createClient();

        const manifestRes = await client.webRequest('GET', '/manifest.webmanifest');
        const manifest = expectJsonStatus<ManifestJson>(manifestRes, 200);
        expect(manifest.short_name).toBe('AfroLink');
        expect(manifest.start_url).toBe('/fr/app'); // installed web app opens the app experience
        expect(manifest.display).toBe('standalone');
        const icons = manifest.icons ?? [];
        expect(icons.some((icon) => icon.sizes === '192x192')).toBe(true);
        expect(icons.some((icon) => icon.sizes === '512x512')).toBe(true);

        if (client.mode === 'http') {
          const swRes = await client.webRequest('GET', '/sw.js');
          expect(swRes.status).toBe(200);
          expect(swRes.headers.get('content-type') ?? '').toContain('javascript');
          expect(swRes.rawBody.length).toBeGreaterThan(20);
        }
      });

      it('T1.7 deletes a Sourcing Trip and invalidates both owner GET and public share token', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `trip-del-${userId.slice(0, 8)}@afrolink.test`
        });

        const createRes = await client.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload()
        });
        const created = unwrapTrip(expectJsonStatus<TripRecord>(createRes, 201));

        const toggleRes = await client.webRequest('PATCH', `/api/v1/trips/${created.id}`, {
          body: { isPublicReadonly: true }
        });
        const toggled = unwrapTrip(expectJsonStatus<TripRecord>(toggleRes, 200));
        const shareToken = toggled.shareToken ?? created.shareToken;

        const delRes = await client.webRequest('DELETE', `/api/v1/trips/${created.id}`, {});
        expect([200, 204]).toContain(delRes.status);

        const getAfter = await client.webRequest('GET', `/api/v1/trips/${created.id}`);
        expectApiError(getAfter, 404, ['NOT_FOUND', 'TRIP_NOT_FOUND']);

        expect(typeof shareToken).toBe('string');
        if (shareToken) {
          const shareAfter = await client.webRequest(
            'GET',
            `/api/v1/trips/share/${shareToken}`
          );
          expectApiError(shareAfter, 404, ['NOT_FOUND', 'TRIP_NOT_FOUND']);
        }
      });
    });

    describe('Tier 2 — Boundary, Security & Negative Cases', () => {
      it('T2.1 rejects unauthenticated (401) and blocked-user (403) requests across trip endpoints', async () => {
        const anonClient = createClient();
        const fakeId = crypto.randomUUID();

        for (const [method, path, body] of [
          ['GET', '/api/v1/trips', undefined],
          ['POST', '/api/v1/trips', buildTripPayload()],
          ['GET', `/api/v1/trips/${fakeId}`, undefined],
          ['PATCH', `/api/v1/trips/${fakeId}`, { title: 'Updated' }],
          ['DELETE', `/api/v1/trips/${fakeId}`, undefined],
          [
            'POST',
            `/api/v1/trips/${fakeId}/items`,
            { listingId: PILOT_LISTINGS.sahelPearl.id, sortOrder: 0 }
          ],
          ['PATCH', `/api/v1/trips/${fakeId}/reorder`, { itemIds: [] }],
          ['GET', `/api/v1/trips/${fakeId}/offline`, undefined]
        ] as const) {
          const res = await anonClient.webRequest(method, path, body ? { body } : {});
          expectApiError(res, 401, ['UNAUTHORIZED', 'UNAUTHENTICATED']);
        }

        const blockedClient = createClient();
        applySessionCookie(
          blockedClient,
          mintSignedSessionCookie({
            userId: crypto.randomUUID(),
            email: 'blocked-trip@afrolink.test',
            aal: 'aal1',
            isBlocked: true,
            staffRoles: [],
            orgMemberships: []
          })
        );
        const blockedGet = await blockedClient.webRequest('GET', '/api/v1/trips');
        expectApiError(blockedGet, 403, ['FORBIDDEN', 'USER_BLOCKED', 'ACCOUNT_BLOCKED']);
      });

      it('T2.2 prevents non-owner User B from reading, modifying, reordering, exporting, or deleting User A trip', async () => {
        const clientA = createClient();
        const clientB = createClient();

        await signInAsUser(clientA, {
          userId: crypto.randomUUID(),
          email: 'trip-owner-a@afrolink.test'
        });
        await signInAsUser(clientB, {
          userId: crypto.randomUUID(),
          email: 'trip-attacker-b@afrolink.test'
        });

        const createRes = await clientA.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload()
        });
        const created = unwrapTrip(expectJsonStatus<TripRecord>(createRes, 201));

        for (const [method, path, body] of [
          ['GET', `/api/v1/trips/${created.id}`, undefined],
          ['PATCH', `/api/v1/trips/${created.id}`, { title: 'Hijacked' }],
          ['DELETE', `/api/v1/trips/${created.id}`, undefined],
          [
            'POST',
            `/api/v1/trips/${created.id}/items`,
            { listingId: PILOT_LISTINGS.koraFoshan.id, sortOrder: 2 }
          ],
          [
            'PATCH',
            `/api/v1/trips/${created.id}/reorder`,
            { itemIds: created.items.map((i) => i.id).reverse() }
          ],
          ['GET', `/api/v1/trips/${created.id}/offline`, undefined]
        ] as const) {
          const res = await clientB.webRequest(method, path, body ? { body } : {});
          expect([403, 404]).toContain(res.status);
          assertNoLeakedPii(res.rawBody, [
            'CONFIDENTIEL_NOTE_PRIVEE',
            'CONFIDENTIEL_NOTE_FRET'
          ]);
        }

        const ownerVerify = await clientA.webRequest('GET', `/api/v1/trips/${created.id}`);
        const stillIntact = unwrapTrip(expectJsonStatus<TripRecord>(ownerVerify, 200));
        expect(stillIntact.title).toBe('Mission Sourcing Guangzhou & Lecong');
      });

      it('T2.3 returns 404 for private (isPublicReadonly=false) trips and invalid share tokens', async () => {
        const ownerClient = createClient();
        await signInAsUser(ownerClient, {
          userId: crypto.randomUUID(),
          email: 'private-trip@afrolink.test'
        });

        const createRes = await ownerClient.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload({ title: 'Voyage Confidentiel Prive' })
        });
        const created = unwrapTrip(expectJsonStatus<TripRecord>(createRes, 201));

        const visitorClient = createClient();
        signInAsVisitor(visitorClient);

        if (created.shareToken) {
          const privateApi = await visitorClient.webRequest(
            'GET',
            `/api/v1/trips/share/${created.shareToken}`
          );
          expect(privateApi.status).toBe(404);
          assertNoLeakedPii(privateApi.rawBody, [
            'Voyage Confidentiel Prive',
            'CONFIDENTIEL_NOTE_PRIVEE'
          ]);

          const privatePage = await visitorClient.webPage(
            `/fr/trips/share/${created.shareToken}`
          );
          expect(privatePage.status).toBe(404);
          assertNoLeakedPii(privatePage.html, [
            'Voyage Confidentiel Prive',
            'CONFIDENTIEL_NOTE_PRIVEE'
          ]);
        }

        const badTokenApi = await visitorClient.webRequest(
          'GET',
          '/api/v1/trips/share/invalid-share-token-000'
        );
        expect(badTokenApi.status).toBe(404);

        const badTokenPage = await visitorClient.webPage(
          '/fr/trips/share/invalid-share-token-000'
        );
        expect(badTokenPage.status).toBe(404);
      });

      it('T2.4 enforces read-only immutability on /api/v1/trips/share/[token]', async () => {
        const ownerClient = createClient();
        await signInAsUser(ownerClient, {
          userId: crypto.randomUUID(),
          email: 'readonly-share@afrolink.test'
        });

        const createRes = await ownerClient.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload()
        });
        const created = unwrapTrip(expectJsonStatus<TripRecord>(createRes, 201));
        const toggleRes = await ownerClient.webRequest(
          'PATCH',
          `/api/v1/trips/${created.id}`,
          { body: { isPublicReadonly: true } }
        );
        const toggled = unwrapTrip(expectJsonStatus<TripRecord>(toggleRes, 200));
        const shareToken = toggled.shareToken ?? created.shareToken;
        expect(typeof shareToken).toBe('string');
        if (!shareToken) return;

        const visitorClient = createClient();
        signInAsVisitor(visitorClient);

        for (const method of ['POST', 'PATCH', 'DELETE'] as const) {
          const res = await visitorClient.webRequest(
            method,
            `/api/v1/trips/share/${shareToken}`,
            { body: { title: 'Tampered via Share' } }
          );
          expect([401, 403, 404, 405]).toContain(res.status);
        }

        const checkOwner = await ownerClient.webRequest('GET', `/api/v1/trips/${created.id}`);
        const intact = unwrapTrip(expectJsonStatus<TripRecord>(checkOwner, 200));
        expect(intact.title).toBe('Mission Sourcing Guangzhou & Lecong');
      });

      it('T2.5 rejects invalid reorder payloads (duplicate, unknown/foreign itemIds) and preserves order', async () => {
        const client = createClient();
        await signInAsUser(client, {
          userId: crypto.randomUUID(),
          email: 'reorder-invalid@afrolink.test'
        });

        const createRes = await client.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload()
        });
        const created = unwrapTrip(expectJsonStatus<TripRecord>(createRes, 201));
        const firstItem = created.items[0];
        const secondItem = created.items[1];
        expect(firstItem && secondItem).toBeDefined();
        if (!firstItem || !secondItem) return;

        const dupRes = await client.webRequest(
          'PATCH',
          `/api/v1/trips/${created.id}/reorder`,
          { body: { itemIds: [firstItem.id, firstItem.id] } }
        );
        expect([400, 422]).toContain(dupRes.status);
        expectApiError(dupRes, dupRes.status, ['VALIDATION_FAILED', 'VALIDATION_ERROR']);

        const unknownRes = await client.webRequest(
          'PATCH',
          `/api/v1/trips/${created.id}/reorder`,
          { body: { itemIds: [firstItem.id, crypto.randomUUID()] } }
        );
        expect([400, 404, 422]).toContain(unknownRes.status);

        const afterCheck = await client.webRequest('GET', `/api/v1/trips/${created.id}`);
        const intact = unwrapTrip(expectJsonStatus<TripRecord>(afterCheck, 200));
        expect(intact.items.map((i) => i.id)).toEqual([firstItem.id, secondItem.id]);
      });

      it('T2.6 validates createSourcingTripSchema boundaries (title length, date order, privateNote length, >50 items)', async () => {
        const client = createClient();
        await signInAsUser(client, {
          userId: crypto.randomUUID(),
          email: 'trip-bounds@afrolink.test'
        });

        const shortTitle = await client.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload({ title: 'AB' })
        });
        expect([400, 422]).toContain(shortTitle.status);

        const badDates = await client.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload({ startDate: '2026-12-20', endDate: '2026-12-10' })
        });
        expect([400, 422]).toContain(badDates.status);

        const longNote = await client.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload({
            items: [
              {
                listingId: PILOT_LISTINGS.canaanMarket.id,
                sortOrder: 0,
                privateNote: 'n'.repeat(501)
              }
            ]
          })
        });
        expect([400, 422]).toContain(longNote.status);

        const tooManyItems = await client.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload({
            items: Array.from({ length: 51 }, (_, idx) => ({
              listingId: PILOT_LISTINGS.canaanMarket.id,
              sortOrder: idx
            }))
          })
        });
        expect([400, 422]).toContain(tooManyItems.status);
      });

      it('T2.7 enforces Idempotency-Key and 409 IDEMPOTENCY_CONFLICT across trip mutations', async () => {
        const client = createClient();
        await signInAsUser(client, {
          userId: crypto.randomUUID(),
          email: 'trip-idem@afrolink.test'
        });

        const missingCreateKey = await client.webRequest('POST', '/api/v1/trips', {
          omitIdempotencyKey: true,
          body: buildTripPayload()
        });
        expectApiError(missingCreateKey, 400, [
          'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
          'IDEMPOTENCY_KEY_REQUIRED',
          'VALIDATION_ERROR'
        ]);

        const conflictKey = uniqueIdempotencyKey('r2-trip-conflict');
        const firstCreate = await client.webRequest('POST', '/api/v1/trips', {
          idempotencyKey: conflictKey,
          body: buildTripPayload({ title: 'Trip Alpha Guangzhou' })
        });
        const created = unwrapTrip(expectJsonStatus<TripRecord>(firstCreate, 201));

        const conflictCreate = await client.webRequest('POST', '/api/v1/trips', {
          idempotencyKey: conflictKey,
          body: buildTripPayload({ title: 'Trip Beta Foshan' })
        });
        expectApiError(conflictCreate, 409, ['IDEMPOTENCY_CONFLICT', 'CONFLICT']);

        const missingReorderKey = await client.webRequest(
          'PATCH',
          `/api/v1/trips/${created.id}/reorder`,
          {
            omitIdempotencyKey: true,
            body: { itemIds: created.items.map((i) => i.id) }
          }
        );
        expectApiError(missingReorderKey, 400, [
          'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
          'IDEMPOTENCY_KEY_REQUIRED',
          'VALIDATION_ERROR'
        ]);

        const missingDeleteKey = await client.webRequest(
          'DELETE',
          `/api/v1/trips/${created.id}`,
          { omitIdempotencyKey: true }
        );
        expectApiError(missingDeleteKey, 400, [
          'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
          'IDEMPOTENCY_KEY_REQUIRED',
          'VALIDATION_ERROR'
        ]);
      });
    });
  });
}

if (process.env.AFROLINK_E2E_FACTORY_ONLY !== '1') {
  registerSourcingTripPwaSuite();
}
