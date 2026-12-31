import crypto from 'node:crypto';
import { dispatchWebPushNotifications } from './web-push-vapid';
import {
  getMarketVisitorGuidance,
  GUANGDONG_MARKETS,
  localizeVisitorGuidance,
  type LocalizedVisitorGuidance,
  type MarketVisitorGuidance
} from '@afrolink/config/guangdong';
import {
  applyMmrDiversityRerank,
  assertLeadReadyForDistribution,
  assertRefundEligibility,
  assertReviewEligibility,
  buildAutocompleteSuggestions,
  buildEmptyStateReformulations,
  buildExternalMapLinks,
  buildOfflineTripBundle,
  canTransitionRequestStatus,
  classifyNotificationPriority,
  clusterMapPoints,
  computeAssignmentSlaWindow,
  computeBayesianRatingScore,
  computeBuyerCorridorAffinityBoost,
  computeEngagementQualityScore,
  computeListingCompletenessScore,
  computePartnerBehavioralScore,
  computeTimeDecayedWeight,
  evaluateEffectiveTrustLevel,
  evaluateNotificationDelivery,
  evaluatePartnerMonetizationAlerts,
  getLeadCreditCost,
  getPlanEntitlements,
  resolveCountryUtcOffsetHours,
  isEligibleForLeadMatching,
  isListingOpenNow,
  projectLeadForPartner,
  sanitizeSharedTrip,
  scoreListingSearchMatch,
  type PartnerPlanTier,
  type SearchableListingDocument
} from '@afrolink/domain';
import { pickLocalizedContent, type SupportedLocale } from '@afrolink/i18n';
import { buildSafeAnalyticsEvent, pseudonymizeUserId } from '@afrolink/observability';
import type {
  AccommodationProfile,
  AdminAssignRequestInput,
  AdminCreditTopupInput,
  AdminGuidePatchInput,
  AdminGuideUpsertInput,
  AdminInvalidateRefundInput,
  FreightProfile,
  InterpreterProfile,
  RestaurantProfile,
  SourcingProfile,
  AdminListingCreateInput,
  AdminListingPatchInput,
  AdminListingStatusActionInput,
  AdminModerationDecisionInput,
  AddTripItemInput,
  CatalogSearchQuery,
  CreateQualifiedRequestInput,
  CreateReportInput,
  CreateSourcingTripInput,
  ListingPublicSummary,
  OrgMemberRole,
  PartnerAssignmentStatusUpdateInput,
  PartnerKybSubmissionInput,
  RequestFeedbackInput,
  StaffRoleKey,
  SubmitRequestSharingConsentInput,
  TransitionRequestInput,
  TrustLevel,
  UpdateProfileInput,
  UpdateTripInput,
  UpsertFavoriteInput,
  VerifyContactRequestInput
} from '@afrolink/schemas';
import {
  approximateDistanceMeters,
  decodeCursor,
  encodeCursor,
  generateTrackingReference,
  normalizeIdempotencyKey,
  redactSensitiveRecord,
  truncateIpAddress,
  wgs84ToGcj02
} from '@afrolink/utils';
import {
  computeConsentTextHashSync,
  decryptAes256Gcm,
  encryptAes256Gcm
} from '@afrolink/utils/server';
import { DomainError } from './errors';
import { KYB_MAX_DOCUMENTS_PER_CASE, KYB_SIGNED_URL_TTL_SECONDS } from './private-documents';
import {
  getMemoryStore,
  persistMemoryStoreToDisk,
  syncMemoryStoreFromDisk,
  type MemoryDatabaseState,
  type StoredSponsoredCampaign
} from './memory-store';
import {
  CATEGORY_ID_BY_KEY,
  DISTRICT_CATALOG,
  type StoredGuide,
  type StoredListing
} from './seed-data';

export interface RatingSummary {
  averageScore: number | null;
  reviewCount: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  criteriaAverages: {
    responsiveness: number;
    transparency: number;
    accuracy: number;
  } | null;
}

export function computeRatingSummary(
  reviews: ReadonlyArray<{
    overallRating?: number | null;
    criteriaRatings?: { responsiveness: number; transparency: number; accuracy: number };
  }>
): RatingSummary {
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  if (reviews.length === 0) {
    return { averageScore: null, reviewCount: 0, distribution, criteriaAverages: null };
  }

  let totalScore = 0;
  let respSum = 0;
  let transSum = 0;
  let accSum = 0;
  let criteriaCount = 0;

  for (const r of reviews) {
    const score =
      typeof r.overallRating === 'number'
        ? r.overallRating
        : r.criteriaRatings
          ? (r.criteriaRatings.responsiveness + r.criteriaRatings.transparency + r.criteriaRatings.accuracy) / 3
          : 5;
    totalScore += score;
    const bucket = Math.min(5, Math.max(1, Math.round(score))) as 1 | 2 | 3 | 4 | 5;
    distribution[bucket] += 1;
    if (r.criteriaRatings) {
      respSum += r.criteriaRatings.responsiveness;
      transSum += r.criteriaRatings.transparency;
      accSum += r.criteriaRatings.accuracy;
      criteriaCount += 1;
    }
  }

  const round1 = (n: number) => Math.round(n * 10) / 10;
  return {
    averageScore: round1(totalScore / reviews.length),
    reviewCount: reviews.length,
    distribution,
    criteriaAverages:
      criteriaCount > 0
        ? {
            responsiveness: round1(respSum / criteriaCount),
            transparency: round1(transSum / criteriaCount),
            accuracy: round1(accSum / criteriaCount)
          }
        : null
  };
}

export type DatabaseExecutionMode = 'postgres' | 'memory';

export interface RepositoryActor {
  userId: string;
  email?: string;
  aal: 'aal1' | 'aal2';
  isBlocked: boolean;
  staffRoles: readonly StaffRoleKey[];
  orgMemberships: ReadonlyArray<{ organizationId: string; role: OrgMemberRole }>;
}

export interface RepositoryContext {
  mode?: DatabaseExecutionMode;
  actor: RepositoryActor | null;
  requestIp?: string | null;
  requestId?: string;
  /**
   * Data the repositories operate on. Defaults to the shared in-memory store.
   * Postgres mode passes a per-request snapshot loaded under RLS (see postgres/data-access.ts),
   * so the same filtering, ranking and projection code serves both modes.
   */
  store?: MemoryDatabaseState;
}

const ROLE_PERMISSIONS: Record<StaffRoleKey, ReadonlySet<string>> = {
  editor: new Set(['catalog:write', 'guides:publish']),
  verifier: new Set(['verification:review', 'verification:read_private_docs']),
  moderator: new Set(['moderation:act']),
  sales: new Set(['sales:manage_pipeline', 'sales:manage_credits']),
  admin: new Set([
    'catalog:write',
    'guides:publish',
    'verification:review',
    'verification:read_private_docs',
    'moderation:act',
    'sales:manage_pipeline',
    'sales:manage_credits',
    'admin:manage_roles',
    'admin:read_audit_logs',
    'admin:configure_pricing'
  ])
};

const DEFAULT_ENCRYPTION_KEY =
  '0000000000000000000000000000000000000000000000000000000000000000';

