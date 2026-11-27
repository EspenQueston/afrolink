import type { ContactChannel } from '@afrolink/schemas';
import {
  buildTrackedEmailMailto,
  buildTrackedWeChatMessage,
  buildTrackedWhatsAppUrl,
  maskContactValue
} from '@afrolink/utils';

const CONTACT_REVEALED_STATUSES = new Set([
  'accepted',
  'contacted',
  'quoted',
  'won',
  'lost'
]);

export interface PartnerLeadProjection {
  id: string;
  requestId: string;
  organizationId: string;
  status: string;
  creditCost: number;
  referenceCode: string;
  requestType: string;
  city: string;
  summaryNeed: string;
  preferredChannel: ContactChannel;
  maskedContact: string | null;
  requesterContact: string | null;
  verifiedContactValue: string | null;
  trackedMessage: string | null;
  whatsappUrl: string | null;
  wechatMessage: { wechatId: string; message: string; trackingRef: string } | null;
  mailtoUrl: string | null;
  expiresAt: string;
  acceptedAt: string | null;
}

/**
 * Projection sécurisée d'une affectation partenaire :
 * - Tant que l'affectation n'est pas acceptée (`offered`, `declined`, `expired`, `refunded`),
 *   les coordonnées du demandeur restent strictement masquées (`requesterContact: null`).
 * - Une fois acceptée, les coordonnées sont révélées avec un message prérempli portant `[Ref: AFL-...]`.
 */
export function projectLeadForPartner(params: {
  assignmentId: string;
  requestId: string;
  organizationId: string;
  assignmentStatus: string;
  creditCost: number;
  referenceCode: string;
  requestType: string;
  city: string;
  summaryNeed: string;
  preferredChannel: ContactChannel;
  verifiedContactPlaintext: string | null;
  expiresAt: string;
  acceptedAt: string | null;
}): PartnerLeadProjection {
  const isRevealed = CONTACT_REVEALED_STATUSES.has(params.assignmentStatus);
  const masked = params.verifiedContactPlaintext
    ? maskContactValue(params.verifiedContactPlaintext)
    : null;

  if (!isRevealed || !params.verifiedContactPlaintext) {
    return {
      id: params.assignmentId,
      requestId: params.requestId,
      organizationId: params.organizationId,
      status: params.assignmentStatus,
      creditCost: params.creditCost,
      referenceCode: params.referenceCode,
      requestType: params.requestType,
      city: params.city,
      summaryNeed: params.summaryNeed,
      preferredChannel: params.preferredChannel,
      maskedContact: masked,
      requesterContact: null,
      verifiedContactValue: null,
      trackedMessage: null,
      whatsappUrl: null,
      wechatMessage: null,
      mailtoUrl: null,
      expiresAt: params.expiresAt,
      acceptedAt: params.acceptedAt
    };
  }

  const intro = `Bonjour, suite à votre demande AfroLink (${params.requestType} - ${params.city})`;
  const trackedMessage = `${intro} [Ref: ${params.referenceCode}]`;
  const contact = params.verifiedContactPlaintext;
  const digitsOnly = contact.replace(/[^\d]/g, '');

  return {
    id: params.assignmentId,
    requestId: params.requestId,
    organizationId: params.organizationId,
    status: params.assignmentStatus,
    creditCost: params.creditCost,
    referenceCode: params.referenceCode,
    requestType: params.requestType,
    city: params.city,
    summaryNeed: params.summaryNeed,
    preferredChannel: params.preferredChannel,
    maskedContact: masked,
    requesterContact: contact,
    verifiedContactValue: contact,
    trackedMessage,
    whatsappUrl:
      !contact.includes('@') && digitsOnly.length >= 6
        ? buildTrackedWhatsAppUrl(contact, params.referenceCode, intro)
        : null,
    wechatMessage: buildTrackedWeChatMessage({
      wechatId: contact,
      trackingRef: params.referenceCode,
      introText: intro
    }),
    mailtoUrl: contact.includes('@')
      ? buildTrackedEmailMailto({
          email: contact,
          trackingRef: params.referenceCode,
          subject: 'Demande AfroLink',
          body: intro
        }).mailtoUrl
      : null,
    expiresAt: params.expiresAt,
    acceptedAt: params.acceptedAt
  };
}
