import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient } from '../helpers/driver';
import {
  signInAsAdmin,
  signInAsPartner,
  signInAsUser,
  signInAsVisitor
} from '../helpers/auth';
import {
  expectApiError,
  expectJsonStatus,
  expectMaskedContact,
  expectTrackingRef
} from '../helpers/assertions';
import { assertNoLeakedPii, extractHtmlLang } from '../helpers/html';
import {
  buildClaimPayload,
  buildConsentPayload,
  buildQualifiedRequestPayload,
  PILOT_LISTINGS,
  uniqueIdempotencyKey
} from '../helpers/fixtures';

const PILOT_ORG_IDS = {
  sahelPearl: '44444444-4444-4444-8444-444444444401',
  koraFoshan: '44444444-4444-4444-8444-444444444403',
  horizonSuites: '44444444-4444-4444-8444-444444444405',
  pearlDelta: '44444444-4444-4444-8444-444444444406'
} as const;

interface PartnerAssignment {
  id: string;
  requestId: string;
  organizationId: string;
  status: string;
  creditCost?: number;
  referenceCode?: string;
  maskedContact?: string | null;
  requesterContact?: string | null;
  verifiedContactValue?: string | null;
}

interface CreditsWalletView {
  balance: number;
  ledger: Array<Record<string, unknown>>;
}

function extractAssignments(body: unknown): PartnerAssignment[] {
  if (Array.isArray(body)) {
    return body as PartnerAssignment[];
  }
  if (body && typeof body === 'object') {
    const rec = body as Record<string, unknown>;
    if (Array.isArray(rec.items)) return rec.items as PartnerAssignment[];
    if (Array.isArray(rec.assignments)) return rec.assignments as PartnerAssignment[];
  }
  throw new Error(`Expected assignments array, got: ${JSON.stringify(body)}`);
}

function extractCreditsWallet(body: unknown): CreditsWalletView {
  if (!body || typeof body !== 'object') {
    throw new Error(`Expected credits wallet object, got: ${JSON.stringify(body)}`);
  }
  const rec = body as Record<string, unknown>;
  const wallet =
    rec.wallet && typeof rec.wallet === 'object'
      ? (rec.wallet as Record<string, unknown>)
      : rec;
  const balance = Number(wallet.balance);
  if (!Number.isFinite(balance)) {
    throw new Error(`Missing numeric wallet balance in: ${JSON.stringify(body)}`);
  }
  const ledgerRaw =
    rec.ledger ?? rec.entries ?? rec.transactions ?? rec.items ?? [];
  const ledger = Array.isArray(ledgerRaw)
    ? (ledgerRaw as Array<Record<string, unknown>>)
    : [];
  return { balance, ledger };
}

function extractPartnerListings(body: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(body)) {
    return body as Array<Record<string, unknown>>;
  }
  if (body && typeof body === 'object') {
    const rec = body as Record<string, unknown>;
    if (Array.isArray(rec.items)) return rec.items as Array<Record<string, unknown>>;
    if (Array.isArray(rec.listings)) return rec.listings as Array<Record<string, unknown>>;
  }
  throw new Error(`Expected partner listings array, got: ${JSON.stringify(body)}`);
}

