import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getListingMedia } from '@afrolink/config/media';
import {
  DomainError,
  encryptChatMessage,
  generateWrappedConversationDek,
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk,
  type StoredChatConversation,
  type StoredChatMessage
} from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { z } from '@afrolink/schemas';
import { getRequestContext, jsonErrorResponse, parseJsonBody } from '@/lib/api-helpers';
import { getParticipantRole, safeDecrypt } from '@/lib/chat-service';

const createConvSchema = z.object({
  listingSlug: z.string().trim().min(1).max(160).optional(),
  listingId: z.string().trim().min(1).max(160).optional(),
  organizationId: z.string().trim().min(1).max(160).optional()
});

/** GET /api/v1/chat/conversations — lists all encrypted conversations for the signed-in user. */
export async function GET(request: Request) {
  const { actor, requestId } = await getRequestContext(request);
  try {
    if (!actor || actor.isBlocked) {
      throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const url = new URL(request.url);
    const locale = resolvePublicLocale(url.searchParams.get('locale') ?? 'fr');

    const items = [];
    let totalUnread = 0;

    for (const conv of store.chatConversations.values()) {
      const role = getParticipantRole(conv, actor);
      if (!role) continue;
      const msgs = store.chatMessages.get(conv.id) ?? [];
      const lastMsg = msgs[msgs.length - 1] ?? null;
      const unreadCount = msgs.filter(
        (m) => m.senderUserId !== actor.userId && !m.readAt && !m.recalledAt
      ).length;
      totalUnread += unreadCount;

      let lastPreview = locale === 'en' ? 'Encrypted conversation' : 'Conversation chiffrée';
      if (lastMsg) {
        if (lastMsg.recalledAt) {
          lastPreview = locale === 'en' ? 'Message recalled' : 'Message retiré';
        } else {
          const dec = safeDecrypt(lastMsg, conv.encryptedDek);
          lastPreview =
            dec.slice(0, 90) ||
            (lastMsg.attachmentMime?.startsWith('video/') ? '🎬 Vidéo' : '📷 Photo');
        }
      }

      items.push({
        id: conv.id,
        role,
        counterpartName: role === 'buyer' ? conv.partnerDisplayName : conv.buyerDisplayName,
        avatarUrl: conv.partnerAvatarUrl,
        listingSlug: conv.listingSlug,
        lastMessagePreview: lastPreview,
        lastMessageAt: conv.lastMessageAt,
        unreadCount,
        encrypted: true
      });
    }

    items.sort((a, b) => Date.parse(b.lastMessageAt) - Date.parse(a.lastMessageAt));

    return NextResponse.json(
      { items, totalUnread },
      { status: 200, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

/** POST /api/v1/chat/conversations — opens or resumes an AES-256-GCM encrypted conversation. */
export async function POST(request: Request) {
  const { actor, requestId } = await getRequestContext(request);
  try {
    if (!actor || actor.isBlocked) {
      throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
    }
    syncMemoryStoreFromDisk();
    const store = getMemoryStore();
    const parsed = createConvSchema.parse(await parseJsonBody(request));

    const listing = parsed.listingId
      ? store.listings.get(parsed.listingId)
      : parsed.listingSlug
        ? Array.from(store.listings.values()).find(
            (l) => l.slug.toLowerCase() === parsed.listingSlug!.toLowerCase()
          )
        : undefined;

    const orgId = parsed.organizationId ?? listing?.organizationId ?? null;
    const org = orgId ? store.organizations.get(orgId) : undefined;
    const partnerName =
      org?.displayName ?? listing?.commonName ?? listing?.officialName ?? 'Partenaire AfroLink';

    // Helper: append an auto-sent Pinterest-style rich listing preview card (deduped within 5 minutes)
    const maybeAppendListingCard = (
      targetConv: StoredChatConversation,
      targetListingSlug: string | null
    ) => {
      if (!targetListingSlug) return;
      const msgs = store.chatMessages.get(targetConv.id) ?? [];
      const fiveMinAgo = Date.now() - 5 * 60 * 1000;
      const recentlySent = msgs.some(
        (m) =>
          m.messageType === 'link_card' &&
          m.afrolinkPreviewSlug === targetListingSlug &&
          !m.recalledAt &&
          Date.parse(m.createdAt) >= fiveMinAgo
      );
      if (recentlySent) return;
      const cardNow = new Date().toISOString();
      const cardEnc = encryptChatMessage('', targetConv.encryptedDek);
      const senderProf = store.profiles.get(actor.userId);
      const cardMsg: StoredChatMessage = {
        id: crypto.randomUUID(),
        conversationId: targetConv.id,
        senderUserId: actor.userId,
        senderName: senderProf?.displayName ?? actor.email?.split('@')[0] ?? 'Vous',
        senderRole: 'buyer',
        messageType: 'link_card',
        ciphertext: cardEnc.ciphertext,
        iv: cardEnc.iv,
        authTag: cardEnc.authTag,
        replyToMessageId: null,
        attachmentUrl: null,
        attachmentMime: null,
        attachmentSizeBytes: null,
        afrolinkPreviewKind: 'place',
        afrolinkPreviewSlug: targetListingSlug,
        reactions: {},
        deliveredAt: cardNow,
        readAt: null,
        recalledAt: null,
        createdAt: cardNow
      };
      msgs.push(cardMsg);
      store.chatMessages.set(targetConv.id, msgs);
      targetConv.lastMessageAt = cardNow;
    };

    // Reuse existing active conversation between this buyer & partner/listing
    const existing = Array.from(store.chatConversations.values()).find(
      (c) =>
        c.buyerUserId === actor.userId &&
        ((orgId && c.organizationId === orgId) || (listing && c.listingId === listing.id))
    );
    if (existing) {
      if (listing?.slug) {
        existing.listingSlug = listing.slug;
        existing.listingId = listing.id;
        maybeAppendListingCard(existing, listing.slug);
        persistMemoryStoreToDisk();
      }
      return NextResponse.json(
        { conversation: { id: existing.id, partnerDisplayName: existing.partnerDisplayName, listingSlug: existing.listingSlug } },
        { status: 200, headers: { 'X-Request-Id': requestId } }
      );
    }

    const profile = store.profiles.get(actor.userId);
    const nowIso = new Date().toISOString();
    const wrappedDek = generateWrappedConversationDek();
    const convId = crypto.randomUUID();

    const conv: StoredChatConversation = {
      id: convId,
      buyerUserId: actor.userId,
      buyerDisplayName: profile?.displayName ?? actor.email?.split('@')[0] ?? 'Acheteur AfroLink',
      organizationId: orgId,
      listingId: listing?.id ?? null,
      listingSlug: listing?.slug ?? null,
      partnerDisplayName: partnerName,
      partnerAvatarUrl: listing
        ? getListingMedia(listing.categoryKey, listing.slug).imageUrl
        : null,
      encryptedDek: wrappedDek,
      status: 'active',
      lastMessageAt: nowIso,
      buyerLastReadAt: nowIso,
      partnerLastReadAt: null,
      createdAt: nowIso
    };

    // Welcome encrypted system message
    const welcomeText = `🔒 Conversation chiffrée avec ${partnerName}.`;
    const enc = encryptChatMessage(welcomeText, wrappedDek);
    const welcomeMsg: StoredChatMessage = {
      id: crypto.randomUUID(),
      conversationId: convId,
      senderUserId: actor.userId,
      senderName: 'AfroLink',
      senderRole: 'partner',
      messageType: 'system',
      ciphertext: enc.ciphertext,
      iv: enc.iv,
      authTag: enc.authTag,
      replyToMessageId: null,
      attachmentUrl: null,
      attachmentMime: null,
      attachmentSizeBytes: null,
      afrolinkPreviewKind: listing ? 'place' : null,
      afrolinkPreviewSlug: listing?.slug ?? null,
      reactions: {},
      deliveredAt: nowIso,
      readAt: nowIso,
      recalledAt: null,
      createdAt: nowIso
    };

    store.chatConversations.set(convId, conv);
    store.chatMessages.set(convId, [welcomeMsg]);
    if (listing?.slug) {
      maybeAppendListingCard(conv, listing.slug);
    }
    persistMemoryStoreToDisk();

    return NextResponse.json(
      { conversation: { id: conv.id, partnerDisplayName: conv.partnerDisplayName, listingSlug: conv.listingSlug } },
      { status: 201, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
