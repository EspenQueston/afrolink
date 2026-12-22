import { NextResponse } from 'next/server';
import {
  canRecallMessage,
  DomainError,
  encryptChatMessage,
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';
import { assertConversationParticipant } from '@/lib/chat-service';

/**
 * POST /api/v1/chat/[id]/messages/[msgId]/recall
 * Recalls a sent message strictly within 5 minutes (300s) of creation.
 * Overwrites ciphertext & removes media attachment so recalled content is wiped.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; msgId: string }> }
) {
  const { id, msgId } = await context.params;
  const { actor, requestId } = await getRequestContext(request);
  try {
    if (!actor || actor.isBlocked) {
      throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const { conv } = assertConversationParticipant(store.chatConversations.get(id), actor);

    const msgs = store.chatMessages.get(conv.id) ?? [];
    const target = msgs.find((m) => m.id === msgId);
    if (!target) {
      throw new DomainError('NOT_FOUND', 404, 'Message not found.');
    }
    if (target.senderUserId !== actor.userId) {
      throw new DomainError('FORBIDDEN', 403, 'You can only recall your own messages.');
    }
    if (target.recalledAt) {
      return NextResponse.json(
        { recalled: true, recalledAt: target.recalledAt },
        { status: 200, headers: { 'X-Request-Id': requestId } }
      );
    }
    if (!canRecallMessage(target.createdAt)) {
      throw new DomainError(
        'FORBIDDEN',
        403,
        'Recall window expired (5 minutes maximum).',
        { code: 'RECALL_WINDOW_EXPIRED' }
      );
    }

    const wiped = encryptChatMessage('', conv.encryptedDek);
    const nowIso = new Date().toISOString();
    target.ciphertext = wiped.ciphertext;
    target.iv = wiped.iv;
    target.authTag = wiped.authTag;
    target.attachmentUrl = null;
    target.attachmentMime = null;
    target.attachmentSizeBytes = null;
    target.afrolinkPreviewKind = null;
    target.afrolinkPreviewSlug = null;
    target.recalledAt = nowIso;

    persistMemoryStoreToDisk();

    return NextResponse.json(
      { recalled: true, id: target.id, recalledAt: nowIso },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
