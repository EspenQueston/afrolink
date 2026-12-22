import { NextResponse } from 'next/server';
import {
  DomainError,
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk
} from '@afrolink/database';
import { z } from '@afrolink/schemas';
import { getRequestContext, jsonErrorResponse, parseJsonBody } from '@/lib/api-helpers';
import { assertConversationParticipant } from '@/lib/chat-service';

const reactSchema = z.object({
  emoji: z.string().trim().min(1).max(8)
});

/** POST /api/v1/chat/[id]/messages/[msgId]/react — toggles an emoji reaction on a message. */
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

    const parsed = reactSchema.parse(await parseJsonBody(request));
    const msgs = store.chatMessages.get(conv.id) ?? [];
    const target = msgs.find((m) => m.id === msgId);
    if (!target || target.recalledAt) {
      throw new DomainError('NOT_FOUND', 404, 'Message not found.');
    }

    if (!target.reactions) target.reactions = {};
    const list = new Set(target.reactions[parsed.emoji] ?? []);
    if (list.has(actor.userId)) {
      list.delete(actor.userId);
    } else {
      list.add(actor.userId);
    }
    if (list.size === 0) {
      delete target.reactions[parsed.emoji];
    } else {
      target.reactions[parsed.emoji] = Array.from(list);
    }

    persistMemoryStoreToDisk();

    return NextResponse.json(
      { id: target.id, reactions: target.reactions },
      { status: 200, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
