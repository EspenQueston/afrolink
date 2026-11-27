import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { extractTrackingReference } from '@afrolink/utils';
import { createE2EClient, type E2EClient } from '../helpers/driver';
import { signInAsAdmin, signInAsPartner, signInAsUser } from '../helpers/auth';
import {
  expectApiError,
  expectJsonStatus,
  expectMaskedContact,
  expectTrackingRef
} from '../helpers/assertions';
import { assertNoLeakedPii } from '../helpers/html';
import {
  buildConsentPayload,
  buildQualifiedRequestPayload
} from '../helpers/fixtures';

const PILOT_ORG_IDS = {
  sahelPearl: '44444444-4444-4444-8444-444444444401',
  koraFoshan: '44444444-4444-4444-8444-444444444403',
  horizonSuites: '44444444-4444-4444-8444-444444444405',
  pearlDelta: '44444444-4444-4444-8444-444444444406'
} as const;

interface RequestRecord {
  id: string;
  referenceCode: string;
  status: string;
  events?: Array<{
    fromStatus: string | null;
    toStatus: string;
    actorId?: string | null;
    createdAt: string;
  }>;
  feedback?: Array<{
    authorSide: 'requester' | 'partner';
    outcomeRating: number;
  }>;
  requesterContact?: string | null;
  verifiedContactValue?: string | null;
  trackedMessage?: string | null;
  channels?: Record<string, unknown>;
}

interface AssignmentRecord {
  id: string;
  requestId: string;
  organizationId: string;
  status: string;
  referenceCode?: string;
  maskedContact?: string | null;
  requesterContact?: string | null;
  verifiedContactValue?: string | null;
  trackedMessage?: string | null;
  whatsappUrl?: string | null;
  wechatMessage?: unknown;
  mailtoUrl?: string | null;
}

function unwrapRequest(body: unknown): RequestRecord {
  if (body && typeof body === 'object') {
    const rec = body as Record<string, unknown>;
    return (rec.item ?? rec.request ?? rec) as unknown as RequestRecord;
  }
  throw new Error(`Unexpected request detail payload: ${JSON.stringify(body)}`);
}

function extractAssignments(body: unknown): AssignmentRecord[] {
  if (Array.isArray(body)) {
    return body as AssignmentRecord[];
  }
  if (body && typeof body === 'object') {
    const rec = body as Record<string, unknown>;
    if (Array.isArray(rec.items)) return rec.items as AssignmentRecord[];
    if (Array.isArray(rec.assignments)) return rec.assignments as AssignmentRecord[];
  }
  throw new Error(`Unexpected assignments list payload: ${JSON.stringify(body)}`);
}

async function prepareQualifiedRequest(
  buyer: E2EClient,
  contactPhone = '+221771234567'
): Promise<RequestRecord> {
  const draft = expectJsonStatus<RequestRecord>(
    await buyer.webRequest('POST', '/api/v1/requests', {
      body: buildQualifiedRequestPayload('accommodation')
    }),
    201
  );

  const sendRes = await buyer.webRequest(
    'POST',
    `/api/v1/requests/${draft.id}/verify-contact`,
    {
      body: {
        action: 'send',
        channel: 'whatsapp',
        contactValue: contactPhone
      }
    }
  );
  expect([200, 201, 202]).toContain(sendRes.status);
  const sendBody = expectJsonStatus<Record<string, unknown>>(sendRes, sendRes.status);
  if (sendBody.status !== 'contact_verified') {
    const confirmRes = await buyer.webRequest(
      'POST',
      `/api/v1/requests/${draft.id}/verify-contact`,
      {
        body: {
          action: 'confirm',
          channel: 'whatsapp',
          contactValue: contactPhone,
          code: typeof sendBody.devCode === 'string' ? sendBody.devCode : '000000',
          ...(typeof sendBody.challengeId === 'string'
            ? { challengeId: sendBody.challengeId }
            : {})
        }
      }
    );
    expect(confirmRes.status).toBe(200);
  }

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

  return unwrapRequest(expectJsonStatus<unknown>(qualifyRes, 200));
}

