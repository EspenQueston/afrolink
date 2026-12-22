import crypto from 'node:crypto';
import { getMemoryStore, persistMemoryStoreToDisk, syncMemoryStoreFromDisk } from '@afrolink/database';
import { z } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  parseAdminJsonBody
} from '@/lib/admin-api';

const freezeSchema = z.object({
  freeze: z.boolean().default(true),
  reason: z.string().trim().min(3).max(300).default('Frozen by AfroLink Moderation.')
});

/**
 * POST /api/admin/moderation/chat/[id]/freeze
 * Freezes (suspends) or reactivates a reported chat conversation and records an audit log.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const ctx = await getAdminRequestContext(request);
  try {
    if (
      !ctx.actor ||
      !ctx.actor.staffRoles.some((r) => r === 'admin' || r === 'moderator')
    ) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }

    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const parsed = freezeSchema.parse(await parseAdminJsonBody(request));

    const conv =
      store.chatConversations.get(id) ??
      Array.from(store.chatConversations.values()).find((c) => c.id.startsWith(id));
    if (!conv) {
      return adminJsonResponse({ error: 'NOT_FOUND', message: 'Conversation not found.' }, 404, { 'X-Request-Id': ctx.requestId });
    }

    const prevStatus = conv.status;
    conv.status = parsed.freeze ? 'blocked' : 'active';

    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: ctx.actor.userId,
      actorRole: ctx.actor.staffRoles[0] ?? 'moderator',
      action: parsed.freeze ? 'chat.frozen' : 'chat.unfrozen',
      resourceType: 'chat_conversation',
      resourceId: conv.id,
      requestId: ctx.requestId,
      ipTruncated: null,
      beforeRedacted: { status: prevStatus },
      afterRedacted: { status: conv.status, reason: parsed.reason },
      createdAt: new Date().toISOString()
    });
    persistMemoryStoreToDisk();

    return adminJsonResponse({ conversationId: conv.id, status: conv.status }, 200, { 'X-Request-Id': ctx.requestId });
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}