async function createAndAssignLead(
  requestType: 'freight' | 'sourcing' | 'accommodation',
  organizationId: string,
  contactPhone = '+221771234567'
): Promise<{
  requestId: string;
  referenceCode: string;
  assignment: PartnerAssignment;
}> {
  const buyer = createE2EClient();
  await signInAsUser(buyer, {
    userId: crypto.randomUUID(),
    email: `hub-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
  });

  const draft = expectJsonStatus<{ id: string; referenceCode: string }>(
    await buyer.webRequest('POST', '/api/v1/requests', {
      body: buildQualifiedRequestPayload(requestType)
    }),
    201
  );

  const sendRes = await buyer.webRequest(
    'POST',
    `/api/v1/requests/${draft.id}/verify-contact`,
    {
      body: { action: 'send', channel: 'whatsapp', contactValue: contactPhone }
    }
  );
  expect([200, 201, 202]).toContain(sendRes.status);
  const sendBody = expectJsonStatus<Record<string, unknown>>(sendRes, sendRes.status);
  if (sendBody.status !== 'contact_verified') {
    expect(
      (
        await buyer.webRequest('POST', `/api/v1/requests/${draft.id}/verify-contact`, {
          body: {
            action: 'confirm',
            channel: 'whatsapp',
            contactValue: contactPhone,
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
      await buyer.webRequest('POST', `/api/v1/requests/${draft.id}/consent`, {
        body: buildConsentPayload(draft.id, { maxRecipients: 2 })
      })
    ).status
  );

  expect(
    (
      await buyer.webRequest('POST', `/api/v1/requests/${draft.id}/transition`, {
        body: { toStatus: 'qualified' }
      })
    ).status
  ).toBe(200);

  const admin = createE2EClient();
  await signInAsAdmin(
    admin,
    {
      userId: crypto.randomUUID(),
      email: `hub-admin-${crypto.randomUUID()}@e2e.afrolink.test`
    },
    { role: 'admin', mfaVerified: true }
  );

  const assignRes = await admin.adminRequest(
    'POST',
    `/api/admin/requests/${draft.id}/assign`,
    { body: { organizationIds: [organizationId] } }
  );
  expect([200, 201]).toContain(assignRes.status);
  const assignments = extractAssignments(
    expectJsonStatus<unknown>(assignRes, assignRes.status)
  );
  const assignment = assignments[0];
  expect(assignment).toBeDefined();

  return {
    requestId: draft.id,
    referenceCode: draft.referenceCode,
    assignment: assignment!
  };
}

describe('F4/F18a: Partner Claims, Partner Hub & Idempotent Credit Ledger', () => {
  describe('Tier 1 — Category-Partition Happy Paths', () => {
    it('submits a partner claim on unclaimed listing (canaanMarket) without exposing registration numbers', async () => {
      const claimant = createE2EClient();
      await signInAsUser(claimant, {
        userId: crypto.randomUUID(),
        email: `claimant-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const secretRegNo = '91440101MA59TEST88';
      const claimRes = await claimant.webRequest('POST', '/api/v1/claims', {
        body: buildClaimPayload(PILOT_LISTINGS.canaanMarket.id, {
          businessRegistrationNumber: secretRegNo
        })
      });
      expect([200, 201]).toContain(claimRes.status);
      const claimBody = expectJsonStatus<Record<string, unknown>>(
        claimRes,
        claimRes.status
      );

      expect(claimBody.status).toBe('submitted');
      expect(claimBody.reviewedBy ?? null).toBeNull();
      assertNoLeakedPii(claimBody, [
        secretRegNo,
        'registration_no_encrypted',
        'registrationNoEncrypted',
        'v1.'
      ]);

      const visitor = signInAsVisitor(createE2EClient()).client;
      const publicDetail = await visitor.webRequest(
        'GET',
        `/api/v1/catalog/listings/${PILOT_LISTINGS.canaanMarket.slug}`
      );
      expect(publicDetail.status).toBe(200);
      assertNoLeakedPii(publicDetail.rawBody, [
        secretRegNo,
        'registration_no_encrypted',
        'registrationNoEncrypted',
        'v1.'
      ]);
    });

    it('lists partner assignments pre-accept with masked requester contact and [Ref: AFL-...]', async () => {
      const secretPhone = '+221771112233';
      const { assignment } = await createAndAssignLead(
        'accommodation',
        PILOT_ORG_IDS.sahelPearl,
        secretPhone
      );

      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `hub-list-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });

      const listRes = await partner.webRequest('GET', '/api/v1/partner/assignments');
      const items = extractAssignments(expectJsonStatus<unknown>(listRes, 200));
      const found = items.find((item) => item.id === assignment.id);
      expect(found).toBeDefined();
      expect(found!.status).toBe('offered');

      const contact =
        found!.maskedContact ?? found!.requesterContact ?? found!.verifiedContactValue;
      expectMaskedContact(contact, secretPhone);
      assertNoLeakedPii(listRes.rawBody, [secretPhone]);

      if (found!.referenceCode) {
        expectTrackingRef(found!.referenceCode);
      } else {
        expect(listRes.rawBody).toMatch(/AFL-\d{4}-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{6}/);
      }
    });

    it('accepts assignment with atomic credit debit and idempotent replay without double debit', async () => {
      const secretPhone = '+221773334455';
      const { assignment } = await createAndAssignLead(
        'freight',
        PILOT_ORG_IDS.sahelPearl,
        secretPhone
      );

      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `hub-accept-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });

      const beforeWallet = extractCreditsWallet(
        expectJsonStatus<unknown>(
          await partner.webRequest('GET', '/api/v1/partner/credits'),
          200
        )
      );

      const acceptKey = uniqueIdempotencyKey('f18a-accept-replay');
      const firstAcceptRes = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${assignment.id}/accept`,
        { idempotencyKey: acceptKey }
      );
      const firstAcceptBody = expectJsonStatus<Record<string, unknown>>(
        firstAcceptRes,
        200
      );
      expect(firstAcceptBody.status).toBe('accepted');

      const afterFirstWallet = extractCreditsWallet(
        expectJsonStatus<unknown>(
          await partner.webRequest('GET', '/api/v1/partner/credits'),
          200
        )
      );
      const expectedCost = assignment.creditCost ?? 12;
      expect(afterFirstWallet.balance).toBe(beforeWallet.balance - expectedCost);
      expect(afterFirstWallet.ledger.length).toBe(beforeWallet.ledger.length + 1);

      // Idempotent replay with exact same Idempotency-Key MUST return 200 and MUST NOT double debit
      const replayAcceptRes = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${assignment.id}/accept`,
        { idempotencyKey: acceptKey }
      );
      const replayAcceptBody = expectJsonStatus<Record<string, unknown>>(
        replayAcceptRes,
        200
      );
      expect(replayAcceptBody.status).toBe('accepted');

      const afterReplayWallet = extractCreditsWallet(
        expectJsonStatus<unknown>(
          await partner.webRequest('GET', '/api/v1/partner/credits'),
          200
        )
      );
      expect(afterReplayWallet.balance).toBe(afterFirstWallet.balance);
      expect(afterReplayWallet.ledger.length).toBe(afterFirstWallet.ledger.length);
    });

    it('declines an offered assignment with zero credit debit', async () => {
      const { assignment } = await createAndAssignLead(
        'accommodation',
        PILOT_ORG_IDS.sahelPearl
      );

      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `hub-decline-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });

      const beforeWallet = extractCreditsWallet(
        expectJsonStatus<unknown>(
          await partner.webRequest('GET', '/api/v1/partner/credits'),
          200
        )
      );

      const declineRes = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${assignment.id}/decline`
      );
      const declineBody = expectJsonStatus<Record<string, unknown>>(declineRes, 200);
      expect(declineBody.status).toBe('declined');

      const afterWallet = extractCreditsWallet(
        expectJsonStatus<unknown>(
          await partner.webRequest('GET', '/api/v1/partner/credits'),
          200
        )
      );
      expect(afterWallet.balance).toBe(beforeWallet.balance);
      expect(afterWallet.ledger.length).toBe(beforeWallet.ledger.length);
    });

    it('progresses accepted assignment status, retrieves partner metrics, and updates own listing', async () => {
      const { assignment } = await createAndAssignLead(
        'accommodation',
        PILOT_ORG_IDS.sahelPearl
      );

      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `hub-prog-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });

      expect(
        (
          await partner.webRequest(
            'POST',
            `/api/v1/partner/assignments/${assignment.id}/accept`
          )
        ).status
      ).toBe(200);

      for (const nextStatus of ['contacted', 'quoted', 'won'] as const) {
        const statusRes = await partner.webRequest(
          'POST',
          `/api/v1/partner/assignments/${assignment.id}/status`,
          { body: { status: nextStatus } }
        );
        const statusBody = expectJsonStatus<Record<string, unknown>>(statusRes, 200);
        expect(statusBody.status).toBe(nextStatus);
      }

      const metricsRes = await partner.webRequest('GET', '/api/v1/partner/metrics');
      const metricsBody = expectJsonStatus<Record<string, unknown>>(metricsRes, 200);
      expect(metricsBody).toBeTruthy();

      const listingsRes = await partner.webRequest('GET', '/api/v1/partner/listings');
      const ownListings = extractPartnerListings(
        expectJsonStatus<unknown>(listingsRes, 200)
      );
      expect(ownListings.length).toBeGreaterThanOrEqual(1);
      const firstListing = ownListings[0]!;
      const listingId = String(firstListing.id ?? PILOT_LISTINGS.sahelPearl.id);

      const patchRes = await partner.webRequest('PATCH', '/api/v1/partner/listings', {
        body: {
          listingId,
          websiteUrl: 'https://sahel-pearl-cargo.example.com'
        }
      });
      expect(patchRes.status).toBe(200);
    });

    it('renders SSR /fr/partner and /fr/claim/[slug] without leaked PII or encrypted fields', async () => {
      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `hub-ssr-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });

      const partnerPage = await partner.webPage('/fr/partner');
      expect(partnerPage.status).toBe(200);
      expect(extractHtmlLang(partnerPage.html)).toBe('fr');
      assertNoLeakedPii(partnerPage.html, [
        'registration_no_encrypted',
        'registrationNoEncrypted',
        'SUPABASE_SERVICE_ROLE_KEY'
      ]);

      const user = createE2EClient();
      await signInAsUser(user, {
        userId: crypto.randomUUID(),
        email: `claim-ssr-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const claimPage = await user.webPage(
        `/fr/claim/${PILOT_LISTINGS.canaanMarket.slug}`
      );
      expect(claimPage.status).toBe(200);
      expect(extractHtmlLang(claimPage.html)).toBe('fr');
      assertNoLeakedPii(claimPage.html, [
        'registration_no_encrypted',
        'registrationNoEncrypted'
      ]);
    });
  });

  describe('Tier 2 — Boundary Value Analysis & Negative Testing', () => {
    it('rejects missing Idempotency-Key (400) and returns 409 IDEMPOTENCY_CONFLICT on key reuse across assignments', async () => {
      const lead1 = await createAndAssignLead('accommodation', PILOT_ORG_IDS.sahelPearl);
      const lead2 = await createAndAssignLead('accommodation', PILOT_ORG_IDS.sahelPearl);

      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `hub-idem-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });

      const missingRes = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${lead1.assignment.id}/accept`,
        { omitIdempotencyKey: true }
      );
      expectApiError(missingRes, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);

      const sharedKey = uniqueIdempotencyKey('f18a-conflict');
      const accept1 = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${lead1.assignment.id}/accept`,
        { idempotencyKey: sharedKey }
      );
      expect(accept1.status).toBe(200);

      const conflictRes = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${lead2.assignment.id}/accept`,
        { idempotencyKey: sharedKey }
      );
      expectApiError(conflictRes, 409, ['IDEMPOTENCY_CONFLICT', 'CONFLICT']);
    });

    it('rejects assignment accept with 402 or 409 INSUFFICIENT_CREDITS and zero wallet debit', async () => {
      // Horizon Suites (4405) is seeded with balance 10; sourcing costs 15
      const { assignment } = await createAndAssignLead(
        'sourcing',
        PILOT_ORG_IDS.horizonSuites
      );

      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `hub-lowbal-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.horizonSuites,
        role: 'owner'
      });

      const beforeWallet = extractCreditsWallet(
        expectJsonStatus<unknown>(
          await partner.webRequest('GET', '/api/v1/partner/credits'),
          200
        )
      );
      expect(beforeWallet.balance).toBeLessThan(15);

      const acceptRes = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${assignment.id}/accept`
      );
      expect([402, 409]).toContain(acceptRes.status);
      expectApiError(acceptRes, acceptRes.status, [
        'INSUFFICIENT_CREDITS',
        'CONFLICT'
      ]);

      const afterWallet = extractCreditsWallet(
        expectJsonStatus<unknown>(
          await partner.webRequest('GET', '/api/v1/partner/credits'),
          200
        )
      );
      expect(afterWallet.balance).toBe(beforeWallet.balance);
      expect(afterWallet.ledger.length).toBe(beforeWallet.ledger.length);
    });

    it('enforces cross-org RBAC isolation (403 FORBIDDEN) on another org assignment and listing', async () => {
      const { assignment } = await createAndAssignLead(
        'accommodation',
        PILOT_ORG_IDS.sahelPearl
      );

      const otherPartner = createE2EClient();
      await signInAsPartner(otherPartner, {
        userId: crypto.randomUUID(),
        email: `hub-crossorg-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.koraFoshan,
        role: 'owner'
      });

      const acceptOther = await otherPartner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${assignment.id}/accept`
      );
      expectApiError(acceptOther, 403, ['FORBIDDEN']);

      const declineOther = await otherPartner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${assignment.id}/decline`
      );
      expectApiError(declineOther, 403, ['FORBIDDEN']);

      const statusOther = await otherPartner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${assignment.id}/status`,
        { body: { status: 'contacted' } }
      );
      expectApiError(statusOther, 403, ['FORBIDDEN']);

      const patchOtherListing = await otherPartner.webRequest(
        'PATCH',
        '/api/v1/partner/listings',
        {
          body: {
            listingId: PILOT_LISTINGS.sahelPearl.id,
            websiteUrl: 'https://hijack.example.com'
          }
        }
      );
      expectApiError(patchOtherListing, 403, ['FORBIDDEN']);
    });

    it('denies unauthenticated (401) and blocked partner (403) access to claims and partner hub', async () => {
      const visitor = signInAsVisitor(createE2EClient()).client;

      const unauthTargets: Array<{ method: string; path: string; body?: unknown }> = [
        {
          method: 'POST',
          path: '/api/v1/claims',
          body: buildClaimPayload(PILOT_LISTINGS.canaanMarket.id)
        },
        { method: 'GET', path: '/api/v1/partner/assignments' },
        { method: 'GET', path: '/api/v1/partner/credits' },
        { method: 'GET', path: '/api/v1/partner/metrics' },
        { method: 'GET', path: '/api/v1/partner/listings' }
      ];

      for (const target of unauthTargets) {
        const res = await visitor.webRequest(target.method, target.path, {
          ...(target.body ? { body: target.body } : {})
        });
        expectApiError(res, 401, ['UNAUTHORIZED']);
      }

      const blockedPartner = createE2EClient();
      await signInAsPartner(blockedPartner, {
        userId: crypto.randomUUID(),
        email: `hub-blocked-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner',
        isBlocked: true,
        mode: 'cookie'
      });

      const blockedAssignments = await blockedPartner.webRequest(
        'GET',
        '/api/v1/partner/assignments'
      );
      expectApiError(blockedAssignments, 403, ['FORBIDDEN']);

      const blockedCredits = await blockedPartner.webRequest(
        'GET',
        '/api/v1/partner/credits'
      );
      expectApiError(blockedCredits, 403, ['FORBIDDEN']);
    });

    it('rejects invalid claim payloads and never exposes encrypted or raw registration numbers', async () => {
      const user = createE2EClient();
      await signInAsUser(user, {
        userId: crypto.randomUUID(),
        email: `claim-sec-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const badClaimRes = await user.webRequest('POST', '/api/v1/claims', {
        body: buildClaimPayload(PILOT_LISTINGS.canaanMarket.id, {
          businessRegistrationNumber: '123',
          corporatePhoneE164: 'not-e164'
        })
      });
      expect([400, 422]).toContain(badClaimRes.status);
      expectApiError(badClaimRes, badClaimRes.status, [
        'VALIDATION_FAILED',
        'VALIDATION_ERROR'
      ]);

      const rawRegNo = '91440101MA59SECRET77';
      const goodClaimRes = await user.webRequest('POST', '/api/v1/claims', {
        body: buildClaimPayload(PILOT_LISTINGS.canaanMarket.id, {
          businessRegistrationNumber: rawRegNo
        })
      });
      expect([200, 201]).toContain(goodClaimRes.status);
      assertNoLeakedPii(goodClaimRes.rawBody, [
        rawRegNo,
        'registration_no_encrypted',
        'registrationNoEncrypted',
        'v1.'
      ]);

      const visitor = signInAsVisitor(createE2EClient()).client;
      const publicApi = await visitor.webRequest(
        'GET',
        `/api/v1/catalog/listings/${PILOT_LISTINGS.canaanMarket.slug}`
      );
      expect(publicApi.status).toBe(200);
      assertNoLeakedPii(publicApi.rawBody, [
        rawRegNo,
        'registration_no_encrypted',
        'registrationNoEncrypted',
        'v1.'
      ]);

      const publicPage = await visitor.webPage(
        `/fr/places/${PILOT_LISTINGS.canaanMarket.slug}`
      );
      expect(publicPage.status).toBe(200);
      assertNoLeakedPii(publicPage.html, [
        rawRegNo,
        'registration_no_encrypted',
        'registrationNoEncrypted',
        'v1.'
      ]);
    });

    it('rejects invalid assignment status transitions via /api/v1/partner/assignments/[id]/status', async () => {
      // (a) Cannot jump from 'offered' directly to 'contacted'
      const offeredLead = await createAndAssignLead(
        'accommodation',
        PILOT_ORG_IDS.pearlDelta
      );
      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `hub-badstatus-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.pearlDelta,
        role: 'owner'
      });

      const fromOffered = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${offeredLead.assignment.id}/status`,
        { body: { status: 'contacted' } }
      );
      expect([400, 409, 422]).toContain(fromOffered.status);
      expectApiError(fromOffered, fromOffered.status, [
        'CONFLICT',
        'INVALID_TRANSITION',
        'VALIDATION_ERROR'
      ]);

      // (b) Cannot revert from terminal 'won' back to 'contacted'
      expect(
        (
          await partner.webRequest(
            'POST',
            `/api/v1/partner/assignments/${offeredLead.assignment.id}/accept`
          )
        ).status
      ).toBe(200);
      expect(
        (
          await partner.webRequest(
            'POST',
            `/api/v1/partner/assignments/${offeredLead.assignment.id}/status`,
            { body: { status: 'contacted' } }
          )
        ).status
      ).toBe(200);
      expect(
        (
          await partner.webRequest(
            'POST',
            `/api/v1/partner/assignments/${offeredLead.assignment.id}/status`,
            { body: { status: 'won' } }
          )
        ).status
      ).toBe(200);

      const fromWon = await partner.webRequest(
        'POST',
        `/api/v1/partner/assignments/${offeredLead.assignment.id}/status`,
        { body: { status: 'contacted' } }
      );
      expect([400, 409, 422]).toContain(fromWon.status);
      expectApiError(fromWon, fromWon.status, [
        'CONFLICT',
        'INVALID_TRANSITION',
        'VALIDATION_ERROR'
      ]);
    });
  });
});
