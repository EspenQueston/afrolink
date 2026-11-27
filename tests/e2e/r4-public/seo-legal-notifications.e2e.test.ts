import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient } from '../helpers/driver';
import {
  signInAsAdmin,
  signInAsUser,
  signInAsVisitor
} from '../helpers/auth';
import { expectApiError, expectJsonStatus } from '../helpers/assertions';
import {
  assertNoLeakedPii,
  extractCanonical,
  extractHreflangs,
  extractHtmlLang,
  extractJsonLd,
  extractMetaTags
} from '../helpers/html';
import {
  buildConsentPayload,
  buildQualifiedRequestPayload,
  PILOT_LISTINGS
} from '../helpers/fixtures';

const GUIDE_SLUGS = {
  guangzhouCorridor: 'guangzhou-wholesale-markets-and-freight-corridor',
  foshanFurniture: 'foshan-lecong-furniture-sourcing-checklist'
} as const;

const PILOT_ORG_SAHEL = '44444444-4444-4444-8444-444444444401';

function extractList(
  body: unknown,
  keys: readonly string[]
): Array<Record<string, unknown>> {
  if (Array.isArray(body)) {
    return body as Array<Record<string, unknown>>;
  }
  if (body && typeof body === 'object') {
    const rec = body as Record<string, unknown>;
    for (const key of keys) {
      if (Array.isArray(rec[key])) {
        return rec[key] as Array<Record<string, unknown>>;
      }
    }
  }
  throw new Error(`Expected list under [${keys.join(', ')}], got: ${JSON.stringify(body)}`);
}

