import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient, type E2EClient } from '../helpers/driver';
import {
  applySessionCookie,
  mintSignedSessionCookie,
  SESSION_COOKIE_NAME,
  signInAsPartner,
  signInAsUser
} from '../helpers/auth';
import { expectApiError, expectJsonStatus } from '../helpers/assertions';
import { assertNoLeakedPii, extractHtmlLang } from '../helpers/html';
import {
  buildTripPayload,
  PILOT_LISTINGS,
  uniqueIdempotencyKey
} from '../helpers/fixtures';

interface ProfileResponse {
  id?: string;
  userId?: string;
  displayName?: string;
  preferredLocale?: string;
  countryCode?: string | null;
  preferredChannel?: string;
  notificationPreferences?: Record<string, unknown>;
  isBlocked?: boolean;
  deletionRequestedAt?: string | null;
  profile?: ProfileResponse;
}

function unwrapProfile(body: ProfileResponse): ProfileResponse {
  return body.profile ?? body;
}

export function registerAccountDeletionSuite(
  createClient: () => E2EClient = () => createE2EClient()
): void {
  describe('R2 (F2/F16a) — User Account, Profile & Deletion / Anonymization', () => {
    describe('Tier 1 — Category-Partition Happy Paths', () => {
      it('T1.1 creates account session via POST /api/v1/auth/session and reads profile via GET /api/v1/me', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        const email = `buyer-${userId.slice(0, 8)}@afrolink.test`;

        const sessionRes = await client.webRequest('POST', '/api/v1/auth/session', {
          body: {
            email,
            password: 'AfroLink-User-Pass-2026!',
            userId,
            displayName: 'Aminata Diallo'
          }
        });
        expect([200, 201]).toContain(sessionRes.status);
        expect(client.cookieJar.has(SESSION_COOKIE_NAME)).toBe(true);

        const meRes = await client.webRequest('GET', '/api/v1/me');
        const profile = unwrapProfile(expectJsonStatus<ProfileResponse>(meRes, 200));
        expect(profile.isBlocked).toBe(false);
        expect(profile.preferredLocale).toBe('fr');
      });

      it('T1.2 updates profile preferences via PATCH /api/v1/me and persists across GET /api/v1/me', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `profile-${userId.slice(0, 8)}@afrolink.test`
        });

        const patchRes = await client.webRequest('PATCH', '/api/v1/me', {
          body: {
            displayName: 'Moussa Ndiaye',
            preferredLocale: 'en',
            countryCode: 'SN',
            preferredChannel: 'wechat',
            notificationPreferences: { email: true, wechat: true }
          }
        });
        const patched = unwrapProfile(expectJsonStatus<ProfileResponse>(patchRes, 200));
        expect(patched.displayName).toBe('Moussa Ndiaye');
        expect(patched.preferredLocale).toBe('en');

        const getRes = await client.webRequest('GET', '/api/v1/me');
        const persisted = unwrapProfile(expectJsonStatus<ProfileResponse>(getRes, 200));
        expect(persisted.displayName).toBe('Moussa Ndiaye');
        expect(persisted.preferredLocale).toBe('en');
        expect(persisted.countryCode).toBe('SN');
        expect(persisted.preferredChannel).toBe('wechat');
      });

      it('T1.3 replays PATCH /api/v1/me idempotently with identical Idempotency-Key and body', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `idemp-${userId.slice(0, 8)}@afrolink.test`
        });

        const key = uniqueIdempotencyKey('r2-me-patch');
        const payload = {
          displayName: 'Kofi Mensah',
          preferredLocale: 'fr',
          countryCode: 'GH'
        };

        const firstRes = await client.webRequest('PATCH', '/api/v1/me', {
          idempotencyKey: key,
          body: payload
        });
        const firstProfile = unwrapProfile(
          expectJsonStatus<ProfileResponse>(firstRes, 200)
        );

        const replayRes = await client.webRequest('PATCH', '/api/v1/me', {
          idempotencyKey: key,
          body: payload
        });
        const replayProfile = unwrapProfile(
          expectJsonStatus<ProfileResponse>(replayRes, 200)
        );
        expect(replayProfile.displayName).toBe(firstProfile.displayName);
        expect(replayProfile.countryCode).toBe('GH');
      });

      it('T1.4 signs out via DELETE /api/v1/auth/session, clears cookie, and revokes /api/v1/me access', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `logout-${userId.slice(0, 8)}@afrolink.test`
        });

        const signOutRes = await client.webRequest('DELETE', '/api/v1/auth/session', {});
        expect([200, 204]).toContain(signOutRes.status);
        expect(client.cookieJar.has(SESSION_COOKIE_NAME)).toBe(false);

        const meAfterLogout = await client.webRequest('GET', '/api/v1/me');
        expectApiError(meAfterLogout, 401, ['UNAUTHORIZED', 'UNAUTHENTICATED']);
      });

      it('T1.5 deletes and anonymizes account, cascade-removes favorites and shared trips, and clears PII', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        const uniqueName = `FatouSecret-${userId.slice(0, 8)}`;
        const email = `delete-${userId.slice(0, 8)}@afrolink.test`;

        const session = await signInAsUser(client, { userId, email });
        const capturedCookie =
          session.cookieValue ?? client.cookieJar.get(SESSION_COOKIE_NAME);

        await client.webRequest('PATCH', '/api/v1/me', {
          body: { displayName: uniqueName }
        });

        const favRes = await client.webRequest('POST', '/api/v1/favorites', {
          body: {
            listingId: PILOT_LISTINGS.sahelPearl.id,
            collectionName: `PrivList-${userId.slice(0, 6)}`
          }
        });
        expect([200, 201]).toContain(favRes.status);

        const tripRes = await client.webRequest('POST', '/api/v1/trips', {
          body: buildTripPayload({ title: `Trip-${uniqueName}` })
        });
        const createdTripBody = expectJsonStatus<{
          id?: string;
          shareToken?: string;
          trip?: { id?: string; shareToken?: string };
        }>(tripRes, 201);
        const tripId = createdTripBody.trip?.id ?? createdTripBody.id;
        let shareToken = createdTripBody.trip?.shareToken ?? createdTripBody.shareToken;
        expect(tripId).toBeDefined();

        if (tripId) {
          const shareToggle = await client.webRequest(
            'PATCH',
            `/api/v1/trips/${tripId}`,
            { body: { isPublicReadonly: true } }
          );
          expect(shareToggle.status).toBe(200);
          const toggleBody = shareToggle.json<{
            shareToken?: string;
            trip?: { shareToken?: string };
          }>();
          shareToken = toggleBody.trip?.shareToken ?? toggleBody.shareToken ?? shareToken;
        }

        const delRes = await client.webRequest('POST', '/api/v1/me/delete', {
          body: { confirm: true }
        });
        expect([200, 204]).toContain(delRes.status);
        expect(client.cookieJar.has(SESSION_COOKIE_NAME)).toBe(false);

        if (capturedCookie) {
          applySessionCookie(client, capturedCookie);
        }
        const meAfterDelete = await client.webRequest('GET', '/api/v1/me');
        expect([401, 403]).toContain(meAfterDelete.status);

        expect(typeof shareToken).toBe('string');
        if (shareToken) {
          const anonClient = createClient();
          const shareAfterDelete = await anonClient.webRequest(
            'GET',
            `/api/v1/trips/share/${shareToken}`
          );
          expect(shareAfterDelete.status).toBe(404);
          assertNoLeakedPii(shareAfterDelete.rawBody, [
            uniqueName,
            email,
            'CONFIDENTIEL_NOTE_PRIVEE'
          ]);
        }
      });

      it('T1.6 renders SSR auth/account pages and enforces robots.txt disallow rules', async () => {
        const client = createClient();

        const signInPage = await client.webPage('/fr/auth/sign-in');
        expect(signInPage.status).toBe(200);
        expect(extractHtmlLang(signInPage.html)).toBe('fr');

        const userId = crypto.randomUUID();
        const displayName = `Samba-${userId.slice(0, 6)}`;
        await signInAsUser(client, {
          userId,
          email: `ssr-${userId.slice(0, 8)}@afrolink.test`
        });
        const patchRes = await client.webRequest('PATCH', '/api/v1/me', {
          body: { displayName }
        });
        expect(patchRes.status).toBe(200);

        const accountPage = await client.webPage('/fr/account');
        expect(accountPage.status).toBe(200);
        expect(accountPage.html).toContain(displayName);

        const robotsRes = await client.webRequest('GET', '/robots.txt');
        expect(robotsRes.status).toBe(200);
        expect(robotsRes.rawBody).toContain('/fr/account');
        expect(robotsRes.rawBody).toContain('/en/account');
      });
    });

    describe('Tier 2 — Boundary, Security & Negative Cases', () => {
      it('T2.1 rejects unauthenticated and tampered-cookie access to /api/v1/me* and /fr/account', async () => {
        const client = createClient();

        for (const [method, path, body] of [
          ['GET', '/api/v1/me', undefined],
          ['PATCH', '/api/v1/me', { displayName: 'Anon' }],
          ['POST', '/api/v1/me/delete', { confirm: true }]
        ] as const) {
          const res = await client.webRequest(method, path, body ? { body } : {});
          expectApiError(res, 401, ['UNAUTHORIZED', 'UNAUTHENTICATED']);
        }

        const unauthAccountPage = await client.webPage('/fr/account');
        expect([302, 303, 307, 401, 403]).toContain(unauthAccountPage.status);

        applySessionCookie(client, 'tampered.invalid-signature');
        const tamperedRes = await client.webRequest('GET', '/api/v1/me');
        expectApiError(tamperedRes, 401, ['UNAUTHORIZED', 'UNAUTHENTICATED']);
      });

      it('T2.2 denies blocked users (isBlocked: true) across session creation and account routes', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        const blockedToken = mintSignedSessionCookie({
          userId,
          email: `blocked-${userId.slice(0, 8)}@afrolink.test`,
          aal: 'aal1',
          isBlocked: true,
          staffRoles: [],
          orgMemberships: []
        });
        applySessionCookie(client, blockedToken);

        const getRes = await client.webRequest('GET', '/api/v1/me');
        expectApiError(getRes, 403, ['FORBIDDEN', 'USER_BLOCKED', 'ACCOUNT_BLOCKED']);

        const patchRes = await client.webRequest('PATCH', '/api/v1/me', {
          body: { displayName: 'ShouldFail' }
        });
        expectApiError(patchRes, 403, ['FORBIDDEN', 'USER_BLOCKED', 'ACCOUNT_BLOCKED']);

        const delRes = await client.webRequest('POST', '/api/v1/me/delete', {
          body: { confirm: true }
        });
        expectApiError(delRes, 403, ['FORBIDDEN', 'USER_BLOCKED', 'ACCOUNT_BLOCKED']);

        const cleanClient = createClient();
        const sessionRes = await cleanClient.webRequest('POST', '/api/v1/auth/session', {
          body: {
            email: `blocked-login-${userId.slice(0, 8)}@afrolink.test`,
            password: 'AfroLink-User-Pass-2026!',
            userId,
            isBlocked: true
          }
        });
        if (sessionRes.ok) {
          const meAfter = await cleanClient.webRequest('GET', '/api/v1/me');
          expect(meAfter.status).toBe(403);
        } else {
          expectApiError(sessionRes, 403, ['FORBIDDEN', 'USER_BLOCKED', 'ACCOUNT_BLOCKED']);
        }
      });

      it('T2.3 enforces mandatory valid Idempotency-Key on mutating auth and account routes', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `idem-req-${userId.slice(0, 8)}@afrolink.test`
        });

        const missingSession = await client.webRequest('POST', '/api/v1/auth/session', {
          omitIdempotencyKey: true,
          body: {
            email: 'missing-key@afrolink.test',
            password: 'AfroLink-User-Pass-2026!'
          }
        });
        expectApiError(missingSession, 400, [
          'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
          'IDEMPOTENCY_KEY_REQUIRED',
          'VALIDATION_ERROR'
        ]);

        const shortPatch = await client.webRequest('PATCH', '/api/v1/me', {
          idempotencyKey: 'short',
          body: { displayName: 'Invalid Key' }
        });
        expectApiError(shortPatch, 400, [
          'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
          'IDEMPOTENCY_KEY_REQUIRED',
          'VALIDATION_ERROR'
        ]);

        const missingLogout = await client.webRequest('DELETE', '/api/v1/auth/session', {
          omitIdempotencyKey: true
        });
        expectApiError(missingLogout, 400, [
          'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
          'IDEMPOTENCY_KEY_REQUIRED',
          'VALIDATION_ERROR'
        ]);

        const missingDelete = await client.webRequest('POST', '/api/v1/me/delete', {
          omitIdempotencyKey: true,
          body: { confirm: true }
        });
        expectApiError(missingDelete, 400, [
          'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
          'IDEMPOTENCY_KEY_REQUIRED',
          'VALIDATION_ERROR'
        ]);
      });

      it('T2.4 returns 409 IDEMPOTENCY_CONFLICT when reusing a key with a different PATCH /api/v1/me payload', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `conflict-${userId.slice(0, 8)}@afrolink.test`
        });

        const sharedKey = uniqueIdempotencyKey('r2-me-conflict');
        const first = await client.webRequest('PATCH', '/api/v1/me', {
          idempotencyKey: sharedKey,
          body: { displayName: 'First Name' }
        });
        expect(first.status).toBe(200);

        const conflict = await client.webRequest('PATCH', '/api/v1/me', {
          idempotencyKey: sharedKey,
          body: { displayName: 'Second Different Name' }
        });
        expectApiError(conflict, 409, ['IDEMPOTENCY_CONFLICT', 'CONFLICT']);

        const meRes = await client.webRequest('GET', '/api/v1/me');
        const profile = unwrapProfile(expectJsonStatus<ProfileResponse>(meRes, 200));
        expect(profile.displayName).toBe('First Name');
      });

      it('T2.5 prevents privilege escalation (isBlocked/staffRoles) and rejects invalid locale/countryCode', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        await signInAsUser(client, {
          userId,
          email: `priv-${userId.slice(0, 8)}@afrolink.test`
        });

        const escalateRes = await client.webRequest('PATCH', '/api/v1/me', {
          body: {
            displayName: 'SafeName',
            isBlocked: true,
            staffRoles: ['admin']
          }
        });
        if (escalateRes.ok) {
          const meRes = await client.webRequest('GET', '/api/v1/me');
          const profile = unwrapProfile(expectJsonStatus<ProfileResponse>(meRes, 200));
          expect(profile.isBlocked).toBe(false);
        } else {
          expect([400, 403, 422]).toContain(escalateRes.status);
        }

        const invalidLocaleRes = await client.webRequest('PATCH', '/api/v1/me', {
          body: { preferredLocale: 'xx', countryCode: 'INVALID' }
        });
        expect([400, 422]).toContain(invalidLocaleRes.status);
        expectApiError(invalidLocaleRes, invalidLocaleRes.status, [
          'VALIDATION_FAILED',
          'VALIDATION_ERROR'
        ]);
      });

      it('T2.6 blocks account deletion when user is sole active owner of an organization', async () => {
        const client = createClient();
        await signInAsPartner(client, {
          userId: '22222222-2222-4222-8222-222222222201',
          email: 'owner-sahel@afrolink.test',
          organizationId: '44444444-4444-4444-8444-444444444401',
          role: 'owner'
        });

        const delRes = await client.webRequest('POST', '/api/v1/me/delete', {
          body: { confirm: true }
        });
        expect([409, 400, 422]).toContain(delRes.status);
        expectApiError(delRes, delRes.status, [
          'CONFLICT',
          'SOLE_ACTIVE_OWNER',
          'ORGANIZATION_OWNER_REQUIRED',
          'VALIDATION_ERROR'
        ]);

        const meRes = await client.webRequest('GET', '/api/v1/me');
        expect(meRes.status).toBe(200);
      });

      it('T2.7 rejects post-deletion API access even with a freshly minted session token for the deleted userId', async () => {
        const client = createClient();
        const userId = crypto.randomUUID();
        const email = `reaccess-${userId.slice(0, 8)}@afrolink.test`;
        await signInAsUser(client, { userId, email });

        const delRes = await client.webRequest('POST', '/api/v1/me/delete', {
          body: { confirm: true }
        });
        expect([200, 204]).toContain(delRes.status);

        const freshClient = createClient();
        const forgedToken = mintSignedSessionCookie({
          userId,
          email,
          aal: 'aal1',
          isBlocked: false,
          staffRoles: [],
          orgMemberships: []
        });
        applySessionCookie(freshClient, forgedToken);

        const patchAfter = await freshClient.webRequest('PATCH', '/api/v1/me', {
          body: { displayName: 'Zombie' }
        });
        expect([401, 403]).toContain(patchAfter.status);

        const favAfter = await freshClient.webRequest('GET', '/api/v1/favorites');
        expect([401, 403]).toContain(favAfter.status);
      });
    });
  });
}

if (process.env.AFROLINK_E2E_FACTORY_ONLY !== '1') {
  registerAccountDeletionSuite();
}
