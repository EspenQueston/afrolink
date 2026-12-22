import { NextResponse } from 'next/server';
import {
  DomainError,
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { getRequestContext, jsonErrorResponse } from '@/lib/api-helpers';
import { assertConversationParticipant } from '@/lib/chat-service';

/** POST /api/v1/chat/[id]/read — marks counterpart messages as read (✓✓). */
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
    const { conv, role } = assertConversationParticipant(store.chatConversations.get(id), actor);

    const nowIso = new Date().toISOString();
    const msgs = store.chatMessages.get(conv.id) ?? [];
    let markedCount = 0;

    for (const m of msgs) {
      if (m.senderUserId !== actor.userId && !m.readAt) {
        m.readAt = nowIso;
        markedCount += 1;
      }
    }

    if (role === 'buyer') conv.buyerLastReadAt = nowIso;
    else conv.partnerLastReadAt = nowIso;

    if (markedCount > 0) {
      persistMemoryStoreToDisk();
    }

    return NextResponse.json(
      { ok: true, markedCount, readAt: nowIso },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
