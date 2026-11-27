import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient } from '../helpers/driver';
import { signInAsAdmin, signInAsPartner, signInAsUser } from '../helpers/auth';
import { expectApiError, expectCursorPage, expectJsonStatus } from '../helpers/assertions';
import { uniqueIdempotencyKey } from '../helpers/fixtures';
import {
  buildInvalidationRefundPayload,
  buildWalletTopupPayload,
  createVerifiedConsentedRequest,
  expectAdminAuthDenied,
  PILOT_ORG_IDS
} from './admin-fixtures';

describe('F22: Admin Request Assignment (1-2 Partners), Invalidation Refund & Credit Top-Up E2E Suite', () => {
  describe('Tier 1 — Happy Path Matching (1-2 Partners), Objective Refund & Wallet Top-Up', () => {
    it('lists and filters qualified requests via GET /api/admin/requests', async () => {
      const userClient = createE2EClient();
      const { requestId } = await createVerifiedConsentedRequest(userClient, {
        type: 'freight',
        maxRecipients: 2
      });

      const salesClient = createE2EClient();
      await signInAsAdmin(salesClient, { email: 'f22-list@afrolink.test' }, { role: 'sales' });

      const res = await salesClient.adminRequest(
        'GET',
        '/api/admin/requests?city=guangzhou&requestType=freight'
      );
      const page = expectCursorPage<{
        id: string;
        city: string;
        requestType: string;
        status: string;
      }>(expectJsonStatus(res, 200));

      expect(page.items.some((req) => req.id === requestId)).toBe(true);
      expect(page.items.every((req) => req.city === 'guangzhou')).toBe(true);
    });

    it('assigns 1 eligible non-sponsored partner via POST /api/admin/requests/[id]/assign', async () => {
      const userClient = createE2EClient();
      const { requestId } = await createVerifiedConsentedRequest(userClient, {
        type: 'freight',
        maxRecipients: 1
      });

      const salesClient = createE2EClient();
      await signInAsAdmin(salesClient, { email: 'f22-assign1@afrolink.test' }, { role: 'sales' });

      const assignRes = await salesClient.adminRequest(
        'POST',
        `/api/admin/requests/${requestId}/assign`,
        {
          body: { organizationIds: [PILOT_ORG_IDS.sahelPearl] },
          idempotencyKey: uniqueIdempotencyKey('f22-assign-one')
        }
      );
      expect([200, 201]).toContain(assignRes.status);
      const assignBody = expectJsonStatus<{
        requestId: string;
        status: string;
        assignments: Array<{ id: string; organizationId: string; status: string }>;
      }>(assignRes, assignRes.status);

      expect(assignBody.requestId).toBe(requestId);
      expect(assignBody.status).toBe('matched');
      expect(assignBody.assignments).toHaveLength(1);
      expect(assignBody.assignments[0]?.organizationId).toBe(PILOT_ORG_IDS.sahelPearl);
      expect(assignBody.assignments[0]?.status).toBe('offered');
    });

    it('assigns 2 eligible partners (non-sponsored + sponsored) proving eligibility is independent of sponsoring', async () => {
      const userClient = createE2EClient();
      const { requestId } = await createVerifiedConsentedRequest(userClient, {
        type: 'sourcing',
        maxRecipients: 2
      });

      const salesClient = createE2EClient();
      await signInAsAdmin(salesClient, { email: 'f22-assign2@afrolink.test' }, { role: 'sales' });

      const assignRes = await salesClient.adminRequest(
        'POST',
        `/api/admin/requests/${requestId}/assign`,
        {
          body: {
            organizationIds: [PILOT_ORG_IDS.sahelPearl, PILOT_ORG_IDS.koraFoshan]
          },
          idempotencyKey: uniqueIdempotencyKey('f22-assign-two')
        }
      );
      expect([200, 201]).toContain(assignRes.status);
      const assignBody = expectJsonStatus<{
        requestId: string;
        status: string;
        assignments: Array<{ organizationId: string; status: string }>;
      }>(assignRes, assignRes.status);

      expect(assignBody.status).toBe('matched');
      expect(assignBody.assignments).toHaveLength(2);
      const assignedOrgs = assignBody.assignments.map((a) => a.organizationId);
      expect(assignedOrgs).toContain(PILOT_ORG_IDS.sahelPearl);
      expect(assignedOrgs).toContain(PILOT_ORG_IDS.koraFoshan);
    });

    it('objectively invalidates an accepted request and refunds partner credits once with audit trail', async () => {
      const userClient = createE2EClient();
      const { requestId } = await createVerifiedConsentedRequest(userClient, {
        type: 'freight',
        maxRecipients: 1
      });

      const partnerClient = createE2EClient();
      await signInAsPartner(partnerClient, {
        email: 'partner-refund@afrolink.test',
        organizationId: PILOT_ORG_IDS.sahelPearl
      });

      const creditsBefore = expectJsonStatus<{ balance: number }>(
        await partnerClient.webRequest('GET', '/api/v1/partner/credits'),
        200
      );

      const adminClient = createE2EClient();
      await signInAsAdmin(adminClient, { email: 'f22-refund@afrolink.test' }, { role: 'admin' });

      const assignRes = await adminClient.adminRequest(
        'POST',
        `/api/admin/requests/${requestId}/assign`,
        {
          body: { organizationIds: [PILOT_ORG_IDS.sahelPearl] },
          idempotencyKey: uniqueIdempotencyKey('f22-ref-assign')
        }
      );
      expect([200, 201]).toContain(assignRes.status);
      const assignBody = expectJsonStatus<{
        assignments: Array<{ id: string; creditCost: number }>;
      }>(assignRes, assignRes.status);
      const assignmentId = assignBody.assignments[0]?.id;
      expect(assignmentId).toBeDefined();

      // Partner accepts assignment -> debits credits
      expectJsonStatus(
        await partnerClient.webRequest(
          'POST',
          `/api/v1/partner/assignments/${assignmentId}/accept`,
          {
            body: {},
            idempotencyKey: uniqueIdempotencyKey('f22-ref-accept')
          }
        ),
        200
      );

      const creditsAfterAccept = expectJsonStatus<{ balance: number }>(
        await partnerClient.webRequest('GET', '/api/v1/partner/credits'),
        200
      );
      expect(creditsAfterAccept.balance).toBeLessThan(creditsBefore.balance);

      // Admin objectively invalidates and refunds
      const refundRes = await adminClient.adminRequest(
        'POST',
        `/api/admin/requests/${requestId}/invalidate-refund`,
        {
          body: buildInvalidationRefundPayload({ assignmentId }),
          idempotencyKey: uniqueIdempotencyKey('f22-ref-exec')
        }
      );
      const refundBody = expectJsonStatus<{
        requestId: string;
        status: string;
        refundedAssignments: Array<{
          assignmentId: string;
          refundedCredits: number;
          status: string;
        }>;
      }>(refundRes, 200);

      expect(refundBody.requestId).toBe(requestId);
      expect(refundBody.status).toBe('invalid');
      expect(refundBody.refundedAssignments[0]?.status).toBe('refunded');

      const creditsAfterRefund = expectJsonStatus<{ balance: number }>(
        await partnerClient.webRequest('GET', '/api/v1/partner/credits'),
        200
      );
      expect(creditsAfterRefund.balance).toBe(creditsBefore.balance);

      const auditPage = expectCursorPage<{ resourceId: string; action: string }>(
        expectJsonStatus(await adminClient.adminRequest('GET', '/api/admin/audit'), 200)
      );
      expect(auditPage.items.some((entry) => entry.resourceId === requestId)).toBe(true);
    });

    it('tops up partner organization wallet via POST /api/admin/credits/topup, updates balance, and logs audit', async () => {
      const partnerClient = createE2EClient();
      await signInAsPartner(partnerClient, {
        email: 'partner-topup@afrolink.test',
        organizationId: PILOT_ORG_IDS.pearlDelta
      });
      const before = expectJsonStatus<{ balance: number }>(
        await partnerClient.webRequest('GET', '/api/v1/partner/credits'),
        200
      );

      const adminClient = createE2EClient();
      await signInAsAdmin(adminClient, { email: 'f22-topup@afrolink.test' }, { role: 'admin' });

      const topupPayload = buildWalletTopupPayload(PILOT_ORG_IDS.pearlDelta, { delta: 25 });
      const topupRes = await adminClient.adminRequest('POST', '/api/admin/credits/topup', {
        body: topupPayload,
        idempotencyKey: uniqueIdempotencyKey('f22-topup')
      });
      const topupBody = expectJsonStatus<{
        organizationId: string;
        balance: number;
      }>(topupRes, 200);

      expect(topupBody.organizationId).toBe(PILOT_ORG_IDS.pearlDelta);
      expect(topupBody.balance).toBe(before.balance + 25);

      const after = expectJsonStatus<{ balance: number }>(
        await partnerClient.webRequest('GET', '/api/v1/partner/credits'),
        200
      );
      expect(after.balance).toBe(before.balance + 25);

      const auditPage = expectCursorPage<{ resourceId: string }>(
        expectJsonStatus(await adminClient.adminRequest('GET', '/api/admin/audit'), 200)
      );
      expect(
        auditPage.items.some((entry) => entry.resourceId === PILOT_ORG_IDS.pearlDelta)
      ).toBe(true);
    });
  });

  describe('Tier 2 — Max-2 Cap, Eligibility Gates, Idempotent Replay & RBAC Boundaries', () => {
    it('rejects assigning more than 2 partners or exceeding consented maxRecipients=1 cap', async () => {
      const userClient = createE2EClient();
      const { requestId: max2RequestId } = await createVerifiedConsentedRequest(userClient, {
        type: 'freight',
        maxRecipients: 2
      });
      const { requestId: max1RequestId } = await createVerifiedConsentedRequest(userClient, {
        type: 'sourcing',
        maxRecipients: 1
      });

      const salesClient = createE2EClient();
      await signInAsAdmin(salesClient, { email: 'f22-cap@afrolink.test' }, { role: 'sales' });

      // 3 partners exceeds hard cap of 2
      const threePartnersRes = await salesClient.adminRequest(
        'POST',
        `/api/admin/requests/${max2RequestId}/assign`,
        {
          body: {
            organizationIds: [
              PILOT_ORG_IDS.sahelPearl,
              PILOT_ORG_IDS.koraFoshan,
              PILOT_ORG_IDS.pearlDelta
            ]
          },
          idempotencyKey: uniqueIdempotencyKey('f22-cap-3')
        }
      );
      expect([400, 409, 422]).toContain(threePartnersRes.status);
      expectApiError(threePartnersRes, threePartnersRes.status, [
        'VALIDATION_ERROR',
        'VALIDATION_FAILED',
        'CONFLICT'
      ]);

      // 2 partners on a maxRecipients=1 consent exceeds user consent cap
      const exceedConsentCapRes = await salesClient.adminRequest(
        'POST',
        `/api/admin/requests/${max1RequestId}/assign`,
        {
          body: {
            organizationIds: [PILOT_ORG_IDS.sahelPearl, PILOT_ORG_IDS.koraFoshan]
          },
          idempotencyKey: uniqueIdempotencyKey('f22-cap-consent')
        }
      );
      expect([400, 409, 422]).toContain(exceedConsentCapRes.status);
      expectApiError(exceedConsentCapRes, exceedConsentCapRes.status, [
        'VALIDATION_ERROR',
        'VALIDATION_FAILED',
        'CONFLICT'
      ]);
    });

    it('rejects assigning unverified (draft) or unconsented (contact_verified) requests', async () => {
      const userClient = createE2EClient();
      const { requestId: draftId } = await createVerifiedConsentedRequest(userClient, {
        skipVerify: true,
        skipConsent: true
      });
      const { requestId: unconsentedId } = await createVerifiedConsentedRequest(userClient, {
        skipVerify: false,
        skipConsent: true
      });

      const salesClient = createE2EClient();
      await signInAsAdmin(salesClient, { email: 'f22-gate@afrolink.test' }, { role: 'sales' });

      const draftAssign = await salesClient.adminRequest(
        'POST',
        `/api/admin/requests/${draftId}/assign`,
        {
          body: { organizationIds: [PILOT_ORG_IDS.sahelPearl] },
          idempotencyKey: uniqueIdempotencyKey('f22-assign-draft')
        }
      );
      expect([400, 409, 422]).toContain(draftAssign.status);
      expectApiError(draftAssign, draftAssign.status, [
        'CONFLICT',
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);

      const unconsentedAssign = await salesClient.adminRequest(
        'POST',
        `/api/admin/requests/${unconsentedId}/assign`,
        {
          body: { organizationIds: [PILOT_ORG_IDS.sahelPearl] },
          idempotencyKey: uniqueIdempotencyKey('f22-assign-noconsent')
        }
      );
      expect([400, 409, 422]).toContain(unconsentedAssign.status);
      expectApiError(unconsentedAssign, unconsentedAssign.status, [
        'CONFLICT',
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);
    });

    it('rejects assigning ineligible (claimed-only) or unknown partner organizations', async () => {
      const userClient = createE2EClient();
      const { requestId } = await createVerifiedConsentedRequest(userClient, {
        type: 'interpretation',
        maxRecipients: 2
      });

      const salesClient = createE2EClient();
      await signInAsAdmin(salesClient, { email: 'f22-inelig@afrolink.test' }, { role: 'sales' });

      // LinguaBridge (4444...4404) only has trustStatus 'claimed', not eligible for lead matching
      const ineligibleRes = await salesClient.adminRequest(
        'POST',
        `/api/admin/requests/${requestId}/assign`,
        {
          body: { organizationIds: [PILOT_ORG_IDS.linguaBridge] },
          idempotencyKey: uniqueIdempotencyKey('f22-assign-claimed')
        }
      );
      expect([400, 409, 422]).toContain(ineligibleRes.status);
      expectApiError(ineligibleRes, ineligibleRes.status, [
        'CONFLICT',
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);

      const unknownOrgRes = await salesClient.adminRequest(
        'POST',
        `/api/admin/requests/${requestId}/assign`,
        {
          body: { organizationIds: [crypto.randomUUID()] },
          idempotencyKey: uniqueIdempotencyKey('f22-assign-unknown')
        }
      );
      expect([400, 404, 409, 422]).toContain(unknownOrgRes.status);
    });

    it('prevents double-refund on idempotent invalidate-refund replay and returns 409 IDEMPOTENCY_CONFLICT on mutated body', async () => {
      const userClient = createE2EClient();
      const { requestId } = await createVerifiedConsentedRequest(userClient, {
        type: 'freight',
        maxRecipients: 1
      });

      const partnerClient = createE2EClient();
      await signInAsPartner(partnerClient, {
        email: 'partner-idem-ref@afrolink.test',
        organizationId: PILOT_ORG_IDS.horizonSuites
      });
      const initialCredits = expectJsonStatus<{ balance: number }>(
        await partnerClient.webRequest('GET', '/api/v1/partner/credits'),
        200
      );

      const salesClient = createE2EClient();
      await signInAsAdmin(
        salesClient,
        { email: 'f22-idem-ref@afrolink.test' },
        { role: 'sales' }
      );

      const assignRes = await salesClient.adminRequest(
        'POST',
        `/api/admin/requests/${requestId}/assign`,
        {
          body: { organizationIds: [PILOT_ORG_IDS.horizonSuites] },
          idempotencyKey: uniqueIdempotencyKey('f22-idem-ref-a')
        }
      );
      expect([200, 201]).toContain(assignRes.status);
      const assignBody = expectJsonStatus<{
        assignments: Array<{ id: string }>;
      }>(assignRes, assignRes.status);
      const assignmentId = assignBody.assignments[0]?.id;
      expect(assignmentId).toBeDefined();

      expectJsonStatus(
        await partnerClient.webRequest(
          'POST',
          `/api/v1/partner/assignments/${assignmentId}/accept`,
          { body: {}, idempotencyKey: uniqueIdempotencyKey('f22-idem-ref-acc') }
        ),
        200
      );

      const refundKey = uniqueIdempotencyKey('f22-idem-ref-exec');
      const refundPayload = buildInvalidationRefundPayload({
        assignmentId,
        reason: 'unreachable_verified_contact'
      });

      expectJsonStatus(
        await salesClient.adminRequest(
          'POST',
          `/api/admin/requests/${requestId}/invalidate-refund`,
          { body: refundPayload, idempotencyKey: refundKey }
        ),
        200
      );
      const afterFirstRefund = expectJsonStatus<{ balance: number }>(
        await partnerClient.webRequest('GET', '/api/v1/partner/credits'),
        200
      );
      expect(afterFirstRefund.balance).toBe(initialCredits.balance);

      // Identical replay with SAME Idempotency-Key MUST NOT double-refund
      expectJsonStatus(
        await salesClient.adminRequest(
          'POST',
          `/api/admin/requests/${requestId}/invalidate-refund`,
          { body: refundPayload, idempotencyKey: refundKey }
        ),
        200
      );
      const afterReplayRefund = expectJsonStatus<{ balance: number }>(
        await partnerClient.webRequest('GET', '/api/v1/partner/credits'),
        200
      );
      expect(afterReplayRefund.balance).toBe(initialCredits.balance);

      // Same Idempotency-Key with DIFFERENT body -> 409 IDEMPOTENCY_CONFLICT
      const conflictRes = await salesClient.adminRequest(
        'POST',
        `/api/admin/requests/${requestId}/invalidate-refund`,
        {
          body: { ...refundPayload, reason: 'duplicate_request' },
          idempotencyKey: refundKey
        }
      );
      expectApiError(conflictRes, 409, ['IDEMPOTENCY_CONFLICT', 'CONFLICT']);

      // New Idempotency-Key after already refunded -> 409 CONFLICT (cannot refund twice)
      const secondRefundNewKey = await salesClient.adminRequest(
        'POST',
        `/api/admin/requests/${requestId}/invalidate-refund`,
        {
          body: refundPayload,
          idempotencyKey: uniqueIdempotencyKey('f22-idem-ref-2nd')
        }
      );
      expectApiError(secondRefundNewKey, 409, ['CONFLICT', 'VALIDATION_ERROR']);
    });

    it('prevents double-credit on topup replay, returns 409 IDEMPOTENCY_CONFLICT on mutated body, and rejects <= 0 topup', async () => {
      const partnerClient = createE2EClient();
      await signInAsPartner(partnerClient, {
        email: 'partner-idem-topup@afrolink.test',
        organizationId: PILOT_ORG_IDS.koraFoshan
      });
      const before = expectJsonStatus<{ balance: number }>(
        await partnerClient.webRequest('GET', '/api/v1/partner/credits'),
        200
      );

      const salesClient = createE2EClient();
      await signInAsAdmin(
        salesClient,
        { email: 'f22-idem-topup@afrolink.test' },
        { role: 'sales' }
      );

      const topupKey = uniqueIdempotencyKey('f22-topup-idem');
      const payload = buildWalletTopupPayload(PILOT_ORG_IDS.koraFoshan, { delta: 15 });

      const first = expectJsonStatus<{ balance: number }>(
        await salesClient.adminRequest('POST', '/api/admin/credits/topup', {
          body: payload,
          idempotencyKey: topupKey
        }),
        200
      );
      expect(first.balance).toBe(before.balance + 15);

      // Identical replay MUST NOT double-credit
      const replay = expectJsonStatus<{ balance: number }>(
        await salesClient.adminRequest('POST', '/api/admin/credits/topup', {
          body: payload,
          idempotencyKey: topupKey
        }),
        200
      );
      expect(replay.balance).toBe(before.balance + 15);

      const afterReplay = expectJsonStatus<{ balance: number }>(
        await partnerClient.webRequest('GET', '/api/v1/partner/credits'),
        200
      );
      expect(afterReplay.balance).toBe(before.balance + 15);

      // Same key + different delta -> 409 IDEMPOTENCY_CONFLICT
      const conflict = await salesClient.adminRequest('POST', '/api/admin/credits/topup', {
        body: { ...payload, delta: 99 },
        idempotencyKey: topupKey
      });
      expectApiError(conflict, 409, ['IDEMPOTENCY_CONFLICT', 'CONFLICT']);

      // Zero or negative top-up amount rejected
      for (const badDelta of [0, -10]) {
        const badDeltaRes = await salesClient.adminRequest('POST', '/api/admin/credits/topup', {
          body: buildWalletTopupPayload(PILOT_ORG_IDS.koraFoshan, { delta: badDelta }),
          idempotencyKey: uniqueIdempotencyKey('f22-bad-delta')
        });
        expect([400, 422]).toContain(badDeltaRes.status);
        expectApiError(badDeltaRes, badDeltaRes.status, [
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);
      }
    });

    it('denies unauthorized roles and missing Idempotency-Key across assign, invalidate-refund, and credits/topup', async () => {
      const dummyReqId = crypto.randomUUID();

      for (const role of ['editor', 'verifier', 'moderator'] as const) {
        const client = createE2EClient();
        await signInAsAdmin(client, { email: `f22-${role}@afrolink.test` }, { role });

        expectAdminAuthDenied(
          await client.adminRequest('POST', `/api/admin/requests/${dummyReqId}/assign`, {
            body: { organizationIds: [PILOT_ORG_IDS.sahelPearl] }
          }),
          ['FORBIDDEN']
        );
        expectAdminAuthDenied(
          await client.adminRequest(
            'POST',
            `/api/admin/requests/${dummyReqId}/invalidate-refund`,
            { body: buildInvalidationRefundPayload() }
          ),
          ['FORBIDDEN']
        );
        expectAdminAuthDenied(
          await client.adminRequest('POST', '/api/admin/credits/topup', {
            body: buildWalletTopupPayload(PILOT_ORG_IDS.sahelPearl)
          }),
          ['FORBIDDEN']
        );
      }

      const aal1Sales = createE2EClient();
      await signInAsAdmin(
        aal1Sales,
        { email: 'f22-aal1-sales@afrolink.test' },
        { role: 'sales', mfaVerified: false }
      );
      expectAdminAuthDenied(
        await aal1Sales.adminRequest('POST', '/api/admin/credits/topup', {
          body: buildWalletTopupPayload(PILOT_ORG_IDS.sahelPearl)
        }),
        ['MFA_REQUIRED', 'FORBIDDEN', 'UNAUTHORIZED']
      );

      const userClient = createE2EClient();
      await signInAsUser(userClient, { email: 'f22-user@afrolink.test' });
      expectAdminAuthDenied(
        await userClient.adminRequest('POST', '/api/admin/credits/topup', {
          body: buildWalletTopupPayload(PILOT_ORG_IDS.sahelPearl)
        }),
        ['FORBIDDEN', 'UNAUTHORIZED']
      );

      const salesClient = createE2EClient();
      await signInAsAdmin(salesClient, { email: 'f22-nokey@afrolink.test' }, { role: 'sales' });
      expectApiError(
        await salesClient.adminRequest('POST', '/api/admin/credits/topup', {
          body: buildWalletTopupPayload(PILOT_ORG_IDS.sahelPearl),
          omitIdempotencyKey: true
        }),
        400,
        ['MISSING_OR_INVALID_IDEMPOTENCY_KEY', 'VALIDATION_ERROR']
      );
    });
  });
});
