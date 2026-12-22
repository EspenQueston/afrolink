import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  DomainError,
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { z } from '@afrolink/schemas';
import { getRequestContext, jsonErrorResponse, parseJsonBody } from '@/lib/api-helpers';
import { notifyAdminCriticalEvent } from '@/lib/booking-email';
import { assertConversationParticipant } from '@/lib/chat-service';

const reportSchema = z.object({
  reason: z.string().trim().min(3).max(500).default('Suspicious or abusive conversation.')
});

/**
 * POST /api/v1/chat/[id]/report
 * Submits a moderation report for an encrypted conversation into the Admin Moderation queue.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { actor, requestId } = await getRequestContext(request);
  try {
    if (!actor || actor.isBlocked) {
      throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const { conv } = assertConversationParticipant(store.chatConversations.get(id), actor);
    const parsed = reportSchema.parse(await parseJsonBody(request));

    const reportId = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    store.reports.set(reportId, {
      id: reportId,
      entityType: 'partner',
      entityId: conv.organizationId ?? conv.id,
      reporterUserId: actor.userId,
      category: 'chat_abuse',
      description: `[Chat ${conv.id} · ${conv.partnerDisplayName}] ${parsed.reason}`,
      status: 'open',
      createdAt: nowIso
    });

    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: actor.userId,
      actorRole: 'user',
      action: 'chat.reported',
      resourceType: 'chat_conversation',
      resourceId: conv.id,
      requestId,
      ipTruncated: null,
      beforeRedacted: null,
      afterRedacted: { reportId, partner: conv.partnerDisplayName, reason: parsed.reason.slice(0, 140) },
      createdAt: nowIso
    });

    persistMemoryStoreToDisk();

    void notifyAdminCriticalEvent({
      category: 'Signalement Chat',
      title: `Conversation signalée · ${conv.partnerDisplayName}`,
      details: [
        `Conversation ID : ${conv.id}`,
        `Motif : ${parsed.reason}`,
        `Signalé par : ${actor.email ?? actor.userId}`
      ],
      adminPath: '/moderation',
      idempotencyKey: `adm-chat-rep-${reportId}`
    });

    return NextResponse.json(
      { reported: true, reportId },
      { status: 201, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
