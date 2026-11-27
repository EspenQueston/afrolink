import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { createE2EClient, type E2EClient } from '../helpers/driver';
import {
  signInAsAdmin,
  signInAsPartner,
  signInAsUser,
  signInAsVisitor
} from '../helpers/auth';
import { expectApiError, expectJsonStatus } from '../helpers/assertions';
import {
  buildConsentPayload,
  buildQualifiedRequestPayload,
  buildReportPayload,
  buildReviewPayload,
  PILOT_LISTINGS,
  uniqueIdempotencyKey
} from '../helpers/fixtures';

const PILOT_ORG_IDS = {
  sahelPearl: '44444444-4444-4444-8444-444444444401',
  koraFoshan: '44444444-4444-4444-8444-444444444403'
} as const;

interface ReviewRecord {
  id: string;
  status: string;
  comment?: string;
  criteriaRatings?: {
    responsiveness: number;
    transparency: number;
    accuracy: number;
  };
}

function unwrapReview(body: unknown): ReviewRecord {
  if (body && typeof body === 'object') {
    const rec = body as Record<string, unknown>;
    return (rec.item ?? rec.review ?? rec) as unknown as ReviewRecord;
  }
  throw new Error(`Unexpected review payload: ${JSON.stringify(body)}`);
}

function extractReviews(body: unknown): ReviewRecord[] {
  if (Array.isArray(body)) {
    return body as ReviewRecord[];
  }
  if (body && typeof body === 'object') {
    const rec = body as Record<string, unknown>;
    if (Array.isArray(rec.items)) return rec.items as ReviewRecord[];
    if (Array.isArray(rec.reviews)) return rec.reviews as ReviewRecord[];
  }
  throw new Error(`Unexpected reviews list payload: ${JSON.stringify(body)}`);
}

