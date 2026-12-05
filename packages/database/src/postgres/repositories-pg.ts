import crypto from 'node:crypto';
import { buildOfflineTripBundle, sanitizeSharedTrip } from '@afrolink/domain';
import type { SupportedLocale } from '@afrolink/i18n';
import { buildSafeAnalyticsEvent, pseudonymizeUserId } from '@afrolink/observability';
import type {
  AddTripItemInput,
  CreateSourcingTripInput,
  ListingPublicSummary,
  StaffRoleKey,
  UpdateProfileInput,
  UpdateTripInput,
  UpsertFavoriteInput
} from '@afrolink/schemas';
import {
  decodeCursor,
  encodeCursor,
  normalizeIdempotencyKey,
  redactSensitiveRecord,
  truncateIpAddress
} from '@afrolink/utils';
import { DomainError } from '../errors';
import { createEmptyMemoryState, type StoredProfile } from '../memory-store';
import { createRepositories, type RepositoryActor, type RepositoryContext } from '../repositories';
import { getSqlClient, withRlsSession, type SqlTransaction } from './client';
import { loadCatalogSnapshot } from './snapshot';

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

function isPgErrorCode(err: unknown, code: string): boolean {
  return Boolean(err && typeof err === 'object' && (err as { code?: string }).code === code);
}

function mapPgError(err: unknown): never {
  if (err instanceof DomainError) throw err;
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes('LAST_ADMIN_PROTECTED') || isPgErrorCode(err, 'P0001')) {
    if (msg.includes('LAST_ADMIN_PROTECTED')) {
      throw new DomainError(
        'CONFLICT',
        409,
        'Cannot remove, expire, or block the last active administrator.',
        { code: 'LAST_ADMIN_PROTECTED' }
      );
    }
  }
  if (isPgErrorCode(err, '23505')) {
    throw new DomainError('CONFLICT', 409, 'Resource already exists.');
  }
  if (isPgErrorCode(err, '23503') || isPgErrorCode(err, '22P02')) {
    throw new DomainError('NOT_FOUND', 404, 'Referenced resource not found.');
  }
  throw err;
}

interface ProfileRow {
  id: string;
  display_name: string;
  preferred_locale: SupportedLocale;
  country_code: string | null;
  avatar_url: string | null;
  phone_e164: string | null;
  preferred_channel: 'whatsapp' | 'wechat' | 'phone' | 'email';
  notification_preferences: Record<string, boolean> | null;
  is_blocked: boolean;
  deletion_requested_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function mapProfileRow(row: ProfileRow, email: string): StoredProfile {
  const prefs = row.notification_preferences ?? {};
  return {
    id: row.id,
    email,
    displayName: row.display_name,
    preferredLocale: row.preferred_locale,
    countryCode: row.country_code?.trim() || null,
    avatarUrl: row.avatar_url ?? null,
    phoneE164: row.phone_e164,
    preferredChannel: row.preferred_channel,
    notificationPreferences: {
      transactional: prefs.transactional ?? true,
      request_updates: prefs.request_updates ?? true,
      sponsored_campaigns: prefs.sponsored_campaigns ?? false
    },
    isBlocked: row.is_blocked,
    deletionRequestedAt: iso(row.deletion_requested_at),
    createdAt: iso(row.created_at) ?? new Date(0).toISOString(),
    updatedAt: iso(row.updated_at) ?? new Date(0).toISOString()
  };
}

async function fetchOrCreateProfile(
  tx: SqlTransaction,
  actor: RepositoryActor,
  displayNameHint?: string,
  phoneE164?: string
): Promise<StoredProfile> {
  const rows = await tx<ProfileRow[]>`
    select id, display_name, preferred_locale::text as preferred_locale, country_code,
           avatar_url, phone_e164, preferred_channel::text as preferred_channel,
           notification_preferences, is_blocked, deletion_requested_at, created_at, updated_at
    from public.profiles
    where id = ${actor.userId}::uuid
    limit 1
  `;
  const email = actor.email ?? `${actor.userId}@afrolink.local`;
  if (rows[0]) {
    if (phoneE164 && !rows[0].phone_e164) {
      const updated = await tx<ProfileRow[]>`
        update public.profiles
        set phone_e164 = ${phoneE164}, updated_at = now()
        where id = ${actor.userId}::uuid
        returning id, display_name, preferred_locale::text as preferred_locale, country_code,
                  avatar_url, phone_e164, preferred_channel::text as preferred_channel,
                  notification_preferences, is_blocked, deletion_requested_at, created_at, updated_at
      `;
      if (updated[0]) return mapProfileRow(updated[0], email);
    }
    return mapProfileRow(rows[0], email);
  }

  const fallbackName = displayNameHint?.trim() || (actor.email ? actor.email.split('@')[0]! : 'AfroLink User');
  const inserted = await tx<ProfileRow[]>`
    insert into public.profiles (id, display_name, phone_e164)
    values (${actor.userId}::uuid, ${fallbackName}, ${phoneE164 ?? null})
    on conflict (id) do update set updated_at = now()
    returning id, display_name, preferred_locale::text as preferred_locale, country_code,
              avatar_url, phone_e164, preferred_channel::text as preferred_channel,
              notification_preferences, is_blocked, deletion_requested_at, created_at, updated_at
  `;
  return mapProfileRow(inserted[0]!, email);
}

interface PgTrip {
  id: string;
  userId: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  shareToken: string | null;
  isPublicReadonly: boolean;
  items: Array<{
    id: string;
    listingId: string;
    sortOrder: number;
    privateNote: string | null;
  }>;
}

async function loadTripWithItems(tx: SqlTransaction, tripId: string): Promise<PgTrip | null> {
  const trips = await tx<
    Array<{
      id: string;
      user_id: string;
      title: string;
      start_date: Date | string | null;
      end_date: Date | string | null;
      share_token: string | null;
      is_public_readonly: boolean;
    }>
  >`
    select id, user_id, title, start_date, end_date, share_token, is_public_readonly
    from public.trips
    where id = ${tripId}::uuid
    limit 1
  `;
  const t = trips[0];
  if (!t) return null;
  const items = await tx<
    Array<{ id: string; listing_id: string; sort_order: number; private_note: string | null }>
  >`
    select id, listing_id, sort_order, private_note
    from public.trip_items
    where trip_id = ${t.id}::uuid
    order by sort_order asc, id asc
  `;
  const dateOnly = (v: Date | string | null) => {
    if (!v) return null;
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return String(v).slice(0, 10);
  };
  return {
    id: t.id,
    userId: t.user_id,
    title: t.title,
    startDate: dateOnly(t.start_date),
    endDate: dateOnly(t.end_date),
    shareToken: t.share_token,
    isPublicReadonly: t.is_public_readonly,
    items: items.map((it) => ({
      id: it.id,
      listingId: it.listing_id,
      sortOrder: it.sort_order,
      privateNote: it.private_note
    }))
  };
}

async function loadListingSummaryMap(
  tx: SqlTransaction,
  ctx: RepositoryContext,
  locale: SupportedLocale
): Promise<Map<string, ListingPublicSummary>> {
  const store = await loadCatalogSnapshot(tx, createEmptyMemoryState());
  const memRepos = createRepositories({ ...ctx, mode: 'memory', store });
  const search = memRepos.catalog.searchListings({ limit: 200 }, locale);
  const map = new Map<string, ListingPublicSummary>();
  for (const item of search.items) {
    map.set(item.id, item);
  }
  return map;
}

export function buildPostgresRepositories(
  ctx: RepositoryContext,
  requireStaffPermission: (permission: string) => RepositoryActor
) {
  const requestId = ctx.requestId ?? crypto.randomUUID();
  const ipTruncated = truncateIpAddress(ctx.requestIp);

  const account = {
    async ensureProfile(displayNameHint?: string, phoneE164?: string) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, (tx) => fetchOrCreateProfile(tx, actor, displayNameHint, phoneE164));
    },

