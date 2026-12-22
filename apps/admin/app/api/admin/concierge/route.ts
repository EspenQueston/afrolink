import crypto from 'node:crypto';
import {
  decryptChatMessage,
  encryptChatMessage,
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk,
  type StoredChatMessage
} from '@afrolink/database';
import { z } from '@afrolink/schemas';
import {
  adminErrorResponse,
  adminJsonResponse,
  getAdminRequestContext,
  parseAdminJsonBody
} from '@/lib/admin-api';

const replySchema = z.object({
  conversationId: z.string().trim().min(1).max(120),
  text: z.string().trim().min(1).max(4000)
});

/**
 * GET /api/admin/concierge
 * Lists all AfroLink Concierge conversations (unclaimed listings & market inquiries).
 * Strictly excludes private claimed-partner threads.
 */
export async function GET(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || !ctx.actor.staffRoles.some((r) => r === 'admin' || r === 'sales')) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();

    const items = [];
    for (const conv of store.chatConversations.values()) {
      if (conv.routingTarget !== 'admin_concierge') continue;
      const rawMsgs = store.chatMessages.get(conv.id) ?? [];
      const unreadCount = rawMsgs.filter(
        (m) => m.senderRole === 'buyer' && !m.readAt && !m.recalledAt
      ).length;

      const messages = rawMsgs.slice(-50).map((m) => {
        let text = '';
        try {
          text = m.recalledAt
            ? '[Recalled]'
            : decryptChatMessage({ ciphertext: m.ciphertext, iv: m.iv, authTag: m.authTag }, conv.encryptedDek);
        } catch {
          text = '';
        }
        return {
          id: m.id,
          senderName: m.senderName,
          senderRole: m.senderRole,
          messageType: m.messageType,
          text,
          createdAt: m.createdAt
        };
      });

      items.push({
        id: conv.id,
        buyerDisplayName: conv.buyerDisplayName,
        partnerDisplayName: conv.partnerDisplayName,
        listingSlug: conv.listingSlug,
        status: conv.status,
        unreadCount,
        lastMessageAt: conv.lastMessageAt,
        messages
      });
    }

    items.sort((a, b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt));
    return adminJsonResponse({ items }, 200, { 'X-Request-Id': ctx.requestId });
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}

/**
 * POST /api/admin/concierge
 * Sends a Concierge reply directly to the buyer and notifies them in-app.
 */
export async function POST(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || !ctx.actor.staffRoles.some((r) => r === 'admin' || r === 'sales')) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const parsed = replySchema.parse(await parseAdminJsonBody(request));

    const conv = store.chatConversations.get(parsed.conversationId);
    if (!conv || conv.routingTarget !== 'admin_concierge') {
      return adminJsonResponse(
        { error: 'NOT_FOUND', message: 'Concierge conversation not found.' },
        404,
        { 'X-Request-Id': ctx.requestId }
      );
    }

    const nowIso = new Date().toISOString();
    const enc = encryptChatMessage(parsed.text, conv.encryptedDek);
    const msgs = store.chatMessages.get(conv.id) ?? [];

    // Mark buyer messages as read
    for (const m of msgs) {
      if (m.senderRole === 'buyer' && !m.readAt) {
        m.readAt = nowIso;
      }
    }

    const replyMsg: StoredChatMessage = {
      id: crypto.randomUUID(),
      conversationId: conv.id,
      senderUserId: ctx.actor.userId,
      senderName: 'AfroLink Concierge',
      senderRole: 'partner',
      messageType: 'text',
      ciphertext: enc.ciphertext,
      iv: enc.iv,
      authTag: enc.authTag,
      replyToMessageId: null,
      attachmentUrl: null,
      attachmentMime: null,
      attachmentSizeBytes: null,
      afrolinkPreviewKind: null,
      afrolinkPreviewSlug: null,
      reactions: {},
      deliveredAt: nowIso,
      readAt: null,
      recalledAt: null,
      createdAt: nowIso
    };
    msgs.push(replyMsg);
    store.chatMessages.set(conv.id, msgs);
    conv.lastMessageAt = nowIso;
    conv.partnerLastReadAt = nowIso;

    store.notifications.unshift({
      id: crypto.randomUUID(),
      recipientUserId: conv.buyerUserId,
      notificationType: 'chat_message',
      payload: {
        conversationId: conv.id,
        senderName: 'AfroLink Concierge',
        listingSlug: conv.listingSlug,
        preview: parsed.text.slice(0, 80)
      },
      readAt: null,
      createdAt: nowIso
    });

    persistMemoryStoreToDisk();

    return adminJsonResponse(
      {
        message: {
          id: replyMsg.id,
          senderName: replyMsg.senderName,
          senderRole: replyMsg.senderRole,
          messageType: replyMsg.messageType,
          text: parsed.text,
          createdAt: replyMsg.createdAt
        }
      },
      201,
      { 'X-Request-Id': ctx.requestId }
    );
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}
