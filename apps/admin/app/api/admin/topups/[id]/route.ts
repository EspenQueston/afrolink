import crypto from 'node:crypto';
import {
  DomainError,
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { z } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  parseAdminJsonBody
} from '@/lib/admin-api';

const reviewTopUpSchema = z.object({
  action: z.enum(['approve', 'reject']),
  reviewNote: z.string().trim().max(300).optional()
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { requestId, actor } = await getAdminRequestContext(request);
  try {
    if (
      !actor ||
      (!actor.staffRoles.includes('admin') && !actor.staffRoles.includes('sales'))
    ) {
      throw new DomainError('FORBIDDEN', 403, 'Billing permission required.');
    }
    const { id } = await context.params;
    const parsed = reviewTopUpSchema.parse(await parseAdminJsonBody(request));

    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const req = store.creditTopUpRequests.get(id);
    if (!req) {
      throw new DomainError('NOT_FOUND', 404, 'Credit top-up request not found.');
    }
    if (req.status !== 'pending') {
      throw new DomainError('CONFLICT', 409, `Top-up request already ${req.status}.`);
    }

    const nowIso = new Date().toISOString();
    req.status = parsed.action === 'approve' ? 'approved' : 'rejected';
    req.reviewNote = parsed.reviewNote?.trim() || null;
    req.reviewedBy = actor.userId;
    req.reviewedAt = nowIso;
    req.updatedAt = nowIso;

    let newBalance = store.creditWallets.get(req.organizationId) ?? 0;

    if (parsed.action === 'approve') {
      const ledgerKey = `topup-approve-${req.id}`;
      const alreadyCredited = store.creditLedger.some((e) => e.idempotencyKey === ledgerKey);
      if (!alreadyCredited) {
        newBalance += req.credits;
        store.creditWallets.set(req.organizationId, newBalance);
        store.creditLedger.unshift({
          id: crypto.randomUUID(),
          organizationId: req.organizationId,
          delta: req.credits,
          entryReason: 'b2b_invoice_topup',
          requestAssignmentId: null,
          idempotencyKey: ledgerKey,
          externalRef: req.referenceCode,
          createdBy: actor.userId,
          createdAt: nowIso
        });
      }
    }

    // Notify partner in real time
    store.notifications.unshift({
      id: crypto.randomUUID(),
      recipientUserId: req.userId,
      notificationType: parsed.action === 'approve' ? 'credits_topped_up' : 'credits_topup_rejected',
      payload: {
        referenceCode: req.referenceCode,
        credits: req.credits,
        newBalance,
        reviewNote: req.reviewNote,
        href: '/partner'
      },
      readAt: null,
      createdAt: nowIso
    });

    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: actor.userId,
      actorRole: actor.staffRoles[0] ?? 'admin',
      action: parsed.action === 'approve' ? 'credits.topup_approved' : 'credits.topup_rejected',
      resourceType: 'credit_topup',
      resourceId: req.id,
      requestId,
      ipTruncated: null,
      beforeRedacted: { status: 'pending' },
      afterRedacted: {
        status: req.status,
        credits: req.credits,
        organizationId: req.organizationId,
        newBalance
      },
      createdAt: nowIso
    });
    persistMemoryStoreToDisk();

    return adminJsonResponse(
      { ok: true, topUp: req, newBalance },
      200,
      { 'X-Request-Id': requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, requestId);
  }
}