    async getProfile() {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, (tx) => fetchOrCreateProfile(tx, actor));
    },

    async updatePhone(phoneE164: string) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        await fetchOrCreateProfile(tx, actor);
        const rows = await tx<ProfileRow[]>`
          update public.profiles
          set phone_e164 = ${phoneE164}, updated_at = now()
          where id = ${actor.userId}::uuid
          returning id, display_name, preferred_locale::text as preferred_locale, country_code,
                    avatar_url, phone_e164, preferred_channel::text as preferred_channel,
                    notification_preferences, is_blocked, deletion_requested_at, created_at, updated_at
        `;
        return mapProfileRow(rows[0]!, actor.email ?? `${actor.userId}@afrolink.local`);
      });
    },

    async updateProfile(patch: UpdateProfileInput) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const current = await fetchOrCreateProfile(tx, actor);
        const nextDisplay = patch.displayName ?? current.displayName;
        const nextLocale = patch.preferredLocale ?? current.preferredLocale;
        const nextCountry = patch.countryCode !== undefined ? patch.countryCode : current.countryCode;
        const nextAvatar = patch.avatarUrl !== undefined ? patch.avatarUrl : (current.avatarUrl ?? null);
        const nextChannel = patch.preferredChannel ?? current.preferredChannel;
        const nextPrefs = patch.notificationPreferences ?? current.notificationPreferences;
        const rows = await tx<ProfileRow[]>`
          update public.profiles
          set display_name = ${nextDisplay},
              preferred_locale = ${nextLocale}::public.app_locale,
              country_code = ${nextCountry},
              avatar_url = ${nextAvatar},
              preferred_channel = ${nextChannel}::public.contact_channel,
              notification_preferences = ${JSON.stringify(nextPrefs)}::jsonb,
              updated_at = now()
          where id = ${actor.userId}::uuid
          returning id, display_name, preferred_locale::text as preferred_locale, country_code,
                    avatar_url, phone_e164, preferred_channel::text as preferred_channel,
                    notification_preferences, is_blocked, deletion_requested_at, created_at, updated_at
        `;
        return mapProfileRow(rows[0]!, actor.email ?? `${actor.userId}@afrolink.local`);
      });
    },

    async deleteAccountAndAnonymize() {
      const actor = requireActor(ctx.actor);
      if (actor.orgMemberships.some((m) => m.role === 'owner')) {
        throw new DomainError(
          'CONFLICT',
          409,
          'Cannot delete account while sole active owner of a partner organization. Transfer ownership first.'
        );
      }
      const nowIso = new Date().toISOString();
      try {
        await withRlsSession(actor, async (tx) => {
          await tx`delete from public.favorites where user_id = ${actor.userId}::uuid`;
          await tx`delete from public.trips where user_id = ${actor.userId}::uuid`;
          await tx`
            update public.profiles
            set display_name = 'Deleted User',
                country_code = null,
                avatar_url = null,
                phone_e164 = null,
                deletion_requested_at = ${nowIso}::timestamptz,
                updated_at = ${nowIso}::timestamptz
            where id = ${actor.userId}::uuid
          `;
        });
      } catch (err) {
        mapPgError(err);
      }
      return { deleted: true, deletedAt: nowIso };
    },

    async exportMyData() {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const profile = await fetchOrCreateProfile(tx, actor);
        const exportedAt = new Date().toISOString();

        const [consents, favorites, trips, myRequests, reviews, notifications] = await Promise.all([
          tx<
            Array<{
              id: string;
              consent_type: string;
              policy_version: string;
              granted_at: Date;
              revoked_at: Date | null;
            }>
          >`
            select id, consent_type, policy_version, granted_at, revoked_at
            from public.user_consents
            where user_id = ${actor.userId}::uuid
            order by granted_at desc
          `,
          tx<Array<{ listing_id: string; collection_name: string; created_at: Date }>>`
            select listing_id, collection_name, created_at
            from public.favorites
            where user_id = ${actor.userId}::uuid
            order by created_at desc
          `,
          tx<
            Array<{
              id: string;
              title: string;
              start_date: Date | string | null;
              end_date: Date | string | null;
              is_public_readonly: boolean;
            }>
          >`
            select id, title, start_date, end_date, is_public_readonly
            from public.trips
            where user_id = ${actor.userId}::uuid
            order by created_at desc
          `,
          tx<
            Array<{
              id: string;
              reference_code: string;
              request_type: string;
              city_code: string;
              target_date_start: Date | string;
              preferred_channel: string;
              summary_need: string;
              status: string;
              created_at: Date;
            }>
          >`
            select id, reference_code, request_type::text as request_type, city_code,
                   target_date_start, preferred_channel::text as preferred_channel,
                   summary_need, status::text as status, created_at
            from public.service_requests
            where requester_id = ${actor.userId}::uuid
            order by created_at desc
          `,
          tx<
            Array<{
              id: string;
              listing_id: string;
              overall_rating: number | null;
              criteria_ratings: Record<string, number> | null;
              comment: string;
              status: string;
              created_at: Date;
            }>
          >`
            select id, listing_id, overall_rating, criteria_ratings, comment, status::text as status, created_at
            from public.reviews
            where author_id = ${actor.userId}::uuid
            order by created_at desc
          `,
          tx<Array<{ id: string; notification_type: string; read_at: Date | null; created_at: Date }>>`
            select id, notification_type, read_at, created_at
            from public.notifications
            where recipient_user_id = ${actor.userId}::uuid
            order by created_at desc
            limit 100
          `
        ]);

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
          consents: consents.map((c) => ({
            id: c.id,
            userId: actor.userId,
            consentType: c.consent_type,
            policyVersion: c.policy_version,
            granted: !c.revoked_at,
            grantedAt: iso(c.granted_at) ?? exportedAt,
            revokedAt: iso(c.revoked_at)
          })),
          favorites: favorites.map((f) => ({
            listingId: f.listing_id,
            collectionName: f.collection_name,
            createdAt: iso(f.created_at) ?? exportedAt
          })),
          trips: trips.map((t) => ({
            id: t.id,
            title: t.title,
            startDate: t.start_date ? String(t.start_date).slice(0, 10) : null,
            endDate: t.end_date ? String(t.end_date).slice(0, 10) : null,
            isPublicReadonly: t.is_public_readonly,
            items: []
          })),
          requests: myRequests.map((r) => ({
            id: r.id,
            referenceCode: r.reference_code,
            requestType: r.request_type,
            city: r.city_code,
            targetDateStart: String(r.target_date_start).slice(0, 10),
            preferredChannel: r.preferred_channel,
            summaryNeed: r.summary_need,
            status: r.status,
            createdAt: iso(r.created_at) ?? exportedAt
          })),
          reviews: reviews.map((rv) => ({
            id: rv.id,
            listingId: rv.listing_id,
            overallRating: rv.overall_rating,
            criteriaRatings: rv.criteria_ratings ?? undefined,
            comment: rv.comment,
            status: rv.status,
            createdAt: iso(rv.created_at) ?? exportedAt
          })),
          notifications: notifications.map((n) => ({
            id: n.id,
            notificationType: n.notification_type,
            readAt: iso(n.read_at),
            createdAt: iso(n.created_at) ?? exportedAt
          }))
        };
      });
    },

    async listConsents() {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<
          Array<{
            id: string;
            user_id: string;
            consent_type: string;
            policy_version: string;
            granted_at: Date;
            revoked_at: Date | null;
          }>
        >`
          select id, user_id, consent_type, policy_version, granted_at, revoked_at
          from public.user_consents
          where user_id = ${actor.userId}::uuid
          order by granted_at desc
        `;
        return rows.map((r) => ({
          id: r.id,
          userId: r.user_id,
          consentType: r.consent_type,
          policyVersion: r.policy_version,
          granted: !r.revoked_at,
          grantedAt: iso(r.granted_at)!,
          revokedAt: iso(r.revoked_at)
        }));
      });
    },

    async recordConsent(input: { consentType: string; policyVersion: string; granted: boolean }) {
      const actor = requireActor(ctx.actor);
      const nowIso = new Date().toISOString();
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<
          Array<{
            id: string;
            user_id: string;
            consent_type: string;
            policy_version: string;
            granted_at: Date;
            revoked_at: Date | null;
          }>
        >`
          insert into public.user_consents (user_id, consent_type, policy_version, granted_at, revoked_at, evidence)
          values (
            ${actor.userId}::uuid,
            ${input.consentType},
            ${input.policyVersion},
            ${nowIso}::timestamptz,
            ${input.granted ? null : nowIso}::timestamptz,
            ${JSON.stringify({ requestId, ipTruncated })}::jsonb
          )
          returning id, user_id, consent_type, policy_version, granted_at, revoked_at
        `;
        const r = rows[0]!;
        return {
          id: r.id,
          userId: r.user_id,
          consentType: r.consent_type,
          policyVersion: r.policy_version,
          granted: !r.revoked_at,
          grantedAt: iso(r.granted_at)!,
          revokedAt: iso(r.revoked_at)
        };
      });
    },

    async listFavorites(collectionName?: string, locale: SupportedLocale = 'fr') {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const [favs, summaries] = await Promise.all([
          collectionName
            ? tx<Array<{ listing_id: string; collection_name: string; created_at: Date }>>`
                select listing_id, collection_name, created_at
                from public.favorites
                where user_id = ${actor.userId}::uuid and collection_name = ${collectionName}
                order by created_at desc
              `
            : tx<Array<{ listing_id: string; collection_name: string; created_at: Date }>>`
                select listing_id, collection_name, created_at
                from public.favorites
                where user_id = ${actor.userId}::uuid
                order by created_at desc
              `,
          loadListingSummaryMap(tx, ctx, locale)
        ]);
        return favs.map((f) => {
          const projected = summaries.get(f.listing_id);
          return {
            listingId: f.listing_id,
            collectionName: f.collection_name,
            listName: f.collection_name,
            slug: projected?.slug,
            title: projected?.title,
            cityCode: projected?.cityCode,
            trustLevel: projected?.trustLevel,
            createdAt: iso(f.created_at) ?? new Date(0).toISOString()
          };
        });
      });
    },

    async upsertFavorite(input: UpsertFavoriteInput) {
      const actor = requireActor(ctx.actor);
      const collectionName = input.collectionName || 'default';
      try {
        return await withRlsSession(actor, async (tx) => {
          const exists = await tx<Array<{ id: string }>>`
            select id from public.listings
            where id = ${input.listingId}::uuid and status = 'published'
            limit 1
          `;
          if (!exists[0]) throw new DomainError('NOT_FOUND', 404, 'Listing not found.');
          const rows = await tx<Array<{ user_id: string; listing_id: string; collection_name: string; created_at: Date }>>`
            insert into public.favorites (user_id, listing_id, collection_name)
            values (${actor.userId}::uuid, ${input.listingId}::uuid, ${collectionName})
            on conflict (user_id, listing_id) do update set collection_name = excluded.collection_name
            returning user_id, listing_id, collection_name, created_at
          `;
          const r = rows[0]!;
          return {
            userId: r.user_id,
            listingId: r.listing_id,
            collectionName: r.collection_name,
            createdAt: iso(r.created_at)!
          };
        });
      } catch (err) {
        mapPgError(err);
      }
    },

    async removeFavorite(listingId: string) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const deleted = await tx<Array<{ listing_id: string }>>`
          delete from public.favorites
          where user_id = ${actor.userId}::uuid and listing_id = ${listingId}::uuid
          returning listing_id
        `;
        if (!deleted[0]) throw new DomainError('NOT_FOUND', 404, 'Favorite not found.');
        return { removed: true, listingId };
      });
    },

    async listTrips() {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const ids = await tx<Array<{ id: string }>>`
          select id from public.trips where user_id = ${actor.userId}::uuid order by created_at desc
        `;
        const results: PgTrip[] = [];
        for (const row of ids) {
          const trip = await loadTripWithItems(tx, row.id);
          if (trip) results.push(trip);
        }
        return results;
      });
    },

    async createTrip(input: CreateSourcingTripInput) {
      const actor = requireActor(ctx.actor);
      try {
        return await withRlsSession(actor, async (tx) => {
          for (const item of input.items) {
            const exists = await tx<Array<{ id: string }>>`
              select id from public.listings where id = ${item.listingId}::uuid and status = 'published' limit 1
            `;
            if (!exists[0]) throw new DomainError('NOT_FOUND', 404, `Listing ${item.listingId} not found.`);
          }
          const created = await tx<Array<{ id: string }>>`
            insert into public.trips (user_id, title, start_date, end_date)
            values (${actor.userId}::uuid, ${input.title}, ${input.startDate ?? null}::date, ${input.endDate ?? null}::date)
            returning id
          `;
          const tripId = created[0]!.id;
          for (let idx = 0; idx < input.items.length; idx += 1) {
            const it = input.items[idx]!;
            await tx`
              insert into public.trip_items (trip_id, listing_id, sort_order, private_note)
              values (${tripId}::uuid, ${it.listingId}::uuid, ${it.sortOrder ?? idx}, ${it.privateNote ?? null})
            `;
          }
          return (await loadTripWithItems(tx, tripId))!;
        });
      } catch (err) {
        mapPgError(err);
      }
    },

    async getTrip(tripId: string) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const trip = await loadTripWithItems(tx, tripId);
        if (!trip) throw new DomainError('NOT_FOUND', 404, 'Trip not found.');
        if (trip.userId !== actor.userId) {
          throw new DomainError('FORBIDDEN', 403, 'Trip belongs to another user.');
        }
        return trip;
      });
    },

    async updateTrip(tripId: string, patch: UpdateTripInput) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const trip = await loadTripWithItems(tx, tripId);
        if (!trip) throw new DomainError('NOT_FOUND', 404, 'Trip not found.');
        if (trip.userId !== actor.userId) {
          throw new DomainError('FORBIDDEN', 403, 'Trip belongs to another user.');
        }
        const nextTitle = patch.title ?? trip.title;
        const nextStart = patch.startDate !== undefined ? patch.startDate : trip.startDate;
        const nextEnd = patch.endDate !== undefined ? patch.endDate : trip.endDate;
        const nextPublic = patch.isPublicReadonly ?? trip.isPublicReadonly;
        let nextToken = trip.shareToken;
        if (patch.isPublicReadonly === false) {
          nextToken = null;
        } else if (nextPublic && (!nextToken || patch.regenerateShareToken)) {
          nextToken = crypto.randomBytes(18).toString('base64url');
        }
        await tx`
          update public.trips
          set title = ${nextTitle},
              start_date = ${nextStart}::date,
              end_date = ${nextEnd}::date,
              is_public_readonly = ${nextPublic},
              share_token = ${nextToken},
              updated_at = now()
          where id = ${tripId}::uuid
        `;
        return (await loadTripWithItems(tx, tripId))!;
      });
    },

    async deleteTrip(tripId: string) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const deleted = await tx<Array<{ id: string }>>`
          delete from public.trips where id = ${tripId}::uuid and user_id = ${actor.userId}::uuid returning id
        `;
        if (!deleted[0]) throw new DomainError('NOT_FOUND', 404, 'Trip not found.');
        return { deleted: true, tripId };
      });
    },

    async addTripItem(tripId: string, input: AddTripItemInput) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const trip = await loadTripWithItems(tx, tripId);
        if (!trip) throw new DomainError('NOT_FOUND', 404, 'Trip not found.');
        if (trip.userId !== actor.userId) throw new DomainError('FORBIDDEN', 403, 'Trip belongs to another user.');
        const exists = await tx<Array<{ id: string }>>`
          select id from public.listings where id = ${input.listingId}::uuid and status = 'published' limit 1
        `;
        if (!exists[0]) throw new DomainError('NOT_FOUND', 404, 'Listing not found.');
        const sortOrder = input.sortOrder ?? trip.items.length;
        const inserted = await tx<
          Array<{ id: string; listing_id: string; sort_order: number; private_note: string | null }>
        >`
          insert into public.trip_items (trip_id, listing_id, sort_order, private_note)
          values (${tripId}::uuid, ${input.listingId}::uuid, ${sortOrder}, ${input.privateNote ?? null})
          returning id, listing_id, sort_order, private_note
        `;
        const row = inserted[0]!;
        const updated = (await loadTripWithItems(tx, tripId))!;
        return {
          item: {
            id: row.id,
            listingId: row.listing_id,
            sortOrder: row.sort_order,
            privateNote: row.private_note
          },
          trip: updated
        };
      });
    },

    async reorderTripItems(tripId: string, itemIds: readonly string[]) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const trip = await loadTripWithItems(tx, tripId);
        if (!trip) throw new DomainError('NOT_FOUND', 404, 'Trip not found.');
        if (trip.userId !== actor.userId) throw new DomainError('FORBIDDEN', 403, 'Trip belongs to another user.');
        if (itemIds.length !== trip.items.length || new Set(itemIds).size !== itemIds.length) {
          throw new DomainError('VALIDATION_ERROR', 400, 'itemIds must contain every unique item ID of the trip exactly once.');
        }
        const existingIds = new Set(trip.items.map((it) => it.id));
        for (let idx = 0; idx < itemIds.length; idx += 1) {
          const itemId = itemIds[idx]!;
          if (!existingIds.has(itemId)) {
            throw new DomainError('VALIDATION_ERROR', 400, `Unknown trip item ID ${itemId}.`);
          }
          await tx`update public.trip_items set sort_order = ${idx} where id = ${itemId}::uuid and trip_id = ${tripId}::uuid`;
        }
        return (await loadTripWithItems(tx, tripId))!;
      });
    },

    async getSharedTripByToken(shareToken: string, locale: SupportedLocale = 'fr') {
      return withRlsSession(null, async (tx) => {
        const rows = await tx<Array<{ id: string }>>`
          select id from public.trips where is_public_readonly = true and share_token = ${shareToken} limit 1
        `;
        if (!rows[0]) throw new DomainError('NOT_FOUND', 404, 'Shared trip link is invalid or revoked.');
        const [trip, listingMap] = await Promise.all([
          loadTripWithItems(tx, rows[0].id),
          loadListingSummaryMap(tx, ctx, locale)
        ]);
        return sanitizeSharedTrip(trip!, listingMap);
      });
    },

    async getOfflineTripBundle(tripId: string, locale: SupportedLocale = 'fr') {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const trip = await loadTripWithItems(tx, tripId);
        if (!trip) throw new DomainError('NOT_FOUND', 404, 'Trip not found.');
        if (trip.userId !== actor.userId) throw new DomainError('FORBIDDEN', 403, 'Trip belongs to another user.');
        const listingMap = await loadListingSummaryMap(tx, ctx, locale);
        return buildOfflineTripBundle(trip, listingMap, true);
      });
    }
  };

  const notifications = {
    async listMyNotifications() {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<
          Array<{
            id: string;
            recipient_user_id: string;
            notification_type: string;
            payload: Record<string, unknown>;
            read_at: Date | null;
            created_at: Date;
          }>
        >`
          select id, recipient_user_id, notification_type, payload, read_at, created_at
          from public.notifications
          where recipient_user_id = ${actor.userId}::uuid
          order by created_at desc
          limit 50
        `;
        const items = rows.map((r) => ({
          id: r.id,
          recipientUserId: r.recipient_user_id,
          notificationType: r.notification_type,
          payload: r.payload ?? {},
          readAt: iso(r.read_at),
          createdAt: iso(r.created_at) ?? new Date(0).toISOString()
        }));
        return {
          items,
          notifications: items,
          unreadCount: items.filter((n) => !n.readAt).length
        };
      });
    },

    async markRead(params: { notificationId?: string; markAll?: boolean }) {
      const actor = requireActor(ctx.actor);
      return withRlsSession(actor, async (tx) => {
        if (params.notificationId) {
          const updated = await tx<
            Array<{
              id: string;
              recipient_user_id: string;
              notification_type: string;
              payload: Record<string, unknown>;
              read_at: Date | null;
              created_at: Date;
            }>
          >`
            update public.notifications
            set read_at = coalesce(read_at, now())
            where id = ${params.notificationId}::uuid and recipient_user_id = ${actor.userId}::uuid
            returning id, recipient_user_id, notification_type, payload, read_at, created_at
          `;
          if (!updated[0]) throw new DomainError('NOT_FOUND', 404, 'Notification not found.');
          const r = updated[0];
          return {
            updated: 1,
            notification: {
              id: r.id,
              recipientUserId: r.recipient_user_id,
              notificationType: r.notification_type,
              payload: r.payload ?? {},
              readAt: iso(r.read_at),
              createdAt: iso(r.created_at) ?? new Date(0).toISOString()
            }
          };
        }
        if (params.markAll) {
          const res = await tx<Array<{ id: string }>>`
            update public.notifications
            set read_at = now()
            where recipient_user_id = ${actor.userId}::uuid and read_at is null
            returning id
          `;
          return { updated: res.length };
        }
        return { updated: 0 };
      });
    }
  };

  const audit = {
    async listAuditLogs(filters: { resourceType?: string; cursor?: string; limit?: number }) {
      const actor = requireStaffPermission('admin:read_audit_logs');
      const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
      let offset = 0;
      if (filters.cursor) {
        try {
          const decoded = decodeCursor(filters.cursor);
          if (typeof decoded.offset === 'number' && decoded.offset >= 0) offset = decoded.offset;
        } catch {
          throw new DomainError('VALIDATION_ERROR', 400, 'Malformed pagination cursor.');
        }
      }
      return withRlsSession(actor, async (tx) => {
        const rows = filters.resourceType
          ? await tx<
              Array<{
                id: string;
                actor_id: string | null;
                actor_role: string;
                action: string;
                resource_type: string;
                resource_id: string;
                request_id: string;
                ip_truncated: string | null;
                before_redacted: Record<string, unknown> | null;
                after_redacted: Record<string, unknown> | null;
                created_at: Date;
              }>
            >`
              select id, actor_id, actor_role, action, resource_type, resource_id,
                     request_id, ip_truncated, before_redacted, after_redacted, created_at
              from public.audit_logs
              where resource_type = ${filters.resourceType}
              order by created_at desc
              limit ${limit + 1} offset ${offset}
            `
          : await tx<
              Array<{
                id: string;
                actor_id: string | null;
                actor_role: string;
                action: string;
                resource_type: string;
                resource_id: string;
                request_id: string;
                ip_truncated: string | null;
                before_redacted: Record<string, unknown> | null;
                after_redacted: Record<string, unknown> | null;
                created_at: Date;
              }>
            >`
              select id, actor_id, actor_role, action, resource_type, resource_id,
                     request_id, ip_truncated, before_redacted, after_redacted, created_at
              from public.audit_logs
              order by created_at desc
              limit ${limit + 1} offset ${offset}
            `;
        const hasMore = rows.length > limit;
        const page = rows.slice(0, limit).map((r) => ({
          id: r.id,
          actorId: r.actor_id,
          actorRole: r.actor_role,
          action: r.action,
          resourceType: r.resource_type,
          resourceId: r.resource_id,
          requestId: r.request_id,
          ipTruncated: r.ip_truncated,
          beforeRedacted: r.before_redacted,
          afterRedacted: r.after_redacted,
          createdAt: iso(r.created_at) ?? new Date(0).toISOString()
        }));
        return {
          items: page,
          nextCursor: hasMore ? encodeCursor({ offset: offset + page.length }) : null
        };
      });
    },

    async listStaffRoles() {
      const actor = requireStaffPermission('admin:manage_roles');
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<
          Array<{
            user_id: string;
            role_key: StaffRoleKey;
            expires_at: Date | null;
            display_name: string | null;
            is_blocked: boolean | null;
          }>
        >`
          select ur.user_id, ur.role_key::text as role_key, ur.expires_at,
                 p.display_name, p.is_blocked
          from public.user_roles ur
          left join public.profiles p on p.id = ur.user_id
          order by ur.granted_at desc
        `;
        const nowIso = new Date().toISOString();
        const byUser = new Map<
          string,
          {
            userId: string;
            email: string | null;
            displayName: string | null;
            isBlocked: boolean;
            roles: Array<{ roleKey: StaffRoleKey; expiresAt: string | null; active: boolean }>;
          }
        >();
        for (const r of rows) {
          const entry = byUser.get(r.user_id) ?? {
            userId: r.user_id,
            email: null,
            displayName: r.display_name,
            isBlocked: Boolean(r.is_blocked),
            roles: []
          };
          const exp = iso(r.expires_at);
          entry.roles.push({ roleKey: r.role_key, expiresAt: exp, active: !exp || exp > nowIso });
          byUser.set(r.user_id, entry);
        }
        return { items: Array.from(byUser.values()) };
      });
    },

    async adminManageRole(input: {
      userId: string;
      roleKey?: StaffRoleKey;
      action: 'grant' | 'revoke' | 'offboard';
      expiresAt?: string | null;
    }) {
      const actor = requireStaffPermission('admin:manage_roles');
      try {
        return await withRlsSession(actor, async (tx) => {
          if (input.action === 'offboard') {
            const existingRoles = await tx<Array<{ role_key: StaffRoleKey }>>`
              select role_key::text as role_key from public.user_roles where user_id = ${input.userId}::uuid
            `;
            const revokedRoles = existingRoles.map((r) => r.role_key);
            await tx`delete from public.user_roles where user_id = ${input.userId}::uuid`;
            await tx`update public.profiles set is_blocked = true, updated_at = now() where id = ${input.userId}::uuid`;
            await tx`
              insert into public.audit_logs (actor_id, actor_role, action, resource_type, resource_id, request_id, ip_truncated, after_redacted)
              values (
                ${actor.userId}::uuid,
                'admin',
                'rbac.staff_offboarded',
                'user_role',
                ${input.userId},
                ${requestId},
                ${ipTruncated},
                ${JSON.stringify({ userId: input.userId, revokedRoles, isBlocked: true })}::jsonb
              )
            `;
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
            await tx`
              insert into public.user_roles (user_id, role_key, granted_by, expires_at)
              values (${input.userId}::uuid, ${roleKey}::public.staff_role_key, ${actor.userId}::uuid, ${input.expiresAt ?? null}::timestamptz)
              on conflict (user_id, role_key) do update
              set granted_by = excluded.granted_by, expires_at = excluded.expires_at
            `;
          } else {
            await tx`
              delete from public.user_roles
              where user_id = ${input.userId}::uuid and role_key = ${roleKey}::public.staff_role_key
            `;
          }

          const remaining = await tx<Array<{ role_key: StaffRoleKey }>>`
            select role_key::text as role_key from public.user_roles
            where user_id = ${input.userId}::uuid and (expires_at is null or expires_at > now())
          `;
          const roles = remaining.map((r) => r.role_key);
          await tx`
            insert into public.audit_logs (actor_id, actor_role, action, resource_type, resource_id, request_id, ip_truncated, after_redacted)
            values (
              ${actor.userId}::uuid,
              'admin',
              ${`rbac.role_${input.action}ed`},
              'user_role',
              ${input.userId},
              ${requestId},
              ${ipTruncated},
              ${JSON.stringify({ userId: input.userId, roleKey, expiresAt: input.action === 'grant' ? (input.expiresAt ?? null) : null, roles })}::jsonb
            )
          `;
          return {
            userId: input.userId,
            roleKey,
            action: input.action,
            expiresAt: input.action === 'grant' ? (input.expiresAt ?? null) : null,
            roles,
            staffRoles: roles
          };
        });
      } catch (err) {
        mapPgError(err);
      }
    },

    async adminListUsers(filters: { q?: string; status?: 'active' | 'blocked' | 'deleted'; limit?: number } = {}) {
      const actor = requireStaffPermission('admin:manage_roles');
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<
          Array<{
            id: string;
            display_name: string | null;
            preferred_locale: SupportedLocale;
            country_code: string | null;
            phone_e164: string | null;
            is_blocked: boolean;
            deletion_requested_at: Date | null;
            created_at: Date;
            updated_at: Date;
          }>
        >`
          select id, display_name, preferred_locale::text as preferred_locale,
                 country_code, phone_e164, is_blocked, deletion_requested_at,
                 created_at, updated_at
          from public.profiles
          order by created_at desc
          limit ${Math.min(filters.limit ?? 100, 200)}
        `;
        const roleRows = await tx<Array<{ user_id: string; role_key: StaffRoleKey }>>`
          select user_id, role_key::text as role_key
          from public.user_roles
          where expires_at is null or expires_at > now()
        `;
        const rolesByUser = new Map<string, StaffRoleKey[]>();
        for (const r of roleRows) {
          const arr = rolesByUser.get(r.user_id) ?? [];
          arr.push(r.role_key);
          rolesByUser.set(r.user_id, arr);
        }
        const allUsers = rows.map((p) => ({
          id: p.id,
          email: '',
          displayName: p.display_name ?? 'AfroLink Member',
          phoneE164: p.phone_e164,
          countryCode: p.country_code,
          preferredLocale: p.preferred_locale,
          isBlocked: p.is_blocked || Boolean(p.deletion_requested_at),
          deletionRequestedAt: p.deletion_requested_at ? p.deletion_requested_at.toISOString() : null,
          staffRoles: rolesByUser.get(p.id) ?? [],
          stats: { favorites: 0, trips: 0, requests: 0, reviews: 0 },
          createdAt: p.created_at.toISOString(),
          updatedAt: p.updated_at.toISOString()
        }));
        const summary = {
          total: allUsers.length,
          active: allUsers.filter((u) => !u.isBlocked && !u.deletionRequestedAt).length,
          blocked: allUsers.filter((u) => u.isBlocked && !u.deletionRequestedAt).length,
          deleted: allUsers.filter((u) => Boolean(u.deletionRequestedAt)).length
        };
        let filtered = allUsers;
        if (filters.status === 'active') filtered = filtered.filter((u) => !u.isBlocked && !u.deletionRequestedAt);
        else if (filters.status === 'blocked') filtered = filtered.filter((u) => u.isBlocked && !u.deletionRequestedAt);
        else if (filters.status === 'deleted') filtered = filtered.filter((u) => Boolean(u.deletionRequestedAt));
        if (filters.q?.trim()) {
          const needle = filters.q.trim().toLowerCase();
          filtered = filtered.filter(
            (u) =>
              u.displayName.toLowerCase().includes(needle) ||
              (u.phoneE164?.toLowerCase().includes(needle) ?? false) ||
              (u.countryCode?.toLowerCase().includes(needle) ?? false) ||
              u.id.toLowerCase().includes(needle)
          );
        }
        return { items: filtered, summary };
      });
    },

    async adminCreateUser(input: {
      email: string;
      displayName: string;
      phoneE164?: string | null;
      countryCode?: string | null;
      preferredLocale?: SupportedLocale;
    }) {
      const actor = requireStaffPermission('admin:manage_roles');
      const id = crypto.randomUUID();
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<ProfileRow[]>`
          insert into public.profiles (id, display_name, preferred_locale, country_code, phone_e164, preferred_channel)
          values (
            ${id}::uuid,
            ${input.displayName.trim()},
            ${input.preferredLocale ?? 'fr'}::public.app_locale,
            ${input.countryCode?.trim().toUpperCase() || null},
            ${input.phoneE164?.trim() || null},
            'whatsapp'::public.contact_channel
          )
          returning id, display_name, preferred_locale::text as preferred_locale, country_code,
                    avatar_url, phone_e164, preferred_channel::text as preferred_channel,
                    notification_preferences, is_blocked, deletion_requested_at, created_at, updated_at
        `;
        await tx`
          insert into public.audit_logs (actor_id, actor_role, action, resource_type, resource_id, request_id, ip_truncated, after_redacted)
          values (${actor.userId}::uuid, 'admin', 'user.created', 'profile', ${id}, ${requestId}, ${ipTruncated}, ${JSON.stringify({ displayName: input.displayName.trim() })}::jsonb)
        `;
        return mapProfileRow(rows[0]!, input.email.trim().toLowerCase());
      });
    },

    async adminUpdateUser(
      userId: string,
      patch: {
        displayName?: string;
        phoneE164?: string | null;
        countryCode?: string | null;
        preferredLocale?: SupportedLocale;
        isBlocked?: boolean;
      }
    ) {
      const actor = requireStaffPermission('admin:manage_roles');
      return withRlsSession(actor, async (tx) => {
        const rows = await tx<ProfileRow[]>`
          update public.profiles
          set display_name = coalesce(${patch.displayName?.trim() ?? null}, display_name),
              phone_e164 = case when ${patch.phoneE164 !== undefined} then ${patch.phoneE164?.trim() || null} else phone_e164 end,
              country_code = case when ${patch.countryCode !== undefined} then ${patch.countryCode?.trim().toUpperCase() || null} else country_code end,
              preferred_locale = coalesce(${patch.preferredLocale ?? null}::public.app_locale, preferred_locale),
              is_blocked = coalesce(${patch.isBlocked ?? null}, is_blocked),
              updated_at = now()
          where id = ${userId}::uuid
          returning id, display_name, preferred_locale::text as preferred_locale, country_code,
                    avatar_url, phone_e164, preferred_channel::text as preferred_channel,
                    notification_preferences, is_blocked, deletion_requested_at, created_at, updated_at
        `;
        if (!rows[0]) throw new DomainError('NOT_FOUND', 404, `User ${userId} not found.`);
        await tx`
          insert into public.audit_logs (actor_id, actor_role, action, resource_type, resource_id, request_id, ip_truncated, after_redacted)
          values (
            ${actor.userId}::uuid,
            'admin',
            ${patch.isBlocked === true ? 'user.blocked' : patch.isBlocked === false ? 'user.unblocked' : 'user.updated'},
            'profile',
            ${userId},
            ${requestId},
            ${ipTruncated},
            ${JSON.stringify({ isBlocked: rows[0].is_blocked })}::jsonb
          )
        `;
        return mapProfileRow(rows[0], '');
      });
    },

    async adminAnonymizeUser(userId: string) {
      const actor = requireStaffPermission('admin:manage_roles');
      const nowIso = new Date().toISOString();
      return withRlsSession(actor, async (tx) => {
        await tx`delete from public.favorites where user_id = ${userId}::uuid`;
        await tx`delete from public.user_roles where user_id = ${userId}::uuid`;
        const rows = await tx<Array<{ id: string }>>`
          update public.profiles
          set display_name = 'Deleted User',
              phone_e164 = null,
              country_code = null,
              avatar_url = null,
              is_blocked = true,
              deletion_requested_at = ${nowIso}::timestamptz,
              updated_at = now()
          where id = ${userId}::uuid
          returning id
        `;
        if (!rows[0]) throw new DomainError('NOT_FOUND', 404, `User ${userId} not found.`);
        await tx`
          insert into public.audit_logs (actor_id, actor_role, action, resource_type, resource_id, request_id, ip_truncated, after_redacted)
          values (${actor.userId}::uuid, 'admin', 'user.anonymized', 'profile', ${userId}, ${requestId}, ${ipTruncated}, '{"anonymized":true}'::jsonb)
        `;
        return { userId, anonymized: true, deletionRequestedAt: nowIso };
      });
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
      await withRlsSession(ctx.actor, async (tx) => {
        await tx`
          insert into public.analytics_events (id, event_name, distinct_id, listing_id, properties, occurred_at)
          values (
            ${eventId}::uuid,
            ${safe.event},
            ${safe.distinct_id},
            ${params.listingId ?? null}::uuid,
            ${JSON.stringify(redactSensitiveRecord(safe.properties))}::jsonb,
            ${safe.occurred_at}::timestamptz
          )
        `;
      });
      return {
        id: eventId,
        event: safe.event,
        distinctId: safe.distinct_id,
        properties: safe.properties,
        occurredAt: safe.occurred_at
      };
    }
  };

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
        throw new DomainError('VALIDATION_ERROR', 400, (err as Error).message, {
          code: 'MISSING_OR_INVALID_IDEMPOTENCY_KEY'
        });
      }
      const actorScope = ctx.actor?.userId ?? 'anon';
      const method = params.method.toUpperCase();
      const requestHash = sha256Hex(JSON.stringify(params.payload ?? null));
      const sql = getSqlClient();

      const existing = await sql<
        Array<{ request_hash: string; response_status: number; response_body: unknown }>
      >`
        select request_hash, response_status, response_body
        from public.idempotency_keys
        where actor_scope = ${actorScope}
          and http_method = ${method}
          and route_path = ${params.path}
          and idempotency_key = ${key}
          and expires_at > now()
        limit 1
      `;
      if (existing[0]) {
        if (existing[0].request_hash !== requestHash) {
          throw new DomainError(
            'IDEMPOTENCY_CONFLICT',
            409,
            'Idempotency-Key already used with a different request payload.'
          );
        }
        return {
          status: existing[0].response_status,
          body: existing[0].response_body as T,
          replayed: true
        };
      }

      const result = await params.handler();
      if (result.status >= 200 && result.status < 300) {
        await sql`
          insert into public.idempotency_keys (
            actor_scope, http_method, route_path, idempotency_key,
            request_hash, response_status, response_body, expires_at
          ) values (
            ${actorScope},
            ${method},
            ${params.path},
            ${key},
            ${requestHash},
            ${result.status},
            ${JSON.stringify(result.body ?? null)}::jsonb,
            now() + interval '24 hours'
          )
          on conflict (actor_scope, http_method, route_path, idempotency_key) do nothing
        `;
      }
      return { status: result.status, body: result.body, replayed: false };
    }
  };

  return { account, notifications, audit, analytics, idempotency };
}
