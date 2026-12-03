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
  refundedAssignmentIds: Set<string>;
  refundReasonsByRequest: Map<string, CreditRefundReason>;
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
    refundedAssignmentIds: new Set(),
    refundReasonsByRequest: new Map()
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
    reviews: new Map(),
    reports: new Map(),
    guides,
    notifications: [],
    auditLogs: [],
    analyticsEvents: [],
    contactEvents: new Map(),
    idempotencyRecords: new Map(),
    refundedAssignmentIds: new Set(),
    refundReasonsByRequest: new Map()
  };
}

export function getMemoryStore(): MemoryDatabaseState {
  const g = globalThis as Record<string, unknown>;
  if (!g[GLOBAL_STORE_KEY]) {
    g[GLOBAL_STORE_KEY] = createFreshMemoryState();
  }
  return g[GLOBAL_STORE_KEY] as MemoryDatabaseState;
}

export function resetMemoryStore(): MemoryDatabaseState {
  const g = globalThis as Record<string, unknown>;
  const fresh = createFreshMemoryState();
  g[GLOBAL_STORE_KEY] = fresh;
  return fresh;
}
