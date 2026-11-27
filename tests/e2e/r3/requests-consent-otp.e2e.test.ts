import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient, type E2EClient } from '../helpers/driver';
import { signInAsAdmin, signInAsUser } from '../helpers/auth';
import { expectApiError, expectJsonStatus } from '../helpers/assertions';
import {
  buildConsentPayload,
  buildQualifiedRequestPayload,
  uniqueIdempotencyKey
} from '../helpers/fixtures';

const PILOT_ORG_IDS = {
  sahelPearl: '44444444-4444-4444-8444-444444444401',
  koraFoshan: '44444444-4444-4444-8444-444444444403',
  horizonSuites: '44444444-4444-4444-8444-444444444405',
  pearlDelta: '44444444-4444-4444-8444-444444444406'
} as const;

const SHA256_HEX_REGEX = /^[a-f0-9]{64}$/;

interface RequestSnapshot {
  id: string;
  referenceCode: string;
  status: string;
  contactVerifiedAt?: string | null;
  consent?: {
    maxRecipients?: number;
    policyVersion?: string;
    consentTextHash?: string;
    grantedAt?: string;
  };
  maxRecipients?: number;
  policyVersion?: string;
  consentTextHash?: string;
  grantedAt?: string;
}

function unwrapRequest(body: unknown): RequestSnapshot {
  if (body && typeof body === 'object') {
    const rec = body as Record<string, unknown>;
    const inner = (rec.item ?? rec.request ?? rec) as Record<string, unknown>;
    return inner as unknown as RequestSnapshot;
  }
  throw new Error(`Unexpected request snapshot payload: ${JSON.stringify(body)}`);
}

async function createDraftRequest(client: E2EClient): Promise<RequestSnapshot> {
  const res = await client.webRequest('POST', '/api/v1/requests', {
    body: buildQualifiedRequestPayload('freight')
  });
  return expectJsonStatus<RequestSnapshot>(res, 201);
}

async function verifyRequestContact(
  client: E2EClient,
  requestId: string,
  contactValue = '+221771234567'
): Promise<RequestSnapshot> {
  const sendRes = await client.webRequest(
    'POST',
    `/api/v1/requests/${requestId}/verify-contact`,
    {
      body: {
        action: 'send',
        channel: 'whatsapp',
        contactValue
      }
    }
  );
  expect([200, 201, 202]).toContain(sendRes.status);
  const sendBody = expectJsonStatus<Record<string, unknown>>(sendRes, sendRes.status);
  if (sendBody.status === 'contact_verified') {
    return unwrapRequest(sendBody);
  }

  const challengeId =
    typeof sendBody.challengeId === 'string' ? sendBody.challengeId : undefined;
  const code =
    typeof sendBody.devCode === 'string'
      ? sendBody.devCode
      : typeof sendBody.otpCode === 'string'
        ? sendBody.otpCode
        : '000000';

  const confirmRes = await client.webRequest(
    'POST',
    `/api/v1/requests/${requestId}/verify-contact`,
    {
      body: {
        action: 'confirm',
        channel: 'whatsapp',
        contactValue,
        code,
        ...(challengeId ? { challengeId } : {})
      }
    }
  );
  return unwrapRequest(expectJsonStatus<unknown>(confirmRes, 200));
}