function getEncryptionKey(): string {
  return process.env.ORG_REGISTRATION_ENCRYPTION_KEY?.trim() || DEFAULT_ENCRYPTION_KEY;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function resolveExecutionMode(): DatabaseExecutionMode {
  const raw = (process.env.AFROLINK_DB_MODE ?? process.env.AFROLINK_DATABASE_MODE ?? 'memory')
    .trim()
    .toLowerCase();
  return raw === 'postgres' ? 'postgres' : 'memory';
}

function ensureActiveActor(
  store: MemoryDatabaseState,
  actor: RepositoryActor | null
): RepositoryActor {
  if (!actor) {
    throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
  }
  if (store.deletedUserIds.has(actor.userId)) {
    throw new DomainError('UNAUTHORIZED', 401, 'Account has been deleted.');
  }
  const profile = store.profiles.get(actor.userId);
  if (actor.isBlocked || profile?.isBlocked) {
    throw new DomainError('FORBIDDEN', 403, 'Account is blocked.');
  }
  return actor;
}

function requireStaff(
  store: MemoryDatabaseState,
  actor: RepositoryActor | null,
  permission: string
): RepositoryActor {
  const active = ensureActiveActor(store, actor);
  const dynamicRoles = store.staffRolesByUser.get(active.userId);
  const effectiveRoles = new Set<StaffRoleKey>([
    ...active.staffRoles,
    ...(dynamicRoles ? Array.from(dynamicRoles) : [])
  ]);

  const allowed = Array.from(effectiveRoles).some((r) => ROLE_PERMISSIONS[r]?.has(permission));
  if (!allowed) {
    throw new DomainError(
      'FORBIDDEN',
      403,
      `Missing required staff permission "${permission}".`
    );
  }
  if (active.aal !== 'aal2') {
    throw new DomainError(
      'MFA_REQUIRED',
      403,
      `MFA level aal2 is required for "${permission}".`
    );
  }
  return active;
}

function requireOrgMember(
  store: MemoryDatabaseState,
  actor: RepositoryActor | null,
  organizationId: string,
  allowedRoles: readonly OrgMemberRole[] = ['owner', 'manager', 'staff', 'responder']
): RepositoryActor {
  const active = ensureActiveActor(store, actor);
  const match = active.orgMemberships.some(
    (m) => m.organizationId === organizationId && allowedRoles.includes(m.role)
  );
  if (!match) {
    throw new DomainError(
      'FORBIDDEN',
      403,
      `Not an authorized member of organization ${organizationId}.`
    );
  }
  return active;
}

function buildListingRatingsIndex(store: MemoryDatabaseState): Map<string, RatingSummary> {
  const byListing = new Map<
    string,
    Array<{
      overallRating?: number | null;
      criteriaRatings?: { responsiveness: number; transparency: number; accuracy: number };
    }>
  >();
  for (const r of store.reviews.values()) {
    if (r.status !== 'published') continue;
    let bucket = byListing.get(r.listingId);
    if (!bucket) {
      bucket = [];
      byListing.set(r.listingId, bucket);
    }
    bucket.push(r);
  }
  const summaries = new Map<string, RatingSummary>();
  for (const [listingId, list] of byListing.entries()) {
    summaries.set(listingId, computeRatingSummary(list));
  }
  return summaries;
}

function projectListingSummary(
  stored: StoredListing,
  locale: SupportedLocale,
  refPoint?: { lat: number; lng: number },
  ratingsIndex?: Map<string, RatingSummary>
): ListingPublicSummary & { isOpenNow: boolean; description: string } {
  const translationsList = Object.values(stored.translations);
  const localized = pickLocalizedContent(translationsList, locale);
  const effectiveTrust = evaluateEffectiveTrustLevel({
    storedTrustLevel: stored.trustStatus,
    verificationExpiresAt: stored.verificationExpiresAt,
    isSponsored: stored.isSponsoredPlacement
  });
  const distanceMeters = refPoint
    ? approximateDistanceMeters(refPoint, stored.coordinatesWgs84)
    : undefined;
  const rating = ratingsIndex?.get(stored.id);

  return {
    id: stored.id,
    slug: stored.slug,
    officialName: stored.officialName,
    commonName: stored.commonName,
    categoryKey: stored.categoryKey,
    cityCode: stored.cityCode,
    districtSlug: stored.districtSlug,
    districtName: stored.districtName,
    addressZh: stored.addressZh,
    addressTranslated: localized.item?.addressTranslated ?? stored.addressZh,
    nearestMetroOrLandmark: stored.nearestMetroOrLandmark,
    coordinatesWgs84: stored.coordinatesWgs84,
    coordinatesGcj02: stored.coordinatesGcj02,
    spokenLanguages: stored.spokenLanguages,
    priceBand: stored.priceBand,
    trustLevel: effectiveTrust,
    lastCheckedAt: stored.lastCheckedAt,
    isSponsoredPlacement: stored.isSponsoredPlacement,
    title: localized.item?.title ?? stored.officialName,
    summary: localized.item?.summary ?? '',
    description: localized.item?.description ?? localized.item?.summary ?? '',
    servicesTags: localized.item?.servicesTags ?? [],
    distanceMeters,
    averageScore: rating ? rating.averageScore : null,
    reviewCount: rating ? rating.reviewCount : 0,
    isOpenNow: isListingOpenNow(stored.hours),
    accommodationSummary: (() => {
      const p = stored.attributes?.accommodationProfile as AccommodationProfile | undefined;
      if (!p) return null;
      return {
        propertyType: p.propertyType,
        foreignGuestRegistration: Boolean(p.foreignGuestRegistration),
        startingPriceCny: p.startingPriceCny,
        monthlyRateFromCny: p.monthlyRateFromCny,
        amenities: p.amenities ?? []
      };
    })(),
    restaurantSummary: (() => {
      const p = stored.attributes?.restaurantProfile as RestaurantProfile | undefined;
      if (!p) return null;
      return {
        cuisineTags: p.cuisineTags ?? [],
        halalCertified: Boolean(p.halalCertified),
        avgSpendCny: p.avgSpendCny,
        privateRoomAvailable: Boolean(p.privateRoomAvailable),
        deliveryAvailable: Boolean(p.deliveryAvailable)
      };
    })(),
    freightSummary: (() => {
      const p = stored.attributes?.freightProfile as FreightProfile | undefined;
      if (!p) return null;
      const seaRates = (p.corridors ?? [])
        .map((c) => c.seaUsdPerCbm)
        .filter((v): v is number => typeof v === 'number' && v > 0);
      const airRates = (p.corridors ?? [])
        .map((c) => c.airUsdPerKg)
        .filter((v): v is number => typeof v === 'number' && v > 0);
      const currency = p.currency ?? 'USD';
      const firstTariff = p.tariffGrid?.[0];
      const fmtCurr = (amt: number, cur: string) =>
        cur === 'XAF' || cur === 'XOF'
          ? `${amt.toLocaleString('fr-FR')} FCFA`
          : cur === 'CNY'
            ? `¥${amt}`
            : cur === 'EUR'
              ? `€${amt}`
              : `$${amt}`;
      const startingRateLabel = firstTariff
        ? `${fmtCurr(firstTariff.price, firstTariff.currency)}/${firstTariff.unit === 'cbm' ? 'CBM' : firstTariff.unit}`
        : seaRates.length > 0
          ? `$${Math.min(...seaRates)}/CBM`
          : airRates.length > 0
            ? `$${Math.min(...airRates)}/kg`
            : undefined;
      return {
        modes: p.modes ?? [],
        currency,
        ddpAvailable: Boolean(p.ddpAvailable),
        startingSeaUsdPerCbm: seaRates.length > 0 ? Math.min(...seaRates) : undefined,
        startingAirUsdPerKg: airRates.length > 0 ? Math.min(...airRates) : undefined,
        startingRateLabel,
        corridorCountries: (p.corridors ?? []).map((c) => c.countryCode)
      };
    })(),
    sourcingSummary: (() => {
      const p = stored.attributes?.sourcingProfile as SourcingProfile | undefined;
      if (!p) return null;
      return {
        sectors: p.sectors ?? [],
        minOrderUsd: p.minOrderUsd,
        commissionPercentMin: p.commissionPercentMin,
        qcInspectionFeeCny: p.qcInspectionFeeCny,
        factoryAuditAvailable: Boolean(p.factoryAuditAvailable)
      };
    })(),
    interpreterSummary: (() => {
      const p = stored.attributes?.interpreterProfile as InterpreterProfile | undefined;
      if (!p) return null;
      return {
        languagePairs: p.languagePairs ?? [],
        dailyRateCny: p.dailyRateCny,
        specialties: p.specialties ?? [],
        cantonFairExperienced: Boolean(p.cantonFairExperienced)
      };
    })()
  };
}

function paginateByOffsetCursor<T>(
  allItems: readonly T[],
  cursor: string | undefined,
  limit: number
): { items: T[]; nextCursor: string | null } {
  let offset = 0;
  if (cursor) {
    let decoded: Record<string, unknown>;
    try {
      decoded = decodeCursor(cursor);
    } catch {
      throw new DomainError('VALIDATION_ERROR', 400, 'Malformed pagination cursor.');
    }
    if (
      typeof decoded.offset !== 'number' ||
      !Number.isInteger(decoded.offset) ||
      decoded.offset < 0
    ) {
      throw new DomainError('VALIDATION_ERROR', 400, 'Invalid pagination cursor offset.');
    }
    offset = decoded.offset;
  }

  const slice = allItems.slice(offset, offset + limit);
  const nextOffset = offset + slice.length;
  const nextCursor =
    nextOffset < allItems.length ? encodeCursor({ offset: nextOffset }) : null;
  return { items: slice, nextCursor };
}

export function createRepositories(ctx: RepositoryContext) {
  const store = ctx.store ?? getMemoryStore();
  const requestId = ctx.requestId ?? crypto.randomUUID();
  const ipTruncated = truncateIpAddress(ctx.requestIp);

  function recordAuditEntry(params: {
    actorId: string | null;
    actorRole: string;
    action: string;
    resourceType: string;
    resourceId: string;
    before?: Record<string, unknown> | null;
    after?: Record<string, unknown> | null;
  }) {
    store.auditLogs.unshift({
      id: crypto.randomUUID(),
      actorId: params.actorId,
      actorRole: params.actorRole,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      requestId,
      ipTruncated,
      beforeRedacted: params.before ? redactSensitiveRecord(params.before) : null,
      afterRedacted: params.after ? redactSensitiveRecord(params.after) : null,
      createdAt: new Date().toISOString()
    });
  }

  function resolveOrganizationRecipientUserIds(orgId: string | null | undefined): string[] {
    if (!orgId) return [];
    const recipients = new Set<string>();
    const candidateEmails = new Set<string>();

    // 1. Approved / submitted business claims for this organization
    for (const claim of store.claims.values()) {
      if (claim.organizationId === orgId && claim.claimantUserId) {
        recipients.add(claim.claimantUserId);
      }
    }

    // 2. Partner subscriptions linked to this organization
    for (const sub of (store.partnerSubscriptions ?? new Map()).values()) {
      if (sub.organizationId === orgId && sub.email) {
        candidateEmails.add(sub.email.trim().toLowerCase());
      }
    }

    // 3. Listing email contacts belonging to this organization
    for (const listing of store.listings.values()) {
      if (listing.organizationId !== orgId) continue;
      for (const c of listing.contacts) {
        if (c.channel === 'email' && c.contactValue) {
          candidateEmails.add(c.contactValue.trim().toLowerCase());
        }
      }
    }

    if (candidateEmails.size > 0) {
      for (const prof of store.profiles.values()) {
        if (candidateEmails.has(prof.email.trim().toLowerCase())) {
          recipients.add(prof.id);
        }
      }
    }
    return Array.from(recipients);
  }

  function formatPushCopy(
    notificationType: string,
    payload: Record<string, unknown>
  ): { title: string; body: string } {
    const ref = typeof payload.referenceCode === 'string' ? payload.referenceCode : '';
    const status = typeof payload.status === 'string' ? payload.status : '';
    const listingName = typeof payload.listingName === 'string' ? payload.listingName : '';
    const deviceLabel = typeof payload.deviceLabel === 'string' ? payload.deviceLabel : '';
    switch (notificationType) {
      case 'request_accepted':
      case 'assignment_accepted':
        return {
          title: 'AfroLink · Demande prise en charge',
          body: ref ? `Un partenaire vérifié a accepté ${ref}.` : 'Un partenaire vérifié a accepté votre demande.'
        };
      case 'request_status_updated':
      case 'assignment_status_updated':
        return {
          title: 'AfroLink · Mise à jour de votre demande',
          body: ref ? `${ref} est passé au statut : ${status || 'mis à jour'}.` : 'Votre demande a évolué.'
        };
      case 'booking_received':
        return {
          title: 'AfroLink · Réservation envoyée',
          body: listingName ? `Votre demande pour ${listingName} (${ref}) est bien reçue.` : `Réservation ${ref} reçue.`
        };
      case 'booking_status_updated':
        return {
          title: 'AfroLink · Réservation mise à jour',
          body: listingName
            ? `${listingName} (${ref}) : statut ${status || 'confirmé'}.`
            : ref
              ? `Votre réservation ${ref} est maintenant : ${status || 'confirmée'}.`
              : 'Statut de réservation mis à jour.'
        };
      case 'partner_booking_received':
        return {
          title: 'AfroLink Partenaire · Nouvelle réservation',
          body: listingName ? `Nouvelle réservation (${ref}) sur ${listingName}.` : `Nouvelle réservation reçue (${ref}).`
        };
      case 'partner_lead_assigned':
        return {
          title: 'AfroLink Partenaire · Nouveau devis reçu',
          body: ref ? `Nouvelle opportunité B2B assignée (${ref}).` : 'Une nouvelle demande de devis vous attend.'
        };
      case 'partner_new_review':
        return {
          title: 'AfroLink Partenaire · Nouvel avis client',
          body: listingName ? `Un nouvel avis a été déposé sur ${listingName}.` : 'Un client a publié un nouvel avis sur votre fiche.'
        };
      case 'partner_kyb_decided':
        return {
          title: 'AfroLink Partenaire · Vérification KYB',
          body:
            status === 'approved'
              ? 'Votre dossier de vérification KYB a été validé.'
              : status === 'more_info_required'
                ? 'Des pièces complémentaires sont demandées pour votre dossier KYB.'
                : 'Votre dossier KYB a été mis à jour.'
        };
      case 'partner_campaign_budget_low':
        return {
          title: 'AfroLink Partenaire · Budget campagne',
          body: status === 'ended'
            ? 'Votre campagne sponsorisée a atteint 100 % de son budget.'
            : 'Votre campagne sponsorisée a atteint plus de 85 % de son budget.'
        };
      case 'partner_subscription_expiring':
        return {
          title: 'AfroLink Partenaire · Abonnement bientôt expiré',
          body: 'Votre plan partenaire arrive à échéance dans moins de 7 jours.'
        };
      case 'security_new_device':
        return {
          title: 'AfroLink Sécurité · Nouvelle connexion',
          body: deviceLabel ? `Connexion détectée depuis : ${deviceLabel}.` : 'Nouvelle connexion détectée sur votre compte.'
        };
      case 'security_sessions_revoked':
        return {
          title: 'AfroLink Sécurité · Sessions révoquées',
          body: 'Une ou plusieurs sessions actives ont été déconnectées de votre compte.'
        };
      case 'chat_message':
        return {
          title: 'AfroLink · Nouveau message chiffré',
          body: 'Vous avez reçu un nouveau message dans votre messagerie.'
        };
      default:
        return {
          title: 'AfroLink',
          body: ref ? `Nouvelle activité sur ${ref}.` : 'Nouvelle mise à jour sur votre compte AfroLink.'
        };
    }
  }

  function enqueueNotification(
    recipientUserId: string,
    notificationType: string,
    payload: Record<string, unknown>
  ) {
    const isPromo = notificationType.startsWith('promo');
    const prefs = store.notificationPrefs?.get(recipientUserId) ?? {
      transactionalEnabled: true,
      promotionalEnabled: false,
      updatedAt: new Date().toISOString()
    };
    if (isPromo && !prefs.promotionalEnabled) return;

    const refKey = typeof payload.referenceCode === 'string' ? payload.referenceCode : '';
    const statusKey = typeof payload.status === 'string' ? payload.status : '';
    const nowMs = Date.now();
    const dup = store.notifications.find(
      (n) =>
        n.recipientUserId === recipientUserId &&
        n.notificationType === notificationType &&
        !n.readAt &&
        String(n.payload.referenceCode ?? '') === refKey &&
        String(n.payload.status ?? '') === statusKey &&
        nowMs - Date.parse(n.createdAt) < 60_000
    );
    if (dup) return;

    const cleanPayload = redactSensitiveRecord(payload);
    const recipientProfile = store.profiles.get(recipientUserId);
    const dayAgoMs = nowMs - 24 * 3600 * 1000;
    const recentP2Count24h = store.notifications.filter(
      (n) =>
        n.recipientUserId === recipientUserId &&
        Date.parse(n.createdAt) >= dayAgoMs &&
        classifyNotificationPriority(n.notificationType) === 'P2'
    ).length;

    // v3 Send-Time Optimization (STO): collect recipient's recent active local hours
    const offsetH = resolveCountryUtcOffsetHours(recipientProfile?.countryCode ?? null);
    const activeLocalHours: number[] = [];
    for (const n of store.notifications) {
      if (n.recipientUserId === recipientUserId && n.readAt) {
        const ms = Date.parse(n.readAt);
        if (Number.isFinite(ms)) activeLocalHours.push(new Date(ms + offsetH * 3600 * 1000).getUTCHours());
      }
      if (activeLocalHours.length >= 20) break;
    }
    if (store.chatMessages) {
      for (const list of store.chatMessages.values()) {
        for (const m of list) {
          if (m.senderUserId === recipientUserId) {
            const ms = Date.parse(m.createdAt);
            if (Number.isFinite(ms)) activeLocalHours.push(new Date(ms + offsetH * 3600 * 1000).getUTCHours());
          }
        }
        if (activeLocalHours.length >= 30) break;
      }
    }

    const delivery = evaluateNotificationDelivery({
      notificationType,
      countryCode: recipientProfile?.countryCode ?? null,
      nowMs,
      recentP2Count24h,
      activeLocalHours
    });

    const enrichedPayload: Record<string, unknown> = {
      ...cleanPayload,
      priority: delivery.priority,
      deliveryAction: delivery.action,
      optimalSendHour: delivery.optimalSendHour,
      ...(delivery.deliverAfterIso ? { deferredUntil: delivery.deliverAfterIso } : {})
    };

    // Suppress redundant P2 notification altogether if daily Fatigue Cap is exceeded
    if (delivery.action === 'suppress_fatigue_cap') return;

    store.notifications.unshift({
      id: crypto.randomUUID(),
      recipientUserId,
      notificationType,
      payload: enrichedPayload,
      readAt: null,
      createdAt: new Date().toISOString()
    });

    // Non-blocking Expo Push Fan-Out (respects P0/P1/P2 Quiet Hours & Fatigue Cap)
    const tokens = (store.pushTokens?.get(recipientUserId) ?? []).filter((t) =>
      t.token.startsWith('ExponentPushToken[') || t.token.startsWith('ExpoPushToken[')
    );
    if (delivery.shouldSendPush && tokens.length > 0 && prefs.transactionalEnabled && typeof fetch === 'function') {
      const { title, body } = formatPushCopy(notificationType, enrichedPayload);
      const messages = tokens.map((t) => ({
        to: t.token,
        sound: 'default',
        title,
        body,
        data: { notificationType, ...enrichedPayload }
      }));
      void fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(messages),
        signal: AbortSignal.timeout(3000)
      }).catch(() => {
        // Silent fallback: in-app notification persists for foreground sync
      });
    }

    // Non-blocking Web Push (VAPID) Fan-Out for subscribed browser sessions of this user
    if (delivery.shouldSendPush && prefs.transactionalEnabled && store.webPushSubscriptions?.size) {
      const userSubs = Array.from(store.webPushSubscriptions.values()).filter(
        (s) => s.userId === recipientUserId && s.endpoint.startsWith('https://')
      );
      if (userSubs.length > 0) {
        const copy = formatPushCopy(notificationType, cleanPayload);
        dispatchWebPushNotifications(userSubs, copy);
      }
    }
  }

  function ensureProfileRecord(actor: RepositoryActor, displayNameHint?: string, phoneHint?: string) {
    let profile = store.profiles.get(actor.userId);
    const normalizedEmail = actor.email?.trim().toLowerCase() ?? null;
    if (!profile && normalizedEmail) {
      // Enforce 1-email-1-account: reuse any existing profile with the same email
      // instead of creating a duplicate row under a different dev/offline UUID.
      const existingByEmail = Array.from(store.profiles.values()).find(
        (p) => p.email.trim().toLowerCase() === normalizedEmail
      );
      if (existingByEmail) {
        profile = existingByEmail;
      }
    }
    const nowIso = new Date().toISOString();
    if (!profile) {
      profile = {
        id: actor.userId,
        email: normalizedEmail ?? `${actor.userId}@afrolink.local`,
        displayName:
          displayNameHint ?? (normalizedEmail ? normalizedEmail.split('@')[0]! : 'AfroLink User'),
        preferredLocale: 'fr',
        countryCode: null,
        avatarUrl: null,
        phoneE164: phoneHint ?? null,
        preferredChannel: 'whatsapp',
        notificationPreferences: {
          transactional: true,
          request_updates: true,
          sponsored_campaigns: false
        },
        isBlocked: actor.isBlocked,
        deletionRequestedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      store.profiles.set(actor.userId, profile);
    } else if (displayNameHint && !profile.displayName) {
      profile.displayName = displayNameHint;
      profile.updatedAt = nowIso;
    }
    return profile;
  }

  function buildSearchDocs(locale: SupportedLocale): SearchableListingDocument[] {
    return Array.from(store.listings.values())
      .filter((l) => l.status === 'published')
      .map((l) => {
        const summary = projectListingSummary(l, locale);
        return {
          id: l.id,
          slug: l.slug,
          title: summary.title,
          summary: summary.summary,
          description: summary.description,
          officialName: l.officialName,
          commonName: l.commonName,
          cityCode: l.cityCode,
          districtName: l.districtName,
          districtSlug: l.districtSlug,
          categoryKey: l.categoryKey,
          servicesTags: summary.servicesTags,
          aliases: l.aliases
        };
      });
  }

  const idempotency = {
    async executeIdempotent<T>(params: {
      rawKey: string | null | undefined;
      method: string;
      path: string;
      payload: unknown;
      handler: () => Promise<{ status: number; body: T }> | { status: number; body: T };
    }): Promise<{ status: number; body: T; replayed: boolean }> {
      let key: string;
      try {
        key = normalizeIdempotencyKey(params.rawKey);
      } catch (err) {
        throw new DomainError(
          'VALIDATION_ERROR',
          400,
          (err as Error).message,
          { code: 'MISSING_OR_INVALID_IDEMPOTENCY_KEY' }
        );
      }

      const actorScope = ctx.actor?.userId ?? 'anon';
      const scopeKey = `${actorScope}:${params.method.toUpperCase()}:${params.path}:${key}`;
      const payloadHash = sha256Hex(JSON.stringify(params.payload ?? null));

      const existing = store.idempotencyRecords.get(scopeKey);
      if (existing) {
        if (existing.payloadHash !== payloadHash) {
          throw new DomainError(
            'IDEMPOTENCY_CONFLICT',
            409,
            'Idempotency-Key already used with a different request payload.'
          );
        }
        return {
          status: existing.status,
          body: existing.body as T,
          replayed: true
        };
      }

      const result = await params.handler();
      if (result.status >= 200 && result.status < 300) {
        store.idempotencyRecords.set(scopeKey, {
          scopeKey,
          payloadHash,
          status: result.status,
          body: result.body,
          createdAt: Date.now()
        });
      }
      return { ...result, replayed: false };
    }
  };

  const catalog = {
    searchListings(rawFilter: Partial<CatalogSearchQuery>, locale: SupportedLocale = 'fr') {
      const refPoint =
        rawFilter.lat !== undefined && rawFilter.lng !== undefined
          ? { lat: rawFilter.lat, lng: rawFilter.lng }
          : undefined;
      const radiusMeters = rawFilter.radiusMeters ?? 10000;
      const q = rawFilter.q?.trim();

      if (store === getMemoryStore()) syncMemoryStoreFromDisk();
      const published = Array.from(store.listings.values()).filter(
        (l) => l.status === 'published'
      );
      const ratingsIndex = buildListingRatingsIndex(store);

      const scored: Array<{
        item: ListingPublicSummary & { isOpenNow: boolean; description: string };
        score: number;
        popularity: number;
      }> = [];

      for (const raw of published) {
        const projected = projectListingSummary(raw, locale, refPoint, ratingsIndex);
        if (projected.trustLevel === 'expired' || projected.trustLevel === 'suspended') {
          continue;
        }
        if (rawFilter.city && projected.cityCode !== rawFilter.city) continue;
        if (rawFilter.category && projected.categoryKey !== rawFilter.category) continue;
        if (rawFilter.district && projected.districtSlug !== rawFilter.district) continue;
        if (
          rawFilter.maxPriceBand &&
          projected.priceBand !== null &&
          projected.priceBand > rawFilter.maxPriceBand
        ) {
          continue;
        }
        if (
          rawFilter.minRating !== undefined &&
          (projected.averageScore === null ||
            projected.averageScore === undefined ||
            projected.averageScore < rawFilter.minRating)
        ) {
          continue;
        }
        if (
          rawFilter.trustLevels?.length &&
          !rawFilter.trustLevels.includes(projected.trustLevel)
        ) {
          continue;
        }
        if (
          rawFilter.languages?.length &&
          !rawFilter.languages.some((lang) => projected.spokenLanguages.includes(lang))
        ) {
          continue;
        }
        if (rawFilter.openNow === true && !projected.isOpenNow) continue;
        if (
          refPoint &&
          projected.distanceMeters !== undefined &&
          projected.distanceMeters > radiusMeters
        ) {
          continue;
        }

        let score = 1;
        if (q) {
          const doc: SearchableListingDocument = {
            id: raw.id,
            slug: raw.slug,
            title: projected.title,
            summary: projected.summary,
            description: projected.description,
            officialName: raw.officialName,
            commonName: raw.commonName,
            cityCode: raw.cityCode,
            districtName: raw.districtName,
            districtSlug: raw.districtSlug,
            categoryKey: raw.categoryKey,
            servicesTags: projected.servicesTags,
            aliases: raw.aliases
          };
          score = scoreListingSearchMatch(doc, q);
          if (score <= 0) continue;
        }

        scored.push({ item: projected, score, popularity: raw.popularityScore });
      }

      const buyerCountryCode = ctx.actor?.userId
        ? store.profiles.get(ctx.actor.userId)?.countryCode ?? null
        : null;

      // v3 Implicit Feedback LTR: build 14-day time-decayed engagement signals (Chats + Favorites + Itinerary adds)
      const nowMs = Date.now();
      const DAY_MS = 24 * 3600 * 1000;
      const engagementMap = new Map<
        string,
        { decayedChats: number; decayedFavorites: number; decayedItineraryAdds: number }
      >();
      const bumpEng = (
        listingId: string,
        field: 'decayedChats' | 'decayedFavorites' | 'decayedItineraryAdds',
        iso: string | undefined
      ) => {
        const ts = iso ? Date.parse(iso) : nowMs;
        const ageDays = Number.isFinite(ts) ? Math.max(0, (nowMs - ts) / DAY_MS) : 0;
        const w = computeTimeDecayedWeight(ageDays);
        const cur = engagementMap.get(listingId) ?? {
          decayedChats: 0,
          decayedFavorites: 0,
          decayedItineraryAdds: 0
        };
        cur[field] += w;
        engagementMap.set(listingId, cur);
      };
      if (store.chatConversations) {
        for (const conv of store.chatConversations.values()) {
          if (conv.listingId) bumpEng(conv.listingId, 'decayedChats', conv.lastMessageAt ?? conv.createdAt);
        }
      }
      for (const fav of store.favorites.values()) {
        bumpEng(fav.listingId, 'decayedFavorites', fav.createdAt);
      }
      for (const trip of store.trips.values()) {
        for (const item of trip.items) {
          bumpEng(item.listingId, 'decayedItineraryAdds', undefined);
        }
      }

      const sortBy = rawFilter.sortBy ?? 'relevance';
      // Enrich default relevance with Sprint 2 Completeness + Corridor Affinity + v3 Implicit Engagement LTR (EQS)
      const enriched = scored.map((entry) => {
        const rawListing = store.listings.get(entry.item.id);
        const attrs = rawListing?.attributes as Record<string, unknown> | undefined;
        const freightProf = attrs?.freightProfile as FreightProfile | undefined;
        const servedCountries = (freightProf?.corridors ?? []).map((c) => c.countryCode);
        const corridorBoost = computeBuyerCorridorAffinityBoost(buyerCountryCode, servedCountries);
        const completeness = computeListingCompletenessScore({
          photoCount: rawListing?.media?.length ?? 0,
          hasStructuredProfile: Boolean(
            attrs?.freightProfile ||
              attrs?.sourcingProfile ||
              attrs?.interpreterProfile ||
              attrs?.accommodationProfile ||
              attrs?.restaurantProfile
          ),
          hasDirectContactOrQr: Boolean(
            (rawListing?.contacts?.length ?? 0) > 0 || attrs?.wechatQrUrl
          ),
          hasOpeningHours: (rawListing?.hours?.length ?? 0) > 0,
          isClaimedOrVerified:
            entry.item.trustLevel === 'claimed' ||
            entry.item.trustLevel === 'identity_checked' ||
            entry.item.trustLevel === 'location_checked' ||
            entry.item.trustLevel === 'performance_observed'
        });
        const eng = engagementMap.get(entry.item.id);
        const eqsScore = eng ? computeEngagementQualityScore(eng) : 0;
        return {
          ...entry,
          relevanceRankScore:
            entry.score + entry.popularity * 0.05 + completeness * 0.12 + corridorBoost + eqsScore
        };
      });

      let allSorted: typeof scored[number]['item'][];
      if (sortBy === 'proximity') {
        enriched.sort(
          (a, b) =>
            (a.item.distanceMeters ?? Number.POSITIVE_INFINITY) -
            (b.item.distanceMeters ?? Number.POSITIVE_INFINITY)
        );
        allSorted = enriched.map((e) => e.item);
      } else if (sortBy === 'highest_rated') {
        enriched.sort(
          (a, b) =>
            (b.item.averageScore ?? -1) - (a.item.averageScore ?? -1) ||
            (b.item.reviewCount ?? 0) - (a.item.reviewCount ?? 0) ||
            b.popularity - a.popularity
        );
        allSorted = enriched.map((e) => e.item);
      } else if (sortBy === 'recently_checked') {
        enriched.sort((a, b) =>
          (b.item.lastCheckedAt ?? '').localeCompare(a.item.lastCheckedAt ?? '')
        );
        allSorted = enriched.map((e) => e.item);
      } else if (sortBy === 'popular_useful') {
        enriched.sort((a, b) => b.popularity - a.popularity);
        allSorted = enriched.map((e) => e.item);
      } else {
        enriched.sort((a, b) => b.relevanceRankScore - a.relevanceRankScore);
        // Apply light MMR diversity on browse/Explore when no exact text query narrows results
        allSorted = !q
          ? applyMmrDiversityRerank(
              enriched.map((e) => ({
                item: e.item,
                relevanceScore: e.relevanceRankScore,
                cityCode: e.item.cityCode,
                districtSlug: e.item.districtSlug,
                categoryKey: e.item.categoryKey
              })),
              { windowSize: 20, lambda: 0.85 }
            )
          : enriched.map((e) => e.item);
      }
      const page = paginateByOffsetCursor(allSorted, rawFilter.cursor, rawFilter.limit ?? 20);
      const reformulations =
        page.items.length === 0
          ? buildEmptyStateReformulations(locale === 'en' ? 'en' : 'fr', q)
          : [];
      const clusters = clusterMapPoints(
        page.items.map((item) => ({
          id: item.id,
          slug: item.slug,
          title: item.title,
          point: item.coordinatesWgs84,
          categoryKey: item.categoryKey,
          trustLevel: item.trustLevel
        }))
      );

      return {
        items: page.items,
        nextCursor: page.nextCursor,
        totalCount: allSorted.length,
        clusters,
        reformulations,
        suggestions: reformulations
      };
    },

    autocomplete(rawQuery: string, locale: SupportedLocale = 'fr', limit = 8) {
      const docs = buildSearchDocs(locale);
      const suggestions = buildAutocompleteSuggestions(docs, rawQuery, limit);
      return { suggestions, items: suggestions };
    },

    getBySlug(slug: string, locale: SupportedLocale = 'fr') {
      if (store === getMemoryStore()) syncMemoryStoreFromDisk();
      const stored = Array.from(store.listings.values()).find(
        (l) => l.slug === slug && l.status === 'published'
      );
      if (!stored) return null;

      const ratingsIndex = buildListingRatingsIndex(store);
      const summary = projectListingSummary(stored, locale, undefined, ratingsIndex);
      if (summary.trustLevel === 'expired' || summary.trustLevel === 'suspended') {
        return null;
      }
      const publishedReviews = Array.from(store.reviews.values())
        .filter((r) => r.listingId === stored.id && r.status === 'published')
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((r) => ({
          id: r.id,
          authorLabel: r.authorLabel ?? 'Acheteur vérifié AfroLink',
          overallRating: r.overallRating,
          criteriaRatings: r.criteriaRatings,
          comment: r.comment,
          partnerReply: r.partnerReply,
          partnerRepliedAt: r.partnerRepliedAt,
          verifiedInteraction: true,
          status: r.status,
          createdAt: r.createdAt
        }));
      const ratingSummary = computeRatingSummary(publishedReviews);

      const rawGuidance = stored.attributes?.visitorGuidance as MarketVisitorGuidance | undefined;
      let visitorGuidance: LocalizedVisitorGuidance | null =
        rawGuidance && typeof rawGuidance === 'object' && 'tradeModeEn' in rawGuidance
          ? localizeVisitorGuidance(rawGuidance, locale)
          : null;
      if (!visitorGuidance && stored.categoryKey === 'markets') {
        const matched = GUANGDONG_MARKETS.find((m) => m.slug === stored.slug);
        visitorGuidance = localizeVisitorGuidance(
          getMarketVisitorGuidance(matched?.subCategory ?? 'apparel_textiles'),
          locale
        );
      }

      const providerCategories = new Set([
        'freight',
        'sourcing',
        'interpreters',
        'business_services',
        'hotels',
        'offices'
      ]);
      const explicitIds = new Set(stored.relatedListingIds ?? []);
      const nearbyProviders = Array.from(store.listings.values())
        .filter(
          (candidate) =>
            candidate.id !== stored.id &&
            candidate.status === 'published' &&
            (explicitIds.has(candidate.id) || providerCategories.has(candidate.categoryKey))
        )
        .map((candidate) => {
          const projected = projectListingSummary(
            candidate,
            locale,
            stored.coordinatesWgs84,
            ratingsIndex
          );
          return {
            ...projected,
            isExplicitRelation: explicitIds.has(candidate.id),
            sameCity: candidate.cityCode === stored.cityCode
          };
        })
        .filter(
          (candidate) =>
            candidate.trustLevel !== 'expired' && candidate.trustLevel !== 'suspended'
        )
        .sort((a, b) => {
          if (a.isExplicitRelation !== b.isExplicitRelation) {
            return a.isExplicitRelation ? -1 : 1;
          }
          if (a.sameCity !== b.sameCity) return a.sameCity ? -1 : 1;
          return (a.distanceMeters ?? Number.MAX_SAFE_INTEGER) - (b.distanceMeters ?? Number.MAX_SAFE_INTEGER);
        })
        .slice(0, 6)
        .map(({ isExplicitRelation: _r, sameCity: _c, ...rest }) => rest);

      return {
        ...summary,
        contacts: stored.contacts
          .filter((c) => c.isPublic)
          .map((c) => ({
            channel: c.channel,
            displayValue: c.contactValue,
            isVerified: c.isVerified
          })),
        hours: stored.hours,
        hoursConfirmed: stored.hours.length > 0,
        media: stored.media ?? [],
        visitorGuidance,
        accommodationProfile:
          (stored.attributes?.accommodationProfile as AccommodationProfile | undefined) ?? null,
        restaurantProfile:
          (stored.attributes?.restaurantProfile as RestaurantProfile | undefined) ?? null,
        freightProfile:
          (stored.attributes?.freightProfile as FreightProfile | undefined) ?? null,
        sourcingProfile:
          (stored.attributes?.sourcingProfile as SourcingProfile | undefined) ?? null,
        interpreterProfile:
          (stored.attributes?.interpreterProfile as InterpreterProfile | undefined) ?? null,
        wechatQrUrl:
          (stored.attributes?.wechatQrUrl as string | undefined) ?? null,
        nearbyProviders,
        trustSignals: stored.trustSignals,
        externalMapLinks: buildExternalMapLinks({
          name: stored.officialName,
          addressZh: stored.addressZh,
          wgs84: stored.coordinatesWgs84,
          gcj02: stored.coordinatesGcj02
        }),
        reviews: publishedReviews,
        ratingSummary
      };
    },

    adminListListings(filters: {
      city?: string;
      category?: string;
      status?: string;
      q?: string;
      cursor?: string;
      limit?: number;
    }) {
      requireStaff(store, ctx.actor, 'catalog:write');
      let all = Array.from(store.listings.values());
      if (filters.city) all = all.filter((l) => l.cityCode === filters.city);
      if (filters.category) all = all.filter((l) => l.categoryKey === filters.category);
      if (filters.status) all = all.filter((l) => l.status === filters.status);
      if (filters.q) {
        const needle = filters.q.toLowerCase();
        all = all.filter(
          (l) =>
            l.slug.toLowerCase().includes(needle) ||
            l.officialName.toLowerCase().includes(needle) ||
            (l.commonName?.toLowerCase().includes(needle) ?? false) ||
            l.addressZh.toLowerCase().includes(needle)
        );
      }
      const mapped = all.map((l) => ({
        id: l.id,
        slug: l.slug,
        officialName: l.officialName,
        commonName: l.commonName,
        cityCode: l.cityCode,
        districtSlug: l.districtSlug,
        districtName: l.districtName,
        categoryKey: l.categoryKey,
        status: l.status,
        trustLevel: evaluateEffectiveTrustLevel({
          storedTrustLevel: l.trustStatus,
          verificationExpiresAt: l.verificationExpiresAt,
          isSponsored: l.isSponsoredPlacement
        }),
        addressZh: l.addressZh,
        nearestMetroOrLandmark: l.nearestMetroOrLandmark,
        coordinatesWgs84: l.coordinatesWgs84,
        priceBand: l.priceBand,
        spokenLanguages: l.spokenLanguages,
        contacts: l.contacts.map((c) => ({
          channel: c.channel,
          contactValue: c.contactValue,
          isPublic: c.isPublic,
          isVerified: c.isVerified
        })),
        hours: l.hours,
        mediaUrls: (l.media ?? []).map((m) => m.url),
        accommodationProfile:
          (l.attributes?.accommodationProfile as AccommodationProfile | undefined) ?? null,
        restaurantProfile:
          (l.attributes?.restaurantProfile as RestaurantProfile | undefined) ?? null,
        freightProfile:
          (l.attributes?.freightProfile as FreightProfile | undefined) ?? null,
        sourcingProfile:
          (l.attributes?.sourcingProfile as SourcingProfile | undefined) ?? null,
        interpreterProfile:
          (l.attributes?.interpreterProfile as InterpreterProfile | undefined) ?? null,
        wechatQrUrl: (l.attributes?.wechatQrUrl as string | undefined) ?? null,
        translations: l.translations,
        lastCheckedAt: l.lastCheckedAt,
        verificationExpiresAt: l.verificationExpiresAt
      }));
      return paginateByOffsetCursor(mapped, filters.cursor, filters.limit ?? 50);
    },

    adminCreateListing(input: AdminListingCreateInput) {
      const actor = requireStaff(store, ctx.actor, 'catalog:write');
      const duplicate = Array.from(store.listings.values()).find((l) => l.slug === input.slug);
      if (duplicate) {
        throw new DomainError('CONFLICT', 409, `Listing slug "${input.slug}" already exists.`);
      }

      const district =
        DISTRICT_CATALOG.find(
          (d) =>
            (input.districtId && d.id === input.districtId) ||
            (input.districtSlug && d.slug === input.districtSlug)
        ) ??
        DISTRICT_CATALOG.find((d) => d.cityCode === input.cityCode) ??
        DISTRICT_CATALOG[0]!;

      const nowIso = new Date().toISOString();
      const id = crypto.randomUUID();
      const translations: StoredListing['translations'] = {};
      for (const [loc, t] of Object.entries(input.translations)) {
        if (!t) continue;
        translations[loc] = {
          locale: loc as SupportedLocale,
          title: t.title,
          summary: t.summary,
          description: t.description || t.summary,
          addressTranslated: t.addressTranslated,
          servicesTags: t.servicesTags ?? [],
          seoTitle: t.seoTitle,
          seoDescription: t.seoDescription,
          translationStatus: t.translationStatus ?? 'draft'
        };
      }

      const created: StoredListing = {
        id,
        organizationId: input.organizationId ?? null,
        primaryCategoryId: input.primaryCategoryId ?? CATEGORY_ID_BY_KEY[input.categoryKey],
        categoryKey: input.categoryKey,
        slug: input.slug,
        officialName: input.officialName,
        commonName: input.commonName ?? null,
        status: 'draft',
        trustStatus: input.trustLevel ?? 'unclaimed',
        cityCode: input.cityCode,
        districtId: district.id,
        districtSlug: district.slug,
        districtName: district.nameFr,
        addressZh: input.addressZh,
        nearestMetroOrLandmark: input.nearestMetroOrLandmark ?? null,
        coordinatesWgs84: input.coordinatesWgs84,
        coordinatesGcj02: wgs84ToGcj02(input.coordinatesWgs84),
        spokenLanguages: input.spokenLanguages,
        priceBand: input.priceBand ?? null,
        lastCheckedAt: nowIso,
        verificationExpiresAt: null,
        isSponsoredPlacement: false,
        popularityScore: 50,
        translations,
        aliases: [],
        contacts: (input.contacts ?? []).map((c) => ({
          id: crypto.randomUUID(),
          channel: c.channel,
          contactValue: c.contactValue,
          isPublic: c.isPublic ?? true,
          isVerified: c.isVerified ?? false
        })),
        hours: (input.hours ?? []).map((h) => ({
          dayOfWeek: h.dayOfWeek,
          opensAt: h.opensAt,
          closesAt: h.closesAt,
          isClosed: h.isClosed ?? false
        })),
        media: (input.mediaUrls ?? []).map((url, idx) => ({
          id: `${id}-media-${idx + 1}`,
          url,
          mediaType: 'image',
          creditText: 'Admin upload'
        })),
        attributes: {
          ...(input.accommodationProfile ? { accommodationProfile: input.accommodationProfile } : {}),
          ...(input.restaurantProfile ? { restaurantProfile: input.restaurantProfile } : {}),
          ...(input.freightProfile ? { freightProfile: input.freightProfile } : {}),
          ...(input.sourcingProfile ? { sourcingProfile: input.sourcingProfile } : {}),
          ...(input.interpreterProfile ? { interpreterProfile: input.interpreterProfile } : {}),
          ...(input.wechatQrUrl ? { wechatQrUrl: input.wechatQrUrl } : {})
        },
        trustSignals: [],
        publishedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso
      };

      store.listings.set(id, created);
      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'editor',
        action: 'listing.created',
        resourceType: 'listing',
        resourceId: id,
        after: { slug: created.slug, status: created.status }
      });

      return created;
    },

    adminPatchListing(listingId: string, patch: AdminListingPatchInput) {
      const actor = requireStaff(store, ctx.actor, 'catalog:write');
      const existing = store.listings.get(listingId);
      if (!existing) {
        throw new DomainError('NOT_FOUND', 404, `Listing ${listingId} not found.`);
      }

      const before = {
        commonName: existing.commonName,
        spokenLanguages: existing.spokenLanguages,
        trustStatus: existing.trustStatus
      };

      if (patch.officialName !== undefined) existing.officialName = patch.officialName;
      if (patch.commonName !== undefined) existing.commonName = patch.commonName;
      if (patch.categoryKey !== undefined) {
        existing.categoryKey = patch.categoryKey;
        existing.primaryCategoryId = CATEGORY_ID_BY_KEY[patch.categoryKey];
      }
      if (patch.cityCode !== undefined) existing.cityCode = patch.cityCode;
      if (patch.districtSlug !== undefined) existing.districtSlug = patch.districtSlug;
      if (patch.addressZh !== undefined) existing.addressZh = patch.addressZh;
      if (patch.nearestMetroOrLandmark !== undefined) {
        existing.nearestMetroOrLandmark = patch.nearestMetroOrLandmark;
      }
      if (patch.coordinatesWgs84 !== undefined) {
        existing.coordinatesWgs84 = patch.coordinatesWgs84;
        existing.coordinatesGcj02 = wgs84ToGcj02(patch.coordinatesWgs84);
      }
      if (patch.spokenLanguages !== undefined) existing.spokenLanguages = patch.spokenLanguages;
      if (patch.priceBand !== undefined) existing.priceBand = patch.priceBand;
      if (patch.trustLevel !== undefined) existing.trustStatus = patch.trustLevel;
      if (patch.verificationExpiresAt !== undefined) {
        existing.verificationExpiresAt = patch.verificationExpiresAt;
      }
      if (patch.contacts !== undefined) {
        existing.contacts = patch.contacts.map((c) => ({
          id: crypto.randomUUID(),
          channel: c.channel,
          contactValue: c.contactValue,
          isPublic: c.isPublic ?? true,
          isVerified: c.isVerified ?? false
        }));
      }
      if (patch.hours !== undefined) {
        existing.hours = patch.hours.map((h) => ({
          dayOfWeek: h.dayOfWeek,
          opensAt: h.opensAt,
          closesAt: h.closesAt,
          isClosed: h.isClosed ?? false
        }));
      }
      if (patch.mediaUrls !== undefined) {
        existing.media = patch.mediaUrls.map((url, idx) => ({
          id: `${listingId}-media-${idx + 1}`,
          url,
          mediaType: 'image',
          creditText: 'Admin media'
        }));
      }
      if (patch.translations) {
        for (const [loc, t] of Object.entries(patch.translations)) {
          if (!t) continue;
          existing.translations[loc] = {
            locale: loc as SupportedLocale,
            title: t.title,
            summary: t.summary,
            description: t.description || t.summary,
            addressTranslated: t.addressTranslated,
            servicesTags: t.servicesTags ?? [],
            seoTitle: t.seoTitle,
            seoDescription: t.seoDescription,
            translationStatus: t.translationStatus ?? 'published'
          };
        }
      }
      if (patch.accommodationProfile !== undefined) {
        if (!existing.attributes) existing.attributes = {};
        if (patch.accommodationProfile === null) {
          delete existing.attributes.accommodationProfile;
        } else {
          existing.attributes.accommodationProfile = patch.accommodationProfile;
        }
      }
      if (patch.restaurantProfile !== undefined) {
        if (!existing.attributes) existing.attributes = {};
        if (patch.restaurantProfile === null) {
          delete existing.attributes.restaurantProfile;
        } else {
          existing.attributes.restaurantProfile = patch.restaurantProfile;
        }
      }
      if (patch.freightProfile !== undefined) {
        if (!existing.attributes) existing.attributes = {};
        if (patch.freightProfile === null) {
          delete existing.attributes.freightProfile;
        } else {
          existing.attributes.freightProfile = patch.freightProfile;
        }
      }
      if (patch.sourcingProfile !== undefined) {
        if (!existing.attributes) existing.attributes = {};
        if (patch.sourcingProfile === null) {
          delete existing.attributes.sourcingProfile;
        } else {
          existing.attributes.sourcingProfile = patch.sourcingProfile;
        }
      }
      if (patch.interpreterProfile !== undefined) {
        if (!existing.attributes) existing.attributes = {};
        if (patch.interpreterProfile === null) {
          delete existing.attributes.interpreterProfile;
        } else {
          existing.attributes.interpreterProfile = patch.interpreterProfile;
        }
      }
      if (patch.wechatQrUrl !== undefined) {
        if (!existing.attributes) existing.attributes = {};
        if (patch.wechatQrUrl === null) {
          delete existing.attributes.wechatQrUrl;
        } else {
          existing.attributes.wechatQrUrl = patch.wechatQrUrl;
        }
      }
      existing.updatedAt = new Date().toISOString();

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'editor',
        action: 'listing.updated',
        resourceType: 'listing',
        resourceId: listingId,
        before,
        after: {
          commonName: existing.commonName,
          spokenLanguages: existing.spokenLanguages,
          locales: Object.keys(existing.translations)
        }
      });

      return existing;
    },

    adminUpdateListingStatus(listingId: string, input: AdminListingStatusActionInput) {
      const actor = requireStaff(store, ctx.actor, 'catalog:write');
      const existing = store.listings.get(listingId);
      if (!existing) {
        throw new DomainError('NOT_FOUND', 404, `Listing ${listingId} not found.`);
      }

      const before = { status: existing.status, trustStatus: existing.trustStatus };
      const nowIso = new Date().toISOString();

      if (input.action === 'publish') {
        if (existing.status === 'archived') {
          throw new DomainError(
            'CONFLICT',
            409,
            'Cannot publish an archived listing directly.'
          );
        }
        existing.status = 'published';
        existing.publishedAt = existing.publishedAt ?? nowIso;
        existing.lastCheckedAt = nowIso;
      } else if (input.action === 'suspend') {
        existing.status = 'suspended';
        existing.trustStatus = 'suspended';
      } else if (input.action === 'expire') {
        existing.trustStatus = 'expired';
        existing.verificationExpiresAt = new Date(Date.now() - 60_000).toISOString();
      } else if (input.action === 'archive') {
        existing.status = 'archived';
      } else if (input.action === 'draft') {
        existing.status = 'draft';
      }
      existing.updatedAt = nowIso;

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'editor',
        action: `listing.${input.action}`,
        resourceType: 'listing',
        resourceId: listingId,
        before,
        after: {
          status: existing.status,
          trustStatus: existing.trustStatus,
          reason: input.reason ?? null
        }
      });

      return {
        ...existing,
        trustLevel: evaluateEffectiveTrustLevel({
          storedTrustLevel: existing.trustStatus,
          verificationExpiresAt: existing.verificationExpiresAt,
          isSponsored: existing.isSponsoredPlacement
        })
      };
    }
  };

  const account = {
    ensureProfile(displayNameHint?: string, phoneE164?: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const profile = ensureProfileRecord(actor, displayNameHint, phoneE164);
      if (phoneE164 && !profile.phoneE164) profile.phoneE164 = phoneE164;
      return profile;
    },

    updatePhone(phoneE164: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const profile = ensureProfileRecord(actor);
      profile.phoneE164 = phoneE164;
      profile.updatedAt = new Date().toISOString();
      return profile;
    },

    getProfile() {
      const actor = ensureActiveActor(store, ctx.actor);
      return ensureProfileRecord(actor);
    },

    updateProfile(patch: UpdateProfileInput) {
      const actor = ensureActiveActor(store, ctx.actor);
      const profile = ensureProfileRecord(actor);
      if (patch.displayName !== undefined) profile.displayName = patch.displayName;
      if (patch.preferredLocale !== undefined) profile.preferredLocale = patch.preferredLocale;
      if (patch.countryCode !== undefined) profile.countryCode = patch.countryCode;
      if (patch.avatarUrl !== undefined) profile.avatarUrl = patch.avatarUrl;
      if (patch.preferredChannel !== undefined) profile.preferredChannel = patch.preferredChannel;
      if (patch.notificationPreferences !== undefined) {
        profile.notificationPreferences = patch.notificationPreferences;
      }
      profile.updatedAt = new Date().toISOString();
      return profile;
    },

    deleteAccountAndAnonymize() {
      const actor = ensureActiveActor(store, ctx.actor);
      if (actor.orgMemberships.some((m) => m.role === 'owner')) {
        throw new DomainError(
          'CONFLICT',
          409,
          'Cannot delete account while sole active owner of a partner organization. Transfer ownership first.'
        );
      }
      const nowIso = new Date().toISOString();

      // Remove favorites
      for (const [k, fav] of store.favorites.entries()) {
        if (fav.userId === actor.userId) store.favorites.delete(k);
      }

      // Remove trips (revoking all share links)
      for (const [tripId, trip] of store.trips.entries()) {
        if (trip.userId === actor.userId) store.trips.delete(tripId);
      }

      // Anonymize requests' verified contact
      for (const req of store.serviceRequests.values()) {
        if (req.requesterId === actor.userId) {
          req.verifiedContactEncrypted = null;
          req.updatedAt = nowIso;
        }
      }

      // Anonymize profile & mark deleted
      const profile = ensureProfileRecord(actor);
      profile.displayName = 'Deleted User';
      profile.email = `deleted-${actor.userId.slice(0, 8)}@anonymized.local`;
      profile.countryCode = null;
      profile.avatarUrl = null;
      profile.phoneE164 = null;
      profile.deletionRequestedAt = nowIso;
      profile.updatedAt = nowIso;

      store.deletedUserIds.add(actor.userId);
      store.userConsents.delete(actor.userId);

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: 'user',
        action: 'account.deleted_and_anonymized',
        resourceType: 'profile',
        resourceId: actor.userId,
        after: { deletedAt: nowIso }
      });

      return { deleted: true, deletedAt: nowIso };
    },

    exportMyData() {
      const actor = ensureActiveActor(store, ctx.actor);
      const profile = ensureProfileRecord(actor);
      const exportedAt = new Date().toISOString();

      const consents = store.userConsents.get(actor.userId) ?? [];
      const favorites = Array.from(store.favorites.values())
        .filter((f) => f.userId === actor.userId)
        .map((f) => ({
          listingId: f.listingId,
          collectionName: f.collectionName,
          createdAt: f.createdAt
        }));
      const trips = Array.from(store.trips.values())
        .filter((t) => t.userId === actor.userId)
        .map((t) => ({
          id: t.id,
          title: t.title,
          startDate: t.startDate,
          endDate: t.endDate,
          isPublicReadonly: t.isPublicReadonly,
          items: t.items.map((it) => ({
            listingId: it.listingId,
            sortOrder: it.sortOrder,
            privateNote: it.privateNote
          }))
        }));
      const myRequests = Array.from(store.serviceRequests.values())
        .filter((r) => r.requesterId === actor.userId)
        .map((r) => ({
          id: r.id,
          referenceCode: r.referenceCode,
          requestType: r.requestType,
          city: r.city,
          targetDateStart: r.targetDateStart,
          preferredChannel: r.preferredChannel,
          summaryNeed: r.summaryNeed,
          status: r.status,
          createdAt: r.createdAt
        }));
      const reviews = Array.from(store.reviews.values())
        .filter((rv) => rv.authorUserId === actor.userId)
        .map((rv) => ({
          id: rv.id,
          listingId: rv.listingId,
          overallRating: rv.overallRating,
          criteriaRatings: rv.criteriaRatings,
          comment: rv.comment,
          status: rv.status,
          createdAt: rv.createdAt
        }));
      const notifications = store.notifications
        .filter((n) => n.recipientUserId === actor.userId)
        .map((n) => ({
          id: n.id,
          notificationType: n.notificationType,
          readAt: n.readAt,
          createdAt: n.createdAt
        }));

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: 'user',
        action: 'account.data_exported',
        resourceType: 'profile',
        resourceId: actor.userId,
        after: {
          exportedAt,
          counts: {
            consents: consents.length,
            favorites: favorites.length,
            trips: trips.length,
            requests: myRequests.length,
            reviews: reviews.length
          }
        }
      });

      return {
        schemaVersion: '2026.12',
        exportedAt,
        profile: {
          id: profile.id,
          email: profile.email,
          displayName: profile.displayName,
          preferredLocale: profile.preferredLocale,
          countryCode: profile.countryCode,
          phoneE164: profile.phoneE164 ?? null,
          preferredChannel: profile.preferredChannel,
          notificationPreferences: profile.notificationPreferences,
          hasAvatar: Boolean(profile.avatarUrl),
          createdAt: profile.createdAt,
          updatedAt: profile.updatedAt
        },
        consents,
        favorites,
        trips,
        requests: myRequests,
        reviews,
        notifications
      };
    },

    listConsents() {
      const actor = ensureActiveActor(store, ctx.actor);
      return store.userConsents.get(actor.userId) ?? [];
    },

    recordConsent(input: { consentType: string; policyVersion: string; granted: boolean }) {
      const actor = ensureActiveActor(store, ctx.actor);
      const nowIso = new Date().toISOString();
      const entry = {
        id: crypto.randomUUID(),
        userId: actor.userId,
        consentType: input.consentType,
        policyVersion: input.policyVersion,
        granted: input.granted,
        grantedAt: nowIso,
        revokedAt: input.granted ? null : nowIso
      };
      const existing = store.userConsents.get(actor.userId) ?? [];
      existing.push(entry);
      store.userConsents.set(actor.userId, existing);
      return entry;
    },

    listFavorites(collectionName?: string, locale: SupportedLocale = 'fr') {
      const actor = ensureActiveActor(store, ctx.actor);
      const items = [];
      for (const fav of store.favorites.values()) {
        if (fav.userId !== actor.userId) continue;
        if (collectionName && fav.collectionName !== collectionName) continue;
        const listing = store.listings.get(fav.listingId);
        const projected = listing ? projectListingSummary(listing, locale) : null;
        items.push({
          listingId: fav.listingId,
          collectionName: fav.collectionName,
          listName: fav.collectionName,
          slug: projected?.slug,
          title: projected?.title,
          cityCode: projected?.cityCode,
          trustLevel: projected?.trustLevel,
          createdAt: fav.createdAt
        });
      }
      return items;
    },

    upsertFavorite(input: UpsertFavoriteInput) {
      const actor = ensureActiveActor(store, ctx.actor);
      const listing = store.listings.get(input.listingId);
      if (!listing || listing.status !== 'published') {
        throw new DomainError('NOT_FOUND', 404, 'Listing not found.');
      }
      const key = `${actor.userId}:${input.listingId}`;
      const record = {
        userId: actor.userId,
        listingId: input.listingId,
        collectionName: input.collectionName || 'default',
        createdAt: store.favorites.get(key)?.createdAt ?? new Date().toISOString()
      };
      store.favorites.set(key, record);
      return record;
    },

    removeFavorite(listingId: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const key = `${actor.userId}:${listingId}`;
      if (!store.favorites.has(key)) {
        throw new DomainError('NOT_FOUND', 404, 'Favorite not found.');
      }
      store.favorites.delete(key);
      return { removed: true, listingId };
    },

    listTrips() {
      const actor = ensureActiveActor(store, ctx.actor);
      return Array.from(store.trips.values()).filter((t) => t.userId === actor.userId);
    },

    createTrip(input: CreateSourcingTripInput) {
      const actor = ensureActiveActor(store, ctx.actor);
      for (const item of input.items) {
        const listing = store.listings.get(item.listingId);
        if (!listing || listing.status !== 'published') {
          throw new DomainError('NOT_FOUND', 404, `Listing ${item.listingId} not found.`);
        }
      }
      const id = crypto.randomUUID();
      const trip = {
        id,
        userId: actor.userId,
        title: input.title,
        startDate: input.startDate ?? null,
        endDate: input.endDate ?? null,
        shareToken: null,
        isPublicReadonly: false,
        items: input.items.map((it, idx) => ({
          id: crypto.randomUUID(),
          listingId: it.listingId,
          sortOrder: it.sortOrder ?? idx,
          privateNote: it.privateNote ?? null
        }))
      };
      store.trips.set(id, trip);
      return trip;
    },

    getTrip(tripId: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const trip = store.trips.get(tripId);
      if (!trip) throw new DomainError('NOT_FOUND', 404, 'Trip not found.');
      if (trip.userId !== actor.userId) {
        throw new DomainError('FORBIDDEN', 403, 'Trip belongs to another user.');
      }
      return trip;
    },

    updateTrip(tripId: string, patch: UpdateTripInput) {
      const trip = account.getTrip(tripId);
      if (patch.title !== undefined) trip.title = patch.title;
      if (patch.startDate !== undefined) trip.startDate = patch.startDate;
      if (patch.endDate !== undefined) trip.endDate = patch.endDate;
      if (patch.isPublicReadonly !== undefined) {
        trip.isPublicReadonly = patch.isPublicReadonly;
        if (patch.isPublicReadonly && (!trip.shareToken || patch.regenerateShareToken)) {
          trip.shareToken = crypto.randomBytes(18).toString('base64url');
        }
        if (!patch.isPublicReadonly) {
          trip.shareToken = null;
        }
      } else if (patch.regenerateShareToken && trip.isPublicReadonly) {
        trip.shareToken = crypto.randomBytes(18).toString('base64url');
      }
      return trip;
    },

    deleteTrip(tripId: string) {
      account.getTrip(tripId);
      store.trips.delete(tripId);
      return { deleted: true, tripId };
    },

    addTripItem(tripId: string, input: AddTripItemInput) {
      const trip = account.getTrip(tripId);
      const listing = store.listings.get(input.listingId);
      if (!listing || listing.status !== 'published') {
        throw new DomainError('NOT_FOUND', 404, 'Listing not found.');
      }
      const stage = {
        id: crypto.randomUUID(),
        listingId: input.listingId,
        sortOrder: input.sortOrder ?? trip.items.length,
        privateNote: input.privateNote ?? null
      };
      trip.items.push(stage);
      return { item: stage, trip };
    },

    reorderTripItems(tripId: string, itemIds: readonly string[]) {
      const trip = account.getTrip(tripId);
      if (
        itemIds.length !== trip.items.length ||
        new Set(itemIds).size !== itemIds.length
      ) {
        throw new DomainError(
          'VALIDATION_ERROR',
          400,
          'itemIds must contain every unique item ID of the trip exactly once.'
        );
      }
      const byId = new Map(trip.items.map((it) => [it.id, it]));
      const reordered = itemIds.map((id, idx) => {
        const item = byId.get(id);
        if (!item) {
          throw new DomainError('VALIDATION_ERROR', 400, `Unknown trip item ID ${id}.`);
        }
        return { ...item, sortOrder: idx };
      });
      trip.items = reordered;
      return trip;
    },

    getSharedTripByToken(shareToken: string, locale: SupportedLocale = 'fr') {
      const trip = Array.from(store.trips.values()).find(
        (t) => t.isPublicReadonly && t.shareToken === shareToken
      );
      if (!trip) {
        throw new DomainError('NOT_FOUND', 404, 'Shared trip link is invalid or revoked.');
      }
      const listingMap = new Map<string, ListingPublicSummary>();
      for (const l of store.listings.values()) {
        listingMap.set(l.id, projectListingSummary(l, locale));
      }
      return sanitizeSharedTrip(trip, listingMap);
    },

    getOfflineTripBundle(tripId: string, locale: SupportedLocale = 'fr') {
      const trip = account.getTrip(tripId);
      const listingMap = new Map<string, ListingPublicSummary>();
      for (const l of store.listings.values()) {
        listingMap.set(l.id, projectListingSummary(l, locale));
      }
      return buildOfflineTripBundle(trip, listingMap, true);
    }
  };

  const requests = {
    createDraft(input: CreateQualifiedRequestInput) {
      const actor = ensureActiveActor(store, ctx.actor);
      ensureProfileRecord(actor);
      const nowIso = new Date().toISOString();
      const id = crypto.randomUUID();
      const referenceCode = generateTrackingReference('AFL');

      const record = {
        id,
        referenceCode,
        requesterId: actor.userId,
        requestType: input.requestType,
        city: input.city,
        targetDateStart: input.targetDateStart,
        targetDateEnd: input.targetDateEnd ?? null,
        budgetMinUsd: input.budgetMinUsd ?? null,
        budgetMaxUsd: input.budgetMaxUsd ?? null,
        preferredLanguage: input.preferredLanguage,
        preferredChannel: input.preferredChannel,
        urgencyDays: input.urgencyDays,
        summaryNeed: input.summaryNeed,
        details: input.details as Record<string, unknown>,
        verifiedContactEncrypted: null,
        contactVerifiedAt: null,
        status: 'draft' as const,
        createdAt: nowIso,
        updatedAt: nowIso
      };

      store.serviceRequests.set(id, record);
      store.requestEvents.push({
        id: crypto.randomUUID(),
        requestId: id,
        actorId: actor.userId,
        fromStatus: null,
        toStatus: 'draft',
        note: 'Qualified request draft created',
        createdAt: nowIso
      });

      return record;
    },

    listMyRequests() {
      const actor = ensureActiveActor(store, ctx.actor);
      return Array.from(store.serviceRequests.values())
        .filter((r) => r.requesterId === actor.userId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((r) => ({
          id: r.id,
          referenceCode: r.referenceCode,
          requestType: r.requestType,
          city: r.city,
          targetDateStart: r.targetDateStart,
          budgetMinUsd: r.budgetMinUsd,
          budgetMaxUsd: r.budgetMaxUsd,
          preferredChannel: r.preferredChannel,
          summaryNeed: r.summaryNeed,
          status: r.status,
          contactVerifiedAt: r.contactVerifiedAt,
          createdAt: r.createdAt
        }));
    },

    getRequestDetail(targetRequestId: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const req = store.serviceRequests.get(targetRequestId);
      if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');

      const isOwner = req.requesterId === actor.userId;
      const isStaff = actor.staffRoles.some((r) => r === 'sales' || r === 'admin') && actor.aal === 'aal2';
      const acceptedPartnerAssignment = Array.from(store.requestAssignments.values()).find(
        (a) =>
          a.requestId === req.id &&
          ['accepted', 'contacted', 'quoted', 'won', 'lost'].includes(a.status) &&
          actor.orgMemberships.some((m) => m.organizationId === a.organizationId)
      );

      if (!isOwner && !isStaff && !acceptedPartnerAssignment) {
        throw new DomainError('FORBIDDEN', 403, 'Not authorized to view this request.');
      }

      const consent = store.requestConsents.get(req.id) ?? null;
      const events = store.requestEvents.filter((e) => e.requestId === req.id);
      const feedback = store.requestFeedback.filter((f) => f.requestId === req.id);
      const assignments = Array.from(store.requestAssignments.values())
        .filter((a) => a.requestId === req.id)
        .map((a) => ({
          id: a.id,
          organizationId: a.organizationId,
          status: a.status,
          creditCost: a.creditCost,
          acceptedAt: a.acceptedAt
        }));

      const decryptedContact =
        req.verifiedContactEncrypted && (isOwner || Boolean(acceptedPartnerAssignment))
          ? decryptAes256Gcm(req.verifiedContactEncrypted, getEncryptionKey(), req.id)
          : null;

      return {
        id: req.id,
        referenceCode: req.referenceCode,
        requestType: req.requestType,
        city: req.city,
        targetDateStart: req.targetDateStart,
        targetDateEnd: req.targetDateEnd,
        budgetMinUsd: req.budgetMinUsd,
        budgetMaxUsd: req.budgetMaxUsd,
        preferredLanguage: req.preferredLanguage,
        preferredChannel: req.preferredChannel,
        urgencyDays: req.urgencyDays,
        summaryNeed: req.summaryNeed,
        details: req.details,
        status: req.status,
        contactVerifiedAt: req.contactVerifiedAt,
        requesterContact: decryptedContact,
        verifiedContactValue: decryptedContact,
        consent,
        assignments,
        events,
        feedback,
        createdAt: req.createdAt,
        updatedAt: req.updatedAt
      };
    },

    verifyContact(targetRequestId: string, input: VerifyContactRequestInput) {
      const actor = ensureActiveActor(store, ctx.actor);
      const req = store.serviceRequests.get(targetRequestId);
      if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');
      if (req.requesterId !== actor.userId) {
        throw new DomainError('FORBIDDEN', 403, 'Cannot verify contact on another user request.');
      }

      if ('otpCode' in input) {
        if (input.otpCode !== '000000') {
          throw new DomainError('VALIDATION_ERROR', 400, 'Invalid OTP verification code.');
        }
        const nowIso = new Date().toISOString();
        const prevStatus = req.status;
        req.verifiedContactEncrypted = encryptAes256Gcm(
          input.contactValue,
          getEncryptionKey(),
          req.id
        );
        req.contactVerifiedAt = nowIso;
        if (req.status === 'draft') {
          req.status = 'contact_verified';
        }
        req.updatedAt = nowIso;

        store.requestEvents.push({
          id: crypto.randomUUID(),
          requestId: req.id,
          actorId: actor.userId,
          fromStatus: prevStatus,
          toStatus: req.status,
          note: `Contact verified via ${input.channel}`,
          createdAt: nowIso
        });

        return {
          id: req.id,
          referenceCode: req.referenceCode,
          status: req.status,
          contactVerifiedAt: req.contactVerifiedAt
        };
      }

      if (input.action === 'send') {
        const challengeId = crypto.randomUUID();
        const code = '000000';
        store.contactChallenges.set(challengeId, {
          challengeId,
          requestId: req.id,
          userId: actor.userId,
          channel: input.channel,
          contactValue: input.contactValue,
          code,
          attempts: 0,
          expiresAt: Date.now() + 10 * 60 * 1000,
          verified: false
        });
        return {
          status: 'challenge_sent',
          challengeId,
          channel: input.channel,
          ...(process.env.AFROLINK_ENV !== 'production' ? { devCode: code } : {})
        };
      }

      // action === 'confirm'
      const challenge = input.challengeId
        ? store.contactChallenges.get(input.challengeId)
        : Array.from(store.contactChallenges.values())
            .reverse()
            .find((c) => c.requestId === req.id && c.userId === actor.userId);

      if (!challenge || challenge.requestId !== req.id || challenge.userId !== actor.userId) {
        throw new DomainError('VALIDATION_ERROR', 400, 'OTP challenge not found or invalid.');
      }
      if (Date.now() > challenge.expiresAt) {
        throw new DomainError('VALIDATION_ERROR', 400, 'OTP code has expired.');
      }
      challenge.attempts += 1;
      if (challenge.attempts > 5) {
        throw new DomainError('RATE_LIMITED', 429, 'Too many OTP verification attempts.');
      }
      if (input.code !== challenge.code) {
        throw new DomainError('VALIDATION_ERROR', 400, 'Invalid OTP verification code.');
      }

      challenge.verified = true;
      const nowIso = new Date().toISOString();
      const prevStatus = req.status;
      req.verifiedContactEncrypted = encryptAes256Gcm(
        challenge.contactValue,
        getEncryptionKey(),
        req.id
      );
      req.contactVerifiedAt = nowIso;
      if (req.status === 'draft') {
        req.status = 'contact_verified';
      }
      req.updatedAt = nowIso;

      store.requestEvents.push({
        id: crypto.randomUUID(),
        requestId: req.id,
        actorId: actor.userId,
        fromStatus: prevStatus,
        toStatus: req.status,
        note: `Contact verified via ${challenge.channel}`,
        createdAt: nowIso
      });

      return {
        id: req.id,
        referenceCode: req.referenceCode,
        status: req.status,
        contactVerifiedAt: req.contactVerifiedAt
      };
    },

    recordConsent(targetRequestId: string, input: SubmitRequestSharingConsentInput) {
      const actor = ensureActiveActor(store, ctx.actor);
      const req = store.serviceRequests.get(targetRequestId);
      if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');
      if (req.requesterId !== actor.userId) {
        throw new DomainError('FORBIDDEN', 403, 'Cannot record consent on another user request.');
      }
      if (!req.contactVerifiedAt) {
        throw new DomainError(
          'CONFLICT',
          409,
          'Contact must be verified before recording sharing consent.'
        );
      }

      const consentText = `AfroLink sharing consent v${input.policyVersion}: max ${input.maxRecipients} vetted partners for request ${req.referenceCode}.`;
      const consentTextHash = computeConsentTextHashSync(consentText, input.policyVersion);
      const nowIso = new Date().toISOString();

      const consentRecord = {
        requestId: req.id,
        maxRecipients: input.maxRecipients,
        policyVersion: input.policyVersion,
        consentTextHash,
        grantedAt: nowIso
      };
      store.requestConsents.set(req.id, consentRecord);

      const prevStatus = req.status;
      if (req.status === 'contact_verified') {
        req.status = 'consented';
        req.updatedAt = nowIso;
        store.requestEvents.push({
          id: crypto.randomUUID(),
          requestId: req.id,
          actorId: actor.userId,
          fromStatus: prevStatus,
          toStatus: 'consented',
          note: `Consent recorded (max ${input.maxRecipients} recipients)`,
          createdAt: nowIso
        });
      }

      // Hybrid Confidence-Gated Auto-Assignment Engine (runs automatically unless Admin set manual_only)
      const routingMode = store.leadRoutingMode ?? 'auto_hybrid';
      let autoAssigned = false;
      let autoAssignedOrgIds: string[] = [];
      let routingAmbiguityReason: string | null = null;
      let routingSuggestedOrgIds: string[] = [];

      if (routingMode === 'auto_hybrid' && req.status === 'consented') {
        const categoryMap: Record<string, string> = {
          freight: 'freight',
          sourcing: 'sourcing',
          interpretation: 'interpreters',
          office: 'offices',
          accommodation: 'hotels',
          business_support: 'services'
        };
        const targetCategory = categoryMap[req.requestType] ?? req.requestType;
        const detailsObj = (req.details ?? {}) as Record<string, unknown>;
        const destCountry =
          typeof detailsObj.destinationCountryCode === 'string'
            ? detailsObj.destinationCountryCode.trim().toUpperCase()
            : '';

        // Count active load per organization for fairness penalty
        const orgActiveLoad = new Map<string, number>();
        for (const a of store.requestAssignments.values()) {
          if (a.status === 'offered' || a.status === 'accepted') {
            orgActiveLoad.set(a.organizationId, (orgActiveLoad.get(a.organizationId) ?? 0) + 1);
          }
        }

        const candidates: Array<{ orgId: string; score: number }> = [];
        const trustMap: Record<string, number> = {
          performance_observed: 100,
          identity_checked: 88,
          location_checked: 72,
          claimed: 52,
          unclaimed: 20,
          expired: 10,
          suspended: 0
        };

        const creditCost = getLeadCreditCost(req.requestType);

        for (const org of store.organizations.values()) {
          if (org.status !== 'active' || org.trustStatus === 'suspended') continue;
          // Partners with 0 credits remain eligible to receive matching requests;
          // they are prompted to Top-Up or Upgrade when clicking Accept.
          const walletBalance = store.creditWallets.get(org.id) ?? 0;

          const orgListings = Array.from(store.listings.values()).filter(
            (l) => l.organizationId === org.id && l.status === 'published'
          );
          const matchingListing = orgListings.find((l) => l.categoryKey === targetCategory);
          if (!matchingListing) continue;

          // Hard corridor filter for freight when destination country is specified
          const freightCorridors = (
            matchingListing as { freightProfile?: { corridors?: Array<{ countryCode: string }> } }
          ).freightProfile?.corridors;
          if (req.requestType === 'freight' && destCountry && freightCorridors?.length) {
            const servesCountry = freightCorridors.some(
              (c) => c.countryCode.trim().toUpperCase() === destCountry
            );
            if (!servesCountry) continue;
          }

          const orgListingIds = new Set(orgListings.map((l) => l.id));
          const orgReviews = Array.from(store.reviews.values()).filter(
            (rv) => orgListingIds.has(rv.listingId) && rv.status === 'published' && typeof rv.overallRating === 'number'
          );
          const avgRating =
            orgReviews.length > 0
              ? orgReviews.reduce((acc, rv) => acc + (rv.overallRating ?? 0), 0) / orgReviews.length
              : null;
          const ratingScore = Math.round(computeBayesianRatingScore(avgRating, orgReviews.length) * 100);

          const fitScore = matchingListing.cityCode === req.city ? 100 : 72;
          const trustScore = trustMap[org.trustStatus] ?? 40;
          const activeLoad = orgActiveLoad.get(org.id) ?? 0;
          const fairnessScore = Math.max(40, 100 - activeLoad * 12);

          // Sprint 1 Behavioral Signals: 30d acceptance rate + encrypted chat reactivity + 14-day KYB Cold-Start boost
          const thirtyDaysAgo = Date.now() - 30 * 24 * 3600 * 1000;
          const orgAssignments30d = Array.from(store.requestAssignments.values()).filter(
            (a) => a.organizationId === org.id && Date.parse(a.createdAt) >= thirtyDaysAgo
          );
          const accepted30d = orgAssignments30d.filter((a) => a.status === 'accepted').length;
          const decided30d = orgAssignments30d.filter(
            (a) => a.status === 'accepted' || a.status === 'declined' || a.status === 'expired'
          ).length;
          const acceptanceRate30d = decided30d > 0 ? accepted30d / decided30d : null;

          // Median first-reply latency across partner chat conversations
          const replyLatenciesMin: number[] = [];
          const partnerUserIds = new Set(resolveOrganizationRecipientUserIds(org.id));
          if (store.chatConversations && store.chatMessages) {
            for (const conv of store.chatConversations.values()) {
              if (conv.organizationId !== org.id) continue;
              const msgs = (store.chatMessages.get(conv.id) ?? [])
                .filter((m) => !m.recalledAt)
                .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
              const firstBuyer = msgs.find((m) => !partnerUserIds.has(m.senderUserId));
              if (!firstBuyer) continue;
              const firstReply = msgs.find(
                (m) =>
                  partnerUserIds.has(m.senderUserId) &&
                  Date.parse(m.createdAt) >= Date.parse(firstBuyer.createdAt)
              );
              if (firstReply) {
                replyLatenciesMin.push(
                  Math.max(0, (Date.parse(firstReply.createdAt) - Date.parse(firstBuyer.createdAt)) / 60_000)
                );
              }
            }
          }
          replyLatenciesMin.sort((a, b) => a - b);
          const medianChatReplyMinutes =
            replyLatenciesMin.length > 0
              ? replyLatenciesMin[Math.floor(replyLatenciesMin.length / 2)]!
              : null;

          const behavioral = computePartnerBehavioralScore({
            medianChatReplyMinutes,
            acceptanceRate30d,
            acceptedLeads30d: accepted30d,
            kybApprovedAt: org.lastVerifiedAt
          });

          const creditReadyBonus = walletBalance >= creditCost ? 4 : 0;
          const activeOrgPlan = (() => {
            const sub = Array.from(store.partnerSubscriptions.values())
              .filter((s) => s.status === 'active' && s.organizationId === org.id)
              .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0];
            return (sub?.planCode ?? 'starter') as PartnerPlanTier;
          })();
          const planPriorityBoost = getPlanEntitlements(activeOrgPlan).matchingPriorityBoost;
          const composite = Math.min(
            100,
            Math.round(
              fitScore * 0.34 +
                trustScore * 0.24 +
                ratingScore * 0.12 +
                fairnessScore * 0.12 +
                behavioral.chatReactivityPoints +
                behavioral.acceptanceRatePoints +
                behavioral.coldStartBonusPoints +
                creditReadyBonus +
                planPriorityBoost
            )
          );
          candidates.push({ orgId: org.id, score: composite });
        }

        candidates.sort((a, b) => b.score - a.score);
        routingSuggestedOrgIds = candidates.slice(0, 5).map((c) => c.orgId);

        const maxRec = Math.max(1, Math.min(2, input.maxRecipients));
        const isHighStakes =
          req.requestType === 'business_support' ||
          (typeof req.budgetMaxUsd === 'number' && req.budgetMaxUsd >= 50_000);

        if (isHighStakes) {
          routingAmbiguityReason =
            req.requestType === 'business_support'
              ? 'High-sensitivity advisory request requires manual admin review.'
              : 'High-value budget (>= $50,000) requires manual admin review.';
        } else if (candidates.length === 0) {
          routingAmbiguityReason = `No active verified partner matched (${req.requestType} · ${req.city}${destCountry ? ` · ${destCountry}` : ''}).`;
        } else if (candidates[0]!.score < 65) {
          routingAmbiguityReason = `Best match confidence too low (${candidates[0]!.score}/100 < 65).`;
        } else if (
          candidates.length > maxRec &&
          candidates[maxRec - 1]!.score - candidates[maxRec]!.score < 3
        ) {
          routingAmbiguityReason = `Tight tie between ${candidates.length} partners (${candidates[maxRec - 1]!.score} vs ${candidates[maxRec]!.score} pts) — admin selection required.`;
        } else {
          // High confidence: auto-assign top 1..maxRecipients immediately with Cascade SLA (2h for 0-credit / 4h funded)
          const winners = candidates.slice(0, maxRec);
          const creditCost = getLeadCreditCost(req.requestType);
          for (const w of winners) {
            const wBalance = store.creditWallets.get(w.orgId) ?? 0;
            const sla = computeAssignmentSlaWindow({
              walletBalance: wBalance,
              creditCost
            });
            const assignment = {
              id: crypto.randomUUID(),
              requestId: req.id,
              organizationId: w.orgId,
              creditCost,
              status: 'offered' as const,
              expiresAt: sla.expiresAtIso,
              acceptedAt: null,
              createdAt: nowIso,
              updatedAt: nowIso
            };
            store.requestAssignments.set(assignment.id, assignment);
            autoAssignedOrgIds.push(w.orgId);
          }
          req.status = 'matched';
          req.routingAmbiguityReason = null;
          req.routingSuggestedOrgIds = autoAssignedOrgIds;
          req.updatedAt = nowIso;
          autoAssigned = true;

          store.requestEvents.push({
            id: crypto.randomUUID(),
            requestId: req.id,
            actorId: null,
            fromStatus: 'consented',
            toStatus: 'matched',
            note: `Auto-assigned to ${winners.length} verified partner(s) (top score ${winners[0]!.score}/100)`,
            createdAt: nowIso
          });

          enqueueNotification(req.requesterId, 'request_matched', {
            requestId: req.id,
            referenceCode: req.referenceCode,
            matchedCount: winners.length
          });
          for (const w of winners) {
            for (const partnerUserId of resolveOrganizationRecipientUserIds(w.orgId)) {
              enqueueNotification(partnerUserId, 'partner_lead_assigned', {
                requestId: req.id,
                referenceCode: req.referenceCode,
                cityCode: req.city,
                serviceType: req.requestType,
                organizationId: w.orgId
              });
            }
          }

          recordAuditEntry({
            actorId: null,
            actorRole: 'system_auto_router',
            action: 'request.auto_assigned',
            resourceType: 'service_request',
            resourceId: req.id,
            after: {
              referenceCode: req.referenceCode,
              organizationIds: autoAssignedOrgIds,
              topScore: winners[0]!.score
            }
          });
        }

        if (routingAmbiguityReason) {
          req.routingAmbiguityReason = routingAmbiguityReason;
          req.routingSuggestedOrgIds = routingSuggestedOrgIds;
          recordAuditEntry({
            actorId: null,
            actorRole: 'system_auto_router',
            action: 'request.routing_ambiguous',
            resourceType: 'service_request',
            resourceId: req.id,
            after: {
              referenceCode: req.referenceCode,
              reason: routingAmbiguityReason,
              suggestedOrgIds: routingSuggestedOrgIds
            }
          });
        }
      }

      return {
        id: req.id,
        requestId: req.id,
        referenceCode: req.referenceCode,
        status: req.status,
        consent: consentRecord,
        maxRecipients: consentRecord.maxRecipients,
        policyVersion: consentRecord.policyVersion,
        consentTextHash: consentRecord.consentTextHash,
        grantedAt: consentRecord.grantedAt,
        routingMode,
        autoAssigned,
        autoAssignedOrgIds,
        routingAmbiguityReason,
        routingSuggestedOrgIds
      };
    },

    transitionStatus(targetRequestId: string, input: TransitionRequestInput) {
      const actor = ensureActiveActor(store, ctx.actor);
      const req = store.serviceRequests.get(targetRequestId);
      if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');

      const isOwner = req.requesterId === actor.userId;
      const isStaff =
        actor.staffRoles.some((r) => r === 'sales' || r === 'admin') && actor.aal === 'aal2';
      const isAcceptedPartner = Array.from(store.requestAssignments.values()).some(
        (a) =>
          a.requestId === req.id &&
          ['accepted', 'contacted', 'quoted'].includes(a.status) &&
          actor.orgMemberships.some((m) => m.organizationId === a.organizationId)
      );

      if (!isOwner && !isStaff && !isAcceptedPartner) {
        throw new DomainError('FORBIDDEN', 403, 'Not authorized to transition this request.');
      }

      if (!canTransitionRequestStatus(req.status, input.toStatus)) {
        throw new DomainError(
          'CONFLICT',
          409,
          `Invalid status transition from "${req.status}" to "${input.toStatus}".`
        );
      }

      if (input.toStatus === 'qualified') {
        if (!req.contactVerifiedAt || !store.requestConsents.has(req.id)) {
          throw new DomainError(
            'CONFLICT',
            409,
            'Request requires verified contact and recorded consent before qualification.'
          );
        }
      }

      const prevStatus = req.status;
      const nowIso = new Date().toISOString();
      req.status = input.toStatus;
      req.updatedAt = nowIso;

      store.requestEvents.push({
        id: crypto.randomUUID(),
        requestId: req.id,
        actorId: actor.userId,
        fromStatus: prevStatus,
        toStatus: input.toStatus,
        note: input.note ?? null,
        createdAt: nowIso
      });

      return requests.getRequestDetail(req.id);
    },

    submitFeedback(targetRequestId: string, input: RequestFeedbackInput) {
      const actor = ensureActiveActor(store, ctx.actor);
      const req = store.serviceRequests.get(targetRequestId);
      if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');
      if (!['won', 'lost', 'cancelled', 'invalid'].includes(req.status)) {
        throw new DomainError(
          'CONFLICT',
          409,
          'Stage 10 feedback is only allowed once the request reaches a terminal outcome.'
        );
      }

      const isRequester = req.requesterId === actor.userId;
      const isPartner = Array.from(store.requestAssignments.values()).some(
        (a) =>
          a.requestId === req.id &&
          ['accepted', 'contacted', 'quoted', 'won', 'lost'].includes(a.status) &&
          actor.orgMemberships.some((m) => m.organizationId === a.organizationId)
      );

      if (!isRequester && !isPartner) {
        throw new DomainError('FORBIDDEN', 403, 'Not a participant in this request.');
      }

      const authorSide: 'requester' | 'partner' = isRequester ? 'requester' : 'partner';
      const duplicate = store.requestFeedback.find(
        (f) => f.requestId === req.id && f.authorSide === authorSide && f.authorId === actor.userId
      );
      if (duplicate) {
        throw new DomainError('CONFLICT', 409, 'Feedback already submitted for this side.');
      }

      const feedbackEntry = {
        id: crypto.randomUUID(),
        requestId: req.id,
        authorId: actor.userId,
        authorSide,
        outcomeRating: input.outcomeRating,
        comment: input.comment ?? null,
        wouldRecommend: input.wouldRecommend ?? null,
        createdAt: new Date().toISOString()
      };
      store.requestFeedback.push(feedbackEntry);
      return feedbackEntry;
    },

    adminListRequests(filters: {
      city?: string;
      requestType?: string;
      status?: string;
      cursor?: string;
      limit?: number;
    }) {
      requireStaff(store, ctx.actor, 'sales:manage_pipeline');
      let all = Array.from(store.serviceRequests.values());
      if (filters.city) all = all.filter((r) => r.city === filters.city);
      if (filters.requestType) all = all.filter((r) => r.requestType === filters.requestType);
      if (filters.status) all = all.filter((r) => r.status === filters.status);

      const mapped = all.map((r) => ({
        id: r.id,
        referenceCode: r.referenceCode,
        requestType: r.requestType,
        city: r.city,
        status: r.status,
        routingAmbiguityReason: r.routingAmbiguityReason ?? null,
        routingSuggestedOrgIds: r.routingSuggestedOrgIds ?? [],
        contactVerifiedAt: r.contactVerifiedAt,
        hasConsent: store.requestConsents.has(r.id),
        createdAt: r.createdAt
      }));
      return paginateByOffsetCursor(mapped, filters.cursor, filters.limit ?? 20);
    },

    adminAssignRequest(targetRequestId: string, input: AdminAssignRequestInput) {
      const actor = requireStaff(store, ctx.actor, 'sales:manage_pipeline');
      const req = store.serviceRequests.get(targetRequestId);
      if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');

      const consent = store.requestConsents.get(req.id);
      if (!req.contactVerifiedAt || !consent) {
        throw new DomainError(
          'CONFLICT',
          409,
          'Cannot assign partners without verified contact and recorded sharing consent.'
        );
      }

      const uniqueOrgIds = Array.from(new Set(input.organizationIds));
      const existingActive = Array.from(store.requestAssignments.values()).filter(
        (a) => a.requestId === req.id && a.status !== 'declined' && a.status !== 'expired'
      );

      // Verify cap across existing active + proposed new assignments
      const effectiveCap = Math.min(consent.maxRecipients, 2);
      const combinedOrgs = new Set([
        ...existingActive.map((a) => a.organizationId),
        ...uniqueOrgIds
      ]);
      if (combinedOrgs.size > effectiveCap) {
        throw new DomainError(
          'CONFLICT',
          409,
          `Total partner assignments (${combinedOrgs.size}) exceed consented limit (${effectiveCap}).`
        );
      }

      // Check domain precondition if transitioning from consented/qualified/expired
      if (req.status === 'consented') {
        const nowQualIso = new Date().toISOString();
        req.status = 'qualified';
        req.updatedAt = nowQualIso;
        store.requestEvents.push({
          id: crypto.randomUUID(),
          requestId: req.id,
          actorId: actor.userId,
          fromStatus: 'consented',
          toStatus: 'qualified',
          note: 'Auto-qualified on admin assignment',
          createdAt: nowQualIso
        });
      }
      if (req.status === 'qualified' || req.status === 'expired') {
        try {
          assertLeadReadyForDistribution({
            status: req.status,
            contactVerifiedAt: req.contactVerifiedAt,
            consentGrantedAt: consent.grantedAt,
            maxConsentedRecipients: consent.maxRecipients,
            proposedPartnerIds: uniqueOrgIds
          });
        } catch (err) {
          throw new DomainError('CONFLICT', 409, (err as Error).message);
        }
      } else if (req.status !== 'matched') {
        throw new DomainError(
          'CONFLICT',
          409,
          `Cannot assign partners when request is in status "${req.status}".`
        );
      }

      // Verify every target organization exists and is eligible (independent of sponsoring!)
      for (const orgId of uniqueOrgIds) {
        const org = store.organizations.get(orgId);
        if (!org) {
          throw new DomainError('NOT_FOUND', 404, `Organization ${orgId} not found.`);
        }
        const effectiveTrust = evaluateEffectiveTrustLevel({
          storedTrustLevel: org.trustStatus,
          verificationExpiresAt: org.verificationExpiresAt,
          isOrganizationSuspended: org.status === 'suspended'
        });
        if (org.status !== 'active' || !isEligibleForLeadMatching(effectiveTrust)) {
          throw new DomainError(
            'CONFLICT',
            409,
            `Organization ${org.displayName} (trust: ${effectiveTrust}) is not eligible for lead matching.`
          );
        }
      }

      const nowIso = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const creditCost = getLeadCreditCost(req.requestType);
      const createdAssignments = [];

      for (const orgId of uniqueOrgIds) {
        const existingForOrg = Array.from(store.requestAssignments.values()).find(
          (a) => a.requestId === req.id && a.organizationId === orgId
        );
        if (existingForOrg) {
          throw new DomainError(
            'CONFLICT',
            409,
            `Organization ${orgId} is already assigned to request ${req.id}.`
          );
        }

        const assignment = {
          id: crypto.randomUUID(),
          requestId: req.id,
          organizationId: orgId,
          creditCost,
          status: 'offered' as const,
          expiresAt,
          acceptedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso
        };
        store.requestAssignments.set(assignment.id, assignment);
        createdAssignments.push(assignment);
      }

      const prevStatus = req.status;
      req.status = 'matched';
      req.routingAmbiguityReason = null;
      req.updatedAt = nowIso;

      store.requestEvents.push({
        id: crypto.randomUUID(),
        requestId: req.id,
        actorId: actor.userId,
        fromStatus: prevStatus,
        toStatus: 'matched',
        note: `Assigned to ${uniqueOrgIds.length} vetted partner(s)`,
        createdAt: nowIso
      });

      enqueueNotification(req.requesterId, 'request_matched', {
        requestId: req.id,
        referenceCode: req.referenceCode,
        matchedCount: uniqueOrgIds.length
      });

      // Notify every matched partner organization immediately
      for (const orgId of uniqueOrgIds) {
        for (const partnerUserId of resolveOrganizationRecipientUserIds(orgId)) {
          enqueueNotification(partnerUserId, 'partner_lead_assigned', {
            requestId: req.id,
            referenceCode: req.referenceCode,
            cityCode: req.city,
            serviceType: req.requestType,
            organizationId: orgId
          });
        }
      }

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'sales',
        action: 'request.assigned',
        resourceType: 'service_request',
        resourceId: req.id,
        after: { organizationIds: uniqueOrgIds, creditCost }
      });

      return {
        requestId: req.id,
        status: req.status,
        assignments: createdAssignments,
        items: createdAssignments
      };
    },

    adminInvalidateAndRefund(
      targetRequestId: string,
      input: AdminInvalidateRefundInput,
      idempotencyKey: string
    ) {
      const actor = requireStaff(store, ctx.actor, 'sales:manage_credits');
      const req = store.serviceRequests.get(targetRequestId);
      if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');

      const candidateAssignments = Array.from(store.requestAssignments.values()).filter(
        (a) =>
          a.requestId === req.id &&
          (!input.assignmentId || a.id === input.assignmentId) &&
          ['accepted', 'contacted', 'quoted', 'lost'].includes(a.status)
      );

      if (input.assignmentId && candidateAssignments.length === 0) {
        const raw = store.requestAssignments.get(input.assignmentId);
        if (!raw || raw.requestId !== req.id) {
          throw new DomainError('NOT_FOUND', 404, 'Assignment not found for this request.');
        }
        throw new DomainError(
          'CONFLICT',
          409,
          `Assignment ${raw.id} in status "${raw.status}" cannot be refunded.`
        );
      }

      const refundedAssignments: Array<{
        assignmentId: string;
        organizationId: string;
        refundedCredits: number;
        status: string;
      }> = [];
      const nowIso = new Date().toISOString();

      for (const assignment of candidateAssignments) {
        try {
          assertRefundEligibility({
            assignmentStatus: assignment.status,
            reason: input.reason,
            creditCost: assignment.creditCost
          });
        } catch (err) {
          throw new DomainError('CONFLICT', 409, (err as Error).message);
        }

        const ledgerKey = `refund:${idempotencyKey}:${assignment.id}`;
        const existingLedger = store.creditLedger.find((e) => e.idempotencyKey === ledgerKey);
        if (!existingLedger && !store.refundedAssignmentIds.has(assignment.id)) {
          const currentBal = store.creditWallets.get(assignment.organizationId) ?? 0;
          store.creditWallets.set(assignment.organizationId, currentBal + assignment.creditCost);
          store.creditLedger.unshift({
            id: crypto.randomUUID(),
            organizationId: assignment.organizationId,
            delta: assignment.creditCost,
            entryReason: 'invalid_lead_refund',
            requestAssignmentId: assignment.id,
            idempotencyKey: ledgerKey,
            externalRef: input.reason,
            createdBy: actor.userId,
            createdAt: nowIso
          });
          store.refundedAssignmentIds.add(assignment.id);
        }

        assignment.status = 'refunded';
        assignment.updatedAt = nowIso;
        refundedAssignments.push({
          assignmentId: assignment.id,
          organizationId: assignment.organizationId,
          refundedCredits: assignment.creditCost,
          status: 'refunded'
        });
      }

      const prevStatus = req.status;
      req.status = 'invalid';
      req.updatedAt = nowIso;
      store.refundReasonsByRequest.set(req.id, input.reason);

      store.requestEvents.push({
        id: crypto.randomUUID(),
        requestId: req.id,
        actorId: actor.userId,
        fromStatus: prevStatus,
        toStatus: 'invalid',
        note: `Invalidated (${input.reason})`,
        createdAt: nowIso
      });

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'sales',
        action: 'request.invalidated_and_refunded',
        resourceType: 'service_request',
        resourceId: req.id,
        after: {
          reason: input.reason,
          refundedCount: refundedAssignments.length
        }
      });

      return {
        requestId: req.id,
        status: req.status,
        reason: input.reason,
        refundedAssignments
      };
    }
  };

  /** The claimant's open case for a claim: where its KYB documents go. */
  function claimUploadTarget(claimId: string) {
    const actor = ensureActiveActor(store, ctx.actor);
    const claim = store.claims.get(claimId);
    if (!claim || claim.claimantUserId !== actor.userId) {
      throw new DomainError('NOT_FOUND', 404, 'Claim not found.');
    }
    const vcase = Array.from(store.verificationCases.values()).find((c) => c.claimId === claimId);
    if (!vcase || (vcase.status !== 'open' && vcase.status !== 'pending_supplement')) {
      throw new DomainError('CONFLICT', 409, 'This verification case no longer accepts documents.');
    }
    if (vcase.documentIds.length >= KYB_MAX_DOCUMENTS_PER_CASE) {
      throw new DomainError('CONFLICT', 409, 'Document limit reached for this case.', { code: 'DOCUMENT_LIMIT' });
    }
    return { claimId, caseId: vcase.id, organizationId: vcase.organizationId };
  }

  const partners = {
    submitClaim(input: {
      listingId: string;
      legalName: string;
      displayName: string;
      representativeRole: string;
      businessRegistrationNumber: string;
      corporateContactEmail?: string;
      corporatePhoneE164: string;
    }) {
      const actor = ensureActiveActor(store, ctx.actor);
      const listing = store.listings.get(input.listingId);
      if (!listing) throw new DomainError('NOT_FOUND', 404, 'Listing not found.');
      if (listing.organizationId) {
        throw new DomainError('CONFLICT', 409, 'Listing is already claimed by an organization.');
      }

      // Enforce per-plan listing quota (Starter/Verified: 1, Growth: 3, Business: unlimited)
      const userOrgIds = actor.orgMemberships.map((m) => m.organizationId);
      if (userOrgIds.length > 0) {
        const ownedCount = Array.from(store.listings.values()).filter(
          (l) => l.organizationId && userOrgIds.includes(l.organizationId) && l.status !== 'archived'
        ).length;
        const actorEmail = actor.email?.toLowerCase() ?? null;
        const activeSub = Array.from(store.partnerSubscriptions.values())
          .filter(
            (s) =>
              s.status === 'active' &&
              ((s.organizationId && userOrgIds.includes(s.organizationId)) ||
                (actorEmail && s.email.toLowerCase() === actorEmail))
          )
          .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0];
        const planTier = (activeSub?.planCode ?? 'starter') as PartnerPlanTier;
        const entitlements = getPlanEntitlements(planTier);
        if (ownedCount >= entitlements.maxListings) {
          throw new DomainError(
            'FORBIDDEN',
            403,
            `Votre plan ${planTier.toUpperCase()} inclut maximum ${entitlements.maxListings} fiche(s). Passez au plan Growth (3 fiches) ou Business (illimité) pour revendiquer davantage de fiches.`,
            { code: 'PLAN_LISTING_QUOTA_REACHED', activePlan: planTier, maxListings: entitlements.maxListings }
          );
        }
      }

      const claimId = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const encryptedReg = encryptAes256Gcm(
        input.businessRegistrationNumber,
        getEncryptionKey(),
        claimId
      );

      const claim = {
        id: claimId,
        listingId: listing.id,
        claimantUserId: actor.userId,
        organizationId: null,
        legalName: input.legalName,
        displayName: input.displayName,
        representativeRole: input.representativeRole,
        registrationNoEncrypted: encryptedReg,
        status: 'submitted' as const,
        createdAt: nowIso
      };
      store.claims.set(claimId, claim);

      // Open a verification case linked to the claim; documents are uploaded next
      // (POST /claims/{id}/documents), scanned and attached to this case.
      const caseId = crypto.randomUUID();
      store.verificationCases.set(caseId, {
        id: caseId,
        organizationId: listing.organizationId ?? claimId,
        listingId: listing.id,
        claimId,
        targetTrustLevel: 'identity_checked',
        status: 'open',
        documentIds: [],
        expiresAt: null,
        decidedAt: null,
        createdAt: nowIso
      });

      // NEVER return businessRegistrationNumber or registrationNoEncrypted!
      return {
        id: claim.id,
        listingId: claim.listingId,
        legalName: claim.legalName,
        displayName: claim.displayName,
        representativeRole: claim.representativeRole,
        status: claim.status,
        verificationCaseId: caseId,
        createdAt: claim.createdAt
      };
    },

    getClaimUploadTarget(claimId: string) {
      return claimUploadTarget(claimId);
    },

    attachClaimDocument(input: {
      claimId: string;
      documentId: string;
      documentType: 'business_license' | 'lease_or_premise_proof' | 'corporate_authorization' | 'other';
      privateStoragePath: string;
      mimeType: string;
      byteSize: number;
      sha256: string;
      scanEngine: string;
    }) {
      const actor = ensureActiveActor(store, ctx.actor);
      const target = claimUploadTarget(input.claimId);
      const vcase = store.verificationCases.get(target.caseId)!;
      const nowIso = new Date().toISOString();
      const doc = {
        id: input.documentId,
        caseId: vcase.id,
        uploadedBy: actor.userId,
        privateStoragePath: input.privateStoragePath,
        documentType: input.documentType,
        mimeType: input.mimeType,
        byteSize: input.byteSize,
        antivirusScanStatus: 'clean' as const,
        sha256: input.sha256,
        retentionUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        createdAt: nowIso
      };
      store.verificationDocuments.set(doc.id, doc);
      vcase.documentIds.push(doc.id);
      if (vcase.status === 'pending_supplement') vcase.status = 'open';

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: 'user',
        action: 'verification.document_uploaded',
        resourceType: 'verification_document',
        resourceId: doc.id,
        after: {
          caseId: vcase.id,
          documentType: doc.documentType,
          mimeType: doc.mimeType,
          byteSize: doc.byteSize,
          scanEngine: input.scanEngine
        }
      });
      return {
        id: doc.id,
        caseId: vcase.id,
        documentType: doc.documentType,
        mimeType: doc.mimeType,
        byteSize: doc.byteSize,
        antivirusScanStatus: doc.antivirusScanStatus,
        createdAt: doc.createdAt
      };
    },

    /** Records a refused upload (infected or unsafe file) in the audit trail; nothing is stored. */
    recordRejectedClaimDocument(input: { claimId: string; reason: string; signature?: string }) {
      const actor = ensureActiveActor(store, ctx.actor);
      recordAuditEntry({
        actorId: actor.userId,
        actorRole: 'user',
        action: 'verification.document_rejected',
        resourceType: 'partner_claim',
        resourceId: input.claimId,
        after: { reason: input.reason, signature: input.signature ?? null }
      });
    },

    listClaimDocuments(claimId: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const claim = store.claims.get(claimId);
      if (!claim || claim.claimantUserId !== actor.userId) {
        throw new DomainError('NOT_FOUND', 404, 'Claim not found.');
      }
      const vcase = Array.from(store.verificationCases.values()).find((c) => c.claimId === claimId);
      const items = (vcase?.documentIds ?? [])
        .map((id) => store.verificationDocuments.get(id))
        .filter((d): d is NonNullable<typeof d> => Boolean(d))
        .map((d) => ({
          id: d.id,
          documentType: d.documentType,
          mimeType: d.mimeType,
          byteSize: d.byteSize,
          antivirusScanStatus: d.antivirusScanStatus ?? 'pending',
          createdAt: d.createdAt
        }));
      return { items, caseStatus: vcase?.status ?? null };
    },

    listPartnerAssignments(organizationId?: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      if (actor.orgMemberships.length === 0) {
        throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      }

      // Sprint 1 Cascade SLA Sweep: auto-expire stale offers, fire T+90m Top-Up nudge, and cascade to next candidate
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      for (const a of Array.from(store.requestAssignments.values())) {
        if (a.status !== 'offered') continue;
        const expMs = Date.parse(a.expiresAt);
        if (!Number.isFinite(expMs)) continue;
        const req = store.serviceRequests.get(a.requestId);
        if (!req) continue;

        if (expMs <= nowMs) {
          a.status = 'expired';
          a.updatedAt = nowIso;
          // Cascade to next eligible candidate in routingSuggestedOrgIds
          const alreadyOffered = new Set(
            Array.from(store.requestAssignments.values())
              .filter((x) => x.requestId === req.id)
              .map((x) => x.organizationId)
          );
          const nextOrgId = (req.routingSuggestedOrgIds ?? []).find(
            (oid) => !alreadyOffered.has(oid)
          );
          if (nextOrgId) {
            const nextBalance = store.creditWallets.get(nextOrgId) ?? 0;
            const nextSla = computeAssignmentSlaWindow({
              walletBalance: nextBalance,
              creditCost: a.creditCost,
              offeredAtMs: nowMs
            });
            const cascaded = {
              id: crypto.randomUUID(),
              requestId: req.id,
              organizationId: nextOrgId,
              creditCost: a.creditCost,
              status: 'offered' as const,
              expiresAt: nextSla.expiresAtIso,
              acceptedAt: null,
              createdAt: nowIso,
              updatedAt: nowIso
            };
            store.requestAssignments.set(cascaded.id, cascaded);
            for (const partnerUserId of resolveOrganizationRecipientUserIds(nextOrgId)) {
              enqueueNotification(partnerUserId, 'partner_lead_assigned', {
                requestId: req.id,
                referenceCode: req.referenceCode,
                cityCode: req.city,
                serviceType: req.requestType,
                organizationId: nextOrgId,
                cascaded: true
              });
            }
            recordAuditEntry({
              actorId: null,
              actorRole: 'system_sla_cascade',
              action: 'assignment.sla_cascaded',
              resourceType: 'service_request',
              resourceId: req.id,
              after: {
                expiredAssignmentId: a.id,
                expiredOrgId: a.organizationId,
                cascadedToOrgId: nextOrgId,
                nextExpiresAt: nextSla.expiresAtIso
              }
            });
          }
        } else if (expMs - nowMs <= 30 * 60 * 1000) {
          // 0-credit Smart Top-Up Nudge (T+90m, 30 min before 2h expiry)
          const bal = store.creditWallets.get(a.organizationId) ?? 0;
          if (bal < a.creditCost) {
            for (const partnerUserId of resolveOrganizationRecipientUserIds(a.organizationId)) {
              const alreadyNudged = store.notifications.some(
                (n) =>
                  n.recipientUserId === partnerUserId &&
                  n.notificationType === 'partner_lead_expiring_topup' &&
                  String(n.payload.assignmentId ?? '') === a.id
              );
              if (!alreadyNudged) {
                enqueueNotification(partnerUserId, 'partner_lead_expiring_topup', {
                  assignmentId: a.id,
                  requestId: req.id,
                  referenceCode: req.referenceCode,
                  expiresAt: a.expiresAt,
                  minTopUpUsd: 3
                });
              }
            }
          }
        }
      }

      const allowedOrgIds = organizationId
        ? (requireOrgMember(store, actor, organizationId), [organizationId])
        : actor.orgMemberships.map((m) => m.organizationId);

      const items = [];
      for (const assignment of store.requestAssignments.values()) {
        if (!allowedOrgIds.includes(assignment.organizationId)) continue;
        const req = store.serviceRequests.get(assignment.requestId);
        if (!req) continue;
        const contactPlaintext = req.verifiedContactEncrypted
          ? decryptAes256Gcm(req.verifiedContactEncrypted, getEncryptionKey(), req.id)
          : null;

        items.push(
          projectLeadForPartner({
            assignmentId: assignment.id,
            requestId: req.id,
            organizationId: assignment.organizationId,
            assignmentStatus: assignment.status,
            creditCost: assignment.creditCost,
            referenceCode: req.referenceCode,
            requestType: req.requestType,
            city: req.city,
            summaryNeed: req.summaryNeed,
            preferredChannel: req.preferredChannel,
            verifiedContactPlaintext: contactPlaintext,
            expiresAt: assignment.expiresAt,
            acceptedAt: assignment.acceptedAt
          })
        );
      }

      return { items, assignments: items };
    },

    acceptAssignment(assignmentId: string, idempotencyKey: string) {
      const assignment = store.requestAssignments.get(assignmentId);
      if (!assignment) throw new DomainError('NOT_FOUND', 404, 'Assignment not found.');
      const actor = requireOrgMember(store, ctx.actor, assignment.organizationId);

      // Guard against reusing an Idempotency-Key across DIFFERENT assignments in the credit ledger!
      const existingLedgerForKey = store.creditLedger.find(
        (e) => e.idempotencyKey === idempotencyKey
      );
      if (existingLedgerForKey) {
        if (existingLedgerForKey.requestAssignmentId !== assignmentId) {
          throw new DomainError(
            'IDEMPOTENCY_CONFLICT',
            409,
            'Idempotency-Key was already consumed by a different assignment.'
          );
        }
        // Identical replay for same assignment -> return current projected assignment without double debit
        const req = store.serviceRequests.get(assignment.requestId)!;
        const contactPlaintext = req.verifiedContactEncrypted
          ? decryptAes256Gcm(req.verifiedContactEncrypted, getEncryptionKey(), req.id)
          : null;
        return projectLeadForPartner({
          assignmentId: assignment.id,
          requestId: req.id,
          organizationId: assignment.organizationId,
          assignmentStatus: assignment.status,
          creditCost: assignment.creditCost,
          referenceCode: req.referenceCode,
          requestType: req.requestType,
          city: req.city,
          summaryNeed: req.summaryNeed,
          preferredChannel: req.preferredChannel,
          verifiedContactPlaintext: contactPlaintext,
          expiresAt: assignment.expiresAt,
          acceptedAt: assignment.acceptedAt
        });
      }

      if (assignment.status !== 'offered') {
        throw new DomainError(
          'CONFLICT',
          409,
          `Assignment cannot be accepted from status "${assignment.status}".`
        );
      }
      if (Date.parse(assignment.expiresAt) <= Date.now()) {
        assignment.status = 'expired';
        throw new DomainError('CONFLICT', 409, 'Assignment offer has expired.');
      }

      const currentBalance = store.creditWallets.get(assignment.organizationId) ?? 0;
      if (assignment.creditCost > 0 && currentBalance < assignment.creditCost) {
        throw new DomainError(
          'INSUFFICIENT_CREDITS',
          402,
          `Insufficient credit balance (${currentBalance} < ${assignment.creditCost}).`
        );
      }

      const nowIso = new Date().toISOString();
      if (assignment.creditCost > 0) {
        const newBalance = currentBalance - assignment.creditCost;
        store.creditWallets.set(assignment.organizationId, newBalance);
        store.creditLedger.unshift({
          id: crypto.randomUUID(),
          organizationId: assignment.organizationId,
          delta: -assignment.creditCost,
          entryReason: 'lead_acceptance_debit',
          requestAssignmentId: assignment.id,
          idempotencyKey,
          externalRef: null,
          createdBy: actor.userId,
          createdAt: nowIso
        });

        // v3 Monetization & Renewal Alerts (low balance <= 1 credit + D-5 / D-1 plan expiry)
        const activeSub = Array.from(store.partnerSubscriptions.values())
          .filter((s) => s.organizationId === assignment.organizationId && s.status === 'active')
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
        const monetizationAlerts = evaluatePartnerMonetizationAlerts({
          walletBalance: newBalance,
          planCode: activeSub?.planCode ?? 'starter',
          planExpiresAtIso: activeSub?.expiresAt ?? null
        });
        for (const alert of monetizationAlerts) {
          for (const partnerUserId of resolveOrganizationRecipientUserIds(assignment.organizationId)) {
            enqueueNotification(partnerUserId, alert.type, {
              organizationId: assignment.organizationId,
              status: alert.milestone,
              remainingCredits: newBalance,
              ...(alert.daysRemaining !== undefined ? { daysRemaining: alert.daysRemaining } : {}),
              ...(alert.recommendedPackUsd ? { recommendedPackUsd: alert.recommendedPackUsd } : {})
            });
          }
        }
      }

      assignment.status = 'accepted';
      assignment.acceptedAt = nowIso;
      assignment.updatedAt = nowIso;

      const req = store.serviceRequests.get(assignment.requestId)!;
      if (req.status === 'matched') {
        req.status = 'accepted';
        req.updatedAt = nowIso;
        store.requestEvents.push({
          id: crypto.randomUUID(),
          requestId: req.id,
          actorId: actor.userId,
          fromStatus: 'matched',
          toStatus: 'accepted',
          note: 'Partner accepted assignment',
          createdAt: nowIso
        });
      }

      enqueueNotification(req.requesterId, 'request_accepted', {
        requestId: req.id,
        referenceCode: req.referenceCode,
        organizationId: assignment.organizationId
      });

      const contactPlaintext = req.verifiedContactEncrypted
        ? decryptAes256Gcm(req.verifiedContactEncrypted, getEncryptionKey(), req.id)
        : null;

      return projectLeadForPartner({
        assignmentId: assignment.id,
        requestId: req.id,
        organizationId: assignment.organizationId,
        assignmentStatus: assignment.status,
        creditCost: assignment.creditCost,
        referenceCode: req.referenceCode,
        requestType: req.requestType,
        city: req.city,
        summaryNeed: req.summaryNeed,
        preferredChannel: req.preferredChannel,
        verifiedContactPlaintext: contactPlaintext,
        expiresAt: assignment.expiresAt,
        acceptedAt: assignment.acceptedAt
      });
    },

    declineAssignment(assignmentId: string) {
      const assignment = store.requestAssignments.get(assignmentId);
      if (!assignment) throw new DomainError('NOT_FOUND', 404, 'Assignment not found.');
      requireOrgMember(store, ctx.actor, assignment.organizationId);

      if (assignment.status !== 'offered') {
        throw new DomainError(
          'CONFLICT',
          409,
          `Assignment cannot be declined from status "${assignment.status}".`
        );
      }

      assignment.status = 'declined';
      assignment.updatedAt = new Date().toISOString();
      return {
        id: assignment.id,
        requestId: assignment.requestId,
        organizationId: assignment.organizationId,
        status: assignment.status,
        debitedCredits: 0
      };
    },

    updateAssignmentStatus(assignmentId: string, input: PartnerAssignmentStatusUpdateInput) {
      const assignment = store.requestAssignments.get(assignmentId);
      if (!assignment) throw new DomainError('NOT_FOUND', 404, 'Assignment not found.');
      const actor = requireOrgMember(store, ctx.actor, assignment.organizationId);

      const allowedNext: Record<string, readonly string[]> = {
        accepted: ['contacted', 'won', 'lost'],
        contacted: ['quoted', 'won', 'lost'],
        quoted: ['won', 'lost']
      };
      if (!allowedNext[assignment.status]?.includes(input.status)) {
        throw new DomainError(
          'CONFLICT',
          409,
          `Invalid partner status transition "${assignment.status}" -> "${input.status}".`
        );
      }

      const nowIso = new Date().toISOString();
      assignment.status = input.status;
      assignment.updatedAt = nowIso;

      const req = store.serviceRequests.get(assignment.requestId);
      if (req && canTransitionRequestStatus(req.status, input.status)) {
        const prev = req.status;
        req.status = input.status;
        req.updatedAt = nowIso;
        store.requestEvents.push({
          id: crypto.randomUUID(),
          requestId: req.id,
          actorId: actor.userId,
          fromStatus: prev,
          toStatus: input.status,
          note: input.note ?? `Partner updated status to ${input.status}`,
          createdAt: nowIso
        });
      }

      return {
        id: assignment.id,
        requestId: assignment.requestId,
        organizationId: assignment.organizationId,
        status: assignment.status
      };
    },

    getCredits(organizationId?: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const targetOrgId = organizationId ?? actor.orgMemberships[0]?.organizationId;
      if (!targetOrgId) {
        throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      }
      requireOrgMember(store, actor, targetOrgId, ['owner', 'manager']);

      const balance = store.creditWallets.get(targetOrgId) ?? 0;
      const ledger = store.creditLedger.filter((e) => e.organizationId === targetOrgId);
      return {
        organizationId: targetOrgId,
        balance,
        wallet: { organizationId: targetOrgId, balance },
        ledger,
        entries: ledger
      };
    },

    getMetrics(organizationId?: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const targetOrgId = organizationId ?? actor.orgMemberships[0]?.organizationId;
      if (!targetOrgId) {
        throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      }
      requireOrgMember(store, actor, targetOrgId);

      const assignments = Array.from(store.requestAssignments.values()).filter(
        (a) => a.organizationId === targetOrgId
      );
      const accepted = assignments.filter((a) =>
        ['accepted', 'contacted', 'quoted', 'won', 'lost'].includes(a.status)
      );
      const quoted = assignments.filter((a) => ['quoted', 'won', 'lost'].includes(a.status));
      const won = assignments.filter((a) => a.status === 'won');
      const creditsSpent = store.creditLedger
        .filter((e) => e.organizationId === targetOrgId && e.delta < 0)
        .reduce((sum, e) => sum + Math.abs(e.delta), 0);

      const orgListings = Array.from(store.listings.values()).filter(
        (l) => l.organizationId === targetOrgId
      );
      const orgListingIds = new Set(orgListings.map((l) => l.id));
      const profileViews = store.analyticsEvents.filter((ev) => {
        const lid = typeof ev.properties.listingId === 'string' ? ev.properties.listingId : null;
        return ev.event === 'listing_viewed' && lid !== null && orgListingIds.has(lid);
      }).length;
      const contactClicks = store.analyticsEvents.filter((ev) => {
        const lid = typeof ev.properties.listingId === 'string' ? ev.properties.listingId : null;
        return ev.event === 'contact_action_clicked' && lid !== null && orgListingIds.has(lid);
      }).length;
      const directBookingsCount = Array.from(store.directBookings.values()).filter((b) =>
        orgListingIds.has(b.listingId)
      ).length;
      const latestKyb = Array.from(store.verificationCases.values())
        .filter((vc) => vc.organizationId === targetOrgId)
        .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1))[0];
      const org = store.organizations.get(targetOrgId);

      const mappedKybStatus: 'not_submitted' | 'pending' | 'approved' | 'rejected' =
        latestKyb?.status === 'approved'
          ? 'approved'
          : latestKyb?.status === 'open' || latestKyb?.status === 'pending_supplement'
            ? 'pending'
            : latestKyb?.status === 'rejected' || latestKyb?.status === 'expired'
              ? 'rejected'
              : org?.trustStatus === 'identity_checked' || org?.trustStatus === 'performance_observed'
                ? 'approved'
                : 'not_submitted';

      return {
        organizationId: targetOrgId,
        leadsReceived: assignments.length,
        leadsAccepted: accepted.length,
        quotesSent: quoted.length,
        dealsWon: won.length,
        creditsSpent,
        currentBalance: store.creditWallets.get(targetOrgId) ?? 0,
        profileViews,
        contactClicks,
        directBookingsCount,
        kybStatus: mappedKybStatus,
        kybSubmittedAt: latestKyb?.createdAt ?? null,
        kybReviewNote: null
      };
    },

    submitKyb(input: PartnerKybSubmissionInput, organizationId?: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const targetOrgId = organizationId ?? actor.orgMemberships[0]?.organizationId;
      if (!targetOrgId) {
        throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      }
      requireOrgMember(store, actor, targetOrgId, ['owner', 'manager']);
      const nowIso = new Date().toISOString();
      const caseId = crypto.randomUUID();
      const orgListings = Array.from(store.listings.values()).filter(
        (l) => l.organizationId === targetOrgId
      );
      const primaryListingId = orgListings[0]?.id ?? null;
      const retentionUntil = new Date(Date.now() + 365 * 86_400_000).toISOString();

      const licDocId = crypto.randomUUID();
      const officeDocId = crypto.randomUUID();
      store.verificationDocuments.set(licDocId, {
        id: licDocId,
        caseId,
        uploadedBy: actor.userId,
        privateStoragePath: `kyb/${targetOrgId}/${input.businessLicenseNo}|${input.licenseDocUrl}`,
        documentType: 'business_license',
        mimeType: 'image/jpeg',
        byteSize: 1024,
        antivirusScanStatus: 'clean',
        retentionUntil,
        createdAt: nowIso
      });
      store.verificationDocuments.set(officeDocId, {
        id: officeDocId,
        caseId,
        uploadedBy: actor.userId,
        privateStoragePath: input.officePhotoUrl,
        documentType: 'office_photo',
        mimeType: 'image/jpeg',
        byteSize: 1024,
        antivirusScanStatus: 'clean',
        retentionUntil,
        createdAt: nowIso
      });

      store.verificationCases.set(caseId, {
        id: caseId,
        organizationId: targetOrgId,
        listingId: primaryListingId,
        claimId: null,
        targetTrustLevel: 'identity_checked',
        status: 'open',
        documentIds: [licDocId, officeDocId],
        expiresAt: null,
        decidedAt: null,
        createdAt: nowIso
      });

      return {
        id: caseId,
        organizationId: targetOrgId,
        status: 'pending' as const,
        submittedAt: nowIso
      };
    },

    listPartnerCampaigns(organizationId?: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const allowedOrgIds = organizationId
        ? (requireOrgMember(store, actor, organizationId), [organizationId])
        : actor.orgMemberships.map((m) => m.organizationId);
      if (allowedOrgIds.length === 0) {
        throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      }
      const primaryOrgId = allowedOrgIds[0]!;
      const actorEmail = actor.email?.toLowerCase() ?? null;
      const activeSub = Array.from(store.partnerSubscriptions.values())
        .filter(
          (s) =>
            s.status === 'active' &&
            ((s.organizationId && allowedOrgIds.includes(s.organizationId)) ||
              (actorEmail && s.email.toLowerCase() === actorEmail))
        )
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0];
      const activePlan = (activeSub?.planCode ?? 'starter') as PartnerPlanTier;
      const entitlements = getPlanEntitlements(activePlan);

      const thirtyDaysAgoMs = Date.now() - 30 * 86_400_000;
      const items = Array.from(store.sponsoredCampaigns.values())
        .filter((c) => allowedOrgIds.includes(c.organizationId))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

      const usedMonthlySlots = items.filter(
        (c) =>
          c.usesPlanSlot &&
          c.status !== 'rejected' &&
          Date.parse(c.createdAt) >= thirtyDaysAgoMs
      ).length;
      const remainingMonthlySlots = Math.max(
        0,
        entitlements.includedMonthlySponsoredSlots - usedMonthlySlots
      );

      return {
        organizationId: primaryOrgId,
        activePlan,
        entitlements,
        usedMonthlySlots,
        remainingMonthlySlots,
        items
      };
    },

    submitPartnerCampaign(input: {
      listingId: string;
      name: string;
      slotKey: 'search_top_card' | 'city_banner' | 'guide_sponsor';
      durationDays: number;
      budgetUsd: number;
      bidCpcUsd: number;
      usesPlanSlot?: boolean;
      paymentMethod?: 'plan_included' | 'wechat_pay' | 'alipay';
      paymentProofUrl?: string | null;
    }) {
      const actor = ensureActiveActor(store, ctx.actor);
      const allowedOrgIds = actor.orgMemberships.map((m) => m.organizationId);
      if (allowedOrgIds.length === 0) {
        throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      }
      const listing = store.listings.get(input.listingId);
      if (!listing || !listing.organizationId || !allowedOrgIds.includes(listing.organizationId)) {
        throw new DomainError('FORBIDDEN', 403, 'You can only sponsor a listing owned by your organization.');
      }
      const org = store.organizations.get(listing.organizationId);
      const actorEmail = actor.email?.toLowerCase() ?? null;
      const activeSub = Array.from(store.partnerSubscriptions.values())
        .filter(
          (s) =>
            s.status === 'active' &&
            (s.organizationId === listing.organizationId ||
              (actorEmail && s.email.toLowerCase() === actorEmail))
        )
        .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0];
      const activePlan = (activeSub?.planCode ?? 'starter') as PartnerPlanTier;
      const entitlements = getPlanEntitlements(activePlan);

      const thirtyDaysAgoMs = Date.now() - 30 * 86_400_000;
      const usedMonthlySlots = Array.from(store.sponsoredCampaigns.values()).filter(
        (c) =>
          c.organizationId === listing.organizationId &&
          c.usesPlanSlot &&
          c.status !== 'rejected' &&
          Date.parse(c.createdAt) >= thirtyDaysAgoMs
      ).length;
      const remainingMonthlySlots = Math.max(
        0,
        entitlements.includedMonthlySponsoredSlots - usedMonthlySlots
      );

      const wantsPlanSlot = Boolean(input.usesPlanSlot);
      if (wantsPlanSlot && remainingMonthlySlots <= 0) {
        throw new DomainError(
          'FORBIDDEN',
          403,
          'Aucun placement sponsorisé inclus restant sur votre plan ce mois-ci. Ajoutez une preuve de paiement WeChat/Alipay ou passez au plan supérieur.'
        );
      }
      if (!wantsPlanSlot && (!input.paymentProofUrl || input.paymentProofUrl.trim().length < 4)) {
        throw new DomainError(
          'VALIDATION_ERROR',
          400,
          'Veuillez téléverser la preuve de paiement (WeChat Pay ou Alipay) pour soumettre une campagne hors quota plan.'
        );
      }

      const now = new Date();
      const safeDays = Math.max(3, Math.min(90, Math.round(input.durationDays || 14)));
      const endsAt = new Date(now.getTime() + safeDays * 86_400_000).toISOString();
      const id = `cmp-prt-${crypto.randomUUID().slice(0, 12)}`;
      const campaign: StoredSponsoredCampaign = {
        id,
        organizationId: listing.organizationId,
        organizationName: org?.displayName ?? listing.commonName ?? listing.officialName,
        listingId: listing.id,
        listingSlug: listing.slug,
        name: input.name.trim().slice(0, 120),
        status: 'pending',
        slotKey: input.slotKey,
        targetCityCode: listing.cityCode,
        targetCategoryKey: listing.categoryKey,
        bidCpcUsd: wantsPlanSlot
          ? activePlan === 'business'
            ? 0.15
            : 0.12
          : Math.max(0.05, Math.min(10, Number(input.bidCpcUsd) || 0.12)),
        budgetUsd: wantsPlanSlot
          ? Math.max(5, entitlements.includedSponsoredBudgetUsd)
          : Math.max(5, Math.min(25_000, Number(input.budgetUsd) || 15)),
        spentUsd: 0,
        impressionsCount: 0,
        clicksCount: 0,
        maxImpressions: 12_000,
        dailyFrequencyCap: 3,
        startsAt: now.toISOString(),
        endsAt,
        createdAt: now.toISOString(),
        usesPlanSlot: wantsPlanSlot,
        paymentMethod: wantsPlanSlot ? 'plan_included' : (input.paymentMethod ?? 'wechat_pay'),
        paymentProofUrl: wantsPlanSlot ? null : (input.paymentProofUrl ?? null),
        submittedByUserId: actor.userId
      };

      store.sponsoredCampaigns.set(id, campaign);
      persistMemoryStoreToDisk();

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: 'partner',
        action: 'partner.campaign_submitted',
        resourceType: 'sponsored_campaign',
        resourceId: id,
        after: {
          listingSlug: listing.slug,
          slotKey: campaign.slotKey,
          usesPlanSlot: wantsPlanSlot,
          activePlan,
          budgetUsd: campaign.budgetUsd
        }
      });

      return campaign;
    },

    listPartnerListings(organizationId?: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const allowedOrgIds = organizationId
        ? (requireOrgMember(store, actor, organizationId), [organizationId])
        : actor.orgMemberships.map((m) => m.organizationId);
      if (allowedOrgIds.length === 0) {
        throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      }
      const items = Array.from(store.listings.values())
        .filter(
          (l) =>
            l.organizationId &&
            allowedOrgIds.includes(l.organizationId) &&
            l.categoryKey !== 'markets'
        )
        .map((l) => ({
          id: l.id,
          slug: l.slug,
          categoryKey: l.categoryKey,
          cityCode: l.cityCode,
          officialName: l.officialName,
          commonName: l.commonName,
          status: l.status,
          trustLevel: evaluateEffectiveTrustLevel({
            storedTrustLevel: l.trustStatus,
            verificationExpiresAt: l.verificationExpiresAt,
            isSponsored: l.isSponsoredPlacement
          }),
          spokenLanguages: l.spokenLanguages,
          summaryFr: l.translations.fr?.summary ?? '',
          summaryEn: l.translations.en?.summary ?? '',
          servicesTagsFr: l.translations.fr?.servicesTags ?? [],
          mediaUrls: (l.media ?? []).map((m) => m.url),
          accommodationProfile:
            (l.attributes?.accommodationProfile as AccommodationProfile | undefined) ?? null,
          restaurantProfile:
            (l.attributes?.restaurantProfile as RestaurantProfile | undefined) ?? null,
          freightProfile: (l.attributes?.freightProfile as FreightProfile | undefined) ?? null,
          sourcingProfile: (l.attributes?.sourcingProfile as SourcingProfile | undefined) ?? null,
          interpreterProfile:
            (l.attributes?.interpreterProfile as InterpreterProfile | undefined) ?? null,
          wechatQrUrl: (l.attributes?.wechatQrUrl as string | undefined) ?? null
        }));
      const listingIds = new Set(items.map((i) => i.id));
      const directBookings = Array.from(store.directBookings.values())
        .filter((b) => listingIds.has(b.listingId))
        .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
      return { items, listings: items, directBookings };
    },

    updatePartnerListing(input: {
      listingId: string;
      commonName?: string;
      nearestMetroOrLandmark?: string | null;
      websiteUrl?: string;
      spokenLanguages?: SupportedLocale[];
      summaryFr?: string;
      summaryEn?: string;
      servicesTagsFr?: string[];
      mediaUrls?: string[];
      wechatQrUrl?: string | null;
      accommodationProfile?: AccommodationProfile | null;
      restaurantProfile?: RestaurantProfile | null;
      freightProfile?: FreightProfile | null;
      sourcingProfile?: SourcingProfile | null;
      interpreterProfile?: InterpreterProfile | null;
    }) {
      const listing = store.listings.get(input.listingId);
      if (!listing || !listing.organizationId) {
        throw new DomainError('NOT_FOUND', 404, 'Partner listing not found.');
      }
      if (listing.categoryKey === 'markets') {
        throw new DomainError(
          'FORBIDDEN',
          403,
          'Public wholesale markets are managed by AfroLink editorial operations.'
        );
      }
      requireOrgMember(store, ctx.actor, listing.organizationId, ['owner', 'manager']);

      if (input.commonName !== undefined) listing.commonName = input.commonName;
      if (input.nearestMetroOrLandmark !== undefined) {
        listing.nearestMetroOrLandmark = input.nearestMetroOrLandmark;
      }
      if (input.spokenLanguages !== undefined) listing.spokenLanguages = input.spokenLanguages;
      if (input.summaryFr && listing.translations.fr) {
        listing.translations.fr.summary = input.summaryFr;
      }
      if (input.summaryEn && listing.translations.en) {
        listing.translations.en.summary = input.summaryEn;
      }
      if (input.servicesTagsFr && listing.translations.fr) {
        listing.translations.fr.servicesTags = input.servicesTagsFr;
      }
      if (input.mediaUrls !== undefined) {
        listing.media = input.mediaUrls.map((url, idx) => ({
          id: `${listing.id}-partner-media-${idx + 1}`,
          url,
          mediaType: 'image',
          creditText: listing.commonName ?? listing.officialName
        }));
      }
      for (const [key, val] of [
        ['accommodationProfile', input.accommodationProfile],
        ['restaurantProfile', input.restaurantProfile],
        ['freightProfile', input.freightProfile],
        ['sourcingProfile', input.sourcingProfile],
        ['interpreterProfile', input.interpreterProfile],
        ['wechatQrUrl', input.wechatQrUrl]
      ] as const) {
        if (val !== undefined) {
          if (!listing.attributes) listing.attributes = {};
          if (val === null) {
            delete listing.attributes[key];
          } else {
            listing.attributes[key] = val;
          }
        }
      }
      listing.updatedAt = new Date().toISOString();
      return {
        id: listing.id,
        slug: listing.slug,
        commonName: listing.commonName,
        websiteUrl: input.websiteUrl ?? null,
        updatedAt: listing.updatedAt
      };
    },

    listOwnReviews(organizationId?: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const allowedOrgIds = organizationId
        ? (requireOrgMember(store, actor, organizationId), [organizationId])
        : actor.orgMemberships.map((m) => m.organizationId);
      if (allowedOrgIds.length === 0) {
        throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      }
      const ownedListings = new Map<string, { id: string; slug: string; name: string }>();
      for (const l of store.listings.values()) {
        if (l.organizationId && allowedOrgIds.includes(l.organizationId)) {
          ownedListings.set(l.id, {
            id: l.id,
            slug: l.slug,
            name: l.commonName ?? l.officialName
          });
        }
      }
      const items = Array.from(store.reviews.values())
        .filter((r) => ownedListings.has(r.listingId) && r.status !== 'rejected')
        .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1))
        .map((r) => ({
          id: r.id,
          listingId: r.listingId,
          listingSlug: r.listingSlug,
          listingName: ownedListings.get(r.listingId)?.name ?? r.listingSlug,
          authorLabel: r.authorLabel,
          overallRating: r.overallRating,
          comment: r.comment,
          status: r.status,
          partnerReply: r.partnerReply,
          partnerRepliedAt: r.partnerRepliedAt,
          createdAt: r.createdAt
        }));
      return { items };
    },

    replyToReview(reviewId: string, replyText: string) {
      const actor = ensureActiveActor(store, ctx.actor);
      const review = store.reviews.get(reviewId);
      if (!review) {
        throw new DomainError('NOT_FOUND', 404, 'Review not found.');
      }
      const listing = store.listings.get(review.listingId);
      if (!listing || !listing.organizationId) {
        throw new DomainError('FORBIDDEN', 403, 'Listing is not claimed by your organization.');
      }
      requireOrgMember(store, actor, listing.organizationId, ['owner', 'manager']);
      const trimmed = replyText.trim();
      if (trimmed.length < 3 || trimmed.length > 1000) {
        throw new DomainError('VALIDATION_ERROR', 400, 'Reply must be between 3 and 1000 characters.');
      }
      const nowIso = new Date().toISOString();
      review.partnerReply = trimmed;
      review.partnerRepliedAt = nowIso;

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: 'partner',
        action: 'review.partner_replied',
        resourceType: 'review',
        resourceId: review.id,
        after: { listingId: listing.id, replyLength: trimmed.length }
      });

      if (review.authorUserId && review.authorUserId !== actor.userId) {
        enqueueNotification(review.authorUserId, 'review_partner_replied', {
          reviewId: review.id,
          listingSlug: review.listingSlug,
          listingName: listing.commonName ?? listing.officialName,
          preview: trimmed.slice(0, 120)
        });
      }

      return {
        id: review.id,
        listingId: review.listingId,
        partnerReply: review.partnerReply,
        partnerRepliedAt: review.partnerRepliedAt
      };
    },

    adminTopupWallet(input: AdminCreditTopupInput, idempotencyKey: string) {
      const actor = requireStaff(store, ctx.actor, 'sales:manage_credits');
      const org = store.organizations.get(input.organizationId);
      if (!org) {
        throw new DomainError('NOT_FOUND', 404, `Organization ${input.organizationId} not found.`);
      }

      const existingEntry = store.creditLedger.find((e) => e.idempotencyKey === idempotencyKey);
      if (existingEntry) {
        if (
          existingEntry.organizationId !== input.organizationId ||
          existingEntry.delta !== input.credits
        ) {
          throw new DomainError(
            'IDEMPOTENCY_CONFLICT',
            409,
            'Idempotency-Key already used for a different top-up.'
          );
        }
        return {
          organizationId: input.organizationId,
          balance: store.creditWallets.get(input.organizationId) ?? 0,
          entry: existingEntry
        };
      }

      const currentBal = store.creditWallets.get(input.organizationId) ?? 0;
      const newBalance = currentBal + input.credits;
      store.creditWallets.set(input.organizationId, newBalance);

      const entry = {
        id: crypto.randomUUID(),
        organizationId: input.organizationId,
        delta: input.credits,
        entryReason: 'b2b_invoice_topup' as const,
        requestAssignmentId: null,
        idempotencyKey,
        externalRef: input.externalInvoiceRef,
        createdBy: actor.userId,
        createdAt: new Date().toISOString()
      };
      store.creditLedger.unshift(entry);

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'sales',
        action: 'credits.topup',
        resourceType: 'credit_wallet',
        resourceId: input.organizationId,
        after: { credits: input.credits, newBalance, externalInvoiceRef: input.externalInvoiceRef }
      });

      return {
        organizationId: input.organizationId,
        balance: newBalance,
        entry
      };
    }
  };

  const trust = {
    listListingReviews(slug: string) {
      const listing = Array.from(store.listings.values()).find((l) => l.slug === slug);
      if (!listing) throw new DomainError('NOT_FOUND', 404, 'Listing not found.');

      const actor = ctx.actor;
      const isMod =
        actor &&
        actor.aal === 'aal2' &&
        actor.staffRoles.some((r) => r === 'moderator' || r === 'admin');

      const items = Array.from(store.reviews.values())
        .filter(
          (r) =>
            r.listingId === listing.id &&
            (r.status === 'published' ||
              (actor && r.authorUserId === actor.userId) ||
              Boolean(isMod))
        )
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((r) => ({
          id: r.id,
          listingId: r.listingId,
          authorLabel: r.authorLabel ?? 'Acheteur vérifié AfroLink',
          overallRating: r.overallRating,
          criteriaRatings: r.criteriaRatings,
          comment: r.comment,
          partnerReply: r.partnerReply,
          partnerRepliedAt: r.partnerRepliedAt,
          status: r.status,
          verifiedInteraction: true,
          createdAt: r.createdAt
        }));
      const publishedOnly = items.filter((r) => r.status === 'published');
      return {
        items,
        reviews: items,
        ratingSummary: computeRatingSummary(publishedOnly)
      };
    },

    findEligibleReviewInteraction(slug: string): {
      type: 'accepted_request_assignment' | 'logged_contact_event';
      id: string;
    } | null {
      if (!ctx.actor?.userId) return null;
      const listing = Array.from(store.listings.values()).find((l) => l.slug === slug);
      if (!listing) return null;
      const userId = ctx.actor.userId;

      const reviewedKeys = new Set(
        Array.from(store.reviews.values())
          .filter((r) => r.authorUserId === userId)
          .map((r) => `${r.traceableInteractionType}:${r.traceableInteractionId}`)
      );

      // 1. Prefer an accepted service request assignment on this listing's organization
      if (listing.organizationId) {
        for (const assignment of store.requestAssignments.values()) {
          if (
            assignment.organizationId === listing.organizationId &&
            ['accepted', 'contacted', 'quoted', 'won', 'lost'].includes(assignment.status)
          ) {
            const req = store.serviceRequests.get(assignment.requestId);
            if (
              req?.requesterId === userId &&
              !reviewedKeys.has(`accepted_request_assignment:${assignment.id}`)
            ) {
              return { type: 'accepted_request_assignment', id: assignment.id };
            }
          }
        }
      }

      // 2. Otherwise check a real prior logged contact event owned by this user on this listing
      for (const evt of store.contactEvents.values()) {
        if (
          evt.userId === userId &&
          evt.listingId === listing.id &&
          !reviewedKeys.has(`logged_contact_event:${evt.id}`)
        ) {
          return { type: 'logged_contact_event', id: evt.id };
        }
      }

      return null;
    },

    submitReview(
      slug: string,
      input: {
        listingId: string;
        traceableInteractionType: 'accepted_request_assignment' | 'logged_contact_event' | 'partner_qr_scan';
        traceableInteractionId: string;
        overallRating?: number;
        criteriaRatings: { responsiveness: number; transparency: number; accuracy: number };
        comment: string;
      }
    ) {
      const actor = ensureActiveActor(store, ctx.actor);
      const listing = Array.from(store.listings.values()).find((l) => l.slug === slug);
      if (!listing || listing.id !== input.listingId) {
        throw new DomainError('NOT_FOUND', 404, 'Listing not found or mismatch.');
      }

      // Check duplicate review for same interaction
      const duplicate = Array.from(store.reviews.values()).find(
        (r) =>
          r.authorUserId === actor.userId &&
          r.traceableInteractionType === input.traceableInteractionType &&
          r.traceableInteractionId === input.traceableInteractionId
      );
      if (duplicate) {
        throw new DomainError('CONFLICT', 409, 'Review already submitted for this interaction.');
      }

      // Verify traceable interaction eligibility
      let interactionExists = false;
      let interactionBelongsToAuthor = false;
      let interactionMatchesListing = false;
      let interactionStatusValid = false;

      if (input.traceableInteractionType === 'accepted_request_assignment') {
        const assignment = store.requestAssignments.get(input.traceableInteractionId);
        if (assignment) {
          interactionExists = true;
          const req = store.serviceRequests.get(assignment.requestId);
          interactionBelongsToAuthor = req?.requesterId === actor.userId;
          interactionMatchesListing =
            listing.organizationId !== null &&
            listing.organizationId === assignment.organizationId;
          interactionStatusValid = ['accepted', 'contacted', 'quoted', 'won', 'lost'].includes(
            assignment.status
          );
        }
      } else if (input.traceableInteractionType === 'logged_contact_event') {
        const contactEvent = store.contactEvents.get(input.traceableInteractionId);
        if (contactEvent) {
          interactionExists = true;
          interactionBelongsToAuthor = contactEvent.userId === actor.userId;
          interactionMatchesListing = contactEvent.listingId === listing.id;
          interactionStatusValid = true;
        }
      }

      try {
        assertReviewEligibility({
          interactionExists,
          interactionBelongsToAuthor,
          interactionMatchesListing,
          interactionStatusValid
        });
      } catch (err) {
        throw new DomainError('FORBIDDEN', 403, (err as Error).message);
      }

      const authorProfile = store.profiles.get(actor.userId);
      const authorLabel =
        authorProfile?.displayName?.trim() ||
        (actor.email ? actor.email.split('@')[0] : null) ||
        'Acheteur vérifié AfroLink';

      const review = {
        id: crypto.randomUUID(),
        authorUserId: actor.userId,
        authorLabel,
        listingId: listing.id,
        listingSlug: listing.slug,
        traceableInteractionType: input.traceableInteractionType,
        traceableInteractionId: input.traceableInteractionId,
        overallRating: input.overallRating ?? null,
        criteriaRatings: input.criteriaRatings,
        comment: input.comment,
        partnerReply: null,
        partnerRepliedAt: null,
        status: 'pending_moderation' as const,
        createdAt: new Date().toISOString()
      };
      store.reviews.set(review.id, review);

      // Notify partner organization owner(s) that a new client review was submitted
      if (listing.organizationId) {
        for (const partnerUserId of resolveOrganizationRecipientUserIds(listing.organizationId)) {
          if (partnerUserId === actor.userId) continue;
          enqueueNotification(partnerUserId, 'partner_new_review', {
            reviewId: review.id,
            listingSlug: listing.slug,
            listingName: listing.officialName,
            overallRating: review.overallRating,
            authorLabel
          });
        }
      }

      return review;
    },

    submitReport(input: CreateReportInput) {
      const actor = ctx.actor ? ensureActiveActor(store, ctx.actor) : null;
      const report = {
        id: crypto.randomUUID(),
        entityType: input.entityType,
        entityId: input.entityId,
        reporterUserId: actor?.userId ?? null,
        category: input.category,
        description: input.description,
        status: 'open' as const,
        createdAt: new Date().toISOString()
      };
      store.reports.set(report.id, report);
      return {
        id: report.id,
        reportId: report.id,
        entityType: report.entityType,
        entityId: report.entityId,
        category: report.category,
        status: report.status,
        createdAt: report.createdAt
      };
    },

    adminListVerifications() {
      requireStaff(store, ctx.actor, 'verification:review');
      const resolveCasePlan = (orgId: string | null, claimId: string | null): PartnerPlanTier => {
        const claim = claimId ? store.claims.get(claimId) : null;
        const claimantEmail = claim?.claimantUserId
          ? store.profiles.get(claim.claimantUserId)?.email?.toLowerCase() ?? null
          : null;
        const sub = Array.from(store.partnerSubscriptions.values())
          .filter(
            (s) =>
              s.status === 'active' &&
              ((orgId && s.organizationId === orgId) ||
                (claimantEmail && s.email.toLowerCase() === claimantEmail))
          )
          .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0];
        return (sub?.planCode ?? 'starter') as PartnerPlanTier;
      };

      const cases = Array.from(store.verificationCases.values())
        .map((c) => {
          const activePlan = resolveCasePlan(c.organizationId, c.claimId ?? null);
          const entitlements = getPlanEntitlements(activePlan);
          return {
            ...c,
            activePlan,
            kybPriorityRank: entitlements.kybPriorityRank,
            isPriorityKyb: entitlements.priorityKybQueue,
            documents: c.documentIds
              .map((docId) => store.verificationDocuments.get(docId))
              .filter(Boolean)
              .map((d) => ({
                id: d!.id,
                documentType: d!.documentType,
                mimeType: d!.mimeType,
                byteSize: d!.byteSize
              }))
          };
        })
        .sort((a, b) => {
          // Priority KYB Queue: open/pending paid-plan cases (Business -> Growth -> Verified) jump to top!
          const aOpen = a.status === 'open' || a.status === 'pending_supplement' ? 1 : 0;
          const bOpen = b.status === 'open' || b.status === 'pending_supplement' ? 1 : 0;
          if (aOpen !== bOpen) return bOpen - aOpen;
          if (a.kybPriorityRank !== b.kybPriorityRank) return b.kybPriorityRank - a.kybPriorityRank;
          return Date.parse(a.createdAt) - Date.parse(b.createdAt);
        });
      const claims = Array.from(store.claims.values()).map((cl) => ({
        id: cl.id,
        listingId: cl.listingId,
        legalName: cl.legalName,
        displayName: cl.displayName,
        representativeRole: cl.representativeRole,
        status: cl.status,
        createdAt: cl.createdAt
      }));
      return {
        cases,
        claims,
        items: [...cases, ...claims]
      };
    },

    adminIssueDocumentSignedUrl(docId: string) {
      const actor = requireStaff(store, ctx.actor, 'verification:read_private_docs');
      const doc = store.verificationDocuments.get(docId);
      if (!doc) {
        throw new DomainError('NOT_FOUND', 404, `Verification document ${docId} not found.`);
      }
      if (doc.antivirusScanStatus === 'quarantined' || doc.antivirusScanStatus === 'pending') {
        throw new DomainError('CONFLICT', 409, 'Document has not passed the antivirus scan.', { code: 'DOCUMENT_NOT_SCANNED' });
      }
      const expiresInSeconds = KYB_SIGNED_URL_TTL_SECONDS;
      // Placeholder link; the API route replaces it with the storage provider's signed URL.
      const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
      const sig = sha256Hex(`${doc.privateStoragePath}:${expiresAt}:${actor.userId}`).slice(0, 32);
      const signedUrl = `https://storage.local.afrolink/object/sign/${doc.privateStoragePath}?token=${sig}&expires=${encodeURIComponent(expiresAt)}`;

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'verifier',
        action: 'verification.document_signed_url_issued',
        resourceType: 'verification_document',
        resourceId: docId,
        after: { expiresInSeconds }
      });

      return {
        documentId: doc.id,
        signedUrl,
        expiresInSeconds,
        expiresAt,
        /** Server side only: the route strips this before responding. */
        internal: { storagePath: doc.privateStoragePath, mimeType: doc.mimeType }
      };
    },

    adminDecideVerification(
      caseId: string,
      input: {
        grantedTrustLevel: TrustLevel;
        verificationMethod: string;
        decisionOutcome: 'approved' | 'more_info_required' | 'rejected' | 'suspended';
        internalNotes: string;
        expiresAt: string;
        consultedDocumentIds: string[];
      }
    ) {
      const actor = requireStaff(store, ctx.actor, 'verification:review');
      const vCase = store.verificationCases.get(caseId);
      if (!vCase) {
        throw new DomainError('NOT_FOUND', 404, `Verification case ${caseId} not found.`);
      }

      const nowIso = new Date().toISOString();
      vCase.status =
        input.decisionOutcome === 'approved'
          ? 'approved'
          : input.decisionOutcome === 'more_info_required'
            ? 'pending_supplement'
            : 'rejected';
      vCase.expiresAt = input.expiresAt;
      vCase.decidedAt = nowIso;

      if (vCase.claimId) {
        const claim = store.claims.get(vCase.claimId);
        if (claim) {
          claim.status = input.decisionOutcome === 'approved' ? 'approved' : 'rejected';
        }
      }

      if (input.decisionOutcome === 'approved') {
        const org = store.organizations.get(vCase.organizationId);
        if (org) {
          org.trustStatus = input.grantedTrustLevel;
          org.lastVerifiedAt = nowIso;
          org.verificationExpiresAt = input.expiresAt;
        }
        if (vCase.listingId) {
          const listing = store.listings.get(vCase.listingId);
          if (listing) {
            listing.trustStatus = input.grantedTrustLevel;
            listing.lastCheckedAt = nowIso;
            listing.verificationExpiresAt = input.expiresAt;
          }
        }
      }

      // Notify partner owner(s) about KYB decision
      for (const partnerUserId of resolveOrganizationRecipientUserIds(vCase.organizationId)) {
        enqueueNotification(partnerUserId, 'partner_kyb_decided', {
          caseId,
          organizationId: vCase.organizationId,
          decisionOutcome: input.decisionOutcome,
          status: input.decisionOutcome,
          grantedTrustLevel: input.grantedTrustLevel
        });
      }

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'verifier',
        action: 'verification.decided',
        resourceType: 'verification_case',
        resourceId: caseId,
        after: {
          decisionOutcome: input.decisionOutcome,
          grantedTrustLevel: input.grantedTrustLevel,
          verificationMethod: input.verificationMethod,
          consultedDocumentCount: input.consultedDocumentIds.length
        }
      });

      return {
        caseId: vCase.id,
        status: vCase.status,
        grantedTrustLevel: input.grantedTrustLevel,
        expiresAt: input.expiresAt,
        decidedAt: nowIso
      };
    },

    adminListModeration() {
      requireStaff(store, ctx.actor, 'moderation:act');
      const reports = Array.from(store.reports.values());
      const reviews = Array.from(store.reviews.values());
      return {
        reports,
        reviews,
        items: [...reports, ...reviews]
      };
    },

    adminDecideModeration(input: AdminModerationDecisionInput) {
      const actor = requireStaff(store, ctx.actor, 'moderation:act');
      const nowIso = new Date().toISOString();

      if (input.targetType === 'review') {
        const review = store.reviews.get(input.targetId);
        if (!review) throw new DomainError('NOT_FOUND', 404, 'Review not found.');
        if (input.decision === 'approve_review' || input.decision === 'restore') {
          review.status = 'published';
        } else if (input.decision === 'hide_temporarily') {
          review.status = 'hidden_moderation';
        } else {
          review.status = 'rejected';
        }

        recordAuditEntry({
          actorId: actor.userId,
          actorRole: actor.staffRoles[0] ?? 'moderator',
          action: `moderation.${input.decision}`,
          resourceType: 'review',
          resourceId: review.id,
          after: { status: review.status, reason: input.reason }
        });

        return {
          targetType: 'review',
          targetId: review.id,
          status: review.status,
          decision: input.decision,
          decidedAt: nowIso
        };
      }

      const report = store.reports.get(input.targetId);
      if (!report) throw new DomainError('NOT_FOUND', 404, 'Report not found.');
      report.status = input.decision === 'dismiss_report' ? 'dismissed' : 'resolved';

      if (input.decision === 'suspend_listing' && report.entityType === 'listing') {
        const listing = store.listings.get(report.entityId);
        if (listing) {
          listing.status = 'suspended';
          listing.trustStatus = 'suspended';
        }
      }

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'moderator',
        action: `moderation.${input.decision}`,
        resourceType: 'report',
        resourceId: report.id,
        after: { status: report.status, reason: input.reason }
      });

      return {
        targetType: 'report',
        targetId: report.id,
        status: report.status,
        decision: input.decision,
        decidedAt: nowIso
      };
    },

    adminReplyToReview(reviewId: string, replyText: string) {
      const actor = requireStaff(store, ctx.actor, 'moderation:act');
      const review = store.reviews.get(reviewId);
      if (!review) throw new DomainError('NOT_FOUND', 404, 'Review not found.');
      const trimmed = replyText.trim();
      if (trimmed.length < 3 || trimmed.length > 1000) {
        throw new DomainError('VALIDATION_ERROR', 400, 'Reply must be between 3 and 1000 characters.');
      }
      const nowIso = new Date().toISOString();
      review.partnerReply = trimmed;
      review.partnerRepliedAt = nowIso;

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'moderator',
        action: 'moderation.review_replied',
        resourceType: 'review',
        resourceId: review.id,
        after: { replyLength: trimmed.length }
      });

      if (review.authorUserId) {
        const listing = store.listings.get(review.listingId);
        enqueueNotification(review.authorUserId, 'review_partner_replied', {
          reviewId: review.id,
          listingSlug: review.listingSlug,
          listingName: listing?.commonName ?? listing?.officialName ?? review.listingSlug,
          preview: trimmed.slice(0, 120)
        });
      }

      return {
        id: review.id,
        partnerReply: review.partnerReply,
        partnerRepliedAt: review.partnerRepliedAt
      };
    }
  };

  const content = {
    listPublishedGuides(locale: SupportedLocale = 'fr', city?: string) {
      let guides = Array.from(store.guides.values()).filter((g) => g.status === 'published');
      if (city) guides = guides.filter((g) => g.cityCode === city);

      const items = guides.map((g) => {
        const localized = pickLocalizedContent(Object.values(g.translations), locale);
        return {
          id: g.id,
          slug: g.slug,
          cityCode: g.cityCode,
          city: g.cityCode,
          isSponsored: g.isSponsored,
          version: g.version,
          lastCheckedAt: g.lastCheckedAt,
          publishedAt: g.publishedAt,
          title: localized.item?.title ?? g.slug,
          excerpt: localized.item?.excerpt ?? '',
          seoTitle: localized.item?.seoTitle ?? localized.item?.title ?? g.slug,
          seoDescription: localized.item?.seoDescription ?? localized.item?.excerpt ?? ''
        };
      });
      return { items, guides: items };
    },

    getPublishedGuideBySlug(slug: string, locale: SupportedLocale = 'fr') {
      const g = store.guides.get(slug);
      if (!g || g.status !== 'published') return null;
      const localized = pickLocalizedContent(Object.values(g.translations), locale);
      return {
        id: g.id,
        slug: g.slug,
        cityCode: g.cityCode,
        city: g.cityCode,
        status: g.status,
        isSponsored: g.isSponsored,
        version: g.version,
        lastCheckedAt: g.lastCheckedAt,
        expiresAt: g.expiresAt,
        publishedAt: g.publishedAt,
        locale: localized.item?.locale ?? locale,
        title: localized.item?.title ?? g.slug,
        excerpt: localized.item?.excerpt ?? '',
        bodyMdx: localized.item?.bodyMdx ?? '',
        seoTitle: localized.item?.seoTitle ?? localized.item?.title ?? g.slug,
        seoDescription: localized.item?.seoDescription ?? localized.item?.excerpt ?? '',
        relatedListingIds: localized.item?.relatedListingIds ?? []
      };
    },

    adminListGuides() {
      requireStaff(store, ctx.actor, 'guides:publish');
      const items = Array.from(store.guides.values());
      return { items, guides: items, nextCursor: null };
    },

    adminPatchGuide(slug: string, patch: AdminGuidePatchInput) {
      const actor = requireStaff(store, ctx.actor, 'guides:publish');
      const existing = store.guides.get(slug);
      if (!existing) {
        throw new DomainError('NOT_FOUND', 404, `Guide "${slug}" not found.`);
      }
      const nowIso = new Date().toISOString();

      if (patch.cityCode !== undefined) existing.cityCode = patch.cityCode;
      if (patch.status !== undefined) {
        existing.status = patch.status;
        if (patch.status === 'published' && !existing.publishedAt) {
          existing.publishedAt = nowIso;
        }
      }
      if (patch.isSponsored !== undefined) existing.isSponsored = patch.isSponsored;
      if (patch.expiresAt !== undefined) existing.expiresAt = patch.expiresAt;
      if (patch.translations) {
        for (const [loc, t] of Object.entries(patch.translations)) {
          if (!t) continue;
          existing.translations[loc] = {
            locale: loc as SupportedLocale,
            title: t.title,
            excerpt: t.excerpt,
            bodyMdx: t.bodyMdx,
            seoTitle: t.seoTitle,
            seoDescription: t.seoDescription,
            relatedListingIds: t.relatedListingIds ?? [],
            translationStatus: t.translationStatus ?? 'published'
          };
        }
      }
      existing.version += 1;
      existing.lastCheckedAt = nowIso;

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'editor',
        action: 'guide.updated',
        resourceType: 'guide',
        resourceId: existing.id,
        after: { slug: existing.slug, status: existing.status, version: existing.version }
      });

      return existing;
    },

    adminUpsertGuide(input: AdminGuideUpsertInput) {
      const actor = requireStaff(store, ctx.actor, 'guides:publish');
      const existing = store.guides.get(input.slug);
      const nowIso = new Date().toISOString();

      const translations: StoredGuide['translations'] = {
        ...(existing?.translations ?? {})
      };
      for (const [loc, t] of Object.entries(input.translations)) {
        if (!t) continue;
        translations[loc] = {
          locale: loc as SupportedLocale,
          title: t.title,
          excerpt: t.excerpt,
          bodyMdx: t.bodyMdx,
          seoTitle: t.seoTitle,
          seoDescription: t.seoDescription,
          relatedListingIds: t.relatedListingIds ?? [],
          translationStatus: t.translationStatus ?? 'published'
        };
      }

      const guide: StoredGuide = {
        id: existing?.id ?? crypto.randomUUID(),
        slug: input.slug,
        cityCode: input.cityCode ?? existing?.cityCode ?? null,
        status: input.status,
        isSponsored: input.isSponsored,
        version: (existing?.version ?? 0) + 1,
        lastCheckedAt: nowIso,
        expiresAt: input.expiresAt ?? existing?.expiresAt ?? null,
        publishedAt:
          input.status === 'published' ? (existing?.publishedAt ?? nowIso) : existing?.publishedAt ?? null,
        translations
      };
      store.guides.set(guide.slug, guide);

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'editor',
        action: existing ? 'guide.updated' : 'guide.created',
        resourceType: 'guide',
        resourceId: guide.id,
        after: { slug: guide.slug, status: guide.status, version: guide.version }
      });

      return guide;
    }
  };

  const notifications = {
    listMyNotifications() {
      const actor = ensureActiveActor(store, ctx.actor);
      // Proactive check: notify partner if an active subscription expires within 7 days (deduped)
      const nowMs = Date.now();
      const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
      const actorEmail = actor.email?.trim().toLowerCase() ?? null;
      const actorOrgIds = new Set(actor.orgMemberships.map((m) => m.organizationId));
      for (const sub of (store.partnerSubscriptions ?? new Map()).values()) {
        if (sub.status !== 'active' || !sub.activatedAt) continue;
        const belongs =
          (sub.organizationId && actorOrgIds.has(sub.organizationId)) ||
          (actorEmail && sub.email.trim().toLowerCase() === actorEmail);
        if (!belongs) continue;
        const expiresAtMs = Date.parse(sub.activatedAt) + thirtyDaysMs;
        const remainingMs = expiresAtMs - nowMs;
        if (remainingMs > 0 && remainingMs <= sevenDaysMs) {
          const alreadySent = store.notifications.some(
            (n) =>
              n.recipientUserId === actor.userId &&
              n.notificationType === 'partner_subscription_expiring' &&
              String(n.payload.referenceCode ?? '') === sub.referenceCode
          );
          if (!alreadySent) {
            enqueueNotification(actor.userId, 'partner_subscription_expiring', {
              referenceCode: sub.referenceCode,
              planCode: sub.planCode,
              daysRemaining: Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000))),
              status: 'expiring_7d'
            });
          }
        }
      }

      const items = store.notifications.filter((n) => n.recipientUserId === actor.userId);
      return {
        items,
        notifications: items,
        unreadCount: items.filter((n) => !n.readAt).length
      };
    },

    markRead(params: { notificationId?: string; markAll?: boolean }) {
      const actor = ensureActiveActor(store, ctx.actor);
      const nowIso = new Date().toISOString();
      if (params.notificationId) {
        const target = store.notifications.find((n) => n.id === params.notificationId);
        if (!target) {
          throw new DomainError('NOT_FOUND', 404, 'Notification not found.');
        }
        if (target.recipientUserId !== actor.userId) {
          throw new DomainError(
            'FORBIDDEN',
            403,
            'Cannot modify another user notification.'
          );
        }
        const wasUnread = !target.readAt;
        if (wasUnread) {
          target.readAt = nowIso;
        }
        return { updated: wasUnread ? 1 : 0, notification: target };
      }
      let updated = 0;
      for (const n of store.notifications) {
        if (n.recipientUserId !== actor.userId) continue;
        if (params.markAll && !n.readAt) {
          n.readAt = nowIso;
          updated += 1;
        }
      }
      return { updated };
    },

    registerPushToken(token: string, platform: 'android' | 'ios' | 'web' = 'android') {
      const actor = ensureActiveActor(store, ctx.actor);
      const cleanToken = token.trim();
      if (!cleanToken || cleanToken.length > 255) {
        throw new DomainError('VALIDATION_ERROR', 400, 'Invalid push token.');
      }
      if (!store.pushTokens) store.pushTokens = new Map();
      const existing = store.pushTokens.get(actor.userId) ?? [];
      const nowIso = new Date().toISOString();
      const filtered = existing.filter((e) => e.token !== cleanToken);
      filtered.unshift({ token: cleanToken, platform, updatedAt: nowIso });
      store.pushTokens.set(actor.userId, filtered.slice(0, 5));
      return { registered: true, count: Math.min(filtered.length, 5) };
    },

    getPreferences() {
      const actor = ensureActiveActor(store, ctx.actor);
      const prefs = store.notificationPrefs?.get(actor.userId);
      return {
        transactionalEnabled: prefs?.transactionalEnabled ?? true,
        promotionalEnabled: prefs?.promotionalEnabled ?? false,
        updatedAt: prefs?.updatedAt ?? null
      };
    },

    updatePreferences(input: { transactionalEnabled?: boolean; promotionalEnabled?: boolean }) {
      const actor = ensureActiveActor(store, ctx.actor);
      if (!store.notificationPrefs) store.notificationPrefs = new Map();
      const current = store.notificationPrefs.get(actor.userId) ?? {
        transactionalEnabled: true,
        promotionalEnabled: false,
        updatedAt: new Date().toISOString()
      };
      const next = {
        transactionalEnabled:
          typeof input.transactionalEnabled === 'boolean'
            ? input.transactionalEnabled
            : current.transactionalEnabled,
        promotionalEnabled:
          typeof input.promotionalEnabled === 'boolean'
            ? input.promotionalEnabled
            : current.promotionalEnabled,
        updatedAt: new Date().toISOString()
      };
      store.notificationPrefs.set(actor.userId, next);
      return next;
    },

    enqueueNotification
  };

  const audit = {
    listAuditLogs(filters: { resourceType?: string; cursor?: string; limit?: number }) {
      requireStaff(store, ctx.actor, 'admin:read_audit_logs');
      let all = store.auditLogs;
      if (filters.resourceType) {
        all = all.filter((e) => e.resourceType === filters.resourceType);
      }
      return paginateByOffsetCursor(all, filters.cursor, filters.limit ?? 50);
    },

    recordAudit: recordAuditEntry,

    listStaffRoles() {
      requireStaff(store, ctx.actor, 'admin:manage_roles');
      const nowIso = new Date().toISOString();
      const items: Array<{
        userId: string;
        email: string | null;
        displayName: string | null;
        isBlocked: boolean;
        roles: Array<{ roleKey: StaffRoleKey; expiresAt: string | null; active: boolean }>;
      }> = [];
      for (const [uid, roles] of store.staffRolesByUser.entries()) {
        const profile = store.profiles.get(uid);
        const roleItems = Array.from(roles).map((rk) => {
          const exp = store.staffRoleExpirations?.get(`${uid}:${rk}`) ?? null;
          return { roleKey: rk, expiresAt: exp, active: !exp || exp > nowIso };
        });
        items.push({
          userId: uid,
          email: profile?.email ?? null,
          displayName: profile?.displayName ?? null,
          isBlocked: Boolean(profile?.isBlocked) || store.deletedUserIds.has(uid),
          roles: roleItems
        });
      }
      return { items };
    },

    adminManageRole(input: {
      userId: string;
      roleKey?: StaffRoleKey;
      action: 'grant' | 'revoke' | 'offboard';
      expiresAt?: string | null;
    }) {
      const actor = requireStaff(store, ctx.actor, 'admin:manage_roles');
      const nowIso = new Date().toISOString();

      // Ensure the acting admin is tracked in the role directory so Last-Admin counting is accurate.
      if (actor.staffRoles.includes('admin')) {
        const actorSet = store.staffRolesByUser.get(actor.userId) ?? new Set<StaffRoleKey>();
        actorSet.add('admin');
        store.staffRolesByUser.set(actor.userId, actorSet);
      }

      const countActiveAdminsExcluding = (excludedUserId: string): number => {
        let count = 0;
        for (const [uid, roles] of store.staffRolesByUser.entries()) {
          if (uid === excludedUserId || !roles.has('admin')) continue;
          const profile = store.profiles.get(uid);
          if (profile?.isBlocked || store.deletedUserIds.has(uid)) continue;
          const exp = store.staffRoleExpirations?.get(`${uid}:admin`) ?? null;
          if (exp && exp <= nowIso) continue;
          count += 1;
        }
        return count;
      };

      const set = store.staffRolesByUser.get(input.userId) ?? new Set<StaffRoleKey>();

      if (input.action === 'offboard') {
        if (set.has('admin') && countActiveAdminsExcluding(input.userId) === 0) {
          throw new DomainError(
            'CONFLICT',
            409,
            'Cannot offboard or block the last active administrator.',
            { code: 'LAST_ADMIN_PROTECTED' }
          );
        }
        const revokedRoles = Array.from(set);
        for (const rk of revokedRoles) {
          store.staffRoleExpirations?.delete(`${input.userId}:${rk}`);
        }
        set.clear();
        store.staffRolesByUser.set(input.userId, set);

        const existing = store.profiles.get(input.userId);
        const ts = new Date().toISOString();
        if (existing) {
          existing.isBlocked = true;
          existing.updatedAt = ts;
        } else {
          store.profiles.set(input.userId, {
            id: input.userId,
            email: '',
            displayName: 'Offboarded Staff',
            preferredLocale: 'fr',
            countryCode: null,
            phoneE164: null,
            preferredChannel: 'whatsapp',
            notificationPreferences: {
              transactional: false,
              request_updates: false,
              sponsored_campaigns: false
            },
            isBlocked: true,
            deletionRequestedAt: null,
            createdAt: ts,
            updatedAt: ts
          });
        }

        recordAuditEntry({
          actorId: actor.userId,
          actorRole: 'admin',
          action: 'rbac.staff_offboarded',
          resourceType: 'user_role',
          resourceId: input.userId,
          after: { userId: input.userId, revokedRoles, isBlocked: true }
        });

        return {
          userId: input.userId,
          action: 'offboard' as const,
          revokedRoles,
          isBlocked: true,
          roles: [] as StaffRoleKey[],
          staffRoles: [] as StaffRoleKey[]
        };
      }

      const roleKey = input.roleKey!;
      if (input.action === 'grant') {
        set.add(roleKey);
        store.staffRoleExpirations?.set(`${input.userId}:${roleKey}`, input.expiresAt ?? null);
      } else {
        if (roleKey === 'admin' && set.has('admin') && countActiveAdminsExcluding(input.userId) === 0) {
          throw new DomainError(
            'CONFLICT',
            409,
            'Cannot revoke the admin role from the last active administrator.',
            { code: 'LAST_ADMIN_PROTECTED' }
          );
        }
        set.delete(roleKey);
        store.staffRoleExpirations?.delete(`${input.userId}:${roleKey}`);
      }
      store.staffRolesByUser.set(input.userId, set);

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: 'admin',
        action: `rbac.role_${input.action}ed`,
        resourceType: 'user_role',
        resourceId: input.userId,
        after: {
          userId: input.userId,
          roleKey,
          expiresAt: input.action === 'grant' ? (input.expiresAt ?? null) : null,
          roles: Array.from(set)
        }
      });

      return {
        userId: input.userId,
        roleKey,
        action: input.action,
        expiresAt: input.action === 'grant' ? (input.expiresAt ?? null) : null,
        roles: Array.from(set),
        staffRoles: Array.from(set)
      };
    },

    adminListUsers(filters: { q?: string; status?: 'active' | 'blocked' | 'deleted'; limit?: number } = {}) {
      requireStaff(store, ctx.actor, 'admin:manage_roles');
      const nowIso = new Date().toISOString();
      // Deduplicate any legacy local-store profiles that share the same normalized email
      // (keeps the richest record: phone/staffRoles/activity first).
      const byEmail = new Map<string, (typeof store.profiles extends Map<string, infer V> ? V : never)>();
      for (const p of store.profiles.values()) {
        const key = p.email.trim().toLowerCase();
        const prev = byEmail.get(key);
        if (!prev) {
          byEmail.set(key, p);
          continue;
        }
        const score = (x: typeof p) =>
          (x.phoneE164 ? 4 : 0) +
          ((store.staffRolesByUser.get(x.id)?.size ?? 0) > 0 ? 4 : 0) +
          (x.displayName && x.displayName.toLowerCase() !== key.split('@')[0] ? 2 : 0) +
          (x.avatarUrl ? 1 : 0);
        if (score(p) > score(prev)) {
          store.profiles.delete(prev.id);
          byEmail.set(key, p);
        } else {
          store.profiles.delete(p.id);
        }
      }
      const allUsers = Array.from(byEmail.values()).map((p) => {
        const rolesSet = store.staffRolesByUser.get(p.id) ?? new Set<StaffRoleKey>();
        const activeRoles = Array.from(rolesSet).filter((rk) => {
          const exp = store.staffRoleExpirations?.get(`${p.id}:${rk}`) ?? null;
          return !exp || exp > nowIso;
        });
        const isDeleted = Boolean(p.deletionRequestedAt) || store.deletedUserIds.has(p.id);
        const favCount = Array.from(store.favorites.values()).filter((f) => f.userId === p.id).length;
        const tripCount = Array.from(store.trips.values()).filter((t) => t.userId === p.id).length;
        const reqCount = Array.from(store.serviceRequests.values()).filter((r) => r.requesterId === p.id).length;
        const revCount = Array.from(store.reviews.values()).filter((r) => r.authorUserId === p.id).length;
        return {
          id: p.id,
          email: p.email,
          displayName: p.displayName,
          phoneE164: p.phoneE164,
          countryCode: p.countryCode,
          preferredLocale: p.preferredLocale,
          isBlocked: p.isBlocked || isDeleted,
          deletionRequestedAt: p.deletionRequestedAt,
          staffRoles: activeRoles,
          stats: { favorites: favCount, trips: tripCount, requests: reqCount, reviews: revCount },
          createdAt: p.createdAt,
          updatedAt: p.updatedAt
        };
      });

      const summary = {
        total: allUsers.length,
        active: allUsers.filter((u) => !u.isBlocked && !u.deletionRequestedAt).length,
        blocked: allUsers.filter((u) => u.isBlocked && !u.deletionRequestedAt).length,
        deleted: allUsers.filter((u) => Boolean(u.deletionRequestedAt)).length
      };

      let filtered = allUsers;
      if (filters.status === 'active') {
        filtered = filtered.filter((u) => !u.isBlocked && !u.deletionRequestedAt);
      } else if (filters.status === 'blocked') {
        filtered = filtered.filter((u) => u.isBlocked && !u.deletionRequestedAt);
      } else if (filters.status === 'deleted') {
        filtered = filtered.filter((u) => Boolean(u.deletionRequestedAt));
      }
      if (filters.q?.trim()) {
        const needle = filters.q.trim().toLowerCase();
        filtered = filtered.filter(
          (u) =>
            u.displayName.toLowerCase().includes(needle) ||
            u.email.toLowerCase().includes(needle) ||
            (u.phoneE164?.toLowerCase().includes(needle) ?? false) ||
            (u.countryCode?.toLowerCase().includes(needle) ?? false) ||
            u.id.toLowerCase().includes(needle)
        );
      }
      filtered.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
      return {
        items: filtered.slice(0, filters.limit ?? 100),
        summary
      };
    },

    adminCreateUser(input: {
      email: string;
      displayName: string;
      phoneE164?: string | null;
      countryCode?: string | null;
      preferredLocale?: SupportedLocale;
    }) {
      const actor = requireStaff(store, ctx.actor, 'admin:manage_roles');
      const normalizedEmail = input.email.trim().toLowerCase();
      const dup = Array.from(store.profiles.values()).find(
        (p) => p.email.toLowerCase() === normalizedEmail
      );
      if (dup) {
        throw new DomainError('CONFLICT', 409, `User with email "${normalizedEmail}" already exists.`);
      }
      const id = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const created = {
        id,
        email: normalizedEmail,
        displayName: input.displayName.trim(),
        preferredLocale: input.preferredLocale ?? ('fr' as SupportedLocale),
        countryCode: input.countryCode?.trim().toUpperCase() || null,
        phoneE164: input.phoneE164?.trim() || null,
        preferredChannel: 'whatsapp' as const,
        notificationPreferences: {
          transactional: true,
          request_updates: true,
          sponsored_campaigns: false
        },
        isBlocked: false,
        deletionRequestedAt: null,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      store.profiles.set(id, created);
      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'admin',
        action: 'user.created',
        resourceType: 'profile',
        resourceId: id,
        after: { displayName: created.displayName, preferredLocale: created.preferredLocale }
      });
      return created;
    },

    adminUpdateUser(
      userId: string,
      patch: {
        displayName?: string;
        phoneE164?: string | null;
        countryCode?: string | null;
        preferredLocale?: SupportedLocale;
        isBlocked?: boolean;
      }
    ) {
      const actor = requireStaff(store, ctx.actor, 'admin:manage_roles');
      const existing = store.profiles.get(userId);
      if (!existing) {
        throw new DomainError('NOT_FOUND', 404, `User ${userId} not found.`);
      }
      if (patch.isBlocked === true) {
        const nowIso = new Date().toISOString();
        const isTargetAdmin = store.staffRolesByUser.get(userId)?.has('admin') ?? false;
        let otherActiveAdmins = 0;
        for (const [uid, roles] of store.staffRolesByUser.entries()) {
          if (uid === userId || !roles.has('admin')) continue;
          const exp = store.staffRoleExpirations?.get(`${uid}:admin`) ?? null;
          if (exp && exp <= nowIso) continue;
          const p = store.profiles.get(uid);
          if (p?.isBlocked || store.deletedUserIds.has(uid)) continue;
          otherActiveAdmins += 1;
        }
        if (isTargetAdmin && otherActiveAdmins === 0) {
          throw new DomainError(
            'CONFLICT',
            409,
            'Cannot block the last active administrator.',
            { code: 'LAST_ADMIN_PROTECTED' }
          );
        }
      }

      const before = {
        displayName: existing.displayName,
        isBlocked: existing.isBlocked,
        preferredLocale: existing.preferredLocale
      };
      if (patch.displayName !== undefined) existing.displayName = patch.displayName.trim();
      if (patch.phoneE164 !== undefined) existing.phoneE164 = patch.phoneE164?.trim() || null;
      if (patch.countryCode !== undefined) {
        existing.countryCode = patch.countryCode?.trim().toUpperCase() || null;
      }
      if (patch.preferredLocale !== undefined) existing.preferredLocale = patch.preferredLocale;
      if (patch.isBlocked !== undefined) existing.isBlocked = patch.isBlocked;
      existing.updatedAt = new Date().toISOString();

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'admin',
        action:
          patch.isBlocked === true
            ? 'user.blocked'
            : patch.isBlocked === false
              ? 'user.unblocked'
              : 'user.updated',
        resourceType: 'profile',
        resourceId: userId,
        before,
        after: {
          displayName: existing.displayName,
          isBlocked: existing.isBlocked,
          preferredLocale: existing.preferredLocale
        }
      });
      return existing;
    },

    adminAnonymizeUser(userId: string) {
      const actor = requireStaff(store, ctx.actor, 'admin:manage_roles');
      const existing = store.profiles.get(userId);
      if (!existing) {
        throw new DomainError('NOT_FOUND', 404, `User ${userId} not found.`);
      }
      const isTargetAdmin = store.staffRolesByUser.get(userId)?.has('admin') ?? false;
      if (isTargetAdmin) {
        const nowIso = new Date().toISOString();
        let otherActiveAdmins = 0;
        for (const [uid, roles] of store.staffRolesByUser.entries()) {
          if (uid === userId || !roles.has('admin')) continue;
          const exp = store.staffRoleExpirations?.get(`${uid}:admin`) ?? null;
          if (exp && exp <= nowIso) continue;
          const p = store.profiles.get(uid);
          if (p?.isBlocked || store.deletedUserIds.has(uid)) continue;
          otherActiveAdmins += 1;
        }
        if (otherActiveAdmins === 0) {
          throw new DomainError('CONFLICT', 409, 'Cannot anonymize the last active administrator.');
        }
      }
      const nowIso = new Date().toISOString();
      existing.displayName = 'Deleted User';
      existing.email = `deleted-${userId.slice(0, 8)}@anonymized.local`;
      existing.phoneE164 = null;
      existing.countryCode = null;
      existing.avatarUrl = null;
      existing.isBlocked = true;
      existing.deletionRequestedAt = nowIso;
      existing.updatedAt = nowIso;
      store.deletedUserIds.add(userId);
      for (const [k, f] of store.favorites.entries()) {
        if (f.userId === userId) store.favorites.delete(k);
      }
      store.staffRolesByUser.delete(userId);

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'admin',
        action: 'user.anonymized',
        resourceType: 'profile',
        resourceId: userId,
        after: { anonymized: true, isBlocked: true }
      });
      return { userId, anonymized: true, deletionRequestedAt: nowIso };
    }
  };

  const analytics = {
    async recordEvent(params: {
      name: Parameters<typeof buildSafeAnalyticsEvent>[0]['name'];
      listingId?: string;
      properties: Record<string, string | number | boolean | null>;
    }) {
      const rawActor = ctx.actor?.userId ?? 'anonymous';
      const pseudoId = await pseudonymizeUserId(rawActor);
      const safe = buildSafeAnalyticsEvent({
        name: params.name,
        pseudonymizedActorId: pseudoId,
        properties: params.properties
      });
      const eventId = crypto.randomUUID();
      let contactEventId: string | undefined;

      if (params.name === 'contact_action_clicked' && ctx.actor && params.listingId) {
        contactEventId = eventId;
        store.contactEvents.set(contactEventId, {
          id: contactEventId,
          userId: ctx.actor.userId,
          listingId: params.listingId,
          channel: String(params.properties.channel ?? 'whatsapp'),
          createdAt: safe.occurred_at
        });
      }

      const entry = {
        id: eventId,
        ...(contactEventId ? { contactEventId } : {}),
        event: safe.event,
        distinctId: safe.distinct_id,
        properties: safe.properties,
        occurredAt: safe.occurred_at
      };
      store.analyticsEvents.push(entry);
      return entry;
    }
  };

  const maintenance = {
    runScheduledJobs(nowIso?: string) {
      const nowMs = nowIso ? Date.parse(nowIso) : Date.now();
      const effectiveIso = Number.isFinite(nowMs)
        ? new Date(nowMs).toISOString()
        : new Date().toISOString();
      const effectiveMs = Date.parse(effectiveIso);

      let expiredAssignments = 0;
      let expiredRequests = 0;
      let expiredVerifications = 0;
      const touchedRequestIds = new Set<string>();

      // 1. Expire unanswered partner lead assignments past their TTL
      for (const assignment of store.requestAssignments.values()) {
        if (assignment.status !== 'offered') continue;
        const expMs = Date.parse(assignment.expiresAt);
        if (Number.isFinite(expMs) && expMs <= effectiveMs) {
          assignment.status = 'expired';
          assignment.updatedAt = effectiveIso;
          expiredAssignments += 1;
          touchedRequestIds.add(assignment.requestId);
        }
      }

      // Transition matched requests whose offers all expired (none accepted)
      for (const reqId of touchedRequestIds) {
        const req = store.serviceRequests.get(reqId);
        if (!req || req.status !== 'matched') continue;
        const allForReq = Array.from(store.requestAssignments.values()).filter(
          (a) => a.requestId === reqId
        );
        const hasOpenOrAccepted = allForReq.some((a) =>
          ['offered', 'accepted', 'contacted', 'quoted', 'won'].includes(a.status)
        );
        if (!hasOpenOrAccepted && allForReq.length > 0) {
          const prevStatus = req.status;
          req.status = 'expired';
          req.updatedAt = effectiveIso;
          expiredRequests += 1;
          store.requestEvents.push({
            id: crypto.randomUUID(),
            requestId: req.id,
            actorId: ctx.actor?.userId ?? null,
            fromStatus: prevStatus,
            toStatus: 'expired',
            note: 'Automated expiration after all partner lead offers timed out',
            createdAt: effectiveIso
          });
          enqueueNotification(req.requesterId, 'request_expired', {
            requestId: req.id,
            referenceCode: req.referenceCode
          });
        }
      }

      // 2. Expire overdue KYB verifications on published listings
      for (const listing of store.listings.values()) {
        if (
          !listing.verificationExpiresAt ||
          !['identity_checked', 'location_checked', 'performance_observed'].includes(
            listing.trustStatus
          )
        ) {
          continue;
        }
        const expMs = Date.parse(listing.verificationExpiresAt);
        if (Number.isFinite(expMs) && expMs <= effectiveMs) {
          listing.trustStatus = 'expired';
          expiredVerifications += 1;
        }
      }

      recordAuditEntry({
        actorId: ctx.actor?.userId ?? null,
        actorRole: ctx.actor ? 'admin' : 'system_cron',
        action: 'maintenance.scheduled_jobs_ran',
        resourceType: 'system',
        resourceId: effectiveIso,
        after: { expiredAssignments, expiredRequests, expiredVerifications }
      });

      return {
        ranAt: effectiveIso,
        expiredAssignments,
        expiredRequests,
        expiredVerifications
      };
    }
  };

  const bookings = {
    createDirectBooking(input: {
      referenceCode: string;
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
      adminEmailTo: string;
      adminEmailStatus: 'sent' | 'logged_no_provider' | 'failed';
    }) {
      if (!store.directBookings) store.directBookings = new Map();
      const nowIso = new Date().toISOString();
      const id = crypto.randomUUID();
      const record = {
        id,
        referenceCode: input.referenceCode,
        requesterUserId: ctx.actor?.userId ?? null,
        bookingType: input.bookingType,
        listingId: input.listingId,
        listingSlug: input.listingSlug,
        listingName: input.listingName,
        guestName: input.guestName,
        phoneOrWhatsapp: input.phoneOrWhatsapp,
        unitId: input.unitId ?? null,
        unitName: input.unitName ?? null,
        roomCount: input.roomCount ?? null,
        checkIn: input.checkIn ?? null,
        checkOut: input.checkOut ?? null,
        reservationDate: input.reservationDate ?? null,
        reservationTime: input.reservationTime ?? null,
        partySize: input.partySize ?? null,
        status: 'new' as const,
        adminEmailTo: input.adminEmailTo,
        adminEmailStatus: input.adminEmailStatus,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      store.directBookings.set(id, record);

      // Notify signed-in requester & listing partner owner(s)
      if (record.requesterUserId) {
        enqueueNotification(record.requesterUserId, 'booking_received', {
          bookingId: record.id,
          referenceCode: record.referenceCode,
          listingSlug: record.listingSlug,
          listingName: record.listingName,
          bookingType: record.bookingType,
          status: record.status
        });
      }
      const bookedListing = store.listings.get(record.listingId);
      if (bookedListing?.organizationId) {
        for (const partnerUserId of resolveOrganizationRecipientUserIds(bookedListing.organizationId)) {
          if (partnerUserId === record.requesterUserId) continue;
          enqueueNotification(partnerUserId, 'partner_booking_received', {
            bookingId: record.id,
            referenceCode: record.referenceCode,
            listingSlug: record.listingSlug,
            listingName: record.listingName,
            guestName: record.guestName,
            bookingType: record.bookingType
          });
        }
      }
      recordAuditEntry({
        actorId: ctx.actor?.userId ?? null,
        actorRole: ctx.actor ? 'user' : 'guest',
        action: 'booking.created',
        resourceType: 'booking',
        resourceId: id,
        after: {
          referenceCode: record.referenceCode,
          bookingType: record.bookingType,
          listingSlug: record.listingSlug,
          adminEmailStatus: record.adminEmailStatus
        }
      });
      return record;
    },

    adminListBookings(filters?: {
      bookingType?: 'hotel' | 'restaurant' | 'freight' | 'sourcing' | 'interpreter' | 'office';
      status?: string;
    }) {
      requireStaff(store, ctx.actor, 'sales:manage_pipeline');
      const all = Array.from((store.directBookings ?? new Map()).values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      return all.filter((b) => {
        if (filters?.bookingType && b.bookingType !== filters.bookingType) return false;
        if (filters?.status && b.status !== filters.status) return false;
        return true;
      });
    },

    adminUpdateBookingStatus(
      bookingId: string,
      status: 'new' | 'contacted' | 'confirmed' | 'cancelled'
    ) {
      const actor = requireStaff(store, ctx.actor, 'sales:manage_pipeline');
      const existing = store.directBookings?.get(bookingId);
      if (!existing) {
        throw new DomainError('NOT_FOUND', 404, `Booking ${bookingId} not found.`);
      }
      const prevStatus = existing.status;
      existing.status = status;
      existing.updatedAt = new Date().toISOString();

      if (existing.requesterUserId && prevStatus !== status) {
        enqueueNotification(existing.requesterUserId, 'booking_status_updated', {
          bookingId: existing.id,
          referenceCode: existing.referenceCode,
          listingSlug: existing.listingSlug,
          listingName: existing.listingName,
          bookingType: existing.bookingType,
          status,
          previousStatus: prevStatus
        });
      }
      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'ops',
        action: 'booking.status_updated',
        resourceType: 'booking',
        resourceId: bookingId,
        before: { status: prevStatus },
        after: { status }
      });
      return existing;
    }
  };

  const partnerSubscriptions = {
    createRequest(input: {
      referenceCode: string;
      organizationId?: string | null;
      planCode: 'starter' | 'verified' | 'growth' | 'business';
      companyName: string;
      contactName: string;
      phoneOrWechat: string;
      email: string;
      cityCode: string;
      notes?: string | null;
      paymentMethod?: 'wechat_pay' | 'alipay' | 'bank_transfer' | 'free' | null;
      paymentProofUrl?: string | null;
      adminEmailTo: string;
      adminEmailStatus: 'sent' | 'logged_no_provider' | 'failed';
    }) {
      if (!store.partnerSubscriptions) store.partnerSubscriptions = new Map();
      const nowIso = new Date().toISOString();
      const id = crypto.randomUUID();
      const record = {
        id,
        referenceCode: input.referenceCode,
        organizationId: input.organizationId ?? null,
        planCode: input.planCode,
        status: 'pending' as const,
        companyName: input.companyName,
        contactName: input.contactName,
        phoneOrWechat: input.phoneOrWechat,
        email: input.email,
        cityCode: input.cityCode,
        creditsGranted: 0,
        notes: input.notes ?? null,
        paymentMethod: input.paymentMethod ?? null,
        paymentProofUrl: input.paymentProofUrl ?? null,
        adminEmailTo: input.adminEmailTo,
        adminEmailStatus: input.adminEmailStatus,
        activatedAt: null,
        expiresAt: null,
        createdAt: nowIso,
        updatedAt: nowIso
      };
      store.partnerSubscriptions.set(id, record);
      // Notify all staff/admin accounts in-app about the incoming plan/payment proof
      for (const [staffUserId, roles] of store.staffRolesByUser.entries()) {
        if (roles.size > 0) {
          enqueueNotification(staffUserId, 'partner_plan_payment_submitted', {
            referenceCode: record.referenceCode,
            planCode: record.planCode,
            companyName: record.companyName,
            paymentMethod: record.paymentMethod,
            hasProof: Boolean(record.paymentProofUrl)
          });
        }
      }
      recordAuditEntry({
        actorId: ctx.actor?.userId ?? null,
        actorRole: ctx.actor ? 'user' : 'guest',
        action: 'partner_subscription.requested',
        resourceType: 'partner_subscription',
        resourceId: id,
        after: {
          referenceCode: record.referenceCode,
          planCode: record.planCode,
          companyName: record.companyName,
          paymentMethod: record.paymentMethod,
          hasPaymentProof: Boolean(record.paymentProofUrl),
          adminEmailStatus: record.adminEmailStatus
        }
      });
      return record;
    },

    getPaymentConfig() {
      const cfg = store.platformPaymentConfig;
      return {
        wechatQrUrl: cfg?.wechatQrUrl || '/images/payment-qr-default.jpg',
        alipayQrUrl: cfg?.alipayQrUrl || '/images/payment-qr-default.jpg',
        wechatAccountName: cfg?.wechatAccountName || 'Zeke Zikey 孟德',
        alipayAccountName: cfg?.alipayAccountName || 'Zeke Zikey 孟德',
        updatedAt: cfg?.updatedAt ?? new Date().toISOString()
      };
    },

    adminUpdatePaymentConfig(input: {
      wechatQrUrl?: string | null;
      alipayQrUrl?: string | null;
      wechatAccountName?: string;
      alipayAccountName?: string;
    }) {
      const actor = requireStaff(store, ctx.actor, 'sales:manage_credits');
      const current = store.platformPaymentConfig ?? {
        wechatQrUrl: null,
        alipayQrUrl: null,
        wechatAccountName: 'AfroLink Guangdong',
        alipayAccountName: 'AfroLink Guangdong',
        updatedAt: new Date().toISOString()
      };
      const next = {
        wechatQrUrl: input.wechatQrUrl !== undefined ? input.wechatQrUrl : current.wechatQrUrl,
        alipayQrUrl: input.alipayQrUrl !== undefined ? input.alipayQrUrl : current.alipayQrUrl,
        wechatAccountName: input.wechatAccountName?.trim() || current.wechatAccountName,
        alipayAccountName: input.alipayAccountName?.trim() || current.alipayAccountName,
        updatedAt: new Date().toISOString()
      };
      store.platformPaymentConfig = next;
      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'sales',
        action: 'platform_payment_config.updated',
        resourceType: 'platform_payment_config',
        resourceId: 'default',
        after: {
          hasWechatQr: Boolean(next.wechatQrUrl),
          hasAlipayQr: Boolean(next.alipayQrUrl)
        }
      });
      return next;
    },

    listForPartner(filters?: { email?: string; organizationId?: string }) {
      if (!filters?.email && !filters?.organizationId) return [];
      const all = Array.from((store.partnerSubscriptions ?? new Map()).values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      const emailLower = filters.email?.toLowerCase();
      return all.filter(
        (s) =>
          (emailLower && s.email.toLowerCase() === emailLower) ||
          (filters.organizationId && s.organizationId === filters.organizationId)
      );
    },

    adminList(filters?: { status?: string; planCode?: string }) {
      requireStaff(store, ctx.actor, 'sales:manage_credits');
      const all = Array.from((store.partnerSubscriptions ?? new Map()).values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      return all.filter((s) => {
        if (filters?.status && s.status !== filters.status) return false;
        if (filters?.planCode && s.planCode !== filters.planCode) return false;
        return true;
      });
    },

    adminUpdateStatus(
      subscriptionId: string,
      input: {
        status: 'pending' | 'active' | 'rejected' | 'expired';
        creditsToGrant?: number;
        durationDays?: number;
      }
    ) {
      const actor = requireStaff(store, ctx.actor, 'sales:manage_credits');
      const existing = store.partnerSubscriptions?.get(subscriptionId);
      if (!existing) {
        throw new DomainError('NOT_FOUND', 404, `Partner subscription ${subscriptionId} not found.`);
      }
      const prevStatus = existing.status;
      const now = new Date();
      existing.status = input.status;
      existing.updatedAt = now.toISOString();

      if (input.status === 'active') {
        const defaultCredits: Record<string, number> = {
          starter: 0,
          verified: 10,
          growth: 25,
          business: 120
        };
        const bonus =
          typeof input.creditsToGrant === 'number' && input.creditsToGrant >= 0
            ? input.creditsToGrant
            : (defaultCredits[existing.planCode] ?? 0);
        const days = input.durationDays && input.durationDays > 0 ? input.durationDays : 30;
        existing.activatedAt = now.toISOString();
        existing.expiresAt = new Date(now.getTime() + days * 86400 * 1000).toISOString();

        if (bonus > 0 && prevStatus !== 'active') {
          existing.creditsGranted += bonus;
          if (existing.organizationId) {
            const current = store.creditWallets.get(existing.organizationId) ?? 0;
            store.creditWallets.set(existing.organizationId, current + bonus);
            store.creditLedger.push({
              id: crypto.randomUUID(),
              organizationId: existing.organizationId,
              delta: bonus,
              entryReason: 'promo_credit',
              requestAssignmentId: null,
              idempotencyKey: `plan-activate-${subscriptionId}`,
              externalRef: existing.referenceCode,
              createdBy: actor.userId,
              createdAt: now.toISOString()
            });
          }
        }
        // Notify partner account by email lookup if registered
        for (const prof of store.profiles.values()) {
          if (prof.email?.toLowerCase() === existing.email.toLowerCase()) {
            enqueueNotification(prof.id, 'partner_plan_activated', {
              referenceCode: existing.referenceCode,
              planCode: existing.planCode,
              creditsGranted: existing.creditsGranted,
              expiresAt: existing.expiresAt
            });
            break;
          }
        }
      }

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'ops',
        action: 'partner_subscription.status_updated',
        resourceType: 'partner_subscription',
        resourceId: subscriptionId,
        before: { status: prevStatus },
        after: {
          status: existing.status,
          creditsGranted: existing.creditsGranted,
          expiresAt: existing.expiresAt
        }
      });
      return existing;
    }
  };

  const announcements = {
    listActive(audience?: 'all' | 'buyers' | 'partners') {
      const now = Date.now();
      const items = [...(store.platformAnnouncements ?? [])]
        .filter((a) => {
          const ttlDays = Math.min(30, Math.max(1, a.expiresAfterDays ?? 7));
          const ageMs = now - Date.parse(a.createdAt);
          return Number.isNaN(ageMs) ? true : ageMs <= ttlDays * 24 * 60 * 60 * 1000;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      if (!audience || audience === 'all') return items;
      return items.filter((a) => a.audience === 'all' || a.audience === audience);
    },

    listFeed(params?: {
      days?: number;
      category?: string;
      audience?: 'all' | 'buyers' | 'partners';
    }) {
      const MAX_FILTER_DAYS = 30;
      const DEFAULT_ACTIVE_DAYS = 7;
      const requestedDays = Math.min(
        MAX_FILTER_DAYS,
        Math.max(1, Number(params?.days) || DEFAULT_ACTIVE_DAYS)
      );
      const categoryFilter = (params?.category ?? 'all').toLowerCase();
      const audience = params?.audience ?? 'all';
      const now = Date.now();
      const cutoffMs = requestedDays * 24 * 60 * 60 * 1000;

      const mapMobileHref = (href: string | null): string => {
        if (!href) return '/(tabs)/home';
        if (href.startsWith('/places/')) return `/listings/${href.slice('/places/'.length)}`;
        if (href === '/partner/join') return '/partner/onboarding';
        if (href === '/partner') return '/partner/dashboard';
        if (href === '/account') return '/(tabs)/saved';
        return '/(tabs)/home';
      };

      type FeedEntry = {
        id: string;
        kind: 'platform' | 'listing';
        category: string;
        titleFr: string;
        titleEn: string;
        summaryFr: string;
        summaryEn: string;
        href: string;
        mobileHref: string;
        cityCode: string | null;
        createdAt: string;
        expiresAfterDays: number;
        isArchived: boolean;
      };

      const entries: FeedEntry[] = [];

      // 1. Platform announcements (within requestedDays, max 30 days)
      for (const a of store.platformAnnouncements ?? []) {
        if (audience !== 'all' && a.audience !== 'all' && a.audience !== audience) continue;
        const ts = Date.parse(a.createdAt);
        const ageMs = Number.isNaN(ts) ? 0 : Math.max(0, now - ts);
        if (ageMs > cutoffMs) continue;
        const ttl = Math.min(MAX_FILTER_DAYS, Math.max(1, a.expiresAfterDays ?? DEFAULT_ACTIVE_DAYS));
        const href = a.ctaHref || '/updates';
        entries.push({
          id: a.id,
          kind: 'platform',
          category: 'platform',
          titleFr: a.titleFr,
          titleEn: a.titleEn,
          summaryFr: a.bodyFr,
          summaryEn: a.bodyEn,
          href,
          mobileHref: mapMobileHref(href),
          cityCode: null,
          createdAt: a.createdAt,
          expiresAfterDays: ttl,
          isArchived: ageMs > ttl * 24 * 60 * 60 * 1000
        });
      }

      // 2. Newly added published listings (cargos/fret, hotels, markets, restaurants, sourcing, interpreters, offices)
      const listingCategoryLabelsFr: Record<string, string> = {
        freight: 'Nouveau transitaire / cargo',
        hotels: 'Nouvel hôtel',
        markets: 'Nouveau marché',
        restaurants: 'Nouveau restaurant',
        sourcing: 'Nouvel agent sourcing',
        interpreters: 'Nouvel interprète',
        offices: 'Nouveau bureau'
      };
      const listingCategoryLabelsEn: Record<string, string> = {
        freight: 'New freight / cargo',
        hotels: 'New hotel',
        markets: 'New market',
        restaurants: 'New restaurant',
        sourcing: 'New sourcing agent',
        interpreters: 'New interpreter',
        offices: 'New office'
      };

      const publishedListings = Array.from(store.listings.values())
        .filter((l) => l.status === 'published')
        .sort((a, b) => (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt));

      let recentCount = 0;
      for (const l of publishedListings) {
        const refIso = l.updatedAt || l.createdAt;
        const ts = Date.parse(refIso);
        const ageMs = Number.isNaN(ts) ? 0 : Math.max(0, now - ts);
        if (ageMs > cutoffMs) continue;
        if (recentCount >= 24) break;
        recentCount += 1;
        const nameFr = l.commonName ?? l.translations.fr?.title ?? l.officialName;
        const nameEn = l.commonName ?? l.translations.en?.title ?? l.officialName;
        const cat = l.categoryKey;
        entries.push({
          id: `listing-${l.id}`,
          kind: 'listing',
          category: cat,
          titleFr: nameFr,
          titleEn: nameEn,
          summaryFr:
            l.translations.fr?.summary?.slice(0, 120) ||
            `${listingCategoryLabelsFr[cat] ?? 'Nouvelle fiche'} à ${l.cityCode}`,
          summaryEn:
            l.translations.en?.summary?.slice(0, 120) ||
            `${listingCategoryLabelsEn[cat] ?? 'New listing'} in ${l.cityCode}`,
          href: `/places/${l.slug}`,
          mobileHref: `/listings/${l.slug}`,
          cityCode: l.cityCode,
          createdAt: refIso,
          expiresAfterDays: DEFAULT_ACTIVE_DAYS,
          isArchived: ageMs > DEFAULT_ACTIVE_DAYS * 24 * 60 * 60 * 1000
        });
      }

      const filtered =
        categoryFilter === 'all'
          ? entries
          : entries.filter((e) => e.category.toLowerCase() === categoryFilter);

      filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      return {
        items: filtered,
        days: requestedDays,
        activeWindowDays: DEFAULT_ACTIVE_DAYS,
        maxFilterDays: MAX_FILTER_DAYS
      };
    },

    registerWebPush(input: {
      endpoint: string;
      p256dh?: string;
      auth?: string;
      locale?: string;
    }) {
      if (!store.webPushSubscriptions) store.webPushSubscriptions = new Map();
      const record = {
        endpoint: input.endpoint.trim(),
        userId: ctx.actor?.userId ?? null,
        locale: input.locale ?? 'fr',
        p256dh: input.p256dh,
        auth: input.auth,
        createdAt: new Date().toISOString()
      };
      store.webPushSubscriptions.set(record.endpoint, record);
      return {
        subscribed: true,
        totalSubscribers: store.webPushSubscriptions.size
      };
    },

    adminPublish(input: {
      titleFr: string;
      titleEn?: string;
      bodyFr: string;
      bodyEn?: string;
      audience: 'all' | 'buyers' | 'partners';
      ctaHref?: string | null;
      expiresAfterDays?: number;
      sendEmail?: boolean;
    }) {
      const actor = requireStaff(store, ctx.actor, 'moderation:act');
      const nowIso = new Date().toISOString();
      const ttlDays = Math.min(30, Math.max(1, Number(input.expiresAfterDays) || 7));
      const announcement = {
        id: crypto.randomUUID(),
        titleFr: input.titleFr.trim(),
        titleEn: (input.titleEn?.trim() || input.titleFr.trim()),
        bodyFr: input.bodyFr.trim(),
        bodyEn: (input.bodyEn?.trim() || input.bodyFr.trim()),
        audience: input.audience,
        ctaHref: input.ctaHref?.trim() || null,
        expiresAfterDays: ttlDays,
        sendEmail: Boolean(input.sendEmail),
        emailsSentCount: 0,
        publishedBy: actor.userId,
        createdAt: nowIso
      };
      if (!store.platformAnnouncements) store.platformAnnouncements = [];
      store.platformAnnouncements.unshift(announcement);

      // Identify partner user IDs from organizations or partnerSubscriptions
      const partnerEmails = new Set<string>();
      for (const sub of (store.partnerSubscriptions ?? new Map()).values()) {
        if (sub.email) partnerEmails.add(sub.email.toLowerCase());
      }

      const recipientEmails: Array<{ email: string; displayName: string; locale: string }> = [];
      let notifiedUsersCount = 0;

      for (const prof of store.profiles.values()) {
        if (store.deletedUserIds.has(prof.id)) continue;
        const isPartner = Boolean(
          prof.email && partnerEmails.has(prof.email.toLowerCase())
        );
        const matchesAudience =
          input.audience === 'all' ||
          (input.audience === 'partners' && isPartner) ||
          (input.audience === 'buyers' && !isPartner);
        if (!matchesAudience) continue;

        enqueueNotification(prof.id, 'platform_update', {
          announcementId: announcement.id,
          titleFr: announcement.titleFr,
          titleEn: announcement.titleEn,
          bodyFr: announcement.bodyFr,
          bodyEn: announcement.bodyEn,
          ctaHref: announcement.ctaHref
        });
        notifiedUsersCount += 1;

        if (input.sendEmail && prof.email) {
          recipientEmails.push({
            email: prof.email,
            displayName: prof.displayName || prof.email.split('@')[0] || 'AfroLink',
            locale: prof.preferredLocale || 'fr'
          });
        }
      }

      recordAuditEntry({
        actorId: actor.userId,
        actorRole: actor.staffRoles[0] ?? 'ops',
        action: 'platform_announcement.published',
        resourceType: 'platform_announcement',
        resourceId: announcement.id,
        after: {
          audience: announcement.audience,
          notifiedUsersCount,
          emailTargetsCount: recipientEmails.length
        }
      });

      return { announcement, notifiedUsersCount, recipientEmails };
    },

    adminRecordEmailDelivery(announcementId: string, sentCount: number) {
      const target = (store.platformAnnouncements ?? []).find((a) => a.id === announcementId);
      if (target) target.emailsSentCount = sentCount;
      return target ?? null;
    }
  };

  const auth = {
    requireStaffPermission(permission: string) {
      return requireStaff(store, ctx.actor, permission);
    }
  };

  return {
    auth,
    catalog,
    account,
    requests,
    partners,
    trust,
    content,
    notifications,
    audit,
    analytics,
    maintenance,
    idempotency,
    bookings,
    partnerSubscriptions,
    announcements
  };
}
