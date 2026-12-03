import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient } from '../helpers/driver';
import { signInAsAdmin, signInAsPartner, signInAsUser, signInAsVisitor } from '../helpers/auth';
import { expectApiError, expectCursorPage, expectJsonStatus } from '../helpers/assertions';
import {
  buildClaimPayload,
  buildReportPayload,
  buildReviewPayload,
  PILOT_LISTINGS,
  uniqueIdempotencyKey
} from '../helpers/fixtures';
import {
  assertNoAdminSecretLeakage,
  buildAdminGuidePayload,
  buildModerationDecisionPayload,
  buildVerificationDecisionPayload,
  createVerifiedConsentedRequest,
  expectAdminAuthDenied,
  extractItemId,
  PILOT_ORG_IDS
} from './admin-fixtures';

describe('F23: Admin KYB Verification, Moderation, Guides CMS, Audit Logs & Roles E2E Suite', () => {
  describe('Tier 1 — Happy Path KYB, Signed URL <=120s, Moderation, Guides CMS & Audit', () => {
    it('lists pending KYB verification cases and partner claims via GET /api/admin/verifications', async () => {
      const userClient = createE2EClient();
      await signInAsUser(userClient, { email: 'claimant@afrolink.test' });
      const claimRes = await userClient.webRequest('POST', '/api/v1/claims', {
        body: buildClaimPayload(PILOT_LISTINGS.canaanMarket.id),
        idempotencyKey: uniqueIdempotencyKey('f23-claim-sub')
      });
      expect([200, 201]).toContain(claimRes.status);
      const claimId = extractItemId(expectJsonStatus(claimRes, claimRes.status));

      const verifierClient = createE2EClient();
      await signInAsAdmin(
        verifierClient,
        { email: 'f23-verifier@afrolink.test' },
        { role: 'verifier' }
      );
      const queueRes = await verifierClient.adminRequest('GET', '/api/admin/verifications');
      const queueBody = expectJsonStatus<{
        cases?: Array<{ id: string; documentIds?: string[] }>;
        claims?: Array<{ id: string }>;
        items?: Array<{ id: string }>;
      }>(queueRes, 200);

      const combinedIds = [
        ...(queueBody.cases ?? []).map((c) => c.id),
        ...(queueBody.claims ?? []).map((c) => c.id),
        ...(queueBody.items ?? []).map((c) => c.id)
      ];
      expect(combinedIds).toContain(claimId);
      assertNoAdminSecretLeakage(queueBody);
    });

    it('issues short-lived signed URL (<= 120s TTL) for private KYB document and records audit log', async () => {
      const adminClient = createE2EClient();
      await signInAsAdmin(adminClient, { email: 'f23-signed@afrolink.test' }, { role: 'admin' });

      const queueBody = expectJsonStatus<{
        cases?: Array<{ id: string; documentIds?: string[]; documents?: Array<{ id: string }> }>;
        items?: Array<{ id: string; documentIds?: string[]; documents?: Array<{ id: string }> }>;
      }>(await adminClient.adminRequest('GET', '/api/admin/verifications'), 200);

      const firstCase = queueBody.cases?.[0] ?? queueBody.items?.[0];
      const docId =
        firstCase?.documentIds?.[0] ??
        firstCase?.documents?.[0]?.id ??
        '55555555-5555-4555-8555-555555555501';

      const signedRes = await adminClient.adminRequest(
        'GET',
        `/api/admin/verifications/documents/${docId}/signed-url`
      );
      const signedBody = expectJsonStatus<{
        documentId?: string;
        signedUrl: string;
        expiresInSeconds: number;
        expiresAt?: string;
      }>(signedRes, 200);

      expect(typeof signedBody.signedUrl).toBe('string');
      expect(signedBody.signedUrl.length).toBeGreaterThan(10);
      expect(signedBody.expiresInSeconds).toBeGreaterThan(0);
      expect(signedBody.expiresInSeconds).toBeLessThanOrEqual(120);
      if (signedBody.expiresAt) {
        const deltaMs = Date.parse(signedBody.expiresAt) - Date.now();
        expect(deltaMs).toBeLessThanOrEqual(125_000);
      }

      const auditPage = expectCursorPage<{ action: string; resourceId: string }>(
        expectJsonStatus(await adminClient.adminRequest('GET', '/api/admin/audit'), 200)
      );
      expect(
        auditPage.items.some(
          (entry) =>
            entry.resourceId === docId ||
            entry.action.toLowerCase().includes('document')
        )
      ).toBe(true);
    });

    it('decides KYB / claim verification case via POST /api/admin/verifications/[caseId]/decide', async () => {
      const adminClient = createE2EClient();
      await signInAsAdmin(adminClient, { email: 'f23-decide@afrolink.test' }, { role: 'admin' });

      const queueBody = expectJsonStatus<{
        cases?: Array<{ id: string; documentIds?: string[]; documents?: Array<{ id: string }> }>;
        items?: Array<{ id: string; documentIds?: string[]; documents?: Array<{ id: string }> }>;
      }>(await adminClient.adminRequest('GET', '/api/admin/verifications'), 200);

      const targetCase = queueBody.cases?.[0] ?? queueBody.items?.[0];
      expect(targetCase?.id).toBeDefined();
      const caseId = targetCase?.id ?? crypto.randomUUID();
      const docId =
        targetCase?.documentIds?.[0] ??
        targetCase?.documents?.[0]?.id ??
        '55555555-5555-4555-8555-555555555501';

      const decisionRes = await adminClient.adminRequest(
        'POST',
        `/api/admin/verifications/${caseId}/decide`,
        {
          body: buildVerificationDecisionPayload(caseId, [docId]),
          idempotencyKey: uniqueIdempotencyKey('f23-kyb-decide')
        }
      );
      const decisionBody = expectJsonStatus<{
        caseId: string;
        grantedTrustLevel: string;
        status: string;
      }>(decisionRes, 200);

      expect(decisionBody.caseId).toBe(caseId);
      expect(decisionBody.grantedTrustLevel).toBe('identity_checked');
    });

    it('moderates abuse reports and eligible-interaction reviews via /api/admin/moderation*', async () => {
      // 1. Submit public report
      const userClient = createE2EClient();
      await signInAsUser(userClient, { email: 'f23-reporter@afrolink.test' });
      const reportRes = await userClient.webRequest('POST', '/api/v1/reports', {
        body: buildReportPayload(PILOT_LISTINGS.canaanMarket.id),
        idempotencyKey: uniqueIdempotencyKey('f23-report')
      });
      expect([200, 201]).toContain(reportRes.status);
      const reportId = extractItemId(expectJsonStatus(reportRes, reportRes.status));

      // 2. Create eligible accepted assignment + verified review
      const { requestId } = await createVerifiedConsentedRequest(userClient, {
        type: 'freight',
        maxRecipients: 1
      });
      const adminClient = createE2EClient();
      await signInAsAdmin(adminClient, { email: 'f23-mod-prep@afrolink.test' }, { role: 'admin' });
      const assignRes = await adminClient.adminRequest(
        'POST',
        `/api/admin/requests/${requestId}/assign`,
        {
          body: { organizationIds: [PILOT_ORG_IDS.sahelPearl] },
          idempotencyKey: uniqueIdempotencyKey('f23-mod-assign')
        }
      );
      expect([200, 201]).toContain(assignRes.status);
      const assignBody = expectJsonStatus<{ assignments: Array<{ id: string }> }>(
        assignRes,
        assignRes.status
      );
      const assignmentId = assignBody.assignments[0]?.id ?? '';
      expect(assignmentId).toBeTruthy();

      const partnerClient = createE2EClient();
      await signInAsPartner(partnerClient, {
        email: 'f23-mod-partner@afrolink.test',
        organizationId: PILOT_ORG_IDS.sahelPearl
      });
      expectJsonStatus(
        await partnerClient.webRequest(
          'POST',
          `/api/v1/partner/assignments/${assignmentId}/accept`,
          { body: {}, idempotencyKey: uniqueIdempotencyKey('f23-mod-accept') }
        ),
        200
      );

      const reviewRes = await userClient.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`,
        {
          body: buildReviewPayload(PILOT_LISTINGS.sahelPearl.id, assignmentId),
          idempotencyKey: uniqueIdempotencyKey('f23-mod-review')
        }
      );
      expect([200, 201]).toContain(reviewRes.status);
      const reviewId = extractItemId(expectJsonStatus(reviewRes, reviewRes.status));

      // 3. Moderator reviews queue and decides both report and eligible review
      const modClient = createE2EClient();
      await signInAsAdmin(modClient, { email: 'f23-mod@afrolink.test' }, { role: 'moderator' });

      const queueBody = expectJsonStatus<{
        reports?: Array<{ id: string }>;
        reviews?: Array<{ id: string }>;
      }>(await modClient.adminRequest('GET', '/api/admin/moderation'), 200);
      expect(queueBody.reports?.some((r) => r.id === reportId)).toBe(true);
      expect(queueBody.reviews?.some((r) => r.id === reviewId)).toBe(true);

      const approveReviewRes = await modClient.adminRequest(
        'POST',
        '/api/admin/moderation/decide',
        {
          body: buildModerationDecisionPayload('review', reviewId, {
            decision: 'approve_review'
          }),
          idempotencyKey: uniqueIdempotencyKey('f23-mod-rev-ok')
        }
      );
      expectJsonStatus(approveReviewRes, 200);

      const resolveReportRes = await modClient.adminRequest(
        'POST',
        '/api/admin/moderation/decide',
        {
          body: buildModerationDecisionPayload('report', reportId, {
            reportId,
            decision: 'dismiss_report'
          }),
          idempotencyKey: uniqueIdempotencyKey('f23-mod-rep-ok')
        }
      );
      expectJsonStatus(resolveReportRes, 200);
    });

    it('creates, updates, and publishes multilingual guides via /api/admin/guides* visible on /api/v1/guides/[slug]', async () => {
      const editorClient = createE2EClient();
      await signInAsAdmin(editorClient, { email: 'f23-guide@afrolink.test' }, { role: 'editor' });

      const guidePayload = buildAdminGuidePayload();
      const slug = String(guidePayload.slug);

      const listRes = await editorClient.adminRequest('GET', '/api/admin/guides');
      expectCursorPage(expectJsonStatus(listRes, 200));

      const createRes = await editorClient.adminRequest('POST', '/api/admin/guides', {
        body: guidePayload,
        idempotencyKey: uniqueIdempotencyKey('f23-guide-c')
      });
      expectJsonStatus(createRes, 201);

      const patchRes = await editorClient.adminRequest('PATCH', `/api/admin/guides/${slug}`, {
        body: {
          status: 'published',
          translations: {
            pt: {
              title: `Guia Sourcing Guangzhou ${slug}`,
              excerpt: 'Lista prática para importadores em Guangzhou.',
              bodyMdx: '## Preparação\nVerifique os documentos KYB.',
              seoTitle: `Guia ${slug} | AfroLink`,
              seoDescription: 'Guia multilíngue AfroLink Guangzhou.',
              translationStatus: 'published'
            },
            'zh-CN': {
              title: `广州采购指南 ${slug}`,
              excerpt: '广州批发市场采购与验厂合规清单。',
              bodyMdx: '## 准备工作\n核验合作伙伴营业执照与资质。',
              seoTitle: `广州采购指南 | AfroLink`,
              seoDescription: 'AfroLink 广州采购双语指南。',
              translationStatus: 'published'
            }
          }
        },
        idempotencyKey: uniqueIdempotencyKey('f23-guide-pub')
      });
      expectJsonStatus(patchRes, 200);

      const publicFr = expectJsonStatus<{ item: { slug: string; title: string } }>(
        await editorClient.webRequest('GET', `/api/v1/guides/${slug}?locale=fr`),
        200
      );
      expect(publicFr.item.slug).toBe(slug);

      const publicEn = expectJsonStatus<{ item: { slug: string; title: string } }>(
        await editorClient.webRequest('GET', `/api/v1/guides/${slug}?locale=en`),
        200
      );
      expect(publicEn.item.slug).toBe(slug);
    });

    it('reads live audit_logs via GET /api/admin/audit (redacted, no secrets) and manages roles via POST /api/admin/roles', async () => {
      const adminClient = createE2EClient();
      await signInAsAdmin(adminClient, { email: 'f23-audit@afrolink.test' }, { role: 'admin' });

      const targetUserId = crypto.randomUUID();
      const roleRes = await adminClient.adminRequest('POST', '/api/admin/roles', {
        body: { userId: targetUserId, roleKey: 'verifier', action: 'grant' },
        idempotencyKey: uniqueIdempotencyKey('f23-role-grant')
      });
      const roleBody = expectJsonStatus<{ userId: string; staffRoles: string[] }>(roleRes, 200);
      expect(roleBody.staffRoles).toContain('verifier');

      const auditPage = expectCursorPage<{
        id: string;
        action: string;
        resourceId: string;
        actorRole: string;
      }>(expectJsonStatus(await adminClient.adminRequest('GET', '/api/admin/audit'), 200));

      expect(auditPage.items.length).toBeGreaterThanOrEqual(1);
      expect(auditPage.items.some((entry) => entry.resourceId === targetUserId)).toBe(true);
      assertNoAdminSecretLeakage(auditPage);
    });

    it('enforces Last-Admin protection, temporary expiresAt role grants, and atomic staff offboarding', async () => {
      const adminClient = createE2EClient();
      const adminSession = await signInAsAdmin(
        adminClient,
        { email: 'f23-last-admin@afrolink.test' },
        { role: 'admin' }
      );
      const primaryAdminId = adminSession.actor!.userId;

      // 1. Grant temporary verifier role with future expiresAt
      const staffUserId = crypto.randomUUID();
      const futureExpiry = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
      const grantRes = await adminClient.adminRequest('POST', '/api/admin/roles', {
        body: {
          userId: staffUserId,
          roleKey: 'verifier',
          action: 'grant',
          expiresAt: futureExpiry
        },
        idempotencyKey: uniqueIdempotencyKey('f23-temp-grant')
      });
      const grantBody = expectJsonStatus<{ expiresAt: string | null; staffRoles: string[] }>(
        grantRes,
        200
      );
      expect(grantBody.staffRoles).toContain('verifier');
      expect(grantBody.expiresAt).toBe(futureExpiry);

      // 2. Offboard departing staff member: revokes all roles + blocks account + audits
      const offboardRes = await adminClient.adminRequest('POST', '/api/admin/roles', {
        body: { userId: staffUserId, action: 'offboard' },
        idempotencyKey: uniqueIdempotencyKey('f23-offboard-staff')
      });
      const offboardBody = expectJsonStatus<{
        isBlocked: boolean;
        revokedRoles: string[];
        staffRoles: string[];
      }>(offboardRes, 200);
      expect(offboardBody.isBlocked).toBe(true);
      expect(offboardBody.revokedRoles).toContain('verifier');
      expect(offboardBody.staffRoles).toEqual([]);

      // 3. Last-Admin Protection: cannot revoke or offboard the sole active admin
      const rolesList = expectJsonStatus<{
        items: Array<{ userId: string; isBlocked: boolean; roles: Array<{ roleKey: string }> }>;
      }>(await adminClient.adminRequest('GET', '/api/admin/roles'), 200);
      const otherAdmins = rolesList.items.filter(
        (m) =>
          m.userId !== primaryAdminId &&
          !m.isBlocked &&
          m.roles.some((r) => r.roleKey === 'admin')
      );
      // Revoke any pre-existing test admins from earlier tests in this file so primaryAdminId is sole admin
      for (const other of otherAdmins) {
        expectJsonStatus(
          await adminClient.adminRequest('POST', '/api/admin/roles', {
            body: { userId: other.userId, roleKey: 'admin', action: 'revoke' },
            idempotencyKey: uniqueIdempotencyKey('f23-clean-admin')
          }),
          200
        );
      }

      const selfRevokeRes = await adminClient.adminRequest('POST', '/api/admin/roles', {
        body: { userId: primaryAdminId, roleKey: 'admin', action: 'revoke' },
        idempotencyKey: uniqueIdempotencyKey('f23-last-admin-revoke')
      });
      expect(selfRevokeRes.status).toBe(409);

      const selfOffboardRes = await adminClient.adminRequest('POST', '/api/admin/roles', {
        body: { userId: primaryAdminId, action: 'offboard' },
        idempotencyKey: uniqueIdempotencyKey('f23-last-admin-offboard')
      });
      expect(selfOffboardRes.status).toBe(409);

      // 4. Once a 2nd (break-glass) admin exists, revoking the 1st admin succeeds
      const backupAdminId = crypto.randomUUID();
      expectJsonStatus(
        await adminClient.adminRequest('POST', '/api/admin/roles', {
          body: { userId: backupAdminId, roleKey: 'admin', action: 'grant' },
          idempotencyKey: uniqueIdempotencyKey('f23-backup-admin')
        }),
        200
      );
      expectJsonStatus(
        await adminClient.adminRequest('POST', '/api/admin/roles', {
          body: { userId: primaryAdminId, roleKey: 'admin', action: 'revoke' },
          idempotencyKey: uniqueIdempotencyKey('f23-revoke-after-backup')
        }),
        200
      );
    });
  });

  describe('Tier 2 — Signed URL TTL & Auth Guard, Role Boundaries, Validation & Idempotency', () => {
    it('enforces signed URL TTL <= 120s and denies aal1/unauthorized callers on private KYB documents', async () => {
      const docId = '55555555-5555-4555-8555-555555555501';

      // Excessive TTL (?ttlSeconds=600) must either reject (400/422) or clamp <= 120s
      const verifierClient = createE2EClient();
      await signInAsAdmin(
        verifierClient,
        { email: 'f23-ttl-ver@afrolink.test' },
        { role: 'verifier' }
      );
      const ttlRes = await verifierClient.adminRequest(
        'GET',
        `/api/admin/verifications/documents/${docId}/signed-url?ttlSeconds=600`
      );
      if (ttlRes.status === 200) {
        const body = expectJsonStatus<{ expiresInSeconds: number }>(ttlRes, 200);
        expect(body.expiresInSeconds).toBeLessThanOrEqual(120);
      } else {
        expect([400, 422]).toContain(ttlRes.status);
      }

      // Denied to aal1 verifier, sales, moderator, editor, partner, and visitor
      const aal1Verifier = createE2EClient();
      await signInAsAdmin(
        aal1Verifier,
        { email: 'f23-ttl-aal1@afrolink.test' },
        { role: 'verifier', mfaVerified: false }
      );
      expectAdminAuthDenied(
        await aal1Verifier.adminRequest(
          'GET',
          `/api/admin/verifications/documents/${docId}/signed-url`
        ),
        ['MFA_REQUIRED', 'FORBIDDEN', 'UNAUTHORIZED']
      );

      for (const role of ['sales', 'moderator', 'editor'] as const) {
        const roleClient = createE2EClient();
        await signInAsAdmin(roleClient, { email: `f23-doc-${role}@afrolink.test` }, { role });
        expectAdminAuthDenied(
          await roleClient.adminRequest(
            'GET',
            `/api/admin/verifications/documents/${docId}/signed-url`
          ),
          ['FORBIDDEN']
        );
      }

      const partnerClient = createE2EClient();
      await signInAsPartner(partnerClient, {
        email: 'f23-doc-partner@afrolink.test',
        organizationId: PILOT_ORG_IDS.sahelPearl
      });
      expectAdminAuthDenied(
        await partnerClient.adminRequest(
          'GET',
          `/api/admin/verifications/documents/${docId}/signed-url`
        ),
        ['FORBIDDEN', 'UNAUTHORIZED']
      );

      const { client: visitorClient } = signInAsVisitor();
      expectAdminAuthDenied(
        await visitorClient.adminRequest(
          'GET',
          `/api/admin/verifications/documents/${docId}/signed-url`
        ),
        ['UNAUTHORIZED', 'FORBIDDEN']
      );
    });

    it('denies non-admin staff roles & aal1 on GET /api/admin/audit and POST /api/admin/roles, and rejects invalid roleKey', async () => {
      for (const role of ['editor', 'verifier', 'moderator', 'sales'] as const) {
        const client = createE2EClient();
        await signInAsAdmin(client, { email: `f23-nonadmin-${role}@afrolink.test` }, { role });

        expectAdminAuthDenied(await client.adminRequest('GET', '/api/admin/audit'), ['FORBIDDEN']);
        expectAdminAuthDenied(
          await client.adminRequest('POST', '/api/admin/roles', {
            body: { userId: crypto.randomUUID(), roleKey: 'admin', action: 'grant' }
          }),
          ['FORBIDDEN']
        );
      }

      const aal1Admin = createE2EClient();
      await signInAsAdmin(
        aal1Admin,
        { email: 'f23-aal1-role@afrolink.test' },
        { role: 'admin', mfaVerified: false }
      );
      expectAdminAuthDenied(
        await aal1Admin.adminRequest('POST', '/api/admin/roles', {
          body: { userId: crypto.randomUUID(), roleKey: 'editor', action: 'grant' }
        }),
        ['MFA_REQUIRED', 'FORBIDDEN', 'UNAUTHORIZED']
      );

      // Invalid roleKey (e.g. 'super_admin' not in StaffRoleKey enum)
      const adminClient = createE2EClient();
      await signInAsAdmin(adminClient, { email: 'f23-badrole@afrolink.test' }, { role: 'admin' });
      const badRoleRes = await adminClient.adminRequest('POST', '/api/admin/roles', {
        body: { userId: crypto.randomUUID(), roleKey: 'super_admin', action: 'grant' },
        idempotencyKey: uniqueIdempotencyKey('f23-bad-role')
      });
      expect([400, 422]).toContain(badRoleRes.status);
      expectApiError(badRoleRes, badRoleRes.status, ['VALIDATION_ERROR', 'VALIDATION_FAILED']);
    });

    it('rejects invalid KYB verification decision payloads (empty consultedDocumentIds, short internalNotes, invalid outcome)', async () => {
      const verifierClient = createE2EClient();
      await signInAsAdmin(
        verifierClient,
        { email: 'f23-bad-kyb@afrolink.test' },
        { role: 'verifier' }
      );
      const caseId = crypto.randomUUID();

      const emptyDocsRes = await verifierClient.adminRequest(
        'POST',
        `/api/admin/verifications/${caseId}/decide`,
        {
          body: buildVerificationDecisionPayload(caseId, []),
          idempotencyKey: uniqueIdempotencyKey('f23-kyb-empty-docs')
        }
      );
      expect([400, 422]).toContain(emptyDocsRes.status);
      expectApiError(emptyDocsRes, emptyDocsRes.status, [
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);

      const shortNotesRes = await verifierClient.adminRequest(
        'POST',
        `/api/admin/verifications/${caseId}/decide`,
        {
          body: buildVerificationDecisionPayload(caseId, [crypto.randomUUID()], {
            internalNotes: 'ok'
          }),
          idempotencyKey: uniqueIdempotencyKey('f23-kyb-short-notes')
        }
      );
      expect([400, 422]).toContain(shortNotesRes.status);
      expectApiError(shortNotesRes, shortNotesRes.status, [
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);

      const badOutcomeRes = await verifierClient.adminRequest(
        'POST',
        `/api/admin/verifications/${caseId}/decide`,
        {
          body: buildVerificationDecisionPayload(caseId, [crypto.randomUUID()], {
            decisionOutcome: 'auto_passed'
          }),
          idempotencyKey: uniqueIdempotencyKey('f23-kyb-bad-out')
        }
      );
      expect([400, 422]).toContain(badOutcomeRes.status);
      expectApiError(badOutcomeRes, badOutcomeRes.status, [
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);
    });

    it('rejects moderation of ineligible reviews and invalid moderation payloads', async () => {
      // 1. User attempting to submit a review without an eligible interaction must be rejected
      const userClient = createE2EClient();
      await signInAsUser(userClient, { email: 'f23-inelig-rev@afrolink.test' });
      const fakeInteractionId = crypto.randomUUID();

      const ineligibleReviewAttempt = await userClient.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`,
        {
          body: buildReviewPayload(PILOT_LISTINGS.sahelPearl.id, fakeInteractionId),
          idempotencyKey: uniqueIdempotencyKey('f23-inelig-rev')
        }
      );
      expect([400, 403, 404, 409, 422]).toContain(ineligibleReviewAttempt.status);

      // 2. Moderator attempting to approve unknown/ineligible review or submitting empty reason fails
      const modClient = createE2EClient();
      await signInAsAdmin(modClient, { email: 'f23-mod-neg@afrolink.test' }, { role: 'moderator' });

      const approveUnknownReview = await modClient.adminRequest(
        'POST',
        '/api/admin/moderation/decide',
        {
          body: buildModerationDecisionPayload('review', fakeInteractionId, {
            decision: 'approve_review'
          }),
          idempotencyKey: uniqueIdempotencyKey('f23-mod-unk-rev')
        }
      );
      expect([400, 404, 409, 422]).toContain(approveUnknownReview.status);

      const emptyReasonRes = await modClient.adminRequest(
        'POST',
        '/api/admin/moderation/decide',
        {
          body: buildModerationDecisionPayload('review', fakeInteractionId, { reason: '' }),
          idempotencyKey: uniqueIdempotencyKey('f23-mod-empty-r')
        }
      );
      expect([400, 422]).toContain(emptyReasonRes.status);
      expectApiError(emptyReasonRes, emptyReasonRes.status, [
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);
    });

    it('enforces Idempotency-Key presence (400) and conflict (409) across KYB, moderation, guides, and roles', async () => {
      const adminClient = createE2EClient();
      await signInAsAdmin(adminClient, { email: 'f23-idem@afrolink.test' }, { role: 'admin' });

      expectApiError(
        await adminClient.adminRequest('POST', '/api/admin/guides', {
          body: buildAdminGuidePayload(),
          omitIdempotencyKey: true
        }),
        400,
        ['MISSING_OR_INVALID_IDEMPOTENCY_KEY', 'VALIDATION_ERROR']
      );

      expectApiError(
        await adminClient.adminRequest('POST', '/api/admin/moderation/decide', {
          body: buildModerationDecisionPayload('listing', PILOT_LISTINGS.sahelPearl.id, {
            decision: 'hide_temporarily'
          }),
          omitIdempotencyKey: true
        }),
        400,
        ['MISSING_OR_INVALID_IDEMPOTENCY_KEY', 'VALIDATION_ERROR']
      );

      expectApiError(
        await adminClient.adminRequest(
          'POST',
          `/api/admin/verifications/${crypto.randomUUID()}/decide`,
          {
            body: buildVerificationDecisionPayload(crypto.randomUUID(), [crypto.randomUUID()]),
            omitIdempotencyKey: true
          }
        ),
        400,
        ['MISSING_OR_INVALID_IDEMPOTENCY_KEY', 'VALIDATION_ERROR']
      );

      // Idempotency conflict on POST /api/admin/guides
      const guideKey = uniqueIdempotencyKey('f23-guide-conflict');
      const guide1 = buildAdminGuidePayload();
      expectJsonStatus(
        await adminClient.adminRequest('POST', '/api/admin/guides', {
          body: guide1,
          idempotencyKey: guideKey
        }),
        201
      );

      const guideConflict = await adminClient.adminRequest('POST', '/api/admin/guides', {
        body: { ...guide1, cityCode: 'foshan' },
        idempotencyKey: guideKey
      });
      expectApiError(guideConflict, 409, ['IDEMPOTENCY_CONFLICT', 'CONFLICT']);
    });

    it('returns 404 NOT_FOUND for nonexistent verification caseId, document docId, moderation target, and guide slug', async () => {
      const adminClient = createE2EClient();
      await signInAsAdmin(adminClient, { email: 'f23-404@afrolink.test' }, { role: 'admin' });

      const missingDoc = await adminClient.adminRequest(
        'GET',
        `/api/admin/verifications/documents/${crypto.randomUUID()}/signed-url`
      );
      expectApiError(missingDoc, 404, ['NOT_FOUND']);

      const missingCaseId = crypto.randomUUID();
      const missingCase = await adminClient.adminRequest(
        'POST',
        `/api/admin/verifications/${missingCaseId}/decide`,
        {
          body: buildVerificationDecisionPayload(missingCaseId, [crypto.randomUUID()]),
          idempotencyKey: uniqueIdempotencyKey('f23-404-case')
        }
      );
      expectApiError(missingCase, 404, ['NOT_FOUND']);

      const missingGuide = await adminClient.adminRequest(
        'PATCH',
        `/api/admin/guides/nonexistent-guide-${crypto.randomUUID().slice(0, 8)}`,
        {
          body: { status: 'published' },
          idempotencyKey: uniqueIdempotencyKey('f23-404-guide')
        }
      );
      expectApiError(missingGuide, 404, ['NOT_FOUND']);

      const missingModerationTarget = await adminClient.adminRequest(
        'POST',
        '/api/admin/moderation/decide',
        {
          body: buildModerationDecisionPayload('report', crypto.randomUUID(), {
            decision: 'dismiss_report'
          }),
          idempotencyKey: uniqueIdempotencyKey('f23-404-mod')
        }
      );
      expectApiError(missingModerationTarget, 404, ['NOT_FOUND']);
    });
  });
});
