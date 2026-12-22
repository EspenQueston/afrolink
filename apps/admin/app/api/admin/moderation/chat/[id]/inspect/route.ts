import crypto from 'node:crypto';
import {
  decryptChatMessage,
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

const inspectSchema = z.object({
  reportId: z.string().trim().min(1).max(120),
  reason: z.string().trim().min(4).max(300).default('Moderation review of reported conversation.')
});

/**
 * POST /api/admin/moderation/chat/[id]/inspect
 * Break-Glass audited read-only decryption of an explicitly reported conversation.
 * Strictly requires admin or moderator role (AAL2) and writes an immutable audit log entry.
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
      return adminJsonResponse({ error: 'FORBIDDEN', message: 'Moderator/Admin role required.' }, 403, { 'X-Request-Id': ctx.requestId });
    }

    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const parsed = inspectSchema.parse(await parseAdminJsonBody(request));

    // Match full conversation ID or 8-char prefix from legacy report descriptions
    const conv =
      store.chatConversations.get(id) ??
      Array.from(store.chatConversations.values()).find((c) => c.id.startsWith(id));
    if (!conv) {
      return adminJsonResponse({ error: 'NOT_FOUND', message: 'Conversation not found.' }, 404, { 'X-Request-Id': ctx.requestId });
    }

    // Security invariant: only conversations with a real chat_abuse report may be inspected
    const report = store.reports.get(parsed.reportId);
    if (!report || report.category !== 'chat_abuse') {
      return adminJsonResponse(
        { error: 'FORBIDDEN', message: 'Break-glass inspection requires an active chat_abuse report.' },
        403,
        { 'X-Request-Id': ctx.requestId }
      );
    }

    const rawMessages = store.chatMessages.get(conv.id) ?? [];
    const decrypted = rawMessages.slice(-40).map((m) => {
      let text = '';
      try {
        text = decryptChatMessage(
          { ciphertext: m.ciphertext, iv: m.iv, authTag: m.authTag },
          conv.encryptedDek
        );
      } catch {
        text = '[Encrypted message unavailable]';
      }
      return {
        id: m.id,
        senderName: m.senderName,
        senderRole: m.senderRole,
        messageType: m.messageType,
        text: m.recalledAt ? '[Recalled by sender]' : text,
        hasAttachment: Boolean(m.attachmentUrl),
        createdAt: m.createdAt
      };
    });

    // Mandatory immutable Break-Glass audit log
    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: ctx.actor.userId,
      actorRole: ctx.actor.staffRoles[0] ?? 'moderator',
      action: 'chat.moderation_inspected',
      resourceType: 'chat_conversation',
      resourceId: conv.id,
      requestId: ctx.requestId,
      ipTruncated: null,
      beforeRedacted: null,
      afterRedacted: {
        reportId: parsed.reportId,
        reason: parsed.reason,
        messagesViewed: decrypted.length
      },
      createdAt: new Date().toISOString()
    });
    persistMemoryStoreToDisk();

    return adminJsonResponse(
      {
        conversation: {
          id: conv.id,
          buyerDisplayName: conv.buyerDisplayName,
          partnerDisplayName: conv.partnerDisplayName,
          status: conv.status
        },
        messages: decrypted
      },
      200,
      { 'X-Request-Id': ctx.requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}
