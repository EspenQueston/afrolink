import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { formatCityLabel } from '@afrolink/config/guangdong';
import { getListingMedia } from '@afrolink/config/media';
import {
  DomainError,
  encryptChatMessage,
  extractAfroLinkPreviewTarget,
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk,
  type StoredChatMessage
} from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { z } from '@afrolink/schemas';
import { getRequestContext, jsonErrorResponse, parseJsonBody } from '@/lib/api-helpers';
import { assertConversationParticipant, projectMessageForClient } from '@/lib/chat-service';

const sendMessageSchema = z.object({
  text: z.string().trim().max(4000).default(''),
  replyToMessageId: z.string().trim().min(1).max(120).nullable().optional(),
  attachmentUrl: z
    .string()
    .trim()
    .refine(
      (v) => v.startsWith('/api/v1/chat/media/') || v.startsWith('/uploads/chat/'),
      { message: 'Invalid attachment path.' }
    )
    .nullable()
    .optional(),
  attachmentMime: z.string().trim().max(80).nullable().optional(),
  attachmentSizeBytes: z.number().int().positive().max(26 * 1024 * 1024).nullable().optional(),
  locale: z.enum(['fr', 'en']).default('fr')
});

/** GET /api/v1/chat/[id]/messages — returns decrypted messages with quotes, previews & receipts. */
export async function GET(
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
    const url = new URL(request.url);
    const locale = resolvePublicLocale(url.searchParams.get('locale') ?? 'fr');

    const rawMessages = store.chatMessages.get(conv.id) ?? [];
    const messages = rawMessages.map((m) =>
      projectMessageForClient(m, conv, rawMessages, actor, locale)
    );

    const ctxListing = conv.listingSlug
      ? Array.from(store.listings.values()).find(
          (l) => l.slug.toLowerCase() === conv.listingSlug!.toLowerCase()
        )
      : undefined;
    const listingContext = ctxListing
      ? {
          slug: ctxListing.slug,
          title: ctxListing.commonName ?? ctxListing.officialName,
          subtitle: `${formatCityLabel(ctxListing.cityCode)} · ${ctxListing.districtName}`,
          imageUrl: getListingMedia(ctxListing.categoryKey, ctxListing.slug).imageUrl,
          categoryKey: ctxListing.categoryKey
        }
      : null;

    return NextResponse.json(
      {
        conversation: {
          id: conv.id,
          role,
          counterpartName: role === 'buyer' ? conv.partnerDisplayName : conv.buyerDisplayName,
          avatarUrl: conv.partnerAvatarUrl,
          listingSlug: conv.listingSlug,
          listingContext,
          status: conv.status,
          encrypted: true
        },
        messages
      },
      { status: 200, headers: { 'X-Request-Id': requestId, 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}

/** POST /api/v1/chat/[id]/messages — encrypts (AES-256-GCM) & sends a new message. */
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
    if (conv.status !== 'active') {
      throw new DomainError(
        'FORBIDDEN',
        403,
        'This conversation has been frozen by AfroLink moderation.'
      );
    }
    const parsed = sendMessageSchema.parse(await parseJsonBody(request));

    if (!parsed.text && !parsed.attachmentUrl) {
      throw new DomainError('VALIDATION_ERROR', 400, 'Message text or media attachment is required.');
    }

    const previewTarget = parsed.text ? extractAfroLinkPreviewTarget(parsed.text) : null;
    const messageType: StoredChatMessage['messageType'] = parsed.attachmentUrl
      ? 'media'
      : previewTarget
        ? 'link_card'
        : 'text';

    // When a message is purely an internal AfroLink URL, keep text empty so it renders cleanly as a visual card
    const isPureInternalLink = Boolean(
      previewTarget && /^(?:https?:\/\/[^\s]+)?\/(?:fr|en)\/(?:places|guides)\/[a-z0-9-]+\/?$/i.test(parsed.text.trim())
    );
    const storedText = isPureInternalLink ? '' : parsed.text;
    const enc = encryptChatMessage(storedText, conv.encryptedDek);
    const nowIso = new Date().toISOString();
    const profile = store.profiles.get(actor.userId);
    const senderName =
      role === 'partner'
        ? conv.partnerDisplayName
        : profile?.displayName ?? actor.email?.split('@')[0] ?? 'Vous';

    const newMsg: StoredChatMessage = {
      id: crypto.randomUUID(),
      conversationId: conv.id,
      senderUserId: actor.userId,
      senderName,
      senderRole: role,
      messageType,
      ciphertext: enc.ciphertext,
      iv: enc.iv,
      authTag: enc.authTag,
      replyToMessageId: parsed.replyToMessageId ?? null,
      attachmentUrl: parsed.attachmentUrl ?? null,
      attachmentMime: parsed.attachmentMime ?? null,
      attachmentSizeBytes: parsed.attachmentSizeBytes ?? null,
      afrolinkPreviewKind: previewTarget?.kind ?? null,
      afrolinkPreviewSlug: previewTarget?.slug ?? null,
      reactions: {},
      deliveredAt: nowIso,
      readAt: null,
      recalledAt: null,
      createdAt: nowIso
    };

    const list = store.chatMessages.get(conv.id) ?? [];
    list.push(newMsg);
    store.chatMessages.set(conv.id, list);
    conv.lastMessageAt = nowIso;
    if (role === 'buyer') conv.buyerLastReadAt = nowIso;
    else conv.partnerLastReadAt = nowIso;

    // Notify counterpart(s) in-app (both Buyer -> Partner and Partner -> Buyer)
    const recipientIds = new Set<string>();
    if (role === 'partner') {
      recipientIds.add(conv.buyerUserId);
    } else if (conv.organizationId) {
      const candidateEmails = new Set<string>();
      for (const claim of store.claims.values()) {
        if (claim.organizationId === conv.organizationId && claim.claimantUserId) {
          recipientIds.add(claim.claimantUserId);
        }
      }
      for (const sub of (store.partnerSubscriptions ?? new Map()).values()) {
        if (sub.organizationId === conv.organizationId && sub.email) {
          candidateEmails.add(sub.email.trim().toLowerCase());
        }
      }
      for (const listing of store.listings.values()) {
        if (listing.organizationId !== conv.organizationId) continue;
        for (const c of listing.contacts) {
          if (c.channel === 'email' && c.contactValue) {
            candidateEmails.add(c.contactValue.trim().toLowerCase());
          }
        }
      }
      if (candidateEmails.size > 0) {
        for (const prof of store.profiles.values()) {
          if (candidateEmails.has(prof.email.trim().toLowerCase())) {
            recipientIds.add(prof.id);
          }
        }
      }
    }
    recipientIds.delete(actor.userId);
    for (const recipientId of recipientIds) {
      store.notifications.unshift({
        id: crypto.randomUUID(),
        recipientUserId: recipientId,
        notificationType: 'chat_message',
        payload: {
          conversationId: conv.id,
          senderName,
          listingSlug: conv.listingSlug,
          preview: parsed.text ? parsed.text.slice(0, 80) : '📎 Média'
        },
        readAt: null,
        createdAt: nowIso
      });
    }

    persistMemoryStoreToDisk();

    return NextResponse.json(
      {
        message: projectMessageForClient(newMsg, conv, list, actor, parsed.locale)
      },
      { status: 201, headers: { 'X-Request-Id': requestId } }
    );
  } catch (err) {
    return jsonErrorResponse(err, requestId);
  }
}
