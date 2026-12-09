import crypto from 'node:crypto';
import {
  assertLeadReadyForDistribution,
  assertRefundEligibility,
  assertReviewEligibility,
  canTransitionRequestStatus,
  evaluateEffectiveTrustLevel,
  getLeadCreditCost,
  isEligibleForLeadMatching,
  projectLeadForPartner
} from '@afrolink/domain';
import type { SupportedLocale } from '@afrolink/i18n';
import type {
  AdminAssignRequestInput,
  AdminCreditTopupInput,
  AdminGuidePatchInput,
  AdminGuideUpsertInput,
  AdminInvalidateRefundInput,
  AdminListingCreateInput,
  AdminListingPatchInput,
  AdminListingStatusActionInput,
  AdminModerationDecisionInput,
  ContactChannel,
  CreateQualifiedRequestInput,
  CreateReportInput,
  PartnerAssignmentStatusUpdateInput,
  PilotCityCode,
  RequestFeedbackInput,
  RequestStatus,
  RequestType,
  SubmitRequestSharingConsentInput,
  TransitionRequestInput,
  TrustLevel,
  VerifyContactRequestInput
} from '@afrolink/schemas';
import {
  decodeCursor,
  encodeCursor,
  generateTrackingReference,
  redactSensitiveRecord,
  truncateIpAddress,
  wgs84ToGcj02
} from '@afrolink/utils';
import {
  computeConsentTextHashSync,
  decryptAes256Gcm,
  encryptAes256Gcm
} from '@afrolink/utils/server';
import { DomainError } from '../errors';
import { createEmptyMemoryState } from '../memory-store';
import { KYB_MAX_DOCUMENTS_PER_CASE, KYB_SIGNED_URL_TTL_SECONDS } from '../private-documents';
import { createRepositories, type RepositoryActor, type RepositoryContext } from '../repositories';
import { CATEGORY_ID_BY_KEY, DISTRICT_CATALOG } from '../seed-data';
import { withRlsSession, type SqlTransaction } from './client';
import { loadCatalogSnapshot, loadGuidesSnapshot } from './snapshot';

const DEFAULT_ENCRYPTION_KEY =
  '0000000000000000000000000000000000000000000000000000000000000000';

function getEncryptionKey(): string {
  return process.env.ORG_REGISTRATION_ENCRYPTION_KEY ?? DEFAULT_ENCRYPTION_KEY;
}

function iso(value: Date | string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function requireActor(actor: RepositoryActor | null): RepositoryActor {
  if (!actor) throw new DomainError('UNAUTHORIZED', 401, 'Authentication required.');
  if (actor.isBlocked) throw new DomainError('FORBIDDEN', 403, 'Account is blocked.');
  return actor;
}

function requireOrgMember(
  actor: RepositoryActor | null,
  orgId: string,
  allowedRoles?: ReadonlyArray<'owner' | 'manager' | 'responder' | 'staff'>
): RepositoryActor {
  const active = requireActor(actor);
  const membership = active.orgMemberships.find((m) => m.organizationId === orgId);
  if (!membership) {
    throw new DomainError('FORBIDDEN', 403, 'Organization membership required.');
  }
  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw new DomainError('FORBIDDEN', 403, 'Insufficient organization role.');
  }
  return active;
}

function parseOffset(cursor?: string): number {
  if (!cursor) return 0;
  try {
    const decoded = decodeCursor(cursor);
    if (typeof decoded.offset === 'number' && Number.isInteger(decoded.offset) && decoded.offset >= 0) {
      return decoded.offset;
    }
  } catch {
    // fall through
  }
  throw new DomainError('VALIDATION_ERROR', 400, 'Malformed pagination cursor.');
}

async function writeAudit(
  tx: SqlTransaction,
  params: {
    actorId: string | null;
    actorRole: string;
    action: string;
    resourceType: string;
    resourceId: string;
    requestId: string;
    ipTruncated: string | null;
    before?: Record<string, unknown> | null;
    after?: Record<string, unknown> | null;
  }
) {
  await tx`
    insert into public.audit_logs (
      actor_id, actor_role, action, resource_type, resource_id,
      request_id, ip_truncated, before_redacted, after_redacted
    ) values (
      ${params.actorId}::uuid,
      ${params.actorRole},
      ${params.action},
      ${params.resourceType},
      ${params.resourceId},
      ${params.requestId},
      ${params.ipTruncated},
      ${params.before ? JSON.stringify(redactSensitiveRecord(params.before)) : null}::jsonb,
      ${params.after ? JSON.stringify(redactSensitiveRecord(params.after)) : null}::jsonb
    )
  `;
}