describe('F17b: Contact OTP Verification, Versioned Consent & Max-2 Partner Cap', () => {
  describe('Tier 1 — Category-Partition Happy Paths', () => {
    it('verifies requester contact via OTP and transitions draft -> contact_verified', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `otp-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = await createDraftRequest(buyer);
      expect(draft.status).toBe('draft');

      const verified = await verifyRequestContact(buyer, draft.id, '+221771234567');
      expect(verified.status).toBe('contact_verified');
      expect(verified.contactVerifiedAt).toBeTruthy();

      const detailRes = await buyer.webRequest('GET', `/api/v1/requests/${draft.id}`);
      const detail = unwrapRequest(expectJsonStatus<unknown>(detailRes, 200));
      expect(detail.status).toBe('contact_verified');
      expect(detail.contactVerifiedAt).toBeTruthy();
    });

    it('records versioned consent with SHA-256 consentTextHash and maxRecipients: 2', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `consent-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = await createDraftRequest(buyer);
      await verifyRequestContact(buyer, draft.id);

      const consentRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/consent`,
        {
          body: buildConsentPayload(draft.id, {
            maxRecipients: 2,
            policyVersion: '2026-11-v1',
            explicitConsentAccepted: true
          })
        }
      );
      expect([200, 201]).toContain(consentRes.status);
      const body = unwrapRequest(expectJsonStatus<unknown>(consentRes, consentRes.status));

      expect(body.status).toBe('consented');
      const policyVersion = body.consent?.policyVersion ?? body.policyVersion;
      const maxRecipients = body.consent?.maxRecipients ?? body.maxRecipients;
      const consentTextHash = body.consent?.consentTextHash ?? body.consentTextHash;

      expect(policyVersion).toBe('2026-11-v1');
      expect(maxRecipients).toBe(2);
      expect(consentTextHash).toMatch(SHA256_HEX_REGEX);
    });

    it('respects stricter user consent (maxRecipients: 1) when admin (aal2) assigns 1 eligible partner', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `cap1-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = await createDraftRequest(buyer);
      await verifyRequestContact(buyer, draft.id);

      const consentRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/consent`,
        {
          body: buildConsentPayload(draft.id, { maxRecipients: 1 })
        }
      );
      expect([200, 201]).toContain(consentRes.status);

      const qualifyRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/transition`,
        { body: { toStatus: 'qualified' } }
      );
      expect(qualifyRes.status).toBe(200);

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `admin-cap1-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );

      const assignRes = await admin.adminRequest(
        'POST',
        `/api/admin/requests/${draft.id}/assign`,
        {
          body: { organizationIds: [PILOT_ORG_IDS.sahelPearl] }
        }
      );
      expect([200, 201]).toContain(assignRes.status);
      const assignBody = expectJsonStatus<Record<string, unknown>>(
        assignRes,
        assignRes.status
      );
      const assignments = Array.isArray(assignBody.assignments)
        ? assignBody.assignments
        : [];
      expect(assignments).toHaveLength(1);

      const detail = unwrapRequest(
        expectJsonStatus<unknown>(
          await buyer.webRequest('GET', `/api/v1/requests/${draft.id}`),
          200
        )
      );
      expect(detail.status).toBe('matched');
    });

    it('allows admin (aal2) to assign up to 2 eligible vetted partners (4401, 4403) -> matched', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `cap2-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = await createDraftRequest(buyer);
      await verifyRequestContact(buyer, draft.id);

      const consentRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/consent`,
        {
          body: buildConsentPayload(draft.id, { maxRecipients: 2 })
        }
      );
      expect([200, 201]).toContain(consentRes.status);

      const qualifyRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/transition`,
        { body: { toStatus: 'qualified' } }
      );
      expect(qualifyRes.status).toBe(200);

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `admin-cap2-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );

      const assignRes = await admin.adminRequest(
        'POST',
        `/api/admin/requests/${draft.id}/assign`,
        {
          body: {
            organizationIds: [PILOT_ORG_IDS.sahelPearl, PILOT_ORG_IDS.koraFoshan]
          }
        }
      );
      expect([200, 201]).toContain(assignRes.status);
      const assignBody = expectJsonStatus<Record<string, unknown>>(
        assignRes,
        assignRes.status
      );
      const assignments = Array.isArray(assignBody.assignments)
        ? (assignBody.assignments as Array<Record<string, unknown>>)
        : [];
      expect(assignments).toHaveLength(2);
      for (const assignment of assignments) {
        expect(assignment.status).toBe('offered');
      }

      const detail = unwrapRequest(
        expectJsonStatus<unknown>(
          await buyer.webRequest('GET', `/api/v1/requests/${draft.id}`),
          200
        )
      );
      expect(detail.status).toBe('matched');
    });

    it('replays /verify-contact and /consent idempotently with identical Idempotency-Key', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `idem-otp-consent-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = await createDraftRequest(buyer);

      const sendRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/verify-contact`,
        {
          body: {
            action: 'send',
            channel: 'whatsapp',
            contactValue: '+221771234567'
          }
        }
      );
      expect([200, 201, 202]).toContain(sendRes.status);
      const sendBody = expectJsonStatus<Record<string, unknown>>(sendRes, sendRes.status);

      const otpKey = uniqueIdempotencyKey('f17b-otp-replay');
      const confirmPayload = {
        action: 'confirm',
        channel: 'whatsapp',
        contactValue: '+221771234567',
        code: typeof sendBody.devCode === 'string' ? sendBody.devCode : '000000',
        ...(typeof sendBody.challengeId === 'string'
          ? { challengeId: sendBody.challengeId }
          : {})
      };

      const otpFirst = unwrapRequest(
        expectJsonStatus<unknown>(
          await buyer.webRequest(
            'POST',
            `/api/v1/requests/${draft.id}/verify-contact`,
            { idempotencyKey: otpKey, body: confirmPayload }
          ),
          200
        )
      );
      const otpReplay = unwrapRequest(
        expectJsonStatus<unknown>(
          await buyer.webRequest(
            'POST',
            `/api/v1/requests/${draft.id}/verify-contact`,
            { idempotencyKey: otpKey, body: confirmPayload }
          ),
          200
        )
      );
      expect(otpFirst.status).toBe('contact_verified');
      expect(otpReplay.status).toBe('contact_verified');

      const consentKey = uniqueIdempotencyKey('f17b-consent-replay');
      const consentPayload = buildConsentPayload(draft.id, { maxRecipients: 2 });

      const consentFirstRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/consent`,
        { idempotencyKey: consentKey, body: consentPayload }
      );
      expect([200, 201]).toContain(consentFirstRes.status);
      const consentFirst = unwrapRequest(
        expectJsonStatus<unknown>(consentFirstRes, consentFirstRes.status)
      );

      const consentReplayRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/consent`,
        { idempotencyKey: consentKey, body: consentPayload }
      );
      expect([200, 201]).toContain(consentReplayRes.status);
      const consentReplay = unwrapRequest(
        expectJsonStatus<unknown>(consentReplayRes, consentReplayRes.status)
      );

      expect(consentReplay.status).toBe('consented');
      const firstHash = consentFirst.consent?.consentTextHash ?? consentFirst.consentTextHash;
      const replayHash =
        consentReplay.consent?.consentTextHash ?? consentReplay.consentTextHash;
      expect(replayHash).toBe(firstHash);
    });
  });

  describe('Tier 2 — Boundary Value Analysis & Negative Testing', () => {
    it('rejects wrong OTP code on /verify-contact and leaves request in draft', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `wrong-otp-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = await createDraftRequest(buyer);
      const sendRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/verify-contact`,
        {
          body: {
            action: 'send',
            channel: 'whatsapp',
            contactValue: '+221771234567'
          }
        }
      );
      expect([200, 201, 202]).toContain(sendRes.status);
      const sendBody = expectJsonStatus<Record<string, unknown>>(sendRes, sendRes.status);

      const badConfirmRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/verify-contact`,
        {
          body: {
            action: 'confirm',
            channel: 'whatsapp',
            contactValue: '+221771234567',
            code: '999999',
            ...(typeof sendBody.challengeId === 'string'
              ? { challengeId: sendBody.challengeId }
              : {})
          }
        }
      );
      expect([400, 422]).toContain(badConfirmRes.status);
      expectApiError(badConfirmRes, badConfirmRes.status, [
        'INVALID_OTP',
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);

      const detail = unwrapRequest(
        expectJsonStatus<unknown>(
          await buyer.webRequest('GET', `/api/v1/requests/${draft.id}`),
          200
        )
      );
      expect(detail.status).toBe('draft');
      expect(detail.contactVerifiedAt ?? null).toBeNull();
    });

    it('rejects expired or invalid OTP challenge on /verify-contact', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `expired-otp-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = await createDraftRequest(buyer);
      const staleConfirmRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/verify-contact`,
        {
          body: {
            action: 'confirm',
            channel: 'whatsapp',
            contactValue: '+221771234567',
            code: '000000',
            challengeId: '00000000-0000-4000-8000-000000000099'
          }
        }
      );
      expect([400, 404, 410, 422]).toContain(staleConfirmRes.status);
      expectApiError(staleConfirmRes, staleConfirmRes.status, [
        'OTP_EXPIRED',
        'INVALID_OTP',
        'NOT_FOUND',
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);

      const detail = unwrapRequest(
        expectJsonStatus<unknown>(
          await buyer.webRequest('GET', `/api/v1/requests/${draft.id}`),
          200
        )
      );
      expect(detail.status).toBe('draft');
    });

    it('rejects consent refusal (explicitConsentAccepted: false) and out-of-range maxRecipients (0, 3)', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `bad-consent-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = await createDraftRequest(buyer);
      await verifyRequestContact(buyer, draft.id);

      const refusedRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/consent`,
        {
          body: {
            ...buildConsentPayload(draft.id),
            explicitConsentAccepted: false
          }
        }
      );
      expect([400, 422]).toContain(refusedRes.status);
      expectApiError(refusedRes, refusedRes.status, [
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);

      for (const badCap of [0, 3]) {
        const capRes = await buyer.webRequest(
          'POST',
          `/api/v1/requests/${draft.id}/consent`,
          {
            body: {
              ...buildConsentPayload(draft.id),
              maxRecipients: badCap
            }
          }
        );
        expect([400, 422]).toContain(capRes.status);
        expectApiError(capRes, capRes.status, [
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);
      }

      const detail = unwrapRequest(
        expectJsonStatus<unknown>(
          await buyer.webRequest('GET', `/api/v1/requests/${draft.id}`),
          200
        )
      );
      expect(detail.status).toBe('contact_verified');
    });

    it('rejects consent submission before contact verification', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `consent-no-otp-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = await createDraftRequest(buyer);
      const res = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/consent`,
        {
          body: buildConsentPayload(draft.id, { maxRecipients: 2 })
        }
      );
      expect([400, 409, 422]).toContain(res.status);
      expectApiError(res, res.status, [
        'CONFLICT',
        'INVALID_TRANSITION',
        'VALIDATION_ERROR'
      ]);
    });

    it('cannot distribute or assign request before verified contact or without consent', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `assign-gate-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `admin-gate-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );

      // (a) Unverified draft cannot be assigned
      const unverifiedDraft = await createDraftRequest(buyer);
      const assignDraftRes = await admin.adminRequest(
        'POST',
        `/api/admin/requests/${unverifiedDraft.id}/assign`,
        { body: { organizationIds: [PILOT_ORG_IDS.sahelPearl] } }
      );
      expect([400, 409, 422]).toContain(assignDraftRes.status);
      expectApiError(assignDraftRes, assignDraftRes.status, [
        'CONFLICT',
        'VALIDATION_ERROR',
        'INVALID_TRANSITION'
      ]);

      // (b) Contact-verified without consent cannot be assigned
      const verifiedOnlyDraft = await createDraftRequest(buyer);
      await verifyRequestContact(buyer, verifiedOnlyDraft.id);
      const assignNoConsentRes = await admin.adminRequest(
        'POST',
        `/api/admin/requests/${verifiedOnlyDraft.id}/assign`,
        { body: { organizationIds: [PILOT_ORG_IDS.sahelPearl] } }
      );
      expect([400, 409, 422]).toContain(assignNoConsentRes.status);
      expectApiError(assignNoConsentRes, assignNoConsentRes.status, [
        'CONFLICT',
        'VALIDATION_ERROR',
        'INVALID_TRANSITION'
      ]);
    });

    it('cannot exceed maxPartners <= 2 (rejects 3 partners on cap 2 and 2 partners on cap 1)', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `maxcap-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `admin-maxcap-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );

      // (a) 3 partners rejected when maxRecipients is 2
      const reqCap2 = await createDraftRequest(buyer);
      await verifyRequestContact(buyer, reqCap2.id);
      expect([200, 201]).toContain(
        (
          await buyer.webRequest('POST', `/api/v1/requests/${reqCap2.id}/consent`, {
            body: buildConsentPayload(reqCap2.id, { maxRecipients: 2 })
          })
        ).status
      );
      expect(
        (
          await buyer.webRequest('POST', `/api/v1/requests/${reqCap2.id}/transition`, {
            body: { toStatus: 'qualified' }
          })
        ).status
      ).toBe(200);

      const assign3Res = await admin.adminRequest(
        'POST',
        `/api/admin/requests/${reqCap2.id}/assign`,
        {
          body: {
            organizationIds: [
              PILOT_ORG_IDS.sahelPearl,
              PILOT_ORG_IDS.koraFoshan,
              PILOT_ORG_IDS.pearlDelta
            ]
          }
        }
      );
      expect([400, 409, 422]).toContain(assign3Res.status);
      expectApiError(assign3Res, assign3Res.status, [
        'CONFLICT',
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);

      // (b) 2 partners rejected when user consented to maxRecipients: 1
      const reqCap1 = await createDraftRequest(buyer);
      await verifyRequestContact(buyer, reqCap1.id);
      expect([200, 201]).toContain(
        (
          await buyer.webRequest('POST', `/api/v1/requests/${reqCap1.id}/consent`, {
            body: buildConsentPayload(reqCap1.id, { maxRecipients: 1 })
          })
        ).status
      );
      expect(
        (
          await buyer.webRequest('POST', `/api/v1/requests/${reqCap1.id}/transition`, {
            body: { toStatus: 'qualified' }
          })
        ).status
      ).toBe(200);

      const assign2OnCap1Res = await admin.adminRequest(
        'POST',
        `/api/admin/requests/${reqCap1.id}/assign`,
        {
          body: {
            organizationIds: [PILOT_ORG_IDS.sahelPearl, PILOT_ORG_IDS.koraFoshan]
          }
        }
      );
      expect([400, 409, 422]).toContain(assign2OnCap1Res.status);
      expectApiError(assign2OnCap1Res, assign2OnCap1Res.status, [
        'CONFLICT',
        'VALIDATION_ERROR',
        'VALIDATION_FAILED'
      ]);
    });
  });
});