async function createAssignedRequestForBuyer(
  buyer: E2EClient,
  organizationId: string
): Promise<{ requestId: string; assignmentId: string }> {
  const draft = expectJsonStatus<{ id: string }>(
    await buyer.webRequest('POST', '/api/v1/requests', {
      body: buildQualifiedRequestPayload('accommodation')
    }),
    201
  );

  const sendRes = await buyer.webRequest(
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
        await buyer.webRequest('POST', `/api/v1/requests/${draft.id}/verify-contact`, {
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
      email: `rev-admin-${crypto.randomUUID()}@e2e.afrolink.test`
    },
    { role: 'admin', mfaVerified: true }
  );

  const assignRes = await admin.adminRequest(
    'POST',
    `/api/admin/requests/${draft.id}/assign`,
    { body: { organizationIds: [organizationId] } }
  );
  expect([200, 201]).toContain(assignRes.status);
  const assignBody = expectJsonStatus<Record<string, unknown>>(
    assignRes,
    assignRes.status
  );
  const assignments = (assignBody.assignments ?? assignBody.items ?? []) as Array<{
    id: string;
  }>;
  expect(assignments[0]?.id).toBeTruthy();

  return { requestId: draft.id, assignmentId: assignments[0]!.id };
}

async function createAcceptedAssignmentForBuyer(
  buyer: E2EClient,
  organizationId: string
): Promise<{ requestId: string; assignmentId: string }> {
  const { requestId, assignmentId } = await createAssignedRequestForBuyer(
    buyer,
    organizationId
  );

  const partner = createE2EClient();
  await signInAsPartner(partner, {
    userId: crypto.randomUUID(),
    email: `rev-partner-${crypto.randomUUID()}@e2e.afrolink.test`,
    organizationId,
    role: 'owner'
  });

  const acceptRes = await partner.webRequest(
    'POST',
    `/api/v1/partner/assignments/${assignmentId}/accept`
  );
  expect(acceptRes.status).toBe(200);

  return { requestId, assignmentId };
}

describe('F18b: Eligible-Interaction Verified Reviews & Abuse Reports', () => {
  describe('Tier 1 — Category-Partition Happy Paths', () => {
    it('submits a verified review via accepted_request_assignment in pending_moderation state', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `rev-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const { assignmentId } = await createAcceptedAssignmentForBuyer(
        buyer,
        PILOT_ORG_IDS.sahelPearl
      );

      const res = await buyer.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`,
        {
          body: buildReviewPayload(PILOT_LISTINGS.sahelPearl.id, assignmentId)
        }
      );
      expect([200, 201]).toContain(res.status);
      const review = unwrapReview(expectJsonStatus<unknown>(res, res.status));

      expect(review.id).toBeTruthy();
      expect(review.status).toBe('pending_moderation');
    });

    it('hides pending_moderation review from anonymous GET until moderator (aal2) approves', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `rev-mod-buyer-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const { assignmentId } = await createAcceptedAssignmentForBuyer(
        buyer,
        PILOT_ORG_IDS.sahelPearl
      );
      const uniqueComment = `Vérification modération ${crypto.randomUUID()} pour le corridor Guangzhou-Baiyun.`;

      const submitRes = await buyer.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`,
        {
          body: buildReviewPayload(PILOT_LISTINGS.sahelPearl.id, assignmentId, {
            comment: uniqueComment
          })
        }
      );
      expect([200, 201]).toContain(submitRes.status);
      const created = unwrapReview(expectJsonStatus<unknown>(submitRes, submitRes.status));
      expect(created.status).toBe('pending_moderation');

      // Anonymous visitor MUST NOT see pending_moderation review
      const visitor = signInAsVisitor(createE2EClient()).client;
      const beforeList = extractReviews(
        expectJsonStatus<unknown>(
          await visitor.webRequest(
            'GET',
            `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`
          ),
          200
        )
      );
      expect(beforeList.some((r) => r.id === created.id)).toBe(false);
      expect(beforeList.some((r) => r.comment === uniqueComment)).toBe(false);

      // Moderator approves review
      const moderator = createE2EClient();
      await signInAsAdmin(
        moderator,
        {
          userId: crypto.randomUUID(),
          email: `rev-moderator-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'moderator', mfaVerified: true }
      );

      const modRes = await moderator.adminRequest('POST', '/api/admin/moderation/decide', {
        body: {
          targetType: 'review',
          targetId: created.id,
          decision: 'approve',
          reason: 'Verified accepted assignment and constructive content'
        }
      });
      expect(modRes.status).toBe(200);

      // Anonymous visitor now sees published review
      const afterList = extractReviews(
        expectJsonStatus<unknown>(
          await visitor.webRequest(
            'GET',
            `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`
          ),
          200
        )
      );
      const published = afterList.find((r) => r.id === created.id);
      expect(published).toBeDefined();
      expect(published!.status).toBe('published');
      expect(published!.criteriaRatings).toBeDefined();
    });

    it('submits a verified review via logged_contact_event', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `rev-contact-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const contactEventRes = await buyer.webRequest(
        'POST',
        '/api/v1/analytics/events',
        {
          body: {
            name: 'contact_action_clicked',
            listingId: PILOT_LISTINGS.koraFoshan.id,
            properties: {
              channel: 'whatsapp',
              eventSource: 'web_click'
            }
          }
        }
      );
      expect([200, 201, 202]).toContain(contactEventRes.status);
      const eventBody = expectJsonStatus<Record<string, unknown>>(
        contactEventRes,
        contactEventRes.status
      );
      const contactEventId = String(
        eventBody.contactEventId ?? eventBody.id ?? ''
      );
      expect(contactEventId).toBeTruthy();

      const revRes = await buyer.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.koraFoshan.slug}/reviews`,
        {
          body: buildReviewPayload(PILOT_LISTINGS.koraFoshan.id, contactEventId, {
            traceableInteractionType: 'logged_contact_event'
          })
        }
      );
      expect([200, 201]).toContain(revRes.status);
      const review = unwrapReview(expectJsonStatus<unknown>(revRes, revRes.status));
      expect(review.status).toBe('pending_moderation');
    });

    it('replays identical review Idempotency-Key without creating a duplicate review', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `rev-idem-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const { assignmentId } = await createAcceptedAssignmentForBuyer(
        buyer,
        PILOT_ORG_IDS.koraFoshan
      );

      const idemKey = uniqueIdempotencyKey('f18b-rev-replay');
      const payload = buildReviewPayload(PILOT_LISTINGS.koraFoshan.id, assignmentId);

      const firstRes = await buyer.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.koraFoshan.slug}/reviews`,
        { idempotencyKey: idemKey, body: payload }
      );
      expect([200, 201]).toContain(firstRes.status);
      const first = unwrapReview(expectJsonStatus<unknown>(firstRes, firstRes.status));

      const replayRes = await buyer.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.koraFoshan.slug}/reviews`,
        { idempotencyKey: idemKey, body: payload }
      );
      expect([200, 201]).toContain(replayRes.status);
      const replay = unwrapReview(expectJsonStatus<unknown>(replayRes, replayRes.status));
      expect(replay.id).toBe(first.id);
    });

    it('submits legitimate abuse reports via POST /api/v1/reports across listing, guide, and partner targets', async () => {
      const reporter = createE2EClient();
      await signInAsUser(reporter, {
        userId: crypto.randomUUID(),
        email: `reporter-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const cases: Array<{
        entityType: 'listing' | 'guide' | 'partner';
        entityId: string;
        category:
          | 'wrong_contact_or_hours'
          | 'inappropriate_content'
          | 'impersonation';
      }> = [
        {
          entityType: 'listing',
          entityId: PILOT_LISTINGS.canaanMarket.id,
          category: 'wrong_contact_or_hours'
        },
        {
          entityType: 'guide',
          entityId: '99999999-9999-4999-8999-999999999901',
          category: 'inappropriate_content'
        },
        {
          entityType: 'partner',
          entityId: PILOT_ORG_IDS.sahelPearl,
          category: 'impersonation'
        }
      ];

      for (const item of cases) {
        const res = await reporter.webRequest('POST', '/api/v1/reports', {
          body: buildReportPayload(item.entityId, {
            entityType: item.entityType,
            category: item.category
          })
        });
        expect([200, 201]).toContain(res.status);
        const body = expectJsonStatus<Record<string, unknown>>(res, res.status);
        expect(body.status).toBe('open');
      }
    });
  });

  describe('Tier 2 — Boundary Value Analysis & Negative Testing', () => {
    it('rejects review from non-interacting user with 403 FORBIDDEN', async () => {
      const outsider = createE2EClient();
      await signInAsUser(outsider, {
        userId: crypto.randomUUID(),
        email: `rev-outsider-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const fakeInteractionId = crypto.randomUUID();
      const res = await outsider.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`,
        {
          body: buildReviewPayload(PILOT_LISTINGS.sahelPearl.id, fakeInteractionId)
        }
      );
      expectApiError(res, 403, ['FORBIDDEN']);
    });

    it('rejects review for offered, declined, or refunded assignment with 403 FORBIDDEN', async () => {
      // (a) Offered (unaccepted) assignment
      const buyerOffered = createE2EClient();
      await signInAsUser(buyerOffered, {
        userId: crypto.randomUUID(),
        email: `rev-offered-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const offered = await createAssignedRequestForBuyer(
        buyerOffered,
        PILOT_ORG_IDS.sahelPearl
      );

      const offeredRes = await buyerOffered.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`,
        {
          body: buildReviewPayload(
            PILOT_LISTINGS.sahelPearl.id,
            offered.assignmentId
          )
        }
      );
      expectApiError(offeredRes, 403, ['FORBIDDEN']);

      // (b) Declined assignment
      const partner = createE2EClient();
      await signInAsPartner(partner, {
        userId: crypto.randomUUID(),
        email: `rev-decl-partner-${crypto.randomUUID()}@e2e.afrolink.test`,
        organizationId: PILOT_ORG_IDS.sahelPearl,
        role: 'owner'
      });
      expect(
        (
          await partner.webRequest(
            'POST',
            `/api/v1/partner/assignments/${offered.assignmentId}/decline`
          )
        ).status
      ).toBe(200);

      const declinedRes = await buyerOffered.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`,
        {
          body: buildReviewPayload(
            PILOT_LISTINGS.sahelPearl.id,
            offered.assignmentId
          )
        }
      );
      expectApiError(declinedRes, 403, ['FORBIDDEN']);

      // (c) Refunded assignment
      const buyerRefunded = createE2EClient();
      await signInAsUser(buyerRefunded, {
        userId: crypto.randomUUID(),
        email: `rev-refunded-${crypto.randomUUID()}@e2e.afrolink.test`
      });
      const refunded = await createAcceptedAssignmentForBuyer(
        buyerRefunded,
        PILOT_ORG_IDS.koraFoshan
      );
      const admin = createE2EClient();
      await signInAsAdmin(
        admin,
        {
          userId: crypto.randomUUID(),
          email: `rev-refund-admin-${crypto.randomUUID()}@e2e.afrolink.test`
        },
        { role: 'admin', mfaVerified: true }
      );
      expect(
        (
          await admin.adminRequest(
            'POST',
            `/api/admin/requests/${refunded.requestId}/invalidate-refund`,
            {
              body: {
                assignmentId: refunded.assignmentId,
                reason: 'unreachable_verified_contact',
                note: 'Contact unreachable after 3 attempts'
              }
            }
          )
        ).status
      ).toBe(200);

      const refundedRes = await buyerRefunded.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.koraFoshan.slug}/reviews`,
        {
          body: buildReviewPayload(
            PILOT_LISTINGS.koraFoshan.id,
            refunded.assignmentId
          )
        }
      );
      expectApiError(refundedRes, 403, ['FORBIDDEN']);
    });

    it('rejects duplicate review for the same traceable interaction with 409 CONFLICT', async () => {
      const buyer = createE2EClient();
      await signInAsUser(buyer, {
        userId: crypto.randomUUID(),
        email: `rev-dup-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const { assignmentId } = await createAcceptedAssignmentForBuyer(
        buyer,
        PILOT_ORG_IDS.koraFoshan
      );

      const firstRes = await buyer.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.koraFoshan.slug}/reviews`,
        {
          body: buildReviewPayload(PILOT_LISTINGS.koraFoshan.id, assignmentId)
        }
      );
      expect([200, 201]).toContain(firstRes.status);

      const dupRes = await buyer.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.koraFoshan.slug}/reviews`,
        {
          idempotencyKey: uniqueIdempotencyKey('f18b-dup-new-key'),
          body: buildReviewPayload(PILOT_LISTINGS.koraFoshan.id, assignmentId, {
            comment: 'Seconde tentative avec nouvelle clé idempotency sur même interaction.'
          })
        }
      );
      expectApiError(dupRes, 409, ['CONFLICT', 'DUPLICATE_REVIEW']);
    });

    it('rejects invalid review and report payloads (short comment, rating 6, bad category, missing Idempotency-Key)', async () => {
      const user = createE2EClient();
      await signInAsUser(user, {
        userId: crypto.randomUUID(),
        email: `rev-invalid-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const shortCommentRes = await user.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`,
        {
          body: buildReviewPayload(PILOT_LISTINGS.sahelPearl.id, crypto.randomUUID(), {
            comment: 'Trop court'
          })
        }
      );
      expect([400, 422]).toContain(shortCommentRes.status);
      expectApiError(shortCommentRes, shortCommentRes.status, [
        'VALIDATION_FAILED',
        'VALIDATION_ERROR'
      ]);

      const outOfRangeRatingRes = await user.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`,
        {
          body: buildReviewPayload(PILOT_LISTINGS.sahelPearl.id, crypto.randomUUID(), {
            overallRating: 6
          })
        }
      );
      expect([400, 422]).toContain(outOfRangeRatingRes.status);
      expectApiError(outOfRangeRatingRes, outOfRangeRatingRes.status, [
        'VALIDATION_FAILED',
        'VALIDATION_ERROR'
      ]);

      const missingReviewKeyRes = await user.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`,
        {
          omitIdempotencyKey: true,
          body: buildReviewPayload(PILOT_LISTINGS.sahelPearl.id, crypto.randomUUID())
        }
      );
      expectApiError(missingReviewKeyRes, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);

      const badReportCategoryRes = await user.webRequest('POST', '/api/v1/reports', {
        body: {
          ...buildReportPayload(PILOT_LISTINGS.canaanMarket.id),
          category: 'fake_reason'
        }
      });
      expect([400, 422]).toContain(badReportCategoryRes.status);
      expectApiError(badReportCategoryRes, badReportCategoryRes.status, [
        'VALIDATION_FAILED',
        'VALIDATION_ERROR'
      ]);

      const shortReportDescRes = await user.webRequest('POST', '/api/v1/reports', {
        body: buildReportPayload(PILOT_LISTINGS.canaanMarket.id, {
          description: 'short'
        })
      });
      expect([400, 422]).toContain(shortReportDescRes.status);
      expectApiError(shortReportDescRes, shortReportDescRes.status, [
        'VALIDATION_FAILED',
        'VALIDATION_ERROR'
      ]);

      const missingReportKeyRes = await user.webRequest('POST', '/api/v1/reports', {
        omitIdempotencyKey: true,
        body: buildReportPayload(PILOT_LISTINGS.canaanMarket.id)
      });
      expectApiError(missingReportKeyRes, 400, [
        'MISSING_OR_INVALID_IDEMPOTENCY_KEY',
        'VALIDATION_ERROR'
      ]);
    });

    it('blocks unauthenticated review/report spam (401) and server-side status/priority tampering', async () => {
      const visitor = signInAsVisitor(createE2EClient()).client;

      const anonReview = await visitor.webRequest(
        'POST',
        `/api/v1/listings/${PILOT_LISTINGS.sahelPearl.slug}/reviews`,
        {
          body: buildReviewPayload(PILOT_LISTINGS.sahelPearl.id, crypto.randomUUID())
        }
      );
      expectApiError(anonReview, 401, ['UNAUTHORIZED']);

      const anonReport = await visitor.webRequest('POST', '/api/v1/reports', {
        body: buildReportPayload(PILOT_LISTINGS.canaanMarket.id)
      });
      expectApiError(anonReport, 401, ['UNAUTHORIZED']);

      const user = createE2EClient();
      await signInAsUser(user, {
        userId: crypto.randomUUID(),
        email: `rep-tamper-${crypto.randomUUID()}@e2e.afrolink.test`
      });

      const tamperRes = await user.webRequest('POST', '/api/v1/reports', {
        body: {
          ...buildReportPayload(PILOT_LISTINGS.canaanMarket.id),
          status: 'resolved',
          priority: 'urgent'
        }
      });
      expect([200, 201, 400, 422]).toContain(tamperRes.status);
      if (tamperRes.status === 200 || tamperRes.status === 201) {
        const body = expectJsonStatus<Record<string, unknown>>(
          tamperRes,
          tamperRes.status
        );
        expect(body.status).toBe('open');
        if (body.priority !== undefined) {
          expect(body.priority).toBe('normal');
        }
      } else {
        expectApiError(tamperRes, tamperRes.status, [
          'VALIDATION_FAILED',
          'VALIDATION_ERROR'
        ]);
      }
    });
  });
});