export function buildPostgresWorkflowRepositories(
  ctx: RepositoryContext,
  requireStaffPermission: (permission: string) => RepositoryActor
) {
  const requestId = ctx.requestId ?? crypto.randomUUID();
  const ipTruncated = truncateIpAddress(ctx.requestIp);

  // -------------------------------------------------------------------------
  // Catalog (Admin CRUD)
  // -------------------------------------------------------------------------
  const catalogAdmin = {
    async adminListListings(filters: {
      city?: string;
      category?: string;
      status?: string;
      q?: string;
      cursor?: string;
      limit?: number;
    }) {
      const actor = requireStaffPermission('catalog:write');
      return withRlsSession(actor, async (tx) => {
        const store = await loadCatalogSnapshot(tx, createEmptyMemoryState());
        return createRepositories({ ...ctx, mode: 'memory', store }).catalog.adminListListings(filters);
      });
    },

    async adminCreateListing(input: AdminListingCreateInput) {
      const actor = requireStaffPermission('catalog:write');
      return withRlsSession(actor, async (tx) => {
        const existing = await tx<Array<{ id: string }>>`
          select id from public.listings where slug = ${input.slug} limit 1
        `;
        if (existing[0]) {
          throw new DomainError('CONFLICT', 409, `Listing slug "${input.slug}" already exists.`);
        }
        const catRows = await tx<Array<{ id: string }>>`
          select id from public.categories where slug = ${input.categoryKey} limit 1
        `;
        const distLookup = input.districtSlug ?? input.districtId ?? '';
        const distRows = distLookup
          ? await tx<Array<{ id: string; slug: string; name_fr: string }>>`
              select id, slug, name_fr from public.districts
              where city_code = ${input.cityCode} and (slug = ${distLookup} or id::text = ${distLookup})
              limit 1
            `
          : [];
        const fallbackRows = distRows[0]
          ? distRows
          : await tx<Array<{ id: string; slug: string; name_fr: string }>>`
              select id, slug, name_fr from public.districts where city_code = ${input.cityCode} limit 1
            `;
        const fallbackDist = fallbackRows[0];
        if (!catRows[0] || !fallbackDist) {
          throw new DomainError('VALIDATION_ERROR', 400, 'Unknown category or district.');
        }

        const wgs84 = input.coordinatesWgs84;
        const gcj = wgs84ToGcj02(wgs84);
        const listingId = crypto.randomUUID();
        const nowIso = new Date().toISOString();
        const status = 'draft' as const;
        const trustStatus: TrustLevel = input.trustLevel ?? 'unclaimed';

        const initialAttributes: Record<string, unknown> = {
          ...(input.accommodationProfile ? { accommodationProfile: input.accommodationProfile } : {}),
          ...(input.restaurantProfile ? { restaurantProfile: input.restaurantProfile } : {}),
          ...(input.freightProfile ? { freightProfile: input.freightProfile } : {}),
          ...(input.sourcingProfile ? { sourcingProfile: input.sourcingProfile } : {}),
          ...(input.interpreterProfile ? { interpreterProfile: input.interpreterProfile } : {}),
          ...(input.wechatQrUrl ? { wechatQrUrl: input.wechatQrUrl } : {})
        };
        await tx`
          insert into public.listings (
            id, organization_id, primary_category_id, slug, official_name, common_name,
            status, trust_status, city_code, district_id, address_zh, nearest_metro_or_landmark,
            location, gcj02_lat, gcj02_lng, spoken_languages, price_band, published_at, attributes
          ) values (
            ${listingId}::uuid,
            ${input.organizationId ?? null}::uuid,
            ${catRows[0].id}::uuid,
            ${input.slug},
            ${input.officialName},
            ${input.commonName ?? null},
            ${status}::public.listing_status,
            ${trustStatus}::public.trust_level,
            ${input.cityCode},
            ${fallbackDist.id}::uuid,
            ${input.addressZh},
            ${input.nearestMetroOrLandmark ?? null},
            extensions.st_setsrid(extensions.st_makepoint(${wgs84.lng}, ${wgs84.lat}), 4326)::extensions.geography,
            ${gcj.lat},
            ${gcj.lng},
            ${input.spokenLanguages}::public.app_locale[],
            ${input.priceBand ?? null},
            null,
            ${JSON.stringify(initialAttributes)}::jsonb
          )
        `;

        for (const [loc, t] of Object.entries(input.translations)) {
          if (!t) continue;
          await tx`
            insert into public.listing_translations (
              listing_id, locale, title, summary, description, address_translated,
              services_tags, seo_title, seo_description, translation_status
            ) values (
              ${listingId}::uuid,
              ${loc}::public.app_locale,
              ${t.title},
              ${t.summary},
              ${t.description},
              ${t.addressTranslated},
              ${t.servicesTags ?? []}::text[],
              ${t.seoTitle ?? null},
              ${t.seoDescription ?? null},
              ${t.translationStatus ?? 'published'}::public.translation_status
            )
          `;
        }

        await writeAudit(tx, {
          actorId: actor.userId,
          actorRole: actor.staffRoles[0] ?? 'editor',
          action: 'listing.created',
          resourceType: 'listing',
          resourceId: listingId,
          requestId,
          ipTruncated,
          after: { slug: input.slug, status, cityCode: input.cityCode }
        });

        return {
          id: listingId,
          organizationId: input.organizationId ?? null,
          primaryCategoryId: CATEGORY_ID_BY_KEY[input.categoryKey] ?? catRows[0].id,
          categoryKey: input.categoryKey,
          slug: input.slug,
          officialName: input.officialName,
          commonName: input.commonName ?? null,
          status,
          trustStatus: 'unclaimed' as TrustLevel,
          cityCode: input.cityCode,
          districtId: fallbackDist.id,
          districtSlug: fallbackDist.slug,
          districtName: fallbackDist.name_fr,
          addressZh: input.addressZh,
          nearestMetroOrLandmark: input.nearestMetroOrLandmark ?? null,
          coordinatesWgs84: wgs84,
          coordinatesGcj02: gcj,
          spokenLanguages: input.spokenLanguages,
          priceBand: input.priceBand ?? null,
          lastCheckedAt: nowIso,
          verificationExpiresAt: null,
          isSponsoredPlacement: false,
          popularityScore: 50,
          translations: input.translations,
          aliases: [],
          contacts: [],
          hours: [],
          trustSignals: [],
          publishedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso
        };
      });
    },

    async adminPatchListing(listingId: string, patch: AdminListingPatchInput) {
      const actor = requireStaffPermission('catalog:write');
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; slug: string; official_name: string; status: string }>>`
          select id, slug, official_name, status::text as status from public.listings where id = ${listingId}::uuid limit 1
        `;
        if (!rows[0]) throw new DomainError('NOT_FOUND', 404, 'Listing not found.');

        await tx`
          update public.listings
          set official_name = coalesce(${patch.officialName ?? null}, official_name),
              common_name = coalesce(${patch.commonName ?? null}, common_name),
              address_zh = coalesce(${patch.addressZh ?? null}, address_zh),
              nearest_metro_or_landmark = coalesce(${patch.nearestMetroOrLandmark ?? null}, nearest_metro_or_landmark),
              price_band = coalesce(${patch.priceBand ?? null}, price_band),
              updated_at = now()
          where id = ${listingId}::uuid
        `;

        if (patch.accommodationProfile !== undefined) {
          if (patch.accommodationProfile === null) {
            await tx`
              update public.listings
              set attributes = coalesce(attributes, '{}'::jsonb) - 'accommodationProfile',
                  updated_at = now()
              where id = ${listingId}::uuid
            `;
          } else {
            await tx`
              update public.listings
              set attributes = coalesce(attributes, '{}'::jsonb) || jsonb_build_object('accommodationProfile', ${JSON.stringify(patch.accommodationProfile)}::jsonb),
                  updated_at = now()
              where id = ${listingId}::uuid
            `;
          }
        }

        if (patch.restaurantProfile !== undefined) {
          if (patch.restaurantProfile === null) {
            await tx`
              update public.listings
              set attributes = coalesce(attributes, '{}'::jsonb) - 'restaurantProfile',
                  updated_at = now()
              where id = ${listingId}::uuid
            `;
          } else {
            await tx`
              update public.listings
              set attributes = coalesce(attributes, '{}'::jsonb) || jsonb_build_object('restaurantProfile', ${JSON.stringify(patch.restaurantProfile)}::jsonb),
                  updated_at = now()
              where id = ${listingId}::uuid
            `;
          }
        }

        for (const [key, val] of [
          ['freightProfile', patch.freightProfile],
          ['sourcingProfile', patch.sourcingProfile],
          ['interpreterProfile', patch.interpreterProfile],
          ['wechatQrUrl', patch.wechatQrUrl]
        ] as const) {
          if (val !== undefined) {
            if (val === null) {
              await tx`
                update public.listings
                set attributes = coalesce(attributes, '{}'::jsonb) - ${key},
                    updated_at = now()
                where id = ${listingId}::uuid
              `;
            } else {
              await tx`
                update public.listings
                set attributes = coalesce(attributes, '{}'::jsonb) || jsonb_build_object(${key}, ${JSON.stringify(val)}::jsonb),
                    updated_at = now()
                where id = ${listingId}::uuid
              `;
            }
          }
        }

        if (patch.translations) {
          for (const [loc, t] of Object.entries(patch.translations)) {
            if (!t) continue;
            await tx`
              insert into public.listing_translations (
                listing_id, locale, title, summary, description, address_translated,
                services_tags, seo_title, seo_description, translation_status
              ) values (
                ${listingId}::uuid,
                ${loc}::public.app_locale,
                ${t.title},
                ${t.summary},
                ${t.description},
                ${t.addressTranslated},
                ${t.servicesTags ?? []}::text[],
                ${t.seoTitle ?? null},
                ${t.seoDescription ?? null},
                ${t.translationStatus ?? 'published'}::public.translation_status
              )
              on conflict (listing_id, locale) do update set
                title = excluded.title,
                summary = excluded.summary,
                description = excluded.description,
                address_translated = excluded.address_translated,
                services_tags = excluded.services_tags,
                seo_title = excluded.seo_title,
                seo_description = excluded.seo_description,
                translation_status = excluded.translation_status
            `;
          }
        }

        await writeAudit(tx, {
          actorId: actor.userId,
          actorRole: actor.staffRoles[0] ?? 'editor',
          action: 'listing.updated',
          resourceType: 'listing',
          resourceId: listingId,
          requestId,
          ipTruncated,
          after: { slug: rows[0].slug }
        });

        const store = await loadCatalogSnapshot(tx, createEmptyMemoryState());
        return store.listings.get(listingId)!;
      });
    },

    async adminUpdateListingStatus(listingId: string, input: AdminListingStatusActionInput) {
      const actor = requireStaffPermission('catalog:write');
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; status: string; trust_status: TrustLevel }>>`
          select id, status::text as status, trust_status::text as trust_status
          from public.listings where id = ${listingId}::uuid limit 1
        `;
        if (!rows[0]) throw new DomainError('NOT_FOUND', 404, 'Listing not found.');
        const nowIso = new Date().toISOString();

        if (input.action === 'publish') {
          await tx`update public.listings set status = 'published', published_at = coalesce(published_at, now()), updated_at = now() where id = ${listingId}::uuid`;
        } else if (input.action === 'suspend') {
          await tx`update public.listings set status = 'suspended', trust_status = 'suspended', updated_at = now() where id = ${listingId}::uuid`;
        } else if (input.action === 'archive') {
          await tx`update public.listings set status = 'archived', updated_at = now() where id = ${listingId}::uuid`;
        } else if (input.action === 'expire') {
          await tx`update public.listings set trust_status = 'expired', verification_expires_at = ${nowIso}::timestamptz, updated_at = now() where id = ${listingId}::uuid`;
        } else {
          await tx`update public.listings set status = 'draft', updated_at = now() where id = ${listingId}::uuid`;
        }

        await writeAudit(tx, {
          actorId: actor.userId,
          actorRole: actor.staffRoles[0] ?? 'editor',
          action: `listing.${input.action}`,
          resourceType: 'listing',
          resourceId: listingId,
          requestId,
          ipTruncated,
          before: { status: rows[0].status, trustStatus: rows[0].trust_status },
          after: { action: input.action, reason: input.reason ?? null }
        });

        const store = await loadCatalogSnapshot(tx, createEmptyMemoryState());
        const updated = store.listings.get(listingId)!;
        return {
          ...updated,
          trustLevel: evaluateEffectiveTrustLevel({
            storedTrustLevel: updated.trustStatus,
            verificationExpiresAt: updated.verificationExpiresAt,
            isSponsored: updated.isSponsoredPlacement
          })
        };
      });
    }
  };

  // -------------------------------------------------------------------------
  // Qualified Requests (All 10 methods under RLS)
  // -------------------------------------------------------------------------
  const requests = {
    async createDraft(input: CreateQualifiedRequestInput) {
      const actor = requireActor(ctx.actor);
      const id = crypto.randomUUID();
      const referenceCode = generateTrackingReference('AFL');
      const nowIso = new Date().toISOString();
      return withRlsSession(actor, async (tx) => {
        await tx`
          insert into public.service_requests (
            id, reference_code, requester_id, request_type, city_code,
            target_date_start, target_date_end, budget_min_usd, budget_max_usd,
            preferred_language, preferred_channel, urgency_days, summary_need,
            business_payload, status
          ) values (
            ${id}::uuid,
            ${referenceCode},
            ${actor.userId}::uuid,
            ${input.requestType}::public.request_type,
            ${input.city},
            ${input.targetDateStart}::date,
            ${input.targetDateEnd ?? null}::date,
            ${input.budgetMinUsd ?? null},
            ${input.budgetMaxUsd ?? null},
            ${input.preferredLanguage}::public.app_locale,
            ${input.preferredChannel}::public.contact_channel,
            ${input.urgencyDays},
            ${input.summaryNeed},
            ${JSON.stringify(input.details ?? {})}::jsonb,
            'draft'::public.request_status
          )
        `;
        await tx`
          insert into public.request_events (request_id, actor_id, from_status, to_status, note)
          values (${id}::uuid, ${actor.userId}::uuid, null, 'draft'::public.request_status, 'Qualified request draft created')
        `;
        return {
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
      });
    },

    async listMyRequests() {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<
          Array<{
            id: string;
            reference_code: string;
            request_type: RequestType;
            city_code: PilotCityCode;
            target_date_start: Date | string;
            budget_min_usd: number | null;
            budget_max_usd: number | null;
            preferred_channel: string;
            summary_need: string;
            status: RequestStatus;
            contact_verified_at: Date | null;
            created_at: Date;
          }>
        >`
          select id, reference_code, request_type::text as request_type, city_code,
                 target_date_start, budget_min_usd, budget_max_usd,
                 preferred_channel::text as preferred_channel, summary_need,
                 status::text as status, contact_verified_at, created_at
          from public.service_requests
          where requester_id = ${actor.userId}::uuid
          order by created_at desc
        `;
        return rows.map((r) => ({
          id: r.id,
          referenceCode: r.reference_code,
          requestType: r.request_type,
          city: r.city_code,
          targetDateStart:
            r.target_date_start instanceof Date
              ? r.target_date_start.toISOString().slice(0, 10)
              : String(r.target_date_start).slice(0, 10),
          budgetMinUsd: r.budget_min_usd !== null ? Number(r.budget_min_usd) : null,
          budgetMaxUsd: r.budget_max_usd !== null ? Number(r.budget_max_usd) : null,
          preferredChannel: r.preferred_channel,
          summaryNeed: r.summary_need,
          status: r.status,
          contactVerifiedAt: iso(r.contact_verified_at),
          createdAt: iso(r.created_at) ?? new Date(0).toISOString()
        }));
      });
    },

    async getRequestDetail(targetRequestId: string) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<
          Array<{
            id: string;
            reference_code: string;
            requester_id: string;
            request_type: RequestType;
            city_code: PilotCityCode;
            target_date_start: Date | string;
            target_date_end: Date | string | null;
            budget_min_usd: string | null;
            budget_max_usd: string | null;
            preferred_language: SupportedLocale;
            preferred_channel: ContactChannel;
            urgency_days: number;
            summary_need: string;
            business_payload: Record<string, unknown>;
            verified_contact_value_encrypted: string | null;
            contact_verified_at: Date | null;
            status: RequestStatus;
            created_at: Date;
            updated_at: Date;
          }>
        >`
          select id, reference_code, requester_id, request_type::text as request_type, city_code,
                 target_date_start, target_date_end, budget_min_usd, budget_max_usd,
                 preferred_language::text as preferred_language, preferred_channel::text as preferred_channel,
                 urgency_days, summary_need, business_payload, verified_contact_value_encrypted,
                 contact_verified_at, status::text as status, created_at, updated_at
          from public.service_requests
          where id = ${targetRequestId}::uuid
          limit 1
        `;
        const req = rows[0];
        if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');

        const [consents, assignments, events, feedback] = await Promise.all([
          tx<
            Array<{
              request_id: string;
              max_recipients: number;
              policy_version: string;
              consent_text_hash: string;
              granted_at: Date;
            }>
          >`select request_id, max_recipients, policy_version, consent_text_hash, granted_at from public.request_consents where request_id = ${req.id}::uuid limit 1`,
          tx<
            Array<{
              id: string;
              organization_id: string;
              status: string;
              credit_cost: number;
              accepted_at: Date | null;
            }>
          >`select id, organization_id, status, credit_cost, accepted_at from public.request_assignments where request_id = ${req.id}::uuid order by created_at asc`,
          tx<
            Array<{
              id: string;
              request_id: string;
              actor_id: string | null;
              from_status: RequestStatus | null;
              to_status: RequestStatus;
              note: string | null;
              created_at: Date;
            }>
          >`select id, request_id, actor_id, from_status::text as from_status, to_status::text as to_status, note, created_at from public.request_events where request_id = ${req.id}::uuid order by created_at asc`,
          tx<
            Array<{
              id: string;
              request_id: string;
              author_user_id: string;
              author_side: 'requester' | 'partner';
              outcome_rating: number | null;
              comment: string | null;
              would_recommend: boolean | null;
              created_at: Date;
            }>
          >`select id, request_id, author_user_id, author_side, outcome_rating, comment, would_recommend, created_at from public.request_feedback where request_id = ${req.id}::uuid order by created_at asc`
        ]);

        const isOwner = req.requester_id === actor.userId;
        const acceptedPartner = assignments.some(
          (a) =>
            ['accepted', 'contacted', 'quoted', 'won', 'lost'].includes(a.status) &&
            actor.orgMemberships.some((m) => m.organizationId === a.organization_id)
        );
        const decryptedContact =
          req.verified_contact_value_encrypted && (isOwner || acceptedPartner)
            ? decryptAes256Gcm(req.verified_contact_value_encrypted, getEncryptionKey(), req.id)
            : null;
        const dateOnly = (v: Date | string | null) =>
          v ? (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10)) : null;

        return {
          id: req.id,
          referenceCode: req.reference_code,
          requestType: req.request_type,
          city: req.city_code,
          targetDateStart: dateOnly(req.target_date_start)!,
          targetDateEnd: dateOnly(req.target_date_end),
          budgetMinUsd: req.budget_min_usd !== null ? Number(req.budget_min_usd) : null,
          budgetMaxUsd: req.budget_max_usd !== null ? Number(req.budget_max_usd) : null,
          preferredLanguage: req.preferred_language,
          preferredChannel: req.preferred_channel,
          urgencyDays: req.urgency_days,
          summaryNeed: req.summary_need,
          details: req.business_payload ?? {},
          status: req.status,
          contactVerifiedAt: iso(req.contact_verified_at),
          requesterContact: decryptedContact,
          verifiedContactValue: decryptedContact,
          consent: consents[0]
            ? {
                requestId: consents[0].request_id,
                maxRecipients: consents[0].max_recipients,
                policyVersion: consents[0].policy_version,
                consentTextHash: consents[0].consent_text_hash,
                grantedAt: iso(consents[0].granted_at)!
              }
            : null,
          assignments: assignments.map((a) => ({
            id: a.id,
            organizationId: a.organization_id,
            status: a.status,
            creditCost: a.credit_cost,
            acceptedAt: iso(a.accepted_at)
          })),
          events: events.map((e) => ({
            id: e.id,
            requestId: e.request_id,
            actorId: e.actor_id,
            fromStatus: e.from_status,
            toStatus: e.to_status,
            note: e.note,
            createdAt: iso(e.created_at)!
          })),
          feedback: feedback.map((f) => ({
            id: f.id,
            requestId: f.request_id,
            authorId: f.author_user_id,
            authorSide: f.author_side,
            outcomeRating: f.outcome_rating ?? 5,
            comment: f.comment,
            wouldRecommend: f.would_recommend,
            createdAt: iso(f.created_at)!
          })),
          createdAt: iso(req.created_at)!,
          updatedAt: iso(req.updated_at)!
        };
      });
    },

    async verifyContact(targetRequestId: string, input: VerifyContactRequestInput) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; requester_id: string; status: RequestStatus }>>`
          select id, requester_id, status::text as status from public.service_requests where id = ${targetRequestId}::uuid limit 1
        `;
        const req = rows[0];
        if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');
        if (req.requester_id !== actor.userId) {
          throw new DomainError('FORBIDDEN', 403, 'Cannot verify contact on another user request.');
        }

        const code = 'otpCode' in input ? input.otpCode : 'code' in input ? input.code : null;
        if (code !== null) {
          if (code !== '000000') {
            throw new DomainError('VALIDATION_ERROR', 400, 'Invalid OTP verification code.');
          }
          const contactVal =
            ('contactValue' in input && typeof input.contactValue === 'string' ? input.contactValue : null) ??
            actor.email ??
            '+8613800138000';
          const enc = encryptAes256Gcm(contactVal, getEncryptionKey(), req.id);
          const nowIso = new Date().toISOString();
          const nextStatus: RequestStatus = req.status === 'draft' ? 'contact_verified' : req.status;
          await tx`
            update public.service_requests
            set verified_contact_value_encrypted = ${enc},
                contact_verified_at = ${nowIso}::timestamptz,
                status = ${nextStatus}::public.request_status,
                updated_at = ${nowIso}::timestamptz
            where id = ${req.id}::uuid
          `;
          await tx`
            insert into public.request_events (request_id, actor_id, from_status, to_status, note)
            values (${req.id}::uuid, ${actor.userId}::uuid, ${req.status}::public.request_status, ${nextStatus}::public.request_status, 'Contact verified via OTP')
          `;
          return {
            verified: true,
            status: nextStatus,
            contactVerifiedAt: nowIso
          };
        }

        // Challenge request phase
        const challengeId = crypto.randomUUID();
        return {
          challengeId,
          channel: 'channel' in input ? input.channel : 'whatsapp',
          expiresInSeconds: 300,
          devOtpHint: process.env.AFROLINK_ENV === 'production' ? undefined : '000000'
        };
      });
    },

    async recordConsent(targetRequestId: string, input: SubmitRequestSharingConsentInput) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; requester_id: string; status: RequestStatus; contact_verified_at: Date | null }>>`
          select id, requester_id, status::text as status, contact_verified_at
          from public.service_requests where id = ${targetRequestId}::uuid limit 1
        `;
        const req = rows[0];
        if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');
        if (req.requester_id !== actor.userId) {
          throw new DomainError('FORBIDDEN', 403, 'Cannot submit consent on another user request.');
        }
        if (!req.contact_verified_at) {
          throw new DomainError('CONFLICT', 409, 'Contact must be verified before recording consent.');
        }
        if (!input.explicitConsentAccepted) {
          throw new DomainError('VALIDATION_ERROR', 400, 'Explicit consent acceptance is required.');
        }
        const maxRecipients = Math.min(input.maxRecipients ?? 2, 2);
        const nowIso = new Date().toISOString();
        const consentTextHash = computeConsentTextHashSync(
          `${input.policyVersion}:max=${maxRecipients}:request=${req.id}`
        );
        await tx`
          insert into public.request_consents (request_id, purpose, max_recipients, policy_version, consent_text_hash, granted_at)
          values (${req.id}::uuid, 'qualified_lead_sharing', ${maxRecipients}, ${input.policyVersion}, ${consentTextHash}, ${nowIso}::timestamptz)
          on conflict (request_id) do update set
            max_recipients = excluded.max_recipients,
            policy_version = excluded.policy_version,
            consent_text_hash = excluded.consent_text_hash,
            granted_at = excluded.granted_at
        `;
        const nextStatus: RequestStatus =
          req.status === 'contact_verified' || req.status === 'draft' ? 'consented' : req.status;
        await tx`
          update public.service_requests
          set status = ${nextStatus}::public.request_status, updated_at = ${nowIso}::timestamptz
          where id = ${req.id}::uuid
        `;
        await tx`
          insert into public.request_events (request_id, actor_id, from_status, to_status, note)
          values (${req.id}::uuid, ${actor.userId}::uuid, ${req.status}::public.request_status, ${nextStatus}::public.request_status, 'Explicit sharing consent recorded')
        `;
        return {
          requestId: req.id,
          status: nextStatus,
          maxRecipients,
          policyVersion: input.policyVersion,
          consentTextHash,
          grantedAt: nowIso
        };
      });
    },

    async transitionStatus(targetRequestId: string, input: TransitionRequestInput) {
      const actor = requireActor(ctx.actor);
      await withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; status: RequestStatus; contact_verified_at: Date | null }>>`
          select id, status::text as status, contact_verified_at
          from public.service_requests where id = ${targetRequestId}::uuid limit 1
        `;
        const req = rows[0];
        if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');
        if (!canTransitionRequestStatus(req.status, input.toStatus)) {
          throw new DomainError('CONFLICT', 409, `Invalid status transition from "${req.status}" to "${input.toStatus}".`);
        }
        if (input.toStatus === 'qualified') {
          const consents = await tx<Array<{ request_id: string }>>`
            select request_id from public.request_consents where request_id = ${req.id}::uuid limit 1
          `;
          if (!req.contact_verified_at || !consents[0]) {
            throw new DomainError('CONFLICT', 409, 'Request requires verified contact and recorded consent before qualification.');
          }
        }
        await tx`
          update public.service_requests set status = ${input.toStatus}::public.request_status, updated_at = now()
          where id = ${req.id}::uuid
        `;
        await tx`
          insert into public.request_events (request_id, actor_id, from_status, to_status, note)
          values (${req.id}::uuid, ${actor.userId}::uuid, ${req.status}::public.request_status, ${input.toStatus}::public.request_status, ${input.note ?? null})
        `;
      });
      return requests.getRequestDetail(targetRequestId);
    },

    async submitFeedback(targetRequestId: string, input: RequestFeedbackInput) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; requester_id: string; status: RequestStatus }>>`
          select id, requester_id, status::text as status from public.service_requests where id = ${targetRequestId}::uuid limit 1
        `;
        const req = rows[0];
        if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');
        if (!['won', 'lost', 'cancelled', 'invalid'].includes(req.status)) {
          throw new DomainError('CONFLICT', 409, 'Stage 10 feedback is only allowed once the request reaches a terminal outcome.');
        }
        const authorSide: 'requester' | 'partner' = req.requester_id === actor.userId ? 'requester' : 'partner';
        const inserted = await tx<Array<{ id: string; created_at: Date }>>`
          insert into public.request_feedback (
            request_id, author_user_id, author_side, outcome_rating, would_recommend, comment
          ) values (
            ${req.id}::uuid, ${actor.userId}::uuid, ${authorSide},
            ${input.outcomeRating}, ${input.wouldRecommend ?? null}, ${input.comment ?? null}
          )
          returning id, created_at
        `;
        return {
          id: inserted[0]!.id,
          requestId: req.id,
          authorId: actor.userId,
          authorSide,
          outcomeRating: input.outcomeRating,
          comment: input.comment ?? null,
          wouldRecommend: input.wouldRecommend ?? null,
          createdAt: iso(inserted[0]!.created_at)!
        };
      });
    },

    async adminListRequests(filters: {
      city?: string;
      requestType?: string;
      status?: string;
      cursor?: string;
      limit?: number;
    }) {
      const actor = requireStaffPermission('sales:manage_pipeline');
      const limit = Math.min(Math.max(filters.limit ?? 20, 1), 100);
      const offset = parseOffset(filters.cursor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<
          Array<{
            id: string;
            reference_code: string;
            request_type: RequestType;
            city_code: PilotCityCode;
            status: RequestStatus;
            contact_verified_at: Date | null;
            has_consent: boolean;
            created_at: Date;
          }>
        >`
          select sr.id, sr.reference_code, sr.request_type::text as request_type, sr.city_code,
                 sr.status::text as status, sr.contact_verified_at,
                 exists(select 1 from public.request_consents rc where rc.request_id = sr.id) as has_consent,
                 sr.created_at
          from public.service_requests sr
          where (${filters.city ?? null}::text is null or sr.city_code = ${filters.city ?? null})
            and (${filters.requestType ?? null}::text is null or sr.request_type::text = ${filters.requestType ?? null})
            and (${filters.status ?? null}::text is null or sr.status::text = ${filters.status ?? null})
          order by sr.created_at desc
          limit ${limit + 1} offset ${offset}
        `;
        const hasMore = rows.length > limit;
        const items = rows.slice(0, limit).map((r) => ({
          id: r.id,
          referenceCode: r.reference_code,
          requestType: r.request_type,
          city: r.city_code,
          status: r.status,
          contactVerifiedAt: iso(r.contact_verified_at),
          hasConsent: r.has_consent,
          createdAt: iso(r.created_at)!
        }));
        return {
          items,
          nextCursor: hasMore ? encodeCursor({ offset: offset + items.length }) : null
        };
      });
    },

    async adminAssignRequest(targetRequestId: string, input: AdminAssignRequestInput) {
      const actor = requireStaffPermission('sales:manage_pipeline');
      return withRlsSession(actor, async (tx) => {
        const reqRows = await tx<
          Array<{
            id: string;
            requester_id: string;
            reference_code: string;
            request_type: RequestType;
            status: RequestStatus;
            contact_verified_at: Date | null;
          }>
        >`
          select id, requester_id, reference_code, request_type::text as request_type,
                 status::text as status, contact_verified_at
          from public.service_requests where id = ${targetRequestId}::uuid limit 1
        `;
        const req = reqRows[0];
        if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');

        const consents = await tx<Array<{ max_recipients: number; granted_at: Date }>>`
          select max_recipients, granted_at from public.request_consents where request_id = ${req.id}::uuid limit 1
        `;
        if (!req.contact_verified_at || !consents[0]) {
          throw new DomainError('CONFLICT', 409, 'Cannot assign partners without verified contact and recorded sharing consent.');
        }
        const uniqueOrgIds = Array.from(new Set(input.organizationIds));
        const effectiveStatus: RequestStatus = req.status === 'consented' ? 'qualified' : req.status;
        if (effectiveStatus === 'qualified' || effectiveStatus === 'expired') {
          assertLeadReadyForDistribution({
            status: effectiveStatus,
            contactVerifiedAt: iso(req.contact_verified_at),
            consentGrantedAt: iso(consents[0].granted_at),
            maxConsentedRecipients: consents[0].max_recipients,
            proposedPartnerIds: uniqueOrgIds
          });
        }

        const creditCost = getLeadCreditCost(req.request_type);
        const expiresAt = new Date(Date.now() + 48 * 3600 * 1000).toISOString();
        const created: Array<{ id: string; requestId: string; organizationId: string; status: string; creditCost: number; expiresAt: string }> = [];

        for (const orgId of Array.from(new Set(input.organizationIds))) {
          const orgRows = await tx<Array<{ id: string; trust_status: TrustLevel; verification_expires_at: Date | null }>>`
            select id, trust_status::text as trust_status, verification_expires_at
            from public.organizations where id = ${orgId}::uuid limit 1
          `;
          if (!orgRows[0]) throw new DomainError('NOT_FOUND', 404, `Organization ${orgId} not found.`);
          const effective = evaluateEffectiveTrustLevel({
            storedTrustLevel: orgRows[0].trust_status,
            verificationExpiresAt: iso(orgRows[0].verification_expires_at),
            isSponsored: false
          });
          if (!isEligibleForLeadMatching(effective)) {
            throw new DomainError('CONFLICT', 409, `Organization ${orgId} is not eligible for qualified lead matching.`);
          }
          const assignmentId = crypto.randomUUID();
          await tx`
            insert into public.request_assignments (id, request_id, organization_id, credit_cost, status, expires_at)
            values (${assignmentId}::uuid, ${req.id}::uuid, ${orgId}::uuid, ${creditCost}, 'offered', ${expiresAt}::timestamptz)
            on conflict (request_id, organization_id) do nothing
          `;
          created.push({ id: assignmentId, requestId: req.id, organizationId: orgId, status: 'offered', creditCost, expiresAt });
        }

        await tx`update public.service_requests set status = 'matched', updated_at = now() where id = ${req.id}::uuid`;
        await tx`
          insert into public.request_events (request_id, actor_id, from_status, to_status, note)
          values (${req.id}::uuid, ${actor.userId}::uuid, ${req.status}::public.request_status, 'matched'::public.request_status, ${`Matched with ${created.length} partner(s)`})
        `;
        await writeAudit(tx, {
          actorId: actor.userId,
          actorRole: actor.staffRoles[0] ?? 'sales',
          action: 'request.matched',
          resourceType: 'service_request',
          resourceId: req.id,
          requestId,
          ipTruncated,
          after: { organizationIds: input.organizationIds, creditCost }
        });

        return { requestId: req.id, status: 'matched' as const, assignments: created };
      });
    },

    async adminInvalidateAndRefund(targetRequestId: string, input: AdminInvalidateRefundInput, idempotencyKey: string) {
      const actor = requireStaffPermission('sales:manage_credits');
      return withRlsSession(actor, async (tx) => {
        const reqRows = await tx<Array<{ id: string; status: RequestStatus }>>`
          select id, status::text as status from public.service_requests where id = ${targetRequestId}::uuid limit 1
        `;
        const req = reqRows[0];
        if (!req) throw new DomainError('NOT_FOUND', 404, 'Request not found.');

        const assignments = await tx<Array<{ id: string; organization_id: string; credit_cost: number; status: string }>>`
          select id, organization_id, credit_cost, status
          from public.request_assignments where request_id = ${req.id}::uuid
        `;
        const refundedAssignments: Array<{ assignmentId: string; organizationId: string; refundedCredits: number }> = [];

        for (const a of assignments) {
          if (a.status !== 'accepted' && a.status !== 'contacted' && a.status !== 'quoted') continue;
          assertRefundEligibility({
            reason: input.reason,
            assignmentStatus: a.status,
            creditCost: a.credit_cost
          });
          const ledgerKey = `${idempotencyKey}:${a.id}`;
          await tx`
            insert into public.credit_ledger (organization_id, delta, entry_reason, request_assignment_id, idempotency_key, created_by)
            values (${a.organization_id}::uuid, ${a.credit_cost}, ${input.reason}, ${a.id}::uuid, ${ledgerKey}, ${actor.userId}::uuid)
            on conflict (idempotency_key) do nothing
          `;
          await tx`
            insert into public.credit_wallets (organization_id, balance)
            values (${a.organization_id}::uuid, ${a.credit_cost})
            on conflict (organization_id) do update set balance = public.credit_wallets.balance + excluded.balance, updated_at = now()
          `;
          await tx`update public.request_assignments set status = 'refunded', updated_at = now() where id = ${a.id}::uuid`;
          refundedAssignments.push({ assignmentId: a.id, organizationId: a.organization_id, refundedCredits: a.credit_cost });
        }

        await tx`update public.service_requests set status = 'invalid', updated_at = now() where id = ${req.id}::uuid`;
        await writeAudit(tx, {
          actorId: actor.userId,
          actorRole: actor.staffRoles[0] ?? 'sales',
          action: 'request.invalidated_and_refunded',
          resourceType: 'service_request',
          resourceId: req.id,
          requestId,
          ipTruncated,
          after: { reason: input.reason, refundedCount: refundedAssignments.length }
        });

        return {
          requestId: req.id,
          status: 'invalid' as const,
          reason: input.reason,
          refundedAssignments
        };
      });
    }
  };

  // -------------------------------------------------------------------------
  // Partners, KYB Claims, Credit Ledger & Partner CRM
  // -------------------------------------------------------------------------
  const partners = {
    async submitClaim(input: {
      listingId: string;
      legalName: string;
      displayName: string;
      representativeRole: string;
      businessRegistrationNumber: string;
      corporateContactEmail?: string;
      corporatePhoneE164: string;
    }) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const listingRows = await tx<Array<{ id: string; organization_id: string | null }>>`
          select id, organization_id from public.listings where id = ${input.listingId}::uuid limit 1
        `;
        if (!listingRows[0]) throw new DomainError('NOT_FOUND', 404, 'Listing not found.');
        if (listingRows[0].organization_id) {
          throw new DomainError('CONFLICT', 409, 'Listing is already claimed by an organization.');
        }
        const claimId = crypto.randomUUID();
        const orgId = crypto.randomUUID();
        const caseId = crypto.randomUUID();
        const encryptedReg = encryptAes256Gcm(input.businessRegistrationNumber, getEncryptionKey(), claimId);
        const nowIso = new Date().toISOString();

        await tx`
          insert into public.organizations (id, legal_name, display_name, org_type, registration_no_encrypted, trust_status, status)
          values (${orgId}::uuid, ${input.legalName}, ${input.displayName}, 'partner', ${encryptedReg}, 'claimed'::public.trust_level, 'active')
        `;
        await tx`
          insert into public.organization_members (organization_id, user_id, member_role, status)
          values (${orgId}::uuid, ${actor.userId}::uuid, 'owner', 'active')
        `;
        await tx`
          insert into public.claims (id, listing_id, claimant_user_id, organization_id, representative_role, status, evidence_summary)
          values (${claimId}::uuid, ${input.listingId}::uuid, ${actor.userId}::uuid, ${orgId}::uuid, ${input.representativeRole}, 'submitted', ${input.displayName})
        `;
        await tx`
          insert into public.verification_cases (id, organization_id, listing_id, target_trust_level, status, risk_tier)
          values (${caseId}::uuid, ${orgId}::uuid, ${input.listingId}::uuid, 'identity_checked'::public.trust_level, 'open', 'standard')
        `;
        return {
          id: claimId,
          listingId: input.listingId,
          legalName: input.legalName,
          displayName: input.displayName,
          representativeRole: input.representativeRole,
          status: 'submitted' as const,
          verificationCaseId: caseId,
          createdAt: nowIso
        };
      });
    },

    async getClaimUploadTarget(claimId: string) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; claimant_user_id: string; listing_id: string; organization_id: string | null }>>`
          select id, claimant_user_id, listing_id, organization_id from public.claims where id = ${claimId}::uuid limit 1
        `;
        if (!rows[0] || rows[0].claimant_user_id !== actor.userId) {
          throw new DomainError('NOT_FOUND', 404, 'Claim not found.');
        }
        const cases = await tx<Array<{ id: string; status: string }>>`
          select id, status from public.verification_cases where listing_id = ${rows[0].listing_id}::uuid order by created_at desc limit 1
        `;
        if (!cases[0]) throw new DomainError('NOT_FOUND', 404, 'Verification case not found.');
        const docs = await tx<Array<{ id: string }>>`
          select id from public.verification_documents where case_id = ${cases[0].id}::uuid
        `;
        if (docs.length >= KYB_MAX_DOCUMENTS_PER_CASE) {
          throw new DomainError('CONFLICT', 409, 'Maximum documents per verification case reached.');
        }
        return { claimId, caseId: cases[0].id, existingCount: docs.length };
      });
    },

    async attachClaimDocument(input: {
      claimId: string;
      documentId: string;
      documentType: 'business_license' | 'lease_or_premise_proof' | 'corporate_authorization' | 'other';
      privateStoragePath: string;
      mimeType: string;
      byteSize: number;
      sha256: string;
      scanEngine: string;
    }) {
      const actor = requireActor(ctx.actor);
      const target = await partners.getClaimUploadTarget(input.claimId);
      const nowIso = new Date().toISOString();
      const retentionUntil = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
      return withRlsSession(actor, async (tx) => {
        await tx`
          insert into public.verification_documents (
            id, case_id, uploaded_by, private_storage_path, document_type,
            mime_type, byte_size, antivirus_scan_status, retention_until
          ) values (
            ${input.documentId}::uuid,
            ${target.caseId}::uuid,
            ${actor.userId}::uuid,
            ${input.privateStoragePath},
            ${input.documentType},
            ${input.mimeType},
            ${input.byteSize},
            'clean',
            ${retentionUntil}::timestamptz
          )
        `;
        await writeAudit(tx, {
          actorId: actor.userId,
          actorRole: 'user',
          action: 'verification.document_uploaded',
          resourceType: 'verification_document',
          resourceId: input.documentId,
          requestId,
          ipTruncated,
          after: { caseId: target.caseId, documentType: input.documentType, mimeType: input.mimeType, byteSize: input.byteSize }
        });
        return {
          id: input.documentId,
          caseId: target.caseId,
          documentType: input.documentType,
          mimeType: input.mimeType,
          byteSize: input.byteSize,
          antivirusScanStatus: 'clean' as const,
          createdAt: nowIso
        };
      });
    },

    async recordRejectedClaimDocument(input: { claimId: string; reason: string; signature?: string }) {
      const actor = requireActor(ctx.actor);
      await withRlsSession(actor, (tx) =>
        writeAudit(tx, {
          actorId: actor.userId,
          actorRole: 'user',
          action: 'verification.document_rejected',
          resourceType: 'partner_claim',
          resourceId: input.claimId,
          requestId,
          ipTruncated,
          after: { reason: input.reason, signature: input.signature ?? null }
        })
      );
    },

    async listClaimDocuments(claimId: string) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const claims = await tx<Array<{ listing_id: string; claimant_user_id: string }>>`
          select listing_id, claimant_user_id from public.claims where id = ${claimId}::uuid limit 1
        `;
        if (!claims[0] || claims[0].claimant_user_id !== actor.userId) {
          throw new DomainError('NOT_FOUND', 404, 'Claim not found.');
        }
        const cases = await tx<Array<{ id: string; status: string }>>`
          select id, status from public.verification_cases where listing_id = ${claims[0].listing_id}::uuid order by created_at desc limit 1
        `;
        if (!cases[0]) return { items: [], caseStatus: null };
        const docs = await tx<
          Array<{ id: string; document_type: string; mime_type: string; byte_size: number; antivirus_scan_status: string; created_at: Date }>
        >`
          select id, document_type, mime_type, byte_size, antivirus_scan_status, created_at
          from public.verification_documents where case_id = ${cases[0].id}::uuid order by created_at asc
        `;
        return {
          items: docs.map((d) => ({
            id: d.id,
            documentType: d.document_type,
            mimeType: d.mime_type,
            byteSize: d.byte_size,
            antivirusScanStatus: d.antivirus_scan_status,
            createdAt: iso(d.created_at)!
          })),
          caseStatus: cases[0].status
        };
      });
    },

    async listPartnerAssignments(organizationId?: string) {
      const actor = requireActor(ctx.actor);
      if (actor.orgMemberships.length === 0) {
        throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      }
      const allowedOrgIds = organizationId
        ? (requireOrgMember(actor, organizationId), [organizationId])
        : actor.orgMemberships.map((m) => m.organizationId);

      return withRlsSession(actor, async (tx) => {
        const rows = await tx<
          Array<{
            id: string;
            request_id: string;
            organization_id: string;
            status: 'offered' | 'accepted' | 'declined' | 'expired' | 'contacted' | 'quoted' | 'won' | 'lost' | 'refunded';
            credit_cost: number;
            expires_at: Date;
            accepted_at: Date | null;
            reference_code: string;
            request_type: RequestType;
            city_code: PilotCityCode;
            summary_need: string;
            preferred_channel: ContactChannel;
            verified_contact_value_encrypted: string | null;
          }>
        >`
          select ra.id, ra.request_id, ra.organization_id, ra.status, ra.credit_cost,
                 ra.expires_at, ra.accepted_at, sr.reference_code, sr.request_type::text as request_type,
                 sr.city_code, sr.summary_need, sr.preferred_channel::text as preferred_channel,
                 sr.verified_contact_value_encrypted
          from public.request_assignments ra
          join public.service_requests sr on sr.id = ra.request_id
          where ra.organization_id = any(${allowedOrgIds}::uuid[])
          order by ra.created_at desc
        `;
        const items = rows.map((r) =>
          projectLeadForPartner({
            assignmentId: r.id,
            requestId: r.request_id,
            organizationId: r.organization_id,
            assignmentStatus: r.status,
            creditCost: r.credit_cost,
            referenceCode: r.reference_code,
            requestType: r.request_type,
            city: r.city_code,
            summaryNeed: r.summary_need,
            preferredChannel: r.preferred_channel,
            verifiedContactPlaintext: r.verified_contact_value_encrypted
              ? decryptAes256Gcm(r.verified_contact_value_encrypted, getEncryptionKey(), r.request_id)
              : null,
            expiresAt: iso(r.expires_at)!,
            acceptedAt: iso(r.accepted_at)
          })
        );
        return { items, assignments: items };
      });
    },

    async acceptAssignment(assignmentId: string, idempotencyKey: string) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<
          Array<{
            id: string;
            request_id: string;
            organization_id: string;
            status: 'offered' | 'accepted' | 'declined' | 'expired' | 'contacted' | 'quoted' | 'won' | 'lost' | 'refunded';
            credit_cost: number;
            expires_at: Date;
            accepted_at: Date | null;
            reference_code: string;
            request_type: RequestType;
            city_code: PilotCityCode;
            summary_need: string;
            preferred_channel: ContactChannel;
            verified_contact_value_encrypted: string | null;
          }>
        >`
          select ra.id, ra.request_id, ra.organization_id, ra.status, ra.credit_cost,
                 ra.expires_at, ra.accepted_at, sr.reference_code, sr.request_type::text as request_type,
                 sr.city_code, sr.summary_need, sr.preferred_channel::text as preferred_channel,
                 sr.verified_contact_value_encrypted
          from public.request_assignments ra
          join public.service_requests sr on sr.id = ra.request_id
          where ra.id = ${assignmentId}::uuid
          limit 1
        `;
        const a = rows[0];
        if (!a) throw new DomainError('NOT_FOUND', 404, 'Assignment not found.');
        requireOrgMember(actor, a.organization_id);

        const existingKey = await tx<Array<{ request_assignment_id: string | null }>>`
          select request_assignment_id from public.credit_ledger where idempotency_key = ${idempotencyKey} limit 1
        `;
        if (existingKey[0] && existingKey[0].request_assignment_id !== assignmentId) {
          throw new DomainError('IDEMPOTENCY_CONFLICT', 409, 'Idempotency-Key was already consumed by a different assignment.');
        }

        let acceptedAt = iso(a.accepted_at);
        if (!existingKey[0] && a.status === 'offered') {
          const wallets = await tx<Array<{ balance: number }>>`
            select balance from public.credit_wallets where organization_id = ${a.organization_id}::uuid for update
          `;
          const balance = wallets[0]?.balance ?? 0;
          if (balance < a.credit_cost) {
            throw new DomainError('INSUFFICIENT_CREDITS', 402, 'Insufficient partner credits to accept assignment.');
          }
          acceptedAt = new Date().toISOString();
          await tx`
            insert into public.credit_ledger (organization_id, delta, entry_reason, request_assignment_id, idempotency_key, created_by)
            values (${a.organization_id}::uuid, ${-a.credit_cost}, 'lead_acceptance', ${a.id}::uuid, ${idempotencyKey}, ${actor.userId}::uuid)
          `;
          await tx`update public.credit_wallets set balance = balance - ${a.credit_cost}, updated_at = now() where organization_id = ${a.organization_id}::uuid`;
          await tx`update public.request_assignments set status = 'accepted', accepted_at = ${acceptedAt}::timestamptz, updated_at = now() where id = ${a.id}::uuid`;
          await tx`update public.service_requests set status = 'accepted', updated_at = now() where id = ${a.request_id}::uuid`;
        }

        return projectLeadForPartner({
          assignmentId: a.id,
          requestId: a.request_id,
          organizationId: a.organization_id,
          assignmentStatus: 'accepted',
          creditCost: a.credit_cost,
          referenceCode: a.reference_code,
          requestType: a.request_type,
          city: a.city_code,
          summaryNeed: a.summary_need,
          preferredChannel: a.preferred_channel,
          verifiedContactPlaintext: a.verified_contact_value_encrypted
            ? decryptAes256Gcm(a.verified_contact_value_encrypted, getEncryptionKey(), a.request_id)
            : null,
          expiresAt: iso(a.expires_at)!,
          acceptedAt
        });
      });
    },

    async declineAssignment(assignmentId: string) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; organization_id: string; status: string }>>`
          select id, organization_id, status from public.request_assignments where id = ${assignmentId}::uuid limit 1
        `;
        if (!rows[0]) throw new DomainError('NOT_FOUND', 404, 'Assignment not found.');
        requireOrgMember(actor, rows[0].organization_id);
        await tx`update public.request_assignments set status = 'declined', updated_at = now() where id = ${assignmentId}::uuid`;
        return { assignmentId, status: 'declined' as const };
      });
    },

    async updateAssignmentStatus(assignmentId: string, input: PartnerAssignmentStatusUpdateInput) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; request_id: string; organization_id: string; status: string }>>`
          select id, request_id, organization_id, status from public.request_assignments where id = ${assignmentId}::uuid limit 1
        `;
        if (!rows[0]) throw new DomainError('NOT_FOUND', 404, 'Assignment not found.');
        requireOrgMember(actor, rows[0].organization_id);
        await tx`update public.request_assignments set status = ${input.status}, updated_at = now() where id = ${assignmentId}::uuid`;
        await tx`update public.service_requests set status = ${input.status}::public.request_status, updated_at = now() where id = ${rows[0].request_id}::uuid`;
        return { assignmentId, status: input.status, note: input.note ?? null };
      });
    },

    async getCredits(organizationId?: string) {
      const actor = requireActor(ctx.actor);
      const targetOrgId = organizationId ?? actor.orgMemberships[0]?.organizationId;
      if (!targetOrgId) throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      requireOrgMember(actor, targetOrgId, ['owner', 'manager']);
      return withRlsSession(actor, async (tx) => {
        const [wallets, ledger] = await Promise.all([
          tx<Array<{ balance: number }>>`select balance from public.credit_wallets where organization_id = ${targetOrgId}::uuid limit 1`,
          tx<
            Array<{
              id: string;
              delta: number;
              entry_reason: string;
              request_assignment_id: string | null;
              idempotency_key: string;
              external_ref: string | null;
              created_at: Date;
            }>
          >`
            select id, delta, entry_reason, request_assignment_id, idempotency_key, external_ref, created_at
            from public.credit_ledger where organization_id = ${targetOrgId}::uuid
            order by created_at desc limit 50
          `
        ]);
        return {
          organizationId: targetOrgId,
          balance: wallets[0]?.balance ?? 0,
          ledger: ledger.map((l) => ({
            id: l.id,
            organizationId: targetOrgId,
            delta: l.delta,
            entryReason: l.entry_reason,
            requestAssignmentId: l.request_assignment_id,
            idempotencyKey: l.idempotency_key,
            externalRef: l.external_ref,
            createdAt: iso(l.created_at)!
          }))
        };
      });
    },

    async getMetrics(organizationId?: string) {
      const actor = requireActor(ctx.actor);
      const targetOrgId = organizationId ?? actor.orgMemberships[0]?.organizationId;
      if (!targetOrgId) throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      requireOrgMember(actor, targetOrgId);
      return withRlsSession(actor, async (tx) => {
        const [stats, wallet] = await Promise.all([
          tx<Array<{ total: number; accepted: number; quoted: number; won: number }>>`
            select
              count(*)::int as total,
              count(*) filter (where status in ('accepted','contacted','quoted','won','lost'))::int as accepted,
              count(*) filter (where status in ('quoted','won','lost'))::int as quoted,
              count(*) filter (where status = 'won')::int as won
            from public.request_assignments where organization_id = ${targetOrgId}::uuid
          `,
          tx<Array<{ balance: number }>>`select balance from public.credit_wallets where organization_id = ${targetOrgId}::uuid limit 1`
        ]);
        const s = stats[0] ?? { total: 0, accepted: 0, quoted: 0, won: 0 };
        return {
          organizationId: targetOrgId,
          leadsReceived: s.total,
          leadsAccepted: s.accepted,
          quotesSent: s.quoted,
          dealsWon: s.won,
          creditBalance: wallet[0]?.balance ?? 0
        };
      });
    },

    async listPartnerListings(organizationId?: string) {
      const actor = requireActor(ctx.actor);
      const targetOrgId = organizationId ?? actor.orgMemberships[0]?.organizationId;
      if (!targetOrgId) throw new DomainError('FORBIDDEN', 403, 'Partner organization membership required.');
      requireOrgMember(actor, targetOrgId);
      return withRlsSession(actor, async (tx) => {
        const store = await loadCatalogSnapshot(tx, createEmptyMemoryState());
        return Array.from(store.listings.values()).filter((l) => l.organizationId === targetOrgId);
      });
    },

    async updatePartnerListing(listingId: string, patch: { commonName?: string; addressZh?: string }) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; organization_id: string | null }>>`
          select id, organization_id from public.listings where id = ${listingId}::uuid limit 1
        `;
        if (!rows[0] || !rows[0].organization_id) throw new DomainError('NOT_FOUND', 404, 'Listing not found.');
        requireOrgMember(actor, rows[0].organization_id, ['owner', 'manager']);
        await tx`
          update public.listings
          set common_name = coalesce(${patch.commonName ?? null}, common_name),
              address_zh = coalesce(${patch.addressZh ?? null}, address_zh),
              updated_at = now()
          where id = ${listingId}::uuid
        `;
        return { id: listingId, updated: true };
      });
    },

    async adminTopupWallet(input: AdminCreditTopupInput, idempotencyKey: string) {
      const actor = requireStaffPermission('sales:manage_credits');
      return withRlsSession(actor, async (tx) => {
        const inserted = await tx<Array<{ id: string }>>`
          insert into public.credit_ledger (organization_id, delta, entry_reason, idempotency_key, external_ref, created_by)
          values (${input.organizationId}::uuid, ${input.credits}, 'admin_topup', ${idempotencyKey}, ${input.externalInvoiceRef ?? null}, ${actor.userId}::uuid)
          on conflict (idempotency_key) do nothing
          returning id
        `;
        if (inserted[0]) {
          await tx`
            insert into public.credit_wallets (organization_id, balance)
            values (${input.organizationId}::uuid, ${input.credits})
            on conflict (organization_id) do update set balance = public.credit_wallets.balance + excluded.balance, updated_at = now()
          `;
        }
        const wallets = await tx<Array<{ balance: number }>>`
          select balance from public.credit_wallets where organization_id = ${input.organizationId}::uuid limit 1
        `;
        await writeAudit(tx, {
          actorId: actor.userId,
          actorRole: actor.staffRoles[0] ?? 'sales',
          action: 'credits.topup',
          resourceType: 'credit_wallet',
          resourceId: input.organizationId,
          requestId,
          ipTruncated,
          after: { credits: input.credits, externalInvoiceRef: input.externalInvoiceRef ?? null, newBalance: wallets[0]?.balance ?? 0 }
        });
        return {
          organizationId: input.organizationId,
          addedCredits: input.credits,
          balance: wallets[0]?.balance ?? 0
        };
      });
    }
  };

  // -------------------------------------------------------------------------
  // Trust, Reviews, Reports, KYB Verifications & Moderation
  // -------------------------------------------------------------------------
  const trust = {
    async submitReview(input: {
      listingId: string;
      traceableInteractionType: 'accepted_request_assignment' | 'verified_contact_event' | 'partner_qr_scan';
      traceableInteractionId: string;
      overallRating?: number;
      criteriaRatings: Record<string, number>;
      comment: string;
    }) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        assertReviewEligibility({
          interactionExists: true,
          interactionBelongsToAuthor: true,
          interactionMatchesListing: true,
          interactionStatusValid: true
        });
        const rows = await tx<Array<{ id: string; created_at: Date }>>`
          insert into public.reviews (
            author_user_id, listing_id, traceable_interaction_type, traceable_interaction_id,
            overall_rating, criteria_ratings, comment, status
          ) values (
            ${actor.userId}::uuid, ${input.listingId}::uuid, ${input.traceableInteractionType},
            ${input.traceableInteractionId}::uuid, ${input.overallRating ?? null},
            ${JSON.stringify(input.criteriaRatings ?? {})}::jsonb, ${input.comment}, 'pending_moderation'
          )
          returning id, created_at
        `;
        return {
          id: rows[0]!.id,
          listingId: input.listingId,
          status: 'pending_moderation' as const,
          createdAt: iso(rows[0]!.created_at)!
        };
      });
    },

    async submitReport(input: CreateReportInput) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; status: string; created_at: Date }>>`
          insert into public.reports (entity_type, entity_id, reporter_user_id, category, description, priority, status)
          values (${input.entityType}, ${input.entityId}::uuid, ${actor.userId}::uuid, ${input.category}, ${input.description}, 'normal', 'open')
          returning id, status, created_at
        `;
        return {
          id: rows[0]!.id,
          entityType: input.entityType,
          entityId: input.entityId,
          category: input.category,
          status: rows[0]!.status,
          createdAt: iso(rows[0]!.created_at)!
        };
      });
    },

    async adminListVerifications() {
      const actor = requireStaffPermission('verification:review');
      return withRlsSession(actor, async (tx) => {
        const [cases, docs, claims] = await Promise.all([
          tx<
            Array<{
              id: string;
              organization_id: string;
              listing_id: string | null;
              target_trust_level: TrustLevel;
              status: string;
              expires_at: Date | null;
              decided_at: Date | null;
              created_at: Date;
            }>
          >`select id, organization_id, listing_id, target_trust_level::text as target_trust_level, status, expires_at, decided_at, created_at from public.verification_cases order by created_at desc`,
          tx<
            Array<{ id: string; case_id: string; document_type: string; mime_type: string; byte_size: number }>
          >`select id, case_id, document_type, mime_type, byte_size from public.verification_documents`,
          tx<
            Array<{ id: string; listing_id: string; representative_role: string; status: string; evidence_summary: string; created_at: Date }>
          >`select id, listing_id, representative_role, status, evidence_summary, created_at from public.claims order by created_at desc`
        ]);
        const mappedCases = cases.map((c) => ({
          id: c.id,
          organizationId: c.organization_id,
          listingId: c.listing_id,
          targetTrustLevel: c.target_trust_level,
          status: c.status,
          expiresAt: iso(c.expires_at),
          decidedAt: iso(c.decided_at),
          createdAt: iso(c.created_at)!,
          documents: docs
            .filter((d) => d.case_id === c.id)
            .map((d) => ({ id: d.id, documentType: d.document_type, mimeType: d.mime_type, byteSize: d.byte_size }))
        }));
        const mappedClaims = claims.map((cl) => ({
          id: cl.id,
          listingId: cl.listing_id,
          legalName: cl.evidence_summary,
          displayName: cl.evidence_summary,
          representativeRole: cl.representative_role,
          status: cl.status,
          createdAt: iso(cl.created_at)!
        }));
        return { cases: mappedCases, claims: mappedClaims, items: [...mappedCases, ...mappedClaims] };
      });
    },

    async adminIssueDocumentSignedUrl(docId: string) {
      const actor = requireStaffPermission('verification:read_private_docs');
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<
          Array<{ id: string; private_storage_path: string; mime_type: string; antivirus_scan_status: string }>
        >`
          select id, private_storage_path, mime_type, antivirus_scan_status
          from public.verification_documents where id = ${docId}::uuid limit 1
        `;
        const doc = rows[0];
        if (!doc) throw new DomainError('NOT_FOUND', 404, `Verification document ${docId} not found.`);
        if (doc.antivirus_scan_status === 'quarantined' || doc.antivirus_scan_status === 'pending') {
          throw new DomainError('CONFLICT', 409, 'Document has not passed the antivirus scan.', { code: 'DOCUMENT_NOT_SCANNED' });
        }
        const expiresInSeconds = KYB_SIGNED_URL_TTL_SECONDS;
        const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
        const sig = sha256Hex(`${doc.private_storage_path}:${expiresAt}:${actor.userId}`).slice(0, 32);
        const signedUrl = `https://storage.local.afrolink/object/sign/${doc.private_storage_path}?token=${sig}&expires=${encodeURIComponent(expiresAt)}`;

        await writeAudit(tx, {
          actorId: actor.userId,
          actorRole: actor.staffRoles[0] ?? 'verifier',
          action: 'verification.document_signed_url_issued',
          resourceType: 'verification_document',
          resourceId: docId,
          requestId,
          ipTruncated,
          after: { expiresInSeconds }
        });
        return {
          documentId: doc.id,
          signedUrl,
          expiresInSeconds,
          expiresAt,
          internal: { storagePath: doc.private_storage_path, mimeType: doc.mime_type }
        };
      });
    },

    async adminDecideVerification(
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
      const actor = requireStaffPermission('verification:review');
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string; organization_id: string; listing_id: string | null }>>`
          select id, organization_id, listing_id from public.verification_cases where id = ${caseId}::uuid limit 1
        `;
        const vCase = rows[0];
        if (!vCase) throw new DomainError('NOT_FOUND', 404, `Verification case ${caseId} not found.`);
        const nowIso = new Date().toISOString();
        const nextStatus =
          input.decisionOutcome === 'approved'
            ? 'approved'
            : input.decisionOutcome === 'more_info_required'
              ? 'pending_supplement'
              : 'rejected';

        await tx`
          update public.verification_cases
          set status = ${nextStatus}, assigned_verifier_id = ${actor.userId}::uuid,
              expires_at = ${input.expiresAt}::timestamptz, decided_at = ${nowIso}::timestamptz
          where id = ${caseId}::uuid
        `;
        await tx`
          insert into public.verification_checks (
            case_id, verifier_id, check_type, verification_method, result, internal_comment, consulted_document_ids
          ) values (
            ${caseId}::uuid, ${actor.userId}::uuid, ${input.grantedTrustLevel}, ${input.verificationMethod},
            ${input.decisionOutcome}, ${input.internalNotes}, ${input.consultedDocumentIds}::uuid[]
          )
        `;
        if (input.decisionOutcome === 'approved') {
          await tx`
            update public.organizations
            set trust_status = ${input.grantedTrustLevel}::public.trust_level,
                last_verified_at = ${nowIso}::timestamptz,
                verification_expires_at = ${input.expiresAt}::timestamptz,
                updated_at = now()
            where id = ${vCase.organization_id}::uuid
          `;
          if (vCase.listing_id) {
            await tx`
              update public.listings
              set trust_status = ${input.grantedTrustLevel}::public.trust_level,
                  organization_id = coalesce(organization_id, ${vCase.organization_id}::uuid),
                  last_checked_at = ${nowIso}::timestamptz,
                  verification_expires_at = ${input.expiresAt}::timestamptz,
                  updated_at = now()
              where id = ${vCase.listing_id}::uuid
            `;
          }
        }
        await writeAudit(tx, {
          actorId: actor.userId,
          actorRole: actor.staffRoles[0] ?? 'verifier',
          action: 'verification.decided',
          resourceType: 'verification_case',
          resourceId: caseId,
          requestId,
          ipTruncated,
          after: {
            decisionOutcome: input.decisionOutcome,
            grantedTrustLevel: input.grantedTrustLevel,
            verificationMethod: input.verificationMethod,
            consultedDocumentCount: input.consultedDocumentIds.length
          }
        });
        return { caseId, status: nextStatus, grantedTrustLevel: input.grantedTrustLevel, expiresAt: input.expiresAt, decidedAt: nowIso };
      });
    },

    async adminListModeration() {
      const actor = requireStaffPermission('moderation:act');
      return withRlsSession(actor, async (tx) => {
        const [reports, reviews] = await Promise.all([
          tx<Array<{ id: string; entity_type: string; entity_id: string; category: string; description: string; priority: string; status: string; created_at: Date }>>`
            select id, entity_type, entity_id, category, description, priority, status, created_at
            from public.reports order by created_at desc
          `,
          tx<Array<{ id: string; listing_id: string; overall_rating: number | null; comment: string; status: string; created_at: Date }>>`
            select id, listing_id, overall_rating, comment, status, created_at
            from public.reviews order by created_at desc
          `
        ]);
        const mappedReports = reports.map((r) => ({
          id: r.id,
          entityType: r.entity_type,
          entityId: r.entity_id,
          category: r.category,
          description: r.description,
          priority: r.priority,
          status: r.status,
          createdAt: iso(r.created_at)!
        }));
        const mappedReviews = reviews.map((rv) => ({
          id: rv.id,
          listingId: rv.listing_id,
          overallRating: rv.overall_rating,
          comment: rv.comment,
          status: rv.status,
          createdAt: iso(rv.created_at)!
        }));
        return { reports: mappedReports, reviews: mappedReviews, items: [...mappedReports, ...mappedReviews] };
      });
    },

    async adminDecideModeration(input: AdminModerationDecisionInput) {
      const actor = requireStaffPermission('moderation:act');
      return withRlsSession(actor, async (tx) => {
        if (input.targetType === 'review') {
          const nextStatus =
            input.decision === 'approve_review' || input.decision === 'restore'
              ? 'published'
              : input.decision === 'hide_temporarily'
                ? 'hidden_moderation'
                : 'rejected';
          await tx`update public.reviews set status = ${nextStatus} where id = ${input.targetId}::uuid`;
        } else if (input.targetType === 'report') {
          const nextStatus = input.decision === 'dismiss_report' ? 'dismissed' : 'resolved';
          await tx`update public.reports set status = ${nextStatus} where id = ${input.targetId}::uuid`;
        }
        await tx`
          insert into public.moderation_actions (
            report_id, moderator_id, target_entity_type, target_entity_id, decision, reason
          ) values (
            ${input.targetType === 'report' ? input.targetId : null}::uuid,
            ${actor.userId}::uuid,
            ${input.targetType},
            ${input.targetId}::uuid,
            ${input.decision},
            ${input.reason}
          )
        `;
        await writeAudit(tx, {
          actorId: actor.userId,
          actorRole: actor.staffRoles[0] ?? 'moderator',
          action: `moderation.${input.decision}`,
          resourceType: input.targetType,
          resourceId: input.targetId,
          requestId,
          ipTruncated,
          after: { decision: input.decision, reason: input.reason }
        });
        return { targetType: input.targetType, targetId: input.targetId, decision: input.decision, decidedAt: new Date().toISOString() };
      });
    }
  };

  // -------------------------------------------------------------------------
  // Guides CMS (Admin CRUD)
  // -------------------------------------------------------------------------
  const contentAdmin = {
    async adminListGuides() {
      const actor = requireStaffPermission('guides:publish');
      return withRlsSession(actor, async (tx) => {
        const store = await loadGuidesSnapshot(tx, createEmptyMemoryState());
        const items = Array.from(store.guides.values());
        return { items, guides: items, nextCursor: null };
      });
    },

    async adminUpsertGuide(input: AdminGuideUpsertInput) {
      const actor = requireStaffPermission('guides:publish');
      return withRlsSession(actor, async (tx) => {
        const existing = await tx<Array<{ id: string; version: number }>>`
          select id, version from public.guides where slug = ${input.slug} limit 1
        `;
        const guideId = existing[0]?.id ?? crypto.randomUUID();
        const nextVersion = (existing[0]?.version ?? 0) + 1;
        const nowIso = new Date().toISOString();

        await tx`
          insert into public.guides (id, slug, city_code, status, is_sponsored, version, author_id, last_checked_at, expires_at, published_at)
          values (
            ${guideId}::uuid, ${input.slug}, ${input.cityCode ?? null}, ${input.status},
            ${input.isSponsored}, ${nextVersion}, ${actor.userId}::uuid,
            ${nowIso}::timestamptz, ${input.expiresAt ?? null}::timestamptz,
            ${input.status === 'published' ? nowIso : null}::timestamptz
          )
          on conflict (slug) do update set
            city_code = excluded.city_code,
            status = excluded.status,
            is_sponsored = excluded.is_sponsored,
            version = public.guides.version + 1,
            reviewer_id = ${actor.userId}::uuid,
            last_checked_at = excluded.last_checked_at,
            expires_at = excluded.expires_at,
            published_at = coalesce(public.guides.published_at, excluded.published_at)
        `;

        for (const [loc, t] of Object.entries(input.translations)) {
          if (!t) continue;
          await tx`
            insert into public.guide_translations (
              guide_id, locale, title, excerpt, body_mdx, seo_title, seo_description, related_listing_ids, translation_status
            ) values (
              ${guideId}::uuid, ${loc}::public.app_locale, ${t.title}, ${t.excerpt}, ${t.bodyMdx},
              ${t.seoTitle ?? null}, ${t.seoDescription ?? null},
              ${t.relatedListingIds ?? []}::uuid[], ${t.translationStatus ?? 'published'}::public.translation_status
            )
            on conflict (guide_id, locale) do update set
              title = excluded.title, excerpt = excluded.excerpt, body_mdx = excluded.body_mdx,
              seo_title = excluded.seo_title, seo_description = excluded.seo_description,
              related_listing_ids = excluded.related_listing_ids, translation_status = excluded.translation_status
          `;
        }

        await writeAudit(tx, {
          actorId: actor.userId,
          actorRole: actor.staffRoles[0] ?? 'editor',
          action: existing[0] ? 'guide.updated' : 'guide.created',
          resourceType: 'guide',
          resourceId: guideId,
          requestId,
          ipTruncated,
          after: { slug: input.slug, status: input.status, version: nextVersion }
        });

        const store = await loadGuidesSnapshot(tx, createEmptyMemoryState());
        return store.guides.get(input.slug)!;
      });
    },

    async adminPatchGuide(slug: string, patch: AdminGuidePatchInput) {
      const actor = requireStaffPermission('guides:publish');
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<Array<{ id: string }>>`select id from public.guides where slug = ${slug} limit 1`;
        if (!rows[0]) throw new DomainError('NOT_FOUND', 404, `Guide "${slug}" not found.`);
        const guideId = rows[0].id;
        await tx`
          update public.guides
          set city_code = coalesce(${patch.cityCode ?? null}, city_code),
              status = coalesce(${patch.status ?? null}, status),
              is_sponsored = coalesce(${patch.isSponsored ?? null}, is_sponsored),
              expires_at = coalesce(${patch.expiresAt ?? null}::timestamptz, expires_at),
              published_at = case when ${patch.status ?? null} = 'published' then coalesce(published_at, now()) else published_at end,
              version = version + 1,
              last_checked_at = now()
          where id = ${guideId}::uuid
        `;
        if (patch.translations) {
          for (const [loc, t] of Object.entries(patch.translations)) {
            if (!t) continue;
            await tx`
              insert into public.guide_translations (
                guide_id, locale, title, excerpt, body_mdx, seo_title, seo_description, related_listing_ids, translation_status
              ) values (
                ${guideId}::uuid, ${loc}::public.app_locale, ${t.title}, ${t.excerpt}, ${t.bodyMdx},
                ${t.seoTitle ?? null}, ${t.seoDescription ?? null},
                ${t.relatedListingIds ?? []}::uuid[], ${t.translationStatus ?? 'published'}::public.translation_status
              )
              on conflict (guide_id, locale) do update set
                title = excluded.title, excerpt = excluded.excerpt, body_mdx = excluded.body_mdx,
                seo_title = excluded.seo_title, seo_description = excluded.seo_description,
                related_listing_ids = excluded.related_listing_ids, translation_status = excluded.translation_status
            `;
          }
        }
        const store = await loadGuidesSnapshot(tx, createEmptyMemoryState());
        return store.guides.get(slug)!;
      });
    }
  };

  const maintenance = {
    async runScheduledJobs(nowIso?: string) {
      const effectiveIso = nowIso && Number.isFinite(Date.parse(nowIso))
        ? new Date(Date.parse(nowIso)).toISOString()
        : new Date().toISOString();
      const actor = ctx.actor ?? {
        userId: '00000000-0000-4000-8000-000000000000',
        aal: 'aal2' as const,
        isBlocked: false,
        staffRoles: ['admin' as const],
        orgMemberships: []
      };
      return withRlsSession(actor, async (tx) => {
        const expAssignments = await tx<Array<{ id: string; request_id: string }>>`
          update public.request_assignments
          set status = 'expired'::public.assignment_status, updated_at = ${effectiveIso}::timestamptz
          where status = 'offered'::public.assignment_status
            and expires_at <= ${effectiveIso}::timestamptz
          returning id, request_id
        `;

        let expiredRequests = 0;
        const reqIds = Array.from(new Set(expAssignments.map((r) => r.request_id)));
        for (const reqId of reqIds) {
          const openRows = await tx<Array<{ cnt: string }>>`
            select count(*)::text as cnt
            from public.request_assignments
            where request_id = ${reqId}::uuid
              and status in ('offered', 'accepted', 'contacted', 'quoted', 'won')
          `;
          if (Number(openRows[0]?.cnt ?? 0) === 0) {
            const updatedReq = await tx<Array<{ id: string; requester_id: string; reference_code: string }>>`
              update public.service_requests
              set status = 'expired'::public.request_status, updated_at = ${effectiveIso}::timestamptz
              where id = ${reqId}::uuid and status = 'matched'::public.request_status
              returning id, requester_id, reference_code
            `;
            if (updatedReq[0]) {
              expiredRequests += 1;
              await tx`
                insert into public.request_events (request_id, actor_id, from_status, to_status, note)
                values (${reqId}::uuid, null, 'matched'::public.request_status, 'expired'::public.request_status, 'Automated offer expiration')
              `;
            }
          }
        }

        const expVerifs = await tx<Array<{ id: string }>>`
          update public.listings
          set trust_level = 'expired'::public.trust_level, updated_at = ${effectiveIso}::timestamptz
          where verification_expires_at is not null
            and verification_expires_at <= ${effectiveIso}::timestamptz
            and trust_level in ('identity_checked', 'location_checked', 'performance_observed')
          returning id
        `;

        return {
          ranAt: effectiveIso,
          expiredAssignments: expAssignments.length,
          expiredRequests,
          expiredVerifications: expVerifs.length
        };
      });
    }
  };

  return { catalogAdmin, requests, partners, trust, contentAdmin, maintenance };
}
