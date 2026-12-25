import crypto from 'node:crypto';
import { getGuideMedia, getListingMedia } from '@afrolink/config/media';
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

const markReadSchema = z.object({
  conversationId: z.string().trim().min(1).max(120)
});

export interface AdminChatLinkPreview {
  kind: 'place' | 'guide';
  slug: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  badge: string;
  href: string;
}

function resolveAdminLinkPreview(
  kind: 'place' | 'guide' | null,
  slug: string | null
): AdminChatLinkPreview | null {
  if (!kind || !slug) return null;
  const store = getMemoryStore();

  if (kind === 'place') {
    const listing = Array.from(store.listings.values()).find(
      (l) => l.slug.toLowerCase() === slug.toLowerCase()
    );
    if (!listing) return null;
    const tr = listing.translations.en ?? listing.translations.fr;
    const media = getListingMedia(listing.categoryKey, listing.slug);
    return {
      kind: 'place',
      slug: listing.slug,
      title: listing.commonName ?? tr?.title ?? listing.officialName,
      subtitle: `${listing.cityCode.toUpperCase()} · ${listing.categoryKey}`,
      imageUrl: media.imageUrl,
      badge: listing.categoryKey,
      href: `/en/places/${listing.slug}`
    };
  }

  const guide = store.guides.get(slug);
  if (!guide) return null;
  const gtr = guide.translations.en ?? guide.translations.fr;
  const gMedia = getGuideMedia(guide.cityCode ?? 'guangzhou');
  return {
    kind: 'guide',
    slug: guide.slug,
    title: gtr?.title ?? guide.slug,
    subtitle: 'AfroLink Practical Guide',
    imageUrl: gMedia.imageUrl,
    badge: 'Guide',
    href: `/en/guides/${guide.slug}`
  };
}

/**
 * GET /api/admin/concierge
 * Lists all AfroLink Messaging conversations (unclaimed listings & market inquiries).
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

      const messages = rawMsgs.slice(-60).map((m) => {
        let text = '';
        try {
          text = m.recalledAt
            ? '[Recalled]'
            : decryptChatMessage(
                { ciphertext: m.ciphertext, iv: m.iv, authTag: m.authTag },
                conv.encryptedDek
              );
        } catch {
          text = '';
        }

        const linkPreview = m.recalledAt
          ? null
          : resolveAdminLinkPreview(m.afrolinkPreviewKind, m.afrolinkPreviewSlug);

        const attachment =
          !m.recalledAt && m.attachmentUrl
            ? {
                url: m.attachmentUrl,
                mime: m.attachmentMime ?? 'application/octet-stream',
                kind: (m.attachmentMime?.startsWith('video/') ? 'video' : 'image') as
                  | 'image'
                  | 'video'
              }
            : null;

        return {
          id: m.id,
          senderName: m.senderName,
          senderRole: m.senderRole,
          messageType: m.messageType,
          text,
          linkPreview,
          attachment,
          deliveredAt: m.deliveredAt,
          readAt: m.readAt,
          recalledAt: m.recalledAt,
          createdAt: m.createdAt
        };
      });

      const listingContext = conv.listingSlug
        ? resolveAdminLinkPreview('place', conv.listingSlug)
        : null;

      items.push({
        id: conv.id,
        buyerDisplayName: conv.buyerDisplayName,
        partnerDisplayName: conv.partnerDisplayName,
        listingSlug: conv.listingSlug,
        listingContext,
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
 * PATCH /api/admin/concierge
 * Marks buyer messages in a thread as read when opened by staff.
 */
export async function PATCH(request: Request) {
  const ctx = await getAdminRequestContext(request);
  try {
    if (!ctx.actor || !ctx.actor.staffRoles.some((r) => r === 'admin' || r === 'sales')) {
      return adminJsonResponse({ error: 'FORBIDDEN' }, 403, { 'X-Request-Id': ctx.requestId });
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const parsed = markReadSchema.parse(await parseAdminJsonBody(request));
    const conv = store.chatConversations.get(parsed.conversationId);
    if (!conv || conv.routingTarget !== 'admin_concierge') {
      return adminJsonResponse({ error: 'NOT_FOUND' }, 404, { 'X-Request-Id': ctx.requestId });
    }
    const msgs = store.chatMessages.get(conv.id) ?? [];
    const nowIso = new Date().toISOString();
    let updated = 0;
    for (const m of msgs) {
      if (m.senderRole === 'buyer' && !m.readAt) {
        m.readAt = nowIso;
        updated += 1;
      }
    }
    if (updated > 0) {
      conv.partnerLastReadAt = nowIso;
      persistMemoryStoreToDisk();
    }
    return adminJsonResponse({ ok: true, updated }, 200, { 'X-Request-Id': ctx.requestId });
  } catch (err) {
    return adminErrorResponse(err, ctx.requestId);
  }
}

/**
 * POST /api/admin/concierge
 * Sends a reply directly to the buyer and notifies them in-app.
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
        { error: 'NOT_FOUND', message: 'Conversation not found.' },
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
      senderName: 'AfroLink Support',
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
        senderName: 'AfroLink Support',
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
          linkPreview: null,
          attachment: null,
          deliveredAt: replyMsg.deliveredAt,
          readAt: replyMsg.readAt,
          recalledAt: null,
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
