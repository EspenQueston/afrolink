import fs from 'node:fs';
import path from 'node:path';
import type {
  ContactChannel,
  CreditRefundReason,
  PilotCityCode,
  RequestStatus,
  RequestType,
  StaffRoleKey,
  TrustLevel
} from '@afrolink/schemas';
import type { SupportedLocale } from '@afrolink/i18n';
import type { SourcingTripInternal } from '@afrolink/domain';
import {
  createInitialSeedGuides,
  createInitialSeedListings,
  createInitialSeedOrganizations,
  type StoredGuide,
  type StoredListing,
  type StoredOrganization
} from './seed-data';

export interface StoredProfile {
  id: string;
  email: string;
  displayName: string;
  preferredLocale: SupportedLocale;
  countryCode: string | null;
  avatarUrl?: string | null;
  phoneE164?: string | null;
  preferredChannel: ContactChannel;
  notificationPreferences: Record<string, unknown>;
  isBlocked: boolean;
  deletionRequestedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoredUserConsent {
  id: string;
  userId: string;
  consentType: string;
  policyVersion: string;
  granted: boolean;
  grantedAt: string;
  revokedAt: string | null;
}

export interface StoredFavorite {
  userId: string;
  listingId: string;
  collectionName: string;
  createdAt: string;
}

export interface StoredServiceRequest {
  id: string;
  referenceCode: string;
  requesterId: string;
  requestType: RequestType;
  city: PilotCityCode;
  targetDateStart: string;
  targetDateEnd: string | null;
  budgetMinUsd: number | null;
  budgetMaxUsd: number | null;
  preferredLanguage: SupportedLocale;
  preferredChannel: ContactChannel;
  urgencyDays: number;
  summaryNeed: string;
  details: Record<string, unknown>;
  verifiedContactEncrypted: string | null;
  contactVerifiedAt: string | null;
  status: RequestStatus;
  routingAmbiguityReason?: string | null;
  routingSuggestedOrgIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface StoredContactChallenge {
  challengeId: string;
  requestId: string;
  userId: string;
  channel: ContactChannel;
  contactValue: string;
  code: string;
  attempts: number;
  expiresAt: number;
  verified: boolean;
}

export interface StoredRequestConsent {
  requestId: string;
  maxRecipients: number;
  policyVersion: string;
  consentTextHash: string;
  grantedAt: string;
}

export interface StoredRequestAssignment {
  id: string;
  requestId: string;
  organizationId: string;
  creditCost: number;
  status:
    | 'offered'
    | 'accepted'
    | 'declined'
    | 'expired'
    | 'contacted'
    | 'quoted'
    | 'won'
    | 'lost'
    | 'refunded';
  expiresAt: string;
  acceptedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoredRequestEvent {
  id: string;
  requestId: string;
  actorId: string | null;
  fromStatus: RequestStatus | null;
  toStatus: RequestStatus;
  note: string | null;
  createdAt: string;
}

export interface StoredRequestFeedback {
  id: string;
  requestId: string;
  authorId: string;
  authorSide: 'requester' | 'partner';
  outcomeRating: number;
  comment: string | null;
  wouldRecommend: boolean | null;
  createdAt: string;
}

export interface StoredCreditLedgerEntry {
  id: string;
  organizationId: string;
  delta: number;
  entryReason:
    | 'initial_grant'
    | 'b2b_invoice_topup'
    | 'lead_acceptance_debit'
    | 'invalid_lead_refund'
    | 'promo_credit'
    | 'manual_adjustment';
  requestAssignmentId: string | null;
  idempotencyKey: string;
  externalRef: string | null;
  createdBy: string | null;
  createdAt: string;
}

export interface StoredClaim {
  id: string;
  listingId: string;
  claimantUserId: string;
  organizationId: string | null;
  legalName: string;
  displayName: string;
  representativeRole: string;
  registrationNoEncrypted: string;
  status: 'submitted' | 'in_review' | 'approved' | 'rejected';
  createdAt: string;
}

export interface StoredVerificationCase {
  id: string;
  organizationId: string;
  listingId: string | null;
  claimId: string | null;
  targetTrustLevel: TrustLevel;
  status: 'open' | 'pending_supplement' | 'approved' | 'rejected' | 'expired';
  documentIds: string[];
  expiresAt: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface StoredVerificationDocument {
  id: string;
  caseId: string;
  uploadedBy: string;
  privateStoragePath: string;
  documentType: string;
  mimeType: string;
  byteSize: number;
  /** clean once scanned; quarantined files are never served. */
  antivirusScanStatus?: 'pending' | 'clean' | 'quarantined';
  sha256?: string;
  retentionUntil: string;
  createdAt: string;
}

export interface StoredReview {
  id: string;
  authorUserId: string;
  authorLabel?: string;
  listingId: string;
  listingSlug: string;
  traceableInteractionType: string;
  traceableInteractionId: string;
  overallRating: number | null;
  criteriaRatings: { responsiveness: number; transparency: number; accuracy: number };
  comment: string;
  partnerReply: string | null;
  partnerRepliedAt: string | null;
  status: 'pending_moderation' | 'published' | 'hidden_moderation' | 'rejected';
  createdAt: string;
}

export interface StoredReport {
  id: string;
  entityType: 'listing' | 'review' | 'guide' | 'partner';
  entityId: string;
  reporterUserId: string | null;
  category: string;
  description: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface StoredNotification {
  id: string;
  recipientUserId: string;
  notificationType: string;
  payload: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

export interface StoredAuditLog {
  id: string;
  actorId: string | null;
  actorRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  requestId: string;
  ipTruncated: string | null;
  beforeRedacted: Record<string, unknown> | null;
  afterRedacted: Record<string, unknown> | null;
  createdAt: string;
}

export interface StoredDirectBooking {
  id: string;
  referenceCode: string;
  requesterUserId?: string | null;
  bookingType: 'hotel' | 'restaurant' | 'freight' | 'sourcing' | 'interpreter' | 'office';
  listingId: string;
  listingSlug: string;
  listingName: string;
  guestName: string;
  phoneOrWhatsapp: string;
  unitId?: string | null;
  unitName?: string | null;
  roomCount?: number | null;
  checkIn?: string | null;
  checkOut?: string | null;
  reservationDate?: string | null;
  reservationTime?: string | null;
  partySize?: number | null;
  status: 'new' | 'contacted' | 'confirmed' | 'cancelled';
  adminEmailTo: string;
  adminEmailStatus: 'sent' | 'logged_no_provider' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export type PartnerPlanCode = 'starter' | 'verified' | 'growth' | 'business';
export type PartnerSubscriptionStatus = 'pending' | 'active' | 'rejected' | 'expired';

export interface StoredPartnerSubscription {
  id: string;
  referenceCode: string;
  organizationId: string | null;
  planCode: PartnerPlanCode;
  status: PartnerSubscriptionStatus;
  companyName: string;
  contactName: string;
  phoneOrWechat: string;
  email: string;
  cityCode: string;
  creditsGranted: number;
  notes: string | null;
  paymentMethod: 'wechat_pay' | 'alipay' | 'bank_transfer' | 'free' | null;
  paymentProofUrl: string | null;
  adminEmailTo: string;
  adminEmailStatus: 'sent' | 'logged_no_provider' | 'failed';
  activatedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoredPlatformPaymentConfig {
  wechatQrUrl: string | null;
  alipayQrUrl: string | null;
  wechatAccountName: string;
  alipayAccountName: string;
  updatedAt: string;
}

export interface StoredPlatformAnnouncement {
  id: string;
  titleFr: string;
  titleEn: string;
  bodyFr: string;
  bodyEn: string;
  audience: 'all' | 'buyers' | 'partners';
  ctaHref: string | null;
  expiresAfterDays: number;
  sendEmail: boolean;
  emailsSentCount: number;
  publishedBy: string;
  createdAt: string;
}

export interface StoredWebPushSubscription {
  endpoint: string;
  userId: string | null;
  locale: string;
  p256dh?: string;
  auth?: string;
  createdAt: string;
}

export interface StoredSponsoredCampaign {
  id: string;
  organizationId: string;
  organizationName: string;
  listingId: string;
  listingSlug: string;
  name: string;
  status: 'pending' | 'draft' | 'active' | 'paused' | 'ended' | 'rejected';
  slotKey: 'search_top_card' | 'city_banner' | 'guide_sponsor';
  targetCityCode: string | null;
  targetCategoryKey: string | null;
  bidCpcUsd: number;
  budgetUsd: number;
  spentUsd: number;
  impressionsCount: number;
  clicksCount: number;
  maxImpressions: number | null;
  dailyFrequencyCap: number;
  startsAt: string;
  endsAt: string;
  createdAt: string;
  usesPlanSlot?: boolean;
  paymentMethod?: 'plan_included' | 'wechat_pay' | 'alipay' | 'admin';
  paymentProofUrl?: string | null;
  submittedByUserId?: string | null;
}

export interface StoredAdImpression {
  campaignId: string;
  viewerKey: string;
  at: number;
}

export interface StoredChatConversation {
  id: string;
  buyerUserId: string;
  buyerDisplayName: string;
  organizationId: string | null;
  listingId: string | null;
  listingSlug: string | null;
  partnerDisplayName: string;
  partnerAvatarUrl: string | null;
  routingTarget?: 'partner' | 'admin_concierge';
  encryptedDek: string;
  status: 'active' | 'archived' | 'blocked';
  lastMessageAt: string;
  buyerLastReadAt: string | null;
  partnerLastReadAt: string | null;
  createdAt: string;
}

export interface StoredChatMessage {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderName: string;
  senderRole: 'buyer' | 'partner';
  messageType: 'text' | 'media' | 'link_card' | 'system';
  ciphertext: string;
  iv: string;
  authTag: string;
  replyToMessageId: string | null;
  attachmentUrl: string | null;
  attachmentMime: string | null;
  attachmentSizeBytes: number | null;
  afrolinkPreviewKind: 'place' | 'guide' | null;
  afrolinkPreviewSlug: string | null;
  reactions: Record<string, string[]>;
  deliveredAt: string;
  readAt: string | null;
  recalledAt: string | null;
  createdAt: string;
}

export interface StoredCreditTopUpRequest {
  id: string;
  referenceCode: string;
  organizationId: string;
  userId: string;
  companyName: string;
  email: string;
  packCode: 'topup_3' | 'topup_5' | 'topup_10' | 'topup_15';
  credits: 3 | 5 | 10 | 15;
  amountUsd: number;
  paymentMethod: 'wechat_pay' | 'alipay';
  paymentProofUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoredStaffInvitation {
  id: string;
  email: string;
  displayName: string;
  roleKey: StaffRoleKey;
  tokenHash: string;
  invitedByUserId: string;
  invitedByEmail: string;
  accessExpiresAt: string | null;
  inviteExpiresAt: string;
  status: 'pending' | 'accepted' | 'revoked';
  acceptedUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoredStaffCredential {
  salt: string;
  hash: string;
  updatedAt: string;
}

export interface StoredIdempotencyRecord {
  scopeKey: string;
  payloadHash: string;
  status: number;
  body: unknown;
  createdAt: number;
}

export interface MemoryDatabaseState {
  profiles: Map<string, StoredProfile>;
  deletedUserIds: Set<string>;
  staffRolesByUser: Map<string, Set<StaffRoleKey>>;
  staffRoleExpirations: Map<string, string | null>; // `${userId}:${roleKey}` -> ISO expiresAt | null
  userConsents: Map<string, StoredUserConsent[]>;
  favorites: Map<string, StoredFavorite>; // `${userId}:${listingId}`
  trips: Map<string, SourcingTripInternal>;
  organizations: Map<string, StoredOrganization>;
  creditWallets: Map<string, number>;
  creditLedger: StoredCreditLedgerEntry[];
  listings: Map<string, StoredListing>;
  serviceRequests: Map<string, StoredServiceRequest>;
  contactChallenges: Map<string, StoredContactChallenge>;
  requestConsents: Map<string, StoredRequestConsent>;
  requestAssignments: Map<string, StoredRequestAssignment>;
  requestEvents: StoredRequestEvent[];
  requestFeedback: StoredRequestFeedback[];
  claims: Map<string, StoredClaim>;
  verificationCases: Map<string, StoredVerificationCase>;
  verificationDocuments: Map<string, StoredVerificationDocument>;
  reviews: Map<string, StoredReview>;
  reports: Map<string, StoredReport>;
  guides: Map<string, StoredGuide>;
  notifications: StoredNotification[];
  auditLogs: StoredAuditLog[];
  analyticsEvents: Array<{
    id: string;
    event: string;
    distinctId: string;
    properties: Record<string, unknown>;
    occurredAt: string;
  }>;
  contactEvents: Map<
    string,
    {
      id: string;
      userId: string;
      listingId: string;
      channel: string;
      createdAt: string;
    }
  >;
  idempotencyRecords: Map<string, StoredIdempotencyRecord>;
  directBookings: Map<string, StoredDirectBooking>;
  partnerSubscriptions: Map<string, StoredPartnerSubscription>;
  platformPaymentConfig: StoredPlatformPaymentConfig;
  platformAnnouncements: StoredPlatformAnnouncement[];
  webPushSubscriptions: Map<string, StoredWebPushSubscription>;
  pushTokens: Map<string, Array<{ token: string; platform: string; updatedAt: string }>>;
  notificationPrefs: Map<
    string,
    { transactionalEnabled: boolean; promotionalEnabled: boolean; updatedAt: string }
  >;
  refundedAssignmentIds: Set<string>;
  refundReasonsByRequest: Map<string, CreditRefundReason>;
  leadRoutingMode?: 'auto_hybrid' | 'manual_only';
  sponsoredCampaigns: Map<string, StoredSponsoredCampaign>;
  adImpressionLog: StoredAdImpression[];
  chatConversations: Map<string, StoredChatConversation>;
  chatMessages: Map<string, StoredChatMessage[]>;
  staffInvitations: Map<string, StoredStaffInvitation>;
  staffCredentials: Map<string, StoredStaffCredential>;
  creditTopUpRequests: Map<string, StoredCreditTopUpRequest>;
}

const GLOBAL_STORE_KEY = '__AFROLINK_PHASE2_MEMORY_STORE__';

/**
 * A store with no data at all (no pilot seed). Postgres mode fills one per request
 * with the rows the database returns under RLS.
 */
export function createEmptyMemoryState(): MemoryDatabaseState {
  return {
    profiles: new Map(),
    deletedUserIds: new Set(),
    staffRolesByUser: new Map(),
    staffRoleExpirations: new Map(),
    userConsents: new Map(),
    favorites: new Map(),
    trips: new Map(),
    organizations: new Map(),
    creditWallets: new Map(),
    creditLedger: [],
    listings: new Map(),
    serviceRequests: new Map(),
    contactChallenges: new Map(),
    requestConsents: new Map(),
    requestAssignments: new Map(),
    requestEvents: [],
    requestFeedback: [],
    claims: new Map(),
    verificationCases: new Map(),
    verificationDocuments: new Map(),
    reviews: new Map(),
    reports: new Map(),
    guides: new Map(),
    notifications: [],
    auditLogs: [],
    analyticsEvents: [],
    contactEvents: new Map(),
    idempotencyRecords: new Map(),
    directBookings: new Map(),
    partnerSubscriptions: new Map(),
    platformPaymentConfig: {
      wechatQrUrl: '/images/payment-qr-default.jpg',
      alipayQrUrl: '/images/payment-qr-default.jpg',
      wechatAccountName: 'Zeke Zikey 孟德',
      alipayAccountName: 'Zeke Zikey 孟德',
      updatedAt: new Date().toISOString()
    },
    platformAnnouncements: [],
    webPushSubscriptions: new Map(),
    pushTokens: new Map(),
    notificationPrefs: new Map(),
    refundedAssignmentIds: new Set(),
    refundReasonsByRequest: new Map(),
    sponsoredCampaigns: new Map(),
    adImpressionLog: [],
    chatConversations: new Map(),
    chatMessages: new Map(),
    staffInvitations: new Map(),
    staffCredentials: new Map(),
    creditTopUpRequests: new Map()
  };
}

function createFreshMemoryState(): MemoryDatabaseState {
  const organizations = new Map<string, StoredOrganization>();
  for (const org of createInitialSeedOrganizations()) {
    organizations.set(org.id, org);
  }

  const listings = new Map<string, StoredListing>();
  for (const listing of createInitialSeedListings()) {
    listings.set(listing.id, listing);
  }

  const guides = new Map<string, StoredGuide>();
  for (const guide of createInitialSeedGuides()) {
    guides.set(guide.slug, guide);
  }

  const creditWallets = new Map<string, number>([
    ['44444444-4444-4444-8444-444444444401', 60],
    ['44444444-4444-4444-8444-444444444403', 20],
    ['44444444-4444-4444-8444-444444444404', 15],
    ['44444444-4444-4444-8444-444444444405', 10],
    ['44444444-4444-4444-8444-444444444406', 25]
  ]);

  const nowIso = '2026-11-01T09:00:00.000Z';
  const creditLedger: StoredCreditLedgerEntry[] = [
    { id: '10000000-0000-4000-8000-000000000001', organizationId: '44444444-4444-4444-8444-444444444401', delta: 60, entryReason: 'initial_grant', requestAssignmentId: null, idempotencyKey: 'seed-wallet-init-4401', externalRef: 'pilot-seed-2026', createdBy: null, createdAt: nowIso },
    { id: '10000000-0000-4000-8000-000000000003', organizationId: '44444444-4444-4444-8444-444444444403', delta: 20, entryReason: 'initial_grant', requestAssignmentId: null, idempotencyKey: 'seed-wallet-init-4403', externalRef: 'pilot-seed-2026', createdBy: null, createdAt: nowIso },
    { id: '10000000-0000-4000-8000-000000000004', organizationId: '44444444-4444-4444-8444-444444444404', delta: 15, entryReason: 'initial_grant', requestAssignmentId: null, idempotencyKey: 'seed-wallet-init-4404', externalRef: 'pilot-seed-2026', createdBy: null, createdAt: nowIso },
    { id: '10000000-0000-4000-8000-000000000005', organizationId: '44444444-4444-4444-8444-444444444405', delta: 10, entryReason: 'initial_grant', requestAssignmentId: null, idempotencyKey: 'seed-wallet-init-4405', externalRef: 'pilot-seed-2026', createdBy: null, createdAt: nowIso },
    { id: '10000000-0000-4000-8000-000000000006', organizationId: '44444444-4444-4444-8444-444444444406', delta: 25, entryReason: 'initial_grant', requestAssignmentId: null, idempotencyKey: 'seed-wallet-init-4406', externalRef: 'pilot-seed-2026', createdBy: null, createdAt: nowIso }
  ];

  // Seeded KYB verification case + private document so verifier endpoints work deterministically
  const seedDocId = '55555555-5555-4555-8555-555555555501';
  const seedCaseId = '55555555-5555-4555-8555-555555555502';
  const verificationCases = new Map<string, StoredVerificationCase>([
    [
      seedCaseId,
      {
        id: seedCaseId,
        organizationId: '44444444-4444-4444-8444-444444444404',
        listingId: '33333333-3333-4333-8333-333333333304',
        claimId: null,
        targetTrustLevel: 'identity_checked',
        status: 'open',
        documentIds: [seedDocId],
        expiresAt: null,
        decidedAt: null,
        createdAt: nowIso
      }
    ]
  ]);

  const verificationDocuments = new Map<string, StoredVerificationDocument>([
    [
      seedDocId,
      {
        id: seedDocId,
        caseId: seedCaseId,
        uploadedBy: '00000000-0000-4000-8000-000000000001',
        privateStoragePath: 'partner-kyb-private/44444444-4444-4444-8444-444444444404/business-license.pdf',
        documentType: 'business_license',
        mimeType: 'application/pdf',
        byteSize: 245760,
        antivirusScanStatus: 'clean',
        retentionUntil: '2028-11-01T00:00:00.000Z',
        createdAt: nowIso
      }
    ]
  ]);

  const seededReviews = new Map<string, StoredReview>([
    [
      '66666666-6666-4666-8666-666666666601',
      {
        id: '66666666-6666-4666-8666-666666666601',
        authorUserId: '00000000-0000-4000-8000-000000000101',
        authorLabel: 'Moussa D. · Dakar',
        listingId: '33333333-3333-4333-8333-333333333302',
        listingSlug: 'canaan-export-apparel-market-yuexiu',
        traceableInteractionType: 'logged_contact_event',
        traceableInteractionId: 'seed-evt-canaan-1',
        overallRating: 5,
        criteriaRatings: { responsiveness: 5, transparency: 5, accuracy: 5 },
        comment: 'Très bon choix de lots denim et prêt-à-porter export. Plusieurs boutiques parlent français et livrent directement chez notre transitaire à Baiyun.',
        partnerReply: null,
        partnerRepliedAt: null,
        status: 'published',
        createdAt: '2026-10-28T10:15:00.000Z'
      }
    ],
    [
      '66666666-6666-4666-8666-666666666602',
      {
        id: '66666666-6666-4666-8666-666666666602',
        authorUserId: '00000000-0000-4000-8000-000000000102',
        authorLabel: 'Amina K. · Abidjan',
        listingId: '33333333-3333-4333-8333-333333333302',
        listingSlug: 'canaan-export-apparel-market-yuexiu',
        traceableInteractionType: 'logged_contact_event',
        traceableInteractionId: 'seed-evt-canaan-2',
        overallRating: 5,
        criteriaRatings: { responsiveness: 5, transparency: 4, accuracy: 5 },
        comment: 'Accès facile depuis le métro Sanyuanli. Les prix en gros sont compétitifs dès 30 pièces par modèle et la carte chauffeur en chinois nous a fait gagner beaucoup de temps.',
        partnerReply: null,
        partnerRepliedAt: null,
        status: 'published',
        createdAt: '2026-11-04T14:30:00.000Z'
      }
    ],
    [
      '66666666-6666-4666-8666-666666666603',
      {
        id: '66666666-6666-4666-8666-666666666603',
        authorUserId: '00000000-0000-4000-8000-000000000103',
        authorLabel: 'Jean-Paul M. · Douala',
        listingId: '33333333-3333-4333-8333-333333333302',
        listingSlug: 'canaan-export-apparel-market-yuexiu',
        traceableInteractionType: 'logged_contact_event',
        traceableInteractionId: 'seed-evt-canaan-3',
        overallRating: 4,
        criteriaRatings: { responsiveness: 4, transparency: 4, accuracy: 5 },
        comment: 'Marché très dynamique, il faut venir le matin avant 11h pour négocier sereinement les meilleures séries de chaussures et t-shirts.',
        partnerReply: null,
        partnerRepliedAt: null,
        status: 'published',
        createdAt: '2026-11-12T08:45:00.000Z'
      }
    ],
    [
      '66666666-6666-4666-8666-666666666604',
      {
        id: '66666666-6666-4666-8666-666666666604',
        authorUserId: '00000000-0000-4000-8000-000000000104',
        authorLabel: 'Ibrahima S. · Dakar',
        listingId: '33333333-3333-4333-8333-333333333301',
        listingSlug: 'sahel-pearl-logistics-baiyun',
        traceableInteractionType: 'logged_contact_event',
        traceableInteractionId: 'seed-evt-sahel-1',
        overallRating: 5,
        criteriaRatings: { responsiveness: 5, transparency: 5, accuracy: 5 },
        comment: 'Pesée contradictoire envoyée en photo sur WhatsApp le jour même. Notre groupage LCL vers Dakar est arrivé complet et sans surcoût caché.',
        partnerReply: 'Merci Ibrahima pour votre confiance ! Toute l’équipe de Baiyun reste mobilisée pour vos prochains chargements.',
        partnerRepliedAt: '2026-11-02T11:00:00.000Z',
        status: 'published',
        createdAt: '2026-11-01T16:20:00.000Z'
      }
    ],
    [
      '66666666-6666-4666-8666-666666666605',
      {
        id: '66666666-6666-4666-8666-666666666605',
        authorUserId: '00000000-0000-4000-8000-000000000105',
        authorLabel: 'Chantal N. · Lomé',
        listingId: '33333333-3333-4333-8333-333333333301',
        listingSlug: 'sahel-pearl-logistics-baiyun',
        traceableInteractionType: 'logged_contact_event',
        traceableInteractionId: 'seed-evt-sahel-2',
        overallRating: 5,
        criteriaRatings: { responsiveness: 5, transparency: 5, accuracy: 4 },
        comment: 'Équipe francophone très réactive, suivi CBM clair et réception rapide des cartons venant de Yuexiu et Foshan.',
        partnerReply: null,
        partnerRepliedAt: null,
        status: 'published',
        createdAt: '2026-11-10T09:10:00.000Z'
      }
    ],
    [
      '66666666-6666-4666-8666-666666666606',
      {
        id: '66666666-6666-4666-8666-666666666606',
        authorUserId: '00000000-0000-4000-8000-000000000106',
        authorLabel: 'Koffi A. · Abidjan',
        listingId: '33333333-3333-4333-8333-333333333303',
        listingSlug: 'lecong-louvre-furniture-sourcing-desk',
        traceableInteractionType: 'logged_contact_event',
        traceableInteractionId: 'seed-evt-kora-1',
        overallRating: 5,
        criteriaRatings: { responsiveness: 5, transparency: 5, accuracy: 4 },
        comment: 'Contrôle qualité sérieux avant fermeture du conteneur 40HQ à Lecong. Rapport photo détaillé et emballage renforcé pour le mobilier hôtelier.',
        partnerReply: null,
        partnerRepliedAt: null,
        status: 'published',
        createdAt: '2026-11-06T13:40:00.000Z'
      }
    ],
    [
      '66666666-6666-4666-8666-666666666607',
      {
        id: '66666666-6666-4666-8666-666666666607',
        authorUserId: '00000000-0000-4000-8000-000000000107',
        authorLabel: 'Nadia B. · Casablanca',
        listingId: '33333333-3333-4333-8333-333333333303',
        listingSlug: 'lecong-louvre-furniture-sourcing-desk',
        traceableInteractionType: 'logged_contact_event',
        traceableInteractionId: 'seed-evt-kora-2',
        overallRating: 4,
        criteriaRatings: { responsiveness: 4, transparency: 5, accuracy: 5 },
        comment: 'Très bon accompagnement dans les showrooms de Foshan et négociation directe avec deux usines de céramique.',
        partnerReply: null,
        partnerRepliedAt: null,
        status: 'published',
        createdAt: '2026-11-15T11:05:00.000Z'
      }
    ],
    [
      '66666666-6666-4666-8666-666666666608',
      {
        id: '66666666-6666-4666-8666-666666666608',
        authorUserId: '00000000-0000-4000-8000-000000000108',
        authorLabel: 'Samuel O. · Lagos',
        listingId: '33333333-3333-4333-8333-333333333305',
        listingSlug: 'xiaobei-horizon-business-hotel',
        traceableInteractionType: 'logged_contact_event',
        traceableInteractionId: 'seed-evt-hotel-1',
        overallRating: 5,
        criteriaRatings: { responsiveness: 5, transparency: 4, accuracy: 5 },
        comment: 'Two minutes from Xiaobei Metro, fast Wi-Fi for supplier calls, and secure luggage room for sample cartons.',
        partnerReply: null,
        partnerRepliedAt: null,
        status: 'published',
        createdAt: '2026-11-08T19:00:00.000Z'
      }
    ],
    [
      '66666666-6666-4666-8666-666666666609',
      {
        id: '66666666-6666-4666-8666-666666666609',
        authorUserId: '00000000-0000-4000-8000-000000000109',
        authorLabel: 'Fatou T. · Bamako',
        listingId: '55555555-5555-4555-8555-000000000001',
        listingSlug: 'gd-001-baima-clothing-market-guangzhou',
        traceableInteractionType: 'logged_contact_event',
        traceableInteractionId: 'seed-evt-baima-1',
        overallRating: 5,
        criteriaRatings: { responsiveness: 5, transparency: 4, accuracy: 5 },
        comment: 'Référence incontournable à Yuexiu pour les collections femme moyen et haut de gamme. Finitions propres et étages bien organisés.',
        partnerReply: null,
        partnerRepliedAt: null,
        status: 'published',
        createdAt: '2026-11-11T15:00:00.000Z'
      }
    ],
    [
      '66666666-6666-4666-8666-666666666610',
      {
        id: '66666666-6666-4666-8666-666666666610',
        authorUserId: '00000000-0000-4000-8000-000000000110',
        authorLabel: 'David E. · Accra',
        listingId: '55555555-5555-4555-8555-000000000113',
        listingSlug: 'gd-113-seg-electronics-market-shenzhen',
        traceableInteractionType: 'logged_contact_event',
        traceableInteractionId: 'seed-evt-seg-1',
        overallRating: 5,
        criteriaRatings: { responsiveness: 5, transparency: 5, accuracy: 4 },
        comment: 'Best electronics hub in Huaqiangbei for components, power accessories, and mobile parts. Bring your Chinese address card for smooth delivery.',
        partnerReply: null,
        partnerRepliedAt: null,
        status: 'published',
        createdAt: '2026-11-14T12:15:00.000Z'
      }
    ]
  ]);

  return {
    profiles: new Map(),
    deletedUserIds: new Set(),
    staffRolesByUser: new Map(),
    staffRoleExpirations: new Map(),
    userConsents: new Map(),
    favorites: new Map(),
    trips: new Map(),
    organizations,
    creditWallets,
    creditLedger,
    listings,
    serviceRequests: new Map(),
    contactChallenges: new Map(),
    requestConsents: new Map(),
    requestAssignments: new Map(),
    requestEvents: [],
    requestFeedback: [],
    claims: new Map(),
    verificationCases,
    verificationDocuments,
    reviews: seededReviews,
    reports: new Map(),
    guides,
    notifications: [],
    auditLogs: [],
    analyticsEvents: [],
    contactEvents: new Map(),
    idempotencyRecords: new Map(),
    directBookings: new Map(),
    partnerSubscriptions: new Map(),
    platformPaymentConfig: {
      wechatQrUrl: '/images/payment-qr-default.jpg',
      alipayQrUrl: '/images/payment-qr-default.jpg',
      wechatAccountName: 'Zeke Zikey 孟德',
      alipayAccountName: 'Zeke Zikey 孟德',
      updatedAt: new Date().toISOString()
    },
    platformAnnouncements: [
      {
        id: 'ann-2026-12-qr-pay',
        titleFr: 'Paiement QR WeChat Pay & Alipay',
        titleEn: 'WeChat Pay & Alipay QR Checkout',
        bodyFr: 'Activez votre plan Partenaire B2B par QR code avec envoi direct de preuve de paiement.',
        bodyEn: 'Activate your B2B Partner plan via QR code with direct payment proof upload.',
        audience: 'all',
        ctaHref: '/partner/join',
        expiresAfterDays: 7,
        sendEmail: false,
        emailsSentCount: 0,
        publishedBy: 'system',
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString()
      },
      {
        id: 'ann-2026-12-fav-lists',
        titleFr: 'Listes de favoris nommées',
        titleEn: 'Named Favorite Lists',
        bodyFr: 'Classez vos marchés, hôtels et transitaires par dossiers personnalisés (Web & Mobile).',
        bodyEn: 'Organize your markets, hotels, and freight forwarders into custom folders (Web & Mobile).',
        audience: 'all',
        ctaHref: '/account',
        expiresAfterDays: 7,
        sendEmail: false,
        emailsSentCount: 0,
        publishedBy: 'system',
        createdAt: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString()
      },
      {
        id: 'ann-2026-12-partner-reply',
        titleFr: 'Réponses officielles partenaires sur les avis',
        titleEn: 'Official Partner Replies on Reviews',
        bodyFr: 'Les partenaires vérifiés répondent désormais publiquement aux avis clients.',
        bodyEn: 'Verified partners can now publish official replies under buyer reviews.',
        audience: 'all',
        ctaHref: '/partner',
        expiresAfterDays: 7,
        sendEmail: false,
        emailsSentCount: 0,
        publishedBy: 'system',
        createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString()
      }
    ],
    webPushSubscriptions: new Map(),
    pushTokens: new Map(),
    notificationPrefs: new Map(),
    refundedAssignmentIds: new Set(),
    refundReasonsByRequest: new Map(),
    sponsoredCampaigns: new Map<string, StoredSponsoredCampaign>([
      [
        'cmp-seed-sahel-gz',
        {
          id: 'cmp-seed-sahel-gz',
          organizationId: '44444444-4444-4444-8444-444444444401',
          organizationName: 'Sahel Pearl Cargo',
          listingId: '33333333-3333-4333-8333-333333333301',
          listingSlug: 'sahel-pearl-logistics-baiyun',
          name: 'Fret Afrique Guangzhou — Top Recherche',
          status: 'active',
          slotKey: 'search_top_card',
          targetCityCode: 'guangzhou',
          targetCategoryKey: 'freight',
          bidCpcUsd: 0.45,
          budgetUsd: 350,
          spentUsd: 42.5,
          impressionsCount: 280,
          clicksCount: 19,
          maxImpressions: 12000,
          dailyFrequencyCap: 3,
          startsAt: new Date(Date.now() - 5 * 86400 * 1000).toISOString(),
          endsAt: new Date(Date.now() + 25 * 86400 * 1000).toISOString(),
          createdAt: new Date(Date.now() - 5 * 86400 * 1000).toISOString()
        }
      ],
      [
        'cmp-seed-kora-foshan',
        {
          id: 'cmp-seed-kora-foshan',
          organizationId: '44444444-4444-4444-8444-444444444403',
          organizationName: 'Kora Sourcing Foshan',
          listingId: '33333333-3333-4333-8333-333333333303',
          listingSlug: 'lecong-louvre-furniture-sourcing-desk',
          name: 'Sourcing Mobilier Foshan — Top Recherche',
          status: 'active',
          slotKey: 'search_top_card',
          targetCityCode: 'foshan',
          targetCategoryKey: 'sourcing',
          bidCpcUsd: 0.4,
          budgetUsd: 250,
          spentUsd: 24.0,
          impressionsCount: 195,
          clicksCount: 12,
          maxImpressions: 10000,
          dailyFrequencyCap: 3,
          startsAt: new Date(Date.now() - 4 * 86400 * 1000).toISOString(),
          endsAt: new Date(Date.now() + 26 * 86400 * 1000).toISOString(),
          createdAt: new Date(Date.now() - 4 * 86400 * 1000).toISOString()
        }
      ]
    ]),
    adImpressionLog: [],
    chatConversations: new Map(),
    chatMessages: new Map(),
    staffInvitations: new Map(),
    staffCredentials: new Map(),
    creditTopUpRequests: new Map()
  };
}

export function getMemoryStore(): MemoryDatabaseState {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = createFreshMemoryState();
  }
  const st = g[GLOBAL_STORE_KEY] as MemoryDatabaseState;
  if (!st.sponsoredCampaigns) {
    st.sponsoredCampaigns = createFreshMemoryState().sponsoredCampaigns;
  }
  if (!st.adImpressionLog) {
    st.adImpressionLog = [];
  }
  if (!st.chatConversations) {
    st.chatConversations = new Map();
  }
  if (!st.chatMessages) {
    st.chatMessages = new Map();
  }
  if (!st.staffInvitations) {
    st.staffInvitations = new Map();
  }
  if (!st.staffCredentials) {
    st.staffCredentials = new Map();
  }
  if (!st.creditTopUpRequests) {
    st.creditTopUpRequests = new Map();
  }
  return st;
}

/**
 * Returns true if the given email belongs to an active Admin Team member
 * or an active/accepted Admin Team invitation. Such emails are strictly
 * barred from registering as regular users or partners.
 */
export function isEmailReservedForStaff(rawEmail: string): boolean {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return false;
  syncMemoryStoreFromDisk();
  const store = getMemoryStore();
  const nowMs = Date.now();

  for (const profile of store.profiles.values()) {
    if (profile.email.trim().toLowerCase() === email) {
      const roles = store.staffRolesByUser.get(profile.id);
      if (roles && roles.size > 0) return true;
    }
  }
  for (const inv of store.staffInvitations.values()) {
    if (inv.email.trim().toLowerCase() !== email) continue;
    if (inv.status === 'accepted') return true;
    if (inv.status === 'pending' && Date.parse(inv.inviteExpiresAt) > nowMs) return true;
  }
  return false;
}

/**
 * Returns true if the given email is already registered on AfroLink as a
 * regular user or partner (non-staff profile, partner organization member,
 * claim owner, or partner subscription). Such emails cannot be invited to
 * the Admin Team.
 */
export function isEmailUsedByRegularOrPartner(rawEmail: string): boolean {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return false;
  syncMemoryStoreFromDisk();
  const store = getMemoryStore();

  for (const profile of store.profiles.values()) {
    if (profile.email.trim().toLowerCase() !== email) continue;
    const roles = store.staffRolesByUser.get(profile.id);
    const isStaff = Boolean(roles && roles.size > 0);
    if (!isStaff) return true;
    // Even if a legacy profile filed a partner claim, treat as partner
    for (const claim of store.claims.values()) {
      if (claim.claimantUserId === profile.id) return true;
    }
  }
  for (const sub of store.partnerSubscriptions.values()) {
    if (sub.email.trim().toLowerCase() === email) return true;
  }
  return false;
}

export function resetMemoryStore(): MemoryDatabaseState {
  const g = globalThis as Record<string, unknown>;
  const fresh = createFreshMemoryState();
  g[GLOBAL_STORE_KEY] = fresh;
  return fresh;
}

const GLOBAL_SYNC_META_KEY = '__AFROLINK_LOCAL_STATE_SYNC_META__';

function getLocalStateFilePath(): string | null {
  if (process.env.VITEST === 'true' || process.env.NODE_ENV === 'test') {
    return null;
  }
  const raw = process.env.AFROLINK_LOCAL_STATE_FILE?.trim();
  return raw ? path.resolve(raw) : null;
}

function getSyncMeta(): { lastMtimeMs: number } {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_SYNC_META_KEY]) {
    g[GLOBAL_SYNC_META_KEY] = { lastMtimeMs: 0 };
  }
  return g[GLOBAL_SYNC_META_KEY] as { lastMtimeMs: number };
}

function serializeState(state: MemoryDatabaseState): string {
  return JSON.stringify(state, (_key, value) => {
    if (value instanceof Map) {
      return { __aflType: 'Map', entries: Array.from(value.entries()) };
    }
    if (value instanceof Set) {
      return { __aflType: 'Set', values: Array.from(value.values()) };
    }
    return value;
  });
}

function deserializeState(raw: string): Partial<MemoryDatabaseState> {
  return JSON.parse(raw, (_key, value) => {
    if (value && typeof value === 'object' && '__aflType' in value) {
      const tagged = value as { __aflType: string; entries?: [unknown, unknown][]; values?: unknown[] };
      if (tagged.__aflType === 'Map' && Array.isArray(tagged.entries)) {
        return new Map(tagged.entries);
      }
      if (tagged.__aflType === 'Set' && Array.isArray(tagged.values)) {
        return new Set(tagged.values);
      }
    }
    return value;
  }) as Partial<MemoryDatabaseState>;
}

/**
 * Synchronizes the local in-memory store with the shared JSON state file when
 * AFROLINK_LOCAL_STATE_FILE is configured (enabling live cross-process sync
 * between Admin :3101, Web :3100, and Mobile :8081 without requiring DATABASE_URL).
 */
export function syncMemoryStoreFromDisk(): void {
  const filePath = getLocalStateFilePath();
  if (!filePath) return;

  const meta = getSyncMeta();
  const store = getMemoryStore();

  try {
    if (!fs.existsSync(filePath)) {
      persistMemoryStoreToDisk();
      return;
    }
    const stat = fs.statSync(filePath);
    if (stat.mtimeMs <= meta.lastMtimeMs) return;

    const raw = fs.readFileSync(filePath, 'utf8');
    if (!raw.trim()) return;
    const hydrated = deserializeState(raw);
    for (const [k, v] of Object.entries(hydrated)) {
      if (v !== undefined) {
        (store as unknown as Record<string, unknown>)[k] = v;
      }
    }
    // Backfill any newly added seed listings without overwriting existing customized listings.
    for (const seeded of createInitialSeedListings()) {
      if (!store.listings.has(seeded.id)) {
        store.listings.set(seeded.id, seeded);
      }
    }
    meta.lastMtimeMs = stat.mtimeMs;
  } catch {
    // Never break a request if another process is mid-write; next call will sync cleanly.
  }
}

export function persistMemoryStoreToDisk(): void {
  const filePath = getLocalStateFilePath();
  if (!filePath) return;

  const meta = getSyncMeta();
  const store = getMemoryStore();

  try {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const payload = serializeState(store);
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmpPath, payload, 'utf8');
    try {
      fs.renameSync(tmpPath, filePath);
    } catch {
      fs.writeFileSync(filePath, payload, 'utf8');
      try {
        fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup error
      }
    }
    meta.lastMtimeMs = fs.statSync(filePath).mtimeMs;
  } catch {
    // Keep runtime resilient on transient file-system contention.
  }
}
