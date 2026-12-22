import type { RequestActor } from '@afrolink/auth';
import { getListingMedia, getGuideMedia } from '@afrolink/config/media';
import {
  canRecallMessage,
  decryptChatMessage,
  DomainError,
  getMemoryStore,
  type StoredChatConversation,
  type StoredChatMessage
} from '@afrolink/database';
import type { PublicLocale } from '@afrolink/i18n';

export interface ChatLinkPreview {
  kind: 'place' | 'guide';
  slug: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  badge: string;
  href: string;
}

export interface ChatMessageDto {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderName: string;
  senderRole: 'buyer' | 'partner';
  isMine: boolean;
  messageType: 'text' | 'media' | 'link_card' | 'system';
  text: string;
  replyTo: {
    id: string;
    senderName: string;
    snippet: string;
    recalled: boolean;
  } | null;
  attachment: {
    url: string;
    mime: string;
    sizeBytes: number | null;
    kind: 'image' | 'video';
  } | null;
  linkPreview: ChatLinkPreview | null;
  reactions: Record<string, string[]>;
  deliveredAt: string;
  readAt: string | null;
  recalledAt: string | null;
  canRecall: boolean;
  createdAt: string;
}

export function getParticipantRole(
  conv: StoredChatConversation,
  actor: RequestActor
): 'buyer' | 'partner' | null {
  if (conv.buyerUserId === actor.userId) return 'buyer';
  // Case 1 & 3: Unclaimed / Concierge conversations are handled by AfroLink staff (isolated from claimed partner threads)
  if (
    conv.routingTarget === 'admin_concierge' &&
    actor.staffRoles.some((r) => r === 'admin' || r === 'sales')
  ) {
    return 'partner';
  }
  // Case 2: Claimed partner conversations are strictly exclusive to the partner organization
  if (
    conv.organizationId &&
    actor.orgMemberships.some((m) => m.organizationId === conv.organizationId)
  ) {
    return 'partner';
  }
  return null;
}

export function assertConversationParticipant(
  conv: StoredChatConversation | undefined,
  actor: RequestActor
): { conv: StoredChatConversation; role: 'buyer' | 'partner' } {
  if (!conv) {
    throw new DomainError('NOT_FOUND', 404, 'Conversation not found.');
  }
  const role = getParticipantRole(conv, actor);
  if (!role) {
    throw new DomainError('FORBIDDEN', 403, 'You are not a participant of this conversation.');
  }
  return { conv, role };
}

export function resolveInternalLinkPreview(
  kind: 'place' | 'guide' | null,
  slug: string | null,
  locale: PublicLocale
): ChatLinkPreview | null {
  if (!kind || !slug) return null;
  const store = getMemoryStore();

  if (kind === 'place') {
    const listing = Array.from(store.listings.values()).find(
      (l) => l.slug.toLowerCase() === slug.toLowerCase() && l.status === 'published'
    );
    if (!listing) return null;
    const tr = listing.translations[locale] ?? listing.translations.fr ?? listing.translations.en;
    const media = getListingMedia(listing.categoryKey, listing.slug);
    return {
      kind: 'place',
      slug: listing.slug,
      title: listing.commonName ?? tr?.title ?? listing.officialName,
      subtitle: `${listing.cityCode.toUpperCase()} · ${listing.categoryKey}`,
      imageUrl: media.imageUrl,
      badge: listing.categoryKey,
      href: `/${locale}/places/${listing.slug}`
    };
  }

  const guide = store.guides.get(slug);
  if (!guide || guide.status !== 'published') return null;
  const gtr = guide.translations[locale] ?? guide.translations.fr ?? guide.translations.en;
  const gMedia = getGuideMedia(guide.cityCode ?? 'guangzhou');
  return {
    kind: 'guide',
    slug: guide.slug,
    title: gtr?.title ?? guide.slug,
    subtitle: locale === 'en' ? 'AfroLink Practical Guide' : 'Guide pratique AfroLink',
    imageUrl: gMedia.imageUrl,
    badge: 'Guide',
    href: `/${locale}/guides/${guide.slug}`
  };
}

export function safeDecrypt(msg: StoredChatMessage, wrappedDek: string): string {
  if (msg.recalledAt) return '';
  try {
    return decryptChatMessage(
      { ciphertext: msg.ciphertext, iv: msg.iv, authTag: msg.authTag },
      wrappedDek
    );
  } catch {
    return '';
  }
}

export function projectMessageForClient(
  msg: StoredChatMessage,
  conv: StoredChatConversation,
  allMessages: StoredChatMessage[],
  actor: RequestActor,
  locale: PublicLocale
): ChatMessageDto {
  const text = safeDecrypt(msg, conv.encryptedDek);
  const isMine = msg.senderUserId === actor.userId;

  let replyTo: ChatMessageDto['replyTo'] = null;
  if (msg.replyToMessageId) {
    const target = allMessages.find((m) => m.id === msg.replyToMessageId);
    if (target) {
      const targetText = safeDecrypt(target, conv.encryptedDek);
      replyTo = {
        id: target.id,
        senderName: target.senderName,
        snippet: target.recalledAt
          ? locale === 'en'
            ? 'Message recalled'
            : 'Message retiré'
          : targetText.slice(0, 120) || (target.attachmentMime?.startsWith('video/') ? '🎬 Vidéo' : '📷 Photo'),
        recalled: Boolean(target.recalledAt)
      };
    }
  }

  const attachment =
    !msg.recalledAt && msg.attachmentUrl && msg.attachmentMime
      ? {
          url: msg.attachmentUrl,
          mime: msg.attachmentMime,
          sizeBytes: msg.attachmentSizeBytes,
          kind: (msg.attachmentMime.startsWith('video/') ? 'video' : 'image') as 'image' | 'video'
        }
      : null;

  const linkPreview = !msg.recalledAt
    ? resolveInternalLinkPreview(msg.afrolinkPreviewKind, msg.afrolinkPreviewSlug, locale)
    : null;

  return {
    id: msg.id,
    conversationId: msg.conversationId,
    senderUserId: msg.senderUserId,
    senderName: msg.senderName,
    senderRole: msg.senderRole,
    isMine,
    messageType: msg.messageType,
    text,
    replyTo,
    attachment,
    linkPreview,
    reactions: msg.reactions ?? {},
    deliveredAt: msg.deliveredAt,
    readAt: msg.readAt,
    recalledAt: msg.recalledAt,
    canRecall: isMine && !msg.recalledAt && canRecallMessage(msg.createdAt),
    createdAt: msg.createdAt
  };
}