describe('F11/F19: Guides SEO, Sitemap, Legal, Consent, Notifications & PIPL Analytics', () => {
  describe('Tier 1 — Category-Partition Happy Paths', () => {
    it('serves published guides via GET /api/v1/guides and GET /api/v1/guides/[slug]', async () => {
      const visitor = signInAsVisitor(createE2EClient()).client;

      const listFr = await visitor.webRequest('GET', '/api/v1/guides?locale=fr');
      const guidesFr = extractList(expectJsonStatus<unknown>(listFr, 200), [
        'items',
        'guides'
      ]);
      const slugsFr = guidesFr.map((g) => g.slug);
      expect(slugsFr).toContain(GUIDE_SLUGS.guangzhouCorridor);
      expect(slugsFr).toContain(GUIDE_SLUGS.foshanFurniture);

      const gzEnRes = await visitor.webRequest(
        'GET',
        `/api/v1/guides/${GUIDE_SLUGS.guangzhouCorridor}?locale=en`
      );
      const gzEnBody = expectJsonStatus<Record<string, unknown>>(gzEnRes, 200);
      const gzGuide = (gzEnBody.item ?? gzEnBody.guide ?? gzEnBody) as Record<
        string,
        unknown
      >;
      expect(gzGuide.slug).toBe(GUIDE_SLUGS.guangzhouCorridor);
      expect(gzGuide.cityCode ?? gzGuide.city).toBe('guangzhou');
      expect(typeof gzGuide.title).toBe('string');

      const foshanFrRes = await visitor.webRequest(
        'GET',
        `/api/v1/guides/${GUIDE_SLUGS.foshanFurniture}?locale=fr`
      );
      const foshanFrBody = expectJsonStatus<Record<string, unknown>>(foshanFrRes, 200);
      const foshanGuide = (foshanFrBody.item ??
        foshanFrBody.guide ??
        foshanFrBody) as Record<string, unknown>;
      expect(foshanGuide.slug).toBe(GUIDE_SLUGS.foshanFurniture);
      expect(foshanGuide.cityCode ?? foshanGuide.city).toBe('foshan');
    });

    it('renders SSR /fr/guides/[slug] and /en/guides/[slug] with dynamic lang, hreflang, canonical & Article JSON-LD', async () => {
      const visitor = signInAsVisitor(createE2EClient()).client;

      for (const locale of ['fr', 'en'] as const) {
        const page = await visitor.webPage(
          `/${locale}/guides/${GUIDE_SLUGS.guangzhouCorridor}`
        );
        expect(page.status).toBe(200);
        expect(extractHtmlLang(page.html)).toBe(locale);

        const canonical = extractCanonical(page.html);
        expect(canonical).toBeTruthy();
        expect(canonical!).toContain(
          `/${locale}/guides/${GUIDE_SLUGS.guangzhouCorridor}`
        );

        const hreflangs = extractHreflangs(page.html);
        const langs = hreflangs.map((h) => h.hreflang);
        expect(langs).toContain('fr');
        expect(langs).toContain('en');

        const jsonLdBlocks = extractJsonLd(page.html);
        const articleBlock = jsonLdBlocks.find(
          (block) =>
            block['@type'] === 'Article' ||
            (Array.isArray(block['@type']) &&
              (block['@type'] as unknown[]).includes('Article'))
        );
        expect(articleBlock).toBeDefined();
      }
    });

    it('exposes complete /sitemap.xml including locales, places, guides, and legal routes', async () => {
      const visitor = signInAsVisitor(createE2EClient()).client;
      const res = await visitor.webRequest('GET', '/sitemap.xml');

      expect(res.status).toBe(200);
      const xml = res.rawBody;
      expect(xml).toContain('<urlset');
      expect(xml).toContain('/fr');
      expect(xml).toContain('/en');
      expect(xml).toContain(`/fr/places/${PILOT_LISTINGS.sahelPearl.slug}`);
      expect(xml).toContain(`/en/places/${PILOT_LISTINGS.sahelPearl.slug}`);
      expect(xml).toContain(`/fr/guides/${GUIDE_SLUGS.guangzhouCorridor}`);
      expect(xml).toContain(`/en/guides/${GUIDE_SLUGS.foshanFurniture}`);
      expect(xml).toContain('/fr/legal/privacy');
      expect(xml).toContain('/fr/legal/mentions');
      expect(xml).toContain('/fr/legal/terms');
    });

    it('renders SSR legal and consent pages and persists versioned user consents via /api/v1/consents', async () => {
      const visitor = signInAsVisitor(createE2EClient()).client;
      const legalPaths = [
        '/fr/legal/mentions',
        '/fr/legal/privacy',
        '/fr/legal/terms',
        '/fr/consent'
      ];

      for (const path of legalPaths) {
        const page = await visitor.webPage(path);
        expect(page.status).toBe(200);
        expect(extractHtmlLang(page.html)).toBe('fr');
        const meta = extractMetaTags(page.html);
        expect(meta.title).toBeTruthy();
        expect(page.html.length).toBeGreaterThan(200);
      }

      const user = createE2EClient();
      await signInAsUser(user, {
        userId: crypto.randomUUID(),
        email: `consent-user-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const piplRes = await user.webRequest('POST', '/api/v1/consents', {
        body: {
          consentType: 'privacy_pipl',
          policyVersion: '2026-11-v1',
          granted: true
        }
      });
      expect([200, 201]).toContain(piplRes.status);

      const termsRes = await user.webRequest('POST', '/api/v1/consents', {
        body: {
          consentType: 'terms',
          policyVersion: '2026-11-v1',
          granted: true
        }
      });
      expect([200, 201]).toContain(termsRes.status);

      const listRes = await user.webRequest('GET', '/api/v1/consents');
      const consents = extractList(expectJsonStatus<unknown>(listRes, 200), [
        'items',
        'consents'
      ]);
      const consentTypes = consents.map((c) => c.consentType);
      expect(consentTypes).toContain('privacy_pipl');
      expect(consentTypes).toContain('terms');
    });

    it('lists/marks notifications read via /api/v1/notifications and accepts clean funnel events via /api/v1/analytics/events', async () => {
      const userId = crypto.randomUUID();
      const userEmail = `notif-user-${crypto.randomUUID()}@e2e.afrolink.test`;
      const user = createE2EClient();
      await signInAsUser(user, { userId, email: userEmail });

      // Trigger a real notification via request qualification + admin partner assignment
      const draft = expectJsonStatus<{ id: string }>(
        await user.webRequest('POST', '/api/v1/requests', {
          body: buildQualifiedRequestPayload('accommodation')
        }),
        201
      );
      const sendRes = await user.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/verify-contact`,
        {
          body: { action: 'send', channel: 'whatsapp', contactValue: '+221771234567' }
        }
      );
      expect([200, 201, 202]).toContain(sendRes.status);
      const sendBody = expectJsonStatus<Record<string, unknown>>(sendRes, sendRes.status);
      if (sendBody.status !== 'contact_verified') {
        expect(
          (
            await user.webRequest('POST', `/api/v1/requests/${draft.id}/verify-contact`, {
              body: {
                action: 'confirm',
                channel: 'whatsapp',
                contactValue: '+221771234567',
                code: typeof sendBody.devCode === 'string' ? sendBody.devCode : '000000',
                ...(typeof sendBody.challengeId === 'string'
                  ? { challengeId: sendBody.challengeId }
                  : {})
              }
            })
          ).status
        ).toBe(200);
      }
      expect([200, 201]).toContain(
        (
          await user.webRequest('POST', `/api/v1/requests/${draft.id}/consent`, {
            body: buildConsentPayload(draft.id, { maxRecipients: 1 })
          })
        ).status
      );
      expect(
        (
          await user.webRequest('POST', `/api/v1/requests/${draft.id}/transition`, {
            body: { toStatus: 'qualified' }
          })
        ).status
      ).toBe(200);

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `notif-admin-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );
      expect([200, 201]).toContain(
        (
          await admin.adminRequest('POST', `/api/admin/requests/${draft.id}/assign`, {
            body: { organizationIds: [PILOT_ORG_SAHEL] }
          })
        ).status
      );

      const notifListRes = await user.webRequest('GET', '/api/v1/notifications');
      const notifications = extractList(expectJsonStatus<unknown>(notifListRes, 200), [
        'items',
        'notifications'
      ]);
      expect(notifications.length).toBeGreaterThanOrEqual(1);
      const firstNotif = notifications[0]!;
      const notifId = String(firstNotif.id);

      const markReadRes = await user.webRequest('PATCH', '/api/v1/notifications', {
        body: { notificationId: notifId, read: true }
      });
      expect(markReadRes.status).toBe(200);

      const afterNotifs = extractList(
        expectJsonStatus<unknown>(
          await user.webRequest('GET', '/api/v1/notifications'),
          200
        ),
        ['items', 'notifications']
      );
      const updated = afterNotifs.find((n) => String(n.id) === notifId);
      expect(updated).toBeDefined();
      expect(updated!.readAt ?? updated!.read_at).toBeTruthy();

      // Clean PIPL funnel event
      const analyticsRes = await user.webRequest('POST', '/api/v1/analytics/events', {
        body: {
          name: 'search_performed',
          properties: {
            city: 'guangzhou',
            locale: 'fr',
            resultCount: 4
          }
        }
      });
      expect([200, 201, 202]).toContain(analyticsRes.status);
      assertNoLeakedPii(analyticsRes.rawBody, [userId, userEmail]);
    });
  });

  describe('Tier 2 — Boundary Value Analysis & Negative Testing', () => {
    it('returns 404 for unknown or unpublished/draft guide slugs on both API and SSR', async () => {
      const visitor = signInAsVisitor(createE2EClient()).client;

      for (const slug of ['does-not-exist-2026', 'draft-unpublished-guide']) {
        const apiRes = await visitor.webRequest('GET', `/api/v1/guides/${slug}`);
        expectApiError(apiRes, 404, ['NOT_FOUND', 'GUIDE_NOT_FOUND']);

        const pageRes = await visitor.webPage(`/fr/guides/${slug}`);
        expect(pageRes.status).toBe(404);
      }
    });

    it('strips or rejects PIPL FORBIDDEN_ANALYTICS_KEYS, rejects unknown events (422), and requires Idempotency-Key (400)', async () => {
      const user = createE2EClient();
      await signInAsUser(user, {
        userId: crypto.randomUUID(),
        email: `pipl-user-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const forbiddenCanaries = [
        'SECRET_COMMENT_XYZ',
        'SECRET_MSG_XYZ',
        '+8613800138999',
        'pipl-leak@example.com',
        'wa_secret_99',
        'wxid_secret_99',
        'https://private.example/kyb.pdf',
        '91440101SECRETREG'
      ];

      const piiPayloadRes = await user.webRequest('POST', '/api/v1/analytics/events', {
        body: {
          name: 'search_performed',
          properties: {
            city: 'guangzhou',
            comment: forbiddenCanaries[0],
            message: forbiddenCanaries[1],
            phone: forbiddenCanaries[2],
            email: forbiddenCanaries[3],
            whatsapp: forbiddenCanaries[4],
            wechat: forbiddenCanaries[5],
            documentUrl: forbiddenCanaries[6],
            registrationNo: forbiddenCanaries[7]
          }
        }
      });
      expect([200, 201, 202, 400, 422]).toContain(piiPayloadRes.status);
      assertNoLeakedPii(piiPayloadRes.rawBody, forbiddenCanaries);

      const unknownEventRes = await user.webRequest('POST', '/api/v1/analytics/events', {
        body: {
          name: 'unapproved_custom_tracking_event',
          properties: { city: 'guangzhou' }
        }
      });
      expect([400, 422]).toContain(unknownEventRes.status);
      expectApiError(unknownEventRes, unknownEventRes.status, [
        'VALIDATION_FAILED',
        'VALIDATION_ERROR'
      ]);

      const missingKeyRes = await user.webRequest('POST', '/api/v1/analytics/events', {
        omitIdempotencyKey: true,
        body: {
          name: 'app_visited',
          properties: { locale: 'fr' }
        }
      });
      expectApiError(missingKeyRes, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);
    });

    it('enforces notifications cross-user RLS isolation (401 anon, User B denied, payload tampering blocked)', async () => {
      const visitor = signInAsVisitor(createE2EClient()).client;
      expectApiError(
        await visitor.webRequest('GET', '/api/v1/notifications'),
        401,
        ['UNAUTHORIZED']
      );
      expectApiError(
        await visitor.webRequest('PATCH', '/api/v1/notifications', {
          body: { notificationId: crypto.randomUUID(), read: true }
        }),
        401,
        ['UNAUTHORIZED']
      );

      // User A generates a notification
      const userA = createE2EClient();
      await signInAsUser(userA, {
        userId: crypto.randomUUID(),
        email: `notif-a-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const draft = expectJsonStatus<{ id: string }>(
        await userA.webRequest('POST', '/api/v1/requests', {
          body: buildQualifiedRequestPayload('accommodation')
        }),
        201
      );
      const sendRes = await userA.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/verify-contact`,
        {
          body: { action: 'send', channel: 'whatsapp', contactValue: '+221771234567' }
        }
      );
      expect([200, 201, 202]).toContain(sendRes.status);
      const sendBody = expectJsonStatus<Record<string, unknown>>(sendRes, sendRes.status);
      if (sendBody.status !== 'contact_verified') {
        expect(
          (
            await userA.webRequest('POST', `/api/v1/requests/${draft.id}/verify-contact`, {
              body: {
                action: 'confirm',
                channel: 'whatsapp',
                contactValue: '+221771234567',
                code: typeof sendBody.devCode === 'string' ? sendBody.devCode : '000000',
                ...(typeof sendBody.challengeId === 'string'
                  ? { challengeId: sendBody.challengeId }
                  : {})
              }
            })
          ).status
        ).toBe(200);
      }
      expect([200, 201]).toContain(
        (
          await userA.webRequest('POST', `/api/v1/requests/${draft.id}/consent`, {
            body: buildConsentPayload(draft.id, { maxRecipients: 1 })
          })
        ).status
      );
      expect(
        (
          await userA.webRequest('POST', `/api/v1/requests/${draft.id}/transition`, {
            body: { toStatus: 'qualified' }
          })
        ).status
      ).toBe(200);

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `notif-iso-admin-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );
      expect([200, 201]).toContain(
        (
          await admin.adminRequest('POST', `/api/admin/requests/${draft.id}/assign`, {
            body: { organizationIds: [PILOT_ORG_SAHEL] }
          })
        ).status
      );

      const notifsA = extractList(
        expectJsonStatus<unknown>(
          await userA.webRequest('GET', '/api/v1/notifications'),
          200
        ),
        ['items', 'notifications']
      );
      expect(notifsA.length).toBeGreaterThanOrEqual(1);
      const notifAId = String(notifsA[0]!.id);

      // User B cannot see or mark User A's notification
      const userB = createE2EClient();
      await signInAsUser(userB, {
        userId: crypto.randomUUID(),
        email: `notif-b-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const notifsB = extractList(
        expectJsonStatus<unknown>(
          await userB.webRequest('GET', '/api/v1/notifications'),
          200
        ),
        ['items', 'notifications']
      );
      expect(notifsB.some((n) => String(n.id) === notifAId)).toBe(false);

      const crossPatch = await userB.webRequest('PATCH', '/api/v1/notifications', {
        body: { notificationId: notifAId, read: true }
      });
      expect([403, 404]).toContain(crossPatch.status);
      expectApiError(crossPatch, crossPatch.status, ['FORBIDDEN', 'NOT_FOUND']);

      // User A cannot tamper notification payload/title via PATCH
      const tamperPatch = await userA.webRequest('PATCH', '/api/v1/notifications', {
        body: {
          notificationId: notifAId,
          read: true,
          payload: { hijacked: 'TAMPERED_PAYLOAD' },
          title: 'TAMPERED_TITLE'
        }
      });
      expect([200, 400, 403, 422]).toContain(tamperPatch.status);
      const afterNotifsA = extractList(
        expectJsonStatus<unknown>(
          await userA.webRequest('GET', '/api/v1/notifications'),
          200
        ),
        ['items', 'notifications']
      );
      assertNoLeakedPii(afterNotifsA, ['TAMPERED_PAYLOAD', 'TAMPERED_TITLE']);
    });

    it('enforces consents auth and validation boundaries (401, 422, 400)', async () => {
      const visitor = signInAsVisitor(createE2EClient()).client;
      expectApiError(
        await visitor.webRequest('GET', '/api/v1/consents'),
        401,
        ['UNAUTHORIZED']
      );
      expectApiError(
        await visitor.webRequest('POST', '/api/v1/consents', {
          body: {
            consentType: 'privacy_pipl',
            policyVersion: '2026-11-v1',
            granted: true
          }
        }),
        401,
        ['UNAUTHORIZED']
      );

      const user = createE2EClient();
      await signInAsUser(user, {
        userId: crypto.randomUUID(),
        email: `consent-bounds-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const badTypeRes = await user.webRequest('POST', '/api/v1/consents', {
        body: {
          consentType: 'invalid_consent_type',
          policyVersion: '2026-11-v1',
          granted: true
        }
      });
      expect([400, 422]).toContain(badTypeRes.status);
      expectApiError(badTypeRes, badTypeRes.status, [
        'VALIDATION_FAILED',
        'VALIDATION_ERROR'
      ]);

      const shortVersionRes = await user.webRequest('POST', '/api/v1/consents', {
        body: {
          consentType: 'privacy_pipl',
          policyVersion: 'v1',
          granted: true
        }
      });
      expect([400, 422]).toContain(shortVersionRes.status);
      expectApiError(shortVersionRes, shortVersionRes.status, [
        'VALIDATION_FAILED',
        'VALIDATION_ERROR'
      ]);

      const missingKeyRes = await user.webRequest('POST', '/api/v1/consents', {
        omitIdempotencyKey: true,
        body: {
          consentType: 'privacy_pipl',
          policyVersion: '2026-11-v1',
          granted: true
        }
      });
      expectApiError(missingKeyRes, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);
    });

    it('renders /en/guides/[slug], /en/legal/privacy, and /en/consent with <html lang="en">', async () => {
      const visitor = signInAsVisitor(createE2EClient()).client;

      for (const path of [
        `/en/guides/${GUIDE_SLUGS.guangzhouCorridor}`,
        '/en/legal/privacy',
        '/en/consent'
      ]) {
        const res = await visitor.webPage(path);
        expect(res.status).toBe(200);
        expect(extractHtmlLang(res.html)).toBe('en');
      }
    });

    it('applies security headers (X-Content-Type-Options, X-Frame-Options) and avoids PII leaks on SSR pages', async () => {
      const visitor = signInAsVisitor(createE2EClient()).client;

      for (const path of [
        `/fr/guides/${GUIDE_SLUGS.guangzhouCorridor}`,
        '/fr/legal/privacy'
      ]) {
        const res = await visitor.webPage(path);
        expect(res.status).toBe(200);
        expect(res.headers.get('x-content-type-options')).toBe('nosniff');
        expect(res.headers.get('x-frame-options')).toBe('DENY');
        assertNoLeakedPii(res.html, [
          'registration_no_encrypted',
          'registrationNoEncrypted',
          'e2e-local-service-role-key-0000',
          'e2e-local-webhook-hmac-secret-2026'
        ]);
      }
    });
  });
});