async function assignPartners(
  admin: E2EClient,
  requestId: string,
  organizationIds: readonly string[]
): Promise<AssignmentRecord[]> {
  const assignRes = await admin.adminRequest(
    'POST',
    `/api/admin/requests/${requestId}/assign`,
    { body: { organizationIds } }
  );
  expect([200, 201]).toContain(assignRes.status);
  return extractAssignments(expectJsonStatus<unknown>(assignRes, assignRes.status));
}

describe('F17c: 10-State Lifecycle, Pre-Accept Masking, Tracked Ref & Stage 10 Feedback', () => {
  describe('Tier 1 — Category-Partition Happy Paths', () => {
    it('progresses through full 10-state happy path (draft -> ... -> won) and Stage 10 requester/partner feedback', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `lifecycle-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const qualified = await prepareQualifiedRequest(buyer);
      expect(qualified.status).toBe('qualified');

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `lifecycle-admin-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );

      const assignments = await assignPartners(admin, qualified.id, [
        PILOT_ORG_IDS.sahelPearl
      ]);
      const assignment = assignments[0];
      expect(assignment).toBeDefined();

      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `lifecycle-partner-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });

      const acceptRes = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${assignment!.id}/accept`
      );
      expect(acceptRes.status).toBe(200);

      for (const nextStatus of ['contacted', 'quoted', 'won'] as const) {
        const transRes = await partner.webRequest(
          'POST',
          `/api/v1/requests/${qualified.id}/transition`,
          {
            body: {
              toStatus: nextStatus,
              note: `Transition lifecycle stage to ${nextStatus}`
            }
          }
        );
        const updated = unwrapRequest(expectJsonStatus<unknown>(transRes, 200));
        expect(updated.status).toBe(nextStatus);
      }

      // Stage 10: Requester and Partner feedback
      const reqFbRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${qualified.id}/feedback`,
        {
          body: {
            outcomeRating: 5,
            wouldRecommend: true,
            feedbackTags: ['responsive', 'transparent'],
            comment: 'Processus fluide et devis conforme à Guangzhou.'
          }
        }
      );
      expect([200, 201]).toContain(reqFbRes.status);

      const partnerFbRes = await partner.webRequest(
        'POST',
        `/api/v1/requests/${qualified.id}/feedback`,
        {
          body: {
            assignmentId: assignment!.id,
            outcomeRating: 5,
            wouldRecommend: true,
            feedbackTags: ['clear_brief'],
            comment: 'Client sérieux et dossier complet dès la mise en relation.'
          }
        }
      );
      expect([200, 201]).toContain(partnerFbRes.status);

      const finalDetail = unwrapRequest(
        expectJsonStatus<unknown>(
          await buyer.webRequest('GET', `/api/v1/requests/${qualified.id}`),
          200
        )
      );
      expect(finalDetail.status).toBe('won');
      expect(finalDetail.events?.map((e) => e.toStatus)).toEqual(
        expect.arrayContaining([
          'contact_verified',
          'consented',
          'qualified',
          'matched',
          'accepted',
          'contacted',
          'quoted',
          'won'
        ])
      );
      if (finalDetail.feedback) {
        expect(finalDetail.feedback.map((f) => f.authorSide)).toEqual(
          expect.arrayContaining(['requester', 'partner'])
        );
      }
    });

    it('supports alternative lifecycle paths (matched -> expired -> matched, quoted -> lost, draft -> cancelled)', async () => {
      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `alt-admin-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );

      // (a) matched -> expired -> matched
      const buyerA = createE2EClient();
      await signInAsUser(buyerA, {
        userId: crypto.randomUUID(),
        email: `alt-a-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const reqA = await prepareQualifiedRequest(buyerA);
      await assignPartners(admin, reqA.id, [PILOT_ORG_IDS.sahelPearl]);

      const expireRes = await admin.webRequest(
        'POST',
        `/api/v1/requests/${reqA.id}/transition`,
        { body: { toStatus: 'expired', note: 'Offer window elapsed' } }
      );
      expect(unwrapRequest(expectJsonStatus<unknown>(expireRes, 200)).status).toBe(
        'expired'
      );

      await assignPartners(admin, reqA.id, [PILOT_ORG_IDS.koraFoshan]);
      const detailA = unwrapRequest(
        expectJsonStatus<unknown>(
          await buyerA.webRequest('GET', `/api/v1/requests/${reqA.id}`),
          200
        )
      );
      expect(detailA.status).toBe('matched');

      // (b) quoted -> lost
      const buyerB = createE2EClient();
      await signInAsUser(buyerB, {
        userId: crypto.randomUUID(),
        email: `alt-b-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const reqB = await prepareQualifiedRequest(buyerB);
      const [assignB] = await assignPartners(admin, reqB.id, [PILOT_ORG_IDS.pearlDelta]);
      const partnerB = createE2EClient();
      await signInAsPartner(partnerB, {
        userId: crypto.randomUUID(),
        email: `alt-pb-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.pearlDelta,
        role: 'owner'
      });
      expect(
        (
          await partnerB.webRequest(
            'POST',
            `/api/v1/partner/assignments/${assignB!.id}/accept`
          )
        ).status
      ).toBe(200);
      expect(
        (
          await partnerB.webRequest('POST', `/api/v1/requests/${reqB.id}/transition`, {
            body: { toStatus: 'contacted' }
          })
        ).status
      ).toBe(200);
      expect(
        (
          await partnerB.webRequest('POST', `/api/v1/requests/${reqB.id}/transition`, {
            body: { toStatus: 'quoted' }
          })
        ).status
      ).toBe(200);
      const lostRes = await partnerB.webRequest(
        'POST',
        `/api/v1/requests/${reqB.id}/transition`,
        { body: { toStatus: 'lost' } }
      );
      expect(unwrapRequest(expectJsonStatus<unknown>(lostRes, 200)).status).toBe('lost');

      // (c) draft -> cancelled
      const buyerC = createE2EClient();
      await signInAsUser(buyerC, {
        userId: crypto.randomUUID(),
        email: `alt-c-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const reqC = expectJsonStatus<RequestRecord>(
        await buyerC.webRequest('POST', '/api/v1/requests', {
          body: buildQualifiedRequestPayload('office')
        }),
        201
      );
      const cancelRes = await buyerC.webRequest(
        'POST',
        `/api/v1/requests/${reqC.id}/transition`,
        { body: { toStatus: 'cancelled' } }
      );
      expect(unwrapRequest(expectJsonStatus<unknown>(cancelRes, 200)).status).toBe(
        'cancelled'
      );
    });

    it('strictly masks requester contact PII pre-accept and reveals raw contact post-accept', async () => {
      const secretPhone = '+221779876543';
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `mask-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const req = await prepareQualifiedRequest(buyer, secretPhone);

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `mask-admin-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );
      const [assignment] = await assignPartners(admin, req.id, [
        PILOT_ORG_IDS.sahelPearl
      ]);

      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `mask-partner-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });

      // Pre-accept: contact must be masked and raw contact must not appear anywhere
      const preRes = await partner.webRequest('GET', '/api/v1/partner/assignments');
      const preAssignments = extractAssignments(expectJsonStatus<unknown>(preRes, 200));
      const preItem = preAssignments.find((a) => a.id === assignment!.id);
      expect(preItem).toBeDefined();
      const preContact =
        preItem!.maskedContact ??
        preItem!.requesterContact ??
        preItem!.verifiedContactValue;
      expectMaskedContact(preContact, secretPhone);
      assertNoLeakedPii(preRes.rawBody, [secretPhone]);

      // Accept assignment
      const acceptRes = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${assignment!.id}/accept`
      );
      expect(acceptRes.status).toBe(200);

      // Post-accept: raw contact is revealed to accepted partner
      const postRes = await partner.webRequest('GET', '/api/v1/partner/assignments');
      const postAssignments = extractAssignments(expectJsonStatus<unknown>(postRes, 200));
      const postItem = postAssignments.find((a) => a.id === assignment!.id);
      expect(postItem).toBeDefined();
      const postContact =
        postItem!.requesterContact ?? postItem!.verifiedContactValue;
      expect(postContact).toBe(secretPhone);

      const postDetail = unwrapRequest(
        expectJsonStatus<unknown>(
          await partner.webRequest('GET', `/api/v1/requests/${req.id}`),
          200
        )
      );
      const revealedInDetail =
        postDetail.requesterContact ?? postDetail.verifiedContactValue;
      expect(revealedInDetail).toBe(secretPhone);
    });

    it('prefills [Ref: AFL-YYYY-XXXXXX] in tracked partner message and communication channels', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `ref-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const req = await prepareQualifiedRequest(buyer, '+221775551122');
      expectTrackingRef(req.referenceCode);

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `ref-admin-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );
      const [assignment] = await assignPartners(admin, req.id, [
        PILOT_ORG_IDS.pearlDelta
      ]);

      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `ref-partner-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.pearlDelta,
        role: 'owner'
      });

      const acceptRes = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${assignment!.id}/accept`
      );
      const acceptBody = expectJsonStatus<Record<string, unknown>>(acceptRes, 200);

      const listRes = await partner.webRequest('GET', '/api/v1/partner/assignments');
      const items = extractAssignments(expectJsonStatus<unknown>(listRes, 200));
      const acceptedItem = items.find((a) => a.id === assignment!.id);
      expect(acceptedItem).toBeDefined();

      const serialized = JSON.stringify({ acceptBody, acceptedItem });
      expect(serialized).toContain(`[Ref: ${req.referenceCode}]`);
      expect(extractTrackingReference(serialized)).toBe(req.referenceCode);
    });

    it('records chronological and complete status change audit log (events)', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `audit-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const req = await prepareQualifiedRequest(buyer);

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `audit-admin-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );
      const [assignment] = await assignPartners(admin, req.id, [
        PILOT_ORG_IDS.sahelPearl
      ]);

      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `audit-partner-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });
      expect(
        (
          await partner.webRequest(
            'POST',
            `/api/v1/partner/assignments/${assignment!.id}/accept`
          )
        ).status
      ).toBe(200);
      expect(
        (
          await partner.webRequest('POST', `/api/v1/requests/${req.id}/transition`, {
            body: { toStatus: 'contacted', note: 'Initial WhatsApp contact sent' }
          })
        ).status
      ).toBe(200);

      const detail = unwrapRequest(
        expectJsonStatus<unknown>(
          await buyer.webRequest('GET', `/api/v1/requests/${req.id}`),
          200
        )
      );
      const events = detail.events ?? [];
      expect(events.length).toBeGreaterThanOrEqual(6);

      const toStatuses = events.map((e) => e.toStatus);
      expect(toStatuses).toEqual(
        expect.arrayContaining([
          'contact_verified',
          'consented',
          'qualified',
          'matched',
          'accepted',
          'contacted'
        ])
      );

      for (let i = 1; i < events.length; i += 1) {
        const prevMs = Date.parse(events[i - 1]!.createdAt);
        const currMs = Date.parse(events[i]!.createdAt);
        expect(currMs).toBeGreaterThanOrEqual(prevMs);
      }
    });
  });

  describe('Tier 2 — Boundary Value Analysis & Negative Testing', () => {
    it('rejects invalid state jumps (draft -> matched, consented -> won)', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `jump-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = expectJsonStatus<RequestRecord>(
        await buyer.webRequest('POST', '/api/v1/requests', {
          body: buildQualifiedRequestPayload('freight')
        }),
        201
      );

      const jumpRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/transition`,
        { body: { toStatus: 'matched' } }
      );
      expect([400, 409, 422]).toContain(jumpRes.status);
      expectApiError(jumpRes, jumpRes.status, [
        'CONFLICT',
        'INVALID_TRANSITION',
        'VALIDATION_ERROR'
      ]);

      // Advance to consented then try jumping directly to won
      const verifySendRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/verify-contact`,
        {
          body: { action: 'send', channel: 'whatsapp', contactValue: '+221771234567' }
        }
      );
      expect([200, 201, 202]).toContain(verifySendRes.status);
      const verifySend = expectJsonStatus<Record<string, unknown>>(
        verifySendRes,
        verifySendRes.status
      );
      if (verifySend.status !== 'contact_verified') {
        expect(
          (
            await buyer.webRequest(
              'POST',
              `/api/v1/requests/${draft.id}/verify-contact`,
              {
                body: {
                  action: 'confirm',
                  channel: 'whatsapp',
                  contactValue: '+221771234567',
                  code:
                    typeof verifySend.devCode === 'string'
                      ? verifySend.devCode
                      : '000000',
                  ...(typeof verifySend.challengeId === 'string'
                    ? { challengeId: verifySend.challengeId }
                    : {})
                }
              }
            )
          ).status
        ).toBe(200);
      }
      expect([200, 201]).toContain(
        (
          await buyer.webRequest('POST', `/api/v1/requests/${draft.id}/consent`, {
            body: buildConsentPayload(draft.id, { maxRecipients: 1 })
          })
        ).status
      );

      const jumpWonRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/transition`,
        { body: { toStatus: 'won' } }
      );
      expect([400, 409, 422]).toContain(jumpWonRes.status);
      expectApiError(jumpWonRes, jumpWonRes.status, [
        'CONFLICT',
        'INVALID_TRANSITION',
        'VALIDATION_ERROR'
      ]);
    });

    it('enforces terminal state immutability (won, cancelled, invalid -> contacted rejected)', async () => {
      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `term-admin-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );

      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `term-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      // Terminal 1: cancelled
      const reqCancelled = expectJsonStatus<RequestRecord>(
        await buyer.webRequest('POST', '/api/v1/requests', {
          body: buildQualifiedRequestPayload('office')
        }),
        201
      );
      expect(
        (
          await buyer.webRequest(
            'POST',
            `/api/v1/requests/${reqCancelled.id}/transition`,
            { body: { toStatus: 'cancelled' } }
          )
        ).status
      ).toBe(200);
      const fromCancelled = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${reqCancelled.id}/transition`,
        { body: { toStatus: 'contacted' } }
      );
      expect([400, 409, 422]).toContain(fromCancelled.status);

      // Terminal 2: invalid
      const reqInvalid = await prepareQualifiedRequest(buyer);
      expect(
        (
          await admin.webRequest(
            'POST',
            `/api/v1/requests/${reqInvalid.id}/transition`,
            { body: { toStatus: 'invalid' } }
          )
        ).status
      ).toBe(200);
      const fromInvalid = await admin.webRequest(
        'POST',
        `/api/v1/requests/${reqInvalid.id}/transition`,
        { body: { toStatus: 'contacted' } }
      );
      expect([400, 409, 422]).toContain(fromInvalid.status);

      // Terminal 3: won
      const reqWon = await prepareQualifiedRequest(buyer);
      const [assignWon] = await assignPartners(admin, reqWon.id, [
        PILOT_ORG_IDS.pearlDelta
      ]);
      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `term-partner-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.pearlDelta,
        role: 'owner'
      });
      expect(
        (
          await partner.webRequest(
            'POST',
            `/api/v1/partner/assignments/${assignWon!.id}/accept`
          )
        ).status
      ).toBe(200);
      expect(
        (
          await partner.webRequest('POST', `/api/v1/requests/${reqWon.id}/transition`, {
            body: { toStatus: 'contacted' }
          })
        ).status
      ).toBe(200);
      expect(
        (
          await partner.webRequest('POST', `/api/v1/requests/${reqWon.id}/transition`, {
            body: { toStatus: 'won' }
          })
        ).status
      ).toBe(200);

      const fromWon = await partner.webRequest(
        'POST',
        `/api/v1/requests/${reqWon.id}/transition`,
        { body: { toStatus: 'contacted' } }
      );
      expect([400, 409, 422]).toContain(fromWon.status);
    });

    it('prevents unrelated, unaccepted, and declined partners from reading raw contact or request_events', async () => {
      const secretPhone = '+221774443322';
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `priv-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const req = await prepareQualifiedRequest(buyer, secretPhone);

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `priv-admin-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );
      const assignments = await assignPartners(admin, req.id, [
        PILOT_ORG_IDS.sahelPearl,
        PILOT_ORG_IDS.koraFoshan
      ]);
      const assignB = assignments.find(
        (a) => a.organizationId === PILOT_ORG_IDS.koraFoshan
      );
      expect(assignB).toBeDefined();

      // Unaccepted (offered) Partner A cannot read raw contact or events on GET /api/v1/requests/[id]
      const partnerA = createE2EClient();
      await signInAsPartner(partnerA, {
        userId: crypto.randomUUID(),
        email: `priv-pa-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });
      const preAcceptDetailRes = await partnerA.webRequest(
        'GET',
        `/api/v1/requests/${req.id}`
      );
      expect([200, 403, 404]).toContain(preAcceptDetailRes.status);
      assertNoLeakedPii(preAcceptDetailRes.rawBody, [secretPhone]);
      if (preAcceptDetailRes.status === 200) {
        const detail = unwrapRequest(preAcceptDetailRes.json());
        expect(detail.events ?? []).toHaveLength(0);
      }

      // Partner B declines, then attempts to read request detail
      const partnerB = createE2EClient();
      await signInAsPartner(partnerB, {
        userId: crypto.randomUUID(),
        email: `priv-pb-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.koraFoshan,
        role: 'owner'
      });
      expect(
        (
          await partnerB.webRequest(
            'POST',
            `/api/v1/partner/assignments/${assignB!.id}/decline`
          )
        ).status
      ).toBe(200);
      const declinedDetailRes = await partnerB.webRequest(
        'GET',
        `/api/v1/requests/${req.id}`
      );
      expect([403, 404]).toContain(declinedDetailRes.status);
      assertNoLeakedPii(declinedDetailRes.rawBody, [secretPhone]);

      // Unrelated Partner C (4405) cannot read request detail
      const partnerC = createE2EClient();
      await signInAsPartner(partnerC, {
        userId: crypto.randomUUID(),
        email: `priv-pc-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.horizonSuites,
        role: 'owner'
      });
      const unrelatedDetailRes = await partnerC.webRequest(
        'GET',
        `/api/v1/requests/${req.id}`
      );
      expect([403, 404]).toContain(unrelatedDetailRes.status);
      assertNoLeakedPii(unrelatedDetailRes.rawBody, [secretPhone]);
    });

    it('rejects Stage 10 feedback from non-participant (403), invalid rating (0/6), and duplicate submission (409)', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `fb-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const req = await prepareQualifiedRequest(buyer);

      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `fb-admin-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );
      const [assignment] = await assignPartners(admin, req.id, [
        PILOT_ORG_IDS.sahelPearl
      ]);

      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `fb-partner-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });
      expect(
        (
          await partner.webRequest(
            'POST',
            `/api/v1/partner/assignments/${assignment!.id}/accept`
          )
        ).status
      ).toBe(200);
      expect(
        (
          await partner.webRequest('POST', `/api/v1/requests/${req.id}/transition`, {
            body: { toStatus: 'contacted' }
          })
        ).status
      ).toBe(200);
      expect(
        (
          await partner.webRequest('POST', `/api/v1/requests/${req.id}/transition`, {
            body: { toStatus: 'won' }
          })
        ).status
      ).toBe(200);

      // Non-participant rejected with 403
      const outsider = createE2EClient();
      await signInAsUser(outsider, {
        userId: crypto.randomUUID(),
        email: `fb-outsider-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const outsiderRes = await outsider.webRequest(
        'POST',
        `/api/v1/requests/${req.id}/feedback`,
        {
          body: {
            outcomeRating: 5,
            wouldRecommend: true,
            comment: 'Tentative externe non autorisée'
          }
        }
      );
      expectApiError(outsiderRes, 403, ['FORBIDDEN']);

      // Invalid ratings (0 and 6) rejected
      for (const badRating of [0, 6]) {
        const badRatingRes = await buyer.webRequest(
          'POST',
          `/api/v1/requests/${req.id}/feedback`,
          {
            body: {
              outcomeRating: badRating,
              wouldRecommend: true,
              comment: 'Note invalide hors borne 1..5'
            }
          }
        );
        expect([400, 422]).toContain(badRatingRes.status);
        expectApiError(badRatingRes, badRatingRes.status, [
          'VALIDATION_ERROR',
          'VALIDATION_FAILED'
        ]);
      }

      // First valid feedback succeeds, duplicate with NEW Idempotency-Key returns 409
      const firstFb = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${req.id}/feedback`,
        {
          body: {
            outcomeRating: 4,
            wouldRecommend: true,
            comment: 'Très bon suivi global sur la mission.'
          }
        }
      );
      expect([200, 201]).toContain(firstFb.status);

      const dupFb = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${req.id}/feedback`,
        {
          body: {
            outcomeRating: 5,
            wouldRecommend: true,
            comment: 'Deuxième soumission non autorisée.'
          }
        }
      );
      expectApiError(dupFb, 409, ['CONFLICT', 'DUPLICATE_FEEDBACK']);
    });

    it('rejects Stage 10 feedback before request reaches eligible completed state', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `fb-early-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = expectJsonStatus<RequestRecord>(
        await buyer.webRequest('POST', '/api/v1/requests', {
          body: buildQualifiedRequestPayload('freight')
        }),
        201
      );

      const earlyFbRes = await buyer.webRequest(
        'POST',
        `/api/v1/requests/${draft.id}/feedback`,
        {
          body: {
            outcomeRating: 5,
            wouldRecommend: true,
            comment: 'Feedback prématuré sur un brouillon.'
          }
        }
      );
      expect([409, 422]).toContain(earlyFbRes.status);
      expectApiError(earlyFbRes, earlyFbRes.status, [
        'CONFLICT',
        'INVALID_TRANSITION',
        'VALIDATION_ERROR'
      ]);
    });

    it('requires Idempotency-Key (400) on /verify-contact, /consent, /transition, and /feedback', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `idem-req-mut-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const draft = expectJsonStatus<RequestRecord>(
        await buyer.webRequest('POST', '/api/v1/requests', {
          body: buildQualifiedRequestPayload('freight')
        }),
        201
      );

      const endpoints: Array<{ path: string; body: unknown }> = [
        {
          path: `/api/v1/requests/${draft.id}/verify-contact`,
          body: { action: 'send', channel: 'whatsapp', contactValue: '+221771234567' }
        },
        {
          path: `/api/v1/requests/${draft.id}/consent`,
          body: buildConsentPayload(draft.id, { maxRecipients: 2 })
        },
        {
          path: `/api/v1/requests/${draft.id}/transition`,
          body: { toStatus: 'cancelled' }
        },
        {
          path: `/api/v1/requests/${draft.id}/feedback`,
          body: { outcomeRating: 5, wouldRecommend: true, comment: 'Test key check' }
        }
      ];

      for (const target of endpoints) {
        const res = await buyer.webRequest('POST', target.path, {
          omitIdempotencyKey: true,
          body: target.body
        });
        expectApiError(res, 400, [
          'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
          'VALIDATION_ERROR'
        ]);
      }
    });
  });
});
