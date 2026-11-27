import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient, type E2EClient } from '../helpers/driver';
import {
  applySessionCookie,
  mintSignedSessionCookie,
  signInAsUser
} from '../helpers/auth';
import { expectApiError, expectJsonStatus } from '../helpers/assertions';
import { assertNoLeakedPii } from '../helpers/html';
import { PILOT_LISTINGS, uniqueIdempotencyKey } from '../helpers/fixtures';

interface FavoriteItem {
  listingId: string;
  slug?: string;
  title?: string;
  collectionName?: string;
  listName?: string;
}

interface FavoritesResponse {
  items?: FavoriteItem[];
  favorites?: FavoriteItem[];
}

function getFavoriteItems(body: FavoritesResponse): FavoriteItem[] {
  return body.items ?? body.favorites ?? [];
}

function getCollectionName(item: FavoriteItem): string | undefined {
  return item.collectionName ?? item.listName;
}

export function registerFavoritesListsSuite(
  createClient: () => E2EClient = () => createE2EClient()
): void {
  describe('R2 (F16b) — Favorites & Custom Saved Lists', () => {
    describe('Tier 1 — Category-Partition Happy Paths', () => {
      it('T1.1 saves a Guangzhou pilot listing to default favorites and reads it back', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `fav-basic-${userId.slice(0, 8)}@afrolink.test`
        });

        const postRes = await client.webRequest('POST', '/api/v1/favorites', {
          body: { listingId: PILOT_LISTINGS.sahelPearl.id }
        });
        expect([200, 201]).toContain(postRes.status);

        const getRes = await client.webRequest('GET', '/api/v1/favorites');
        const list = getFavoriteItems(expectJsonStatus<FavoritesResponse>(getRes, 200));
        expect(
          list.some((item) => item.listingId === PILOT_LISTINGS.sahelPearl.id)
        ).toBe(true);
      });

      it('T1.2 organizes favorites into named custom lists and filters by collectionName', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `fav-lists-${userId.slice(0, 8)}@afrolink.test`
        });

        const add1 = await client.webRequest('POST', '/api/v1/favorites', {
          body: {
            listingId: PILOT_LISTINGS.canaanMarket.id,
            collectionName: 'Textiles Yuexiu'
          }
        });
        expect([200, 201]).toContain(add1.status);

        const add2 = await client.webRequest('POST', '/api/v1/favorites', {
          body: {
            listingId: PILOT_LISTINGS.koraFoshan.id,
            collectionName: 'Mobilier Lecong'
          }
        });
        expect([200, 201]).toContain(add2.status);

        const allRes = await client.webRequest('GET', '/api/v1/favorites');
        const allItems = getFavoriteItems(
          expectJsonStatus<FavoritesResponse>(allRes, 200)
        );
        expect(allItems.length).toBeGreaterThanOrEqual(2);

        const filteredRes = await client.webRequest(
          'GET',
          '/api/v1/favorites?collectionName=Mobilier%20Lecong'
        );
        const filteredItems = getFavoriteItems(
          expectJsonStatus<FavoritesResponse>(filteredRes, 200)
        );
        expect(filteredItems.length).toBeGreaterThanOrEqual(1);
        expect(
          filteredItems.every(
            (item) => getCollectionName(item) === 'Mobilier Lecong'
          )
        ).toBe(true);
        expect(
          filteredItems.some((item) => item.listingId === PILOT_LISTINGS.koraFoshan.id)
        ).toBe(true);
      });

      it('T1.3 moves an existing favorite into a new custom list without duplicating entries', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `fav-move-${userId.slice(0, 8)}@afrolink.test`
        });

        const firstAdd = await client.webRequest('POST', '/api/v1/favorites', {
          body: { listingId: PILOT_LISTINGS.sahelPearl.id }
        });
        expect([200, 201]).toContain(firstAdd.status);

        const moveAdd = await client.webRequest('POST', '/api/v1/favorites', {
          body: {
            listingId: PILOT_LISTINGS.sahelPearl.id,
            collectionName: 'Logistique Baiyun'
          }
        });
        expect([200, 201]).toContain(moveAdd.status);

        const getRes = await client.webRequest('GET', '/api/v1/favorites');
        const items = getFavoriteItems(expectJsonStatus<FavoritesResponse>(getRes, 200));
        const matching = items.filter(
          (item) => item.listingId === PILOT_LISTINGS.sahelPearl.id
        );
        expect(matching.length).toBe(1);
        expect(getCollectionName(matching[0]!)).toBe('Logistique Baiyun');
      });

      it('T1.4 removes a favorite via DELETE /api/v1/favorites while preserving remaining items', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `fav-del-${userId.slice(0, 8)}@afrolink.test`
        });

        await client.webRequest('POST', '/api/v1/favorites', {
          body: { listingId: PILOT_LISTINGS.sahelPearl.id }
        });
        await client.webRequest('POST', '/api/v1/favorites', {
          body: { listingId: PILOT_LISTINGS.canaanMarket.id }
        });

        const delRes = await client.webRequest(
          'DELETE',
          `/api/v1/favorites?listingId=${PILOT_LISTINGS.sahelPearl.id}`,
          { body: { listingId: PILOT_LISTINGS.sahelPearl.id } }
        );
        expect([200, 204]).toContain(delRes.status);

        const getRes = await client.webRequest('GET', '/api/v1/favorites');
        const items = getFavoriteItems(expectJsonStatus<FavoritesResponse>(getRes, 200));
        expect(
          items.some((item) => item.listingId === PILOT_LISTINGS.sahelPearl.id)
        ).toBe(false);
        expect(
          items.some((item) => item.listingId === PILOT_LISTINGS.canaanMarket.id)
        ).toBe(true);
      });

      it('T1.5 handles identical POST /api/v1/favorites replay idempotently without duplication', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `fav-idem-${userId.slice(0, 8)}@afrolink.test`
        });

        const key = uniqueIdempotencyKey('r2-fav-replay');
        const payload = {
          listingId: PILOT_LISTINGS.linguaBridge.id,
          collectionName: 'Pazhou Team'
        };

        const first = await client.webRequest('POST', '/api/v1/favorites', {
          idempotencyKey: key,
          body: payload
        });
        expect([200, 201]).toContain(first.status);

        const replay = await client.webRequest('POST', '/api/v1/favorites', {
          idempotencyKey: key,
          body: payload
        });
        expect([200, 201]).toContain(replay.status);

        const getRes = await client.webRequest('GET', '/api/v1/favorites');
        const items = getFavoriteItems(expectJsonStatus<FavoritesResponse>(getRes, 200));
        expect(
          items.filter((item) => item.listingId === PILOT_LISTINGS.linguaBridge.id)
            .length
        ).toBe(1);
      });

      it('T1.6 renders authenticated SSR /fr/saved page with saved listing and custom list name', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `fav-ssr-${userId.slice(0, 8)}@afrolink.test`
        });

        const addRes = await client.webRequest('POST', '/api/v1/favorites', {
          body: {
            listingId: PILOT_LISTINGS.canaanMarket.id,
            collectionName: 'Selection Canton'
          }
        });
        expect([200, 201]).toContain(addRes.status);

        const savedPage = await client.webPage('/fr/saved');
        expect(savedPage.status).toBe(200);
        expect(savedPage.html).toContain('Selection Canton');
        expect(
          savedPage.html.includes(PILOT_LISTINGS.canaanMarket.slug) ||
            savedPage.html.includes('Canaan')
        ).toBe(true);
      });
    });

    describe('Tier 2 — Boundary, Security & Negative Cases', () => {
      it('T2.1 rejects unauthenticated (401) and blocked-user (403) access across favorites API & SSR', async () => {
        const anonClient = createClient();
        for (const [method, path, body] of [
          ['GET', '/api/v1/favorites', undefined],
          ['POST', '/api/v1/favorites', { listingId: PILOT_LISTINGS.sahelPearl.id }],
          [
            'DELETE',
            `/api/v1/favorites?listingId=${PILOT_LISTINGS.sahelPearl.id}`,
            undefined
          ]
        ] as const) {
          const res = await anonClient.webRequest(method, path, body ? { body } : {});
          expectApiError(res, 401, ['UNAUTHORIZED', 'UNAUTHENTICATED']);
        }

        const anonSavedPage = await anonClient.webPage('/fr/saved');
        expect([302, 303, 307, 401, 403]).toContain(anonSavedPage.status);

        const blockedClient = createClient();
        applySessionCookie(
          blockedClient,
          mintSignedSessionCookie({
            userId: crypto.randomUUID(),
            email: 'blocked-fav@afrolink.test',
            aal: 'aal1',
            isBlocked: true,
            staffRoles: [],
            orgMemberships: []
          })
        );

        const blockedGet = await blockedClient.webRequest('GET', '/api/v1/favorites');
        expectApiError(blockedGet, 403, ['FORBIDDEN', 'USER_BLOCKED', 'ACCOUNT_BLOCKED']);
      });

      it('T2.2 isolates favorites and custom list names strictly between User A and User B', async () => {
        const clientA = createClient();
        const clientB = createClient();
        const userAId = crypto.randomUUID();
        const userBId = crypto.randomUUID();
        const secretListName = `ListeSecreteA-${userAId.slice(0, 6)}`;

        await signInAsUser(clientA, {
          userId: userAId,
          email: `user-a-${userAId.slice(0, 8)}@afrolink.test`
        });
        await signInAsUser(clientB, {
          userId: userBId,
          email: `user-b-${userBId.slice(0, 8)}@afrolink.test`
        });

        const saveA = await clientA.webRequest('POST', '/api/v1/favorites', {
          body: {
            listingId: PILOT_LISTINGS.sahelPearl.id,
            collectionName: secretListName
          }
        });
        expect([200, 201]).toContain(saveA.status);

        const getB = await clientB.webRequest('GET', '/api/v1/favorites');
        const itemsB = getFavoriteItems(expectJsonStatus<FavoritesResponse>(getB, 200));
        expect(itemsB).toEqual([]);
        assertNoLeakedPii(getB.rawBody, [secretListName, userAId]);

        const delB = await clientB.webRequest(
          'DELETE',
          `/api/v1/favorites?listingId=${PILOT_LISTINGS.sahelPearl.id}`,
          { body: { listingId: PILOT_LISTINGS.sahelPearl.id } }
        );
        expect([403, 404]).toContain(delB.status);

        const getA = await clientA.webRequest('GET', '/api/v1/favorites');
        const itemsA = getFavoriteItems(expectJsonStatus<FavoritesResponse>(getA, 200));
        expect(
          itemsA.some((item) => item.listingId === PILOT_LISTINGS.sahelPearl.id)
        ).toBe(true);
      });

      it('T2.3 prevents duplicate rows when adding same listingId with distinct Idempotency-Keys', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `fav-dup-${userId.slice(0, 8)}@afrolink.test`
        });

        const first = await client.webRequest('POST', '/api/v1/favorites', {
          idempotencyKey: uniqueIdempotencyKey('r2-fav-dup-1'),
          body: {
            listingId: PILOT_LISTINGS.canaanMarket.id,
            collectionName: 'Export Apparel'
          }
        });
        expect([200, 201]).toContain(first.status);

        const second = await client.webRequest('POST', '/api/v1/favorites', {
          idempotencyKey: uniqueIdempotencyKey('r2-fav-dup-2'),
          body: {
            listingId: PILOT_LISTINGS.canaanMarket.id,
            collectionName: 'Export Apparel'
          }
        });
        expect([200, 201, 409]).toContain(second.status);

        const getRes = await client.webRequest('GET', '/api/v1/favorites');
        const items = getFavoriteItems(expectJsonStatus<FavoritesResponse>(getRes, 200));
        expect(
          items.filter((item) => item.listingId === PILOT_LISTINGS.canaanMarket.id)
            .length
        ).toBe(1);
      });

      it('T2.4 rejects malformed listingId UUID and unknown listingId', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `fav-badid-${userId.slice(0, 8)}@afrolink.test`
        });

        const badUuidRes = await client.webRequest('POST', '/api/v1/favorites', {
          body: { listingId: 'not-a-uuid' }
        });
        expect([400, 422]).toContain(badUuidRes.status);
        expectApiError(badUuidRes, badUuidRes.status, [
          'VALIDATION_FAILED',
          'VALIDATION_ERROR'
        ]);

        const unknownRes = await client.webRequest('POST', '/api/v1/favorites', {
          body: { listingId: '00000000-0000-4000-8000-000000000999' }
        });
        expect([404, 422]).toContain(unknownRes.status);
        expectApiError(unknownRes, unknownRes.status, [
          'NOT_FOUND',
          'LISTING_NOT_FOUND',
          'VALIDATION_FAILED',
          'VALIDATION_ERROR'
        ]);
      });

      it('T2.5 validates custom collectionName length boundaries (1..80 trimmed chars)', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `fav-name-${userId.slice(0, 8)}@afrolink.test`
        });

        const blankName = await client.webRequest('POST', '/api/v1/favorites', {
          body: {
            listingId: PILOT_LISTINGS.sahelPearl.id,
            collectionName: '   '
          }
        });
        expect([400, 422]).toContain(blankName.status);
        expectApiError(blankName, blankName.status, [
          'VALIDATION_FAILED',
          'VALIDATION_ERROR'
        ]);

        const tooLongName = await client.webRequest('POST', '/api/v1/favorites', {
          body: {
            listingId: PILOT_LISTINGS.sahelPearl.id,
            collectionName: 'x'.repeat(81)
          }
        });
        expect([400, 422]).toContain(tooLongName.status);
        expectApiError(tooLongName, tooLongName.status, [
          'VALIDATION_FAILED',
          'VALIDATION_ERROR'
        ]);
      });

      it('T2.6 enforces Idempotency-Key presence and 409 IDEMPOTENCY_CONFLICT on favorites mutations', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `fav-key-${userId.slice(0, 8)}@afrolink.test`
        });

        const missingPostKey = await client.webRequest('POST', '/api/v1/favorites', {
          omitIdempotencyKey: true,
          body: { listingId: PILOT_LISTINGS.sahelPearl.id }
        });
        expectApiError(missingPostKey, 400, [
          'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
          'IDEMPOTENCY_KEY_REQUIRED',
          'VALIDATION_ERROR'
        ]);

        const missingDelKey = await client.webRequest(
          'DELETE',
          `/api/v1/favorites?listingId=${PILOT_LISTINGS.sahelPearl.id}`,
          { omitIdempotencyKey: true }
        );
        expectApiError(missingDelKey, 400, [
          'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
          'IDEMPOTENCY_KEY_REQUIRED',
          'VALIDATION_ERROR'
        ]);

        const conflictKey = uniqueIdempotencyKey('r2-fav-conflict');
        const first = await client.webRequest('POST', '/api/v1/favorites', {
          idempotencyKey: conflictKey,
          body: { listingId: PILOT_LISTINGS.sahelPearl.id }
        });
        expect([200, 201]).toContain(first.status);

        const conflict = await client.webRequest('POST', '/api/v1/favorites', {
          idempotencyKey: conflictKey,
          body: { listingId: PILOT_LISTINGS.koraFoshan.id }
        });
        expectApiError(conflict, 409, ['IDEMPOTENCY_CONFLICT', 'CONFLICT']);
      });
    });
  });
}

if (process.env.AFROLINK_E2E_FACTORY_ONLY !== '1') {
  registerFavoritesListsSuite();
}
