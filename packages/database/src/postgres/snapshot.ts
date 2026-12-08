import type { SupportedLocale } from '@afrolink/i18n';
import type { OpeningHourEntry } from '@afrolink/domain';
import type {
  ContactChannel,
  InitialCategoryKey,
  ListingStatus,
  PilotCityCode,
  TrustLevel
} from '@afrolink/schemas';
import { wgs84ToGcj02 } from '@afrolink/utils';
import { createEmptyMemoryState, type MemoryDatabaseState, type StoredReview } from '../memory-store';
import type {
  StoredGuide,
  StoredGuideTranslation,
  StoredListing,
  StoredListingTranslation,
  StoredTrustSignal
} from '../seed-data';
import type { SqlTransaction } from './client';

function iso(value: Date | string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function num(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

interface ListingRow {
  id: string;
  organization_id: string | null;
  primary_category_id: string;
  category_key: InitialCategoryKey;
  slug: string;
  official_name: string;
  common_name: string | null;
  status: ListingStatus;
  trust_status: TrustLevel;
  city_code: PilotCityCode;
  district_id: string;
  district_slug: string;
  district_name: string;
  address_zh: string;
  nearest_metro_or_landmark: string | null;
  lat: number;
  lng: number;
  gcj02_lat: string | null;
  gcj02_lng: string | null;
  spoken_languages: SupportedLocale[];
  price_band: number | null;
  last_checked_at: Date | null;
  verification_expires_at: Date | null;
  published_at: Date | null;
  created_at: Date;
  updated_at: Date;
  attributes: Record<string, unknown> | null;
}

/**
 * Loads every listing the current role may read (RLS decides: `anon` sees published
 * listings only) with translations, aliases, contacts, hours, trust signals, sponsored
 * placements and published reviews, mapped to the in-memory record shapes.
 */
export async function loadCatalogSnapshot(
  tx: SqlTransaction,
  target: MemoryDatabaseState = createEmptyMemoryState()
): Promise<MemoryDatabaseState> {
  const listings = await tx<ListingRow[]>`
    select l.id, l.organization_id, l.primary_category_id, c.slug as category_key, l.slug,
           l.official_name, l.common_name, l.status, l.trust_status, l.city_code,
           l.district_id, d.slug as district_slug, d.name_fr as district_name,
           l.address_zh, l.nearest_metro_or_landmark,
           extensions.st_y(l.location::extensions.geometry) as lat,
           extensions.st_x(l.location::extensions.geometry) as lng,
           l.gcj02_lat, l.gcj02_lng, l.spoken_languages::text[] as spoken_languages,
           l.price_band, l.last_checked_at, l.verification_expires_at,
           l.published_at, l.created_at, l.updated_at, l.attributes
    from public.listings l
    join public.categories c on c.id = l.primary_category_id
    join public.districts d on d.id = l.district_id
  `;
  if (listings.length === 0) return target;
  const ids = listings.map((l) => l.id);

  const [
    translations,
    aliases,
    contacts,
    hours,
    signals,
    placements,
    metrics,
    reviews,
    mediaRows,
    attributeRows,
    relationRows
  ] =
    await Promise.all([
      tx<
        Array<{
          listing_id: string;
          locale: SupportedLocale;
          title: string;
          summary: string;
          description: string;
          address_translated: string;
          services_tags: string[];
          seo_title: string | null;
          seo_description: string | null;
          translation_status: StoredListingTranslation['translationStatus'];
        }>
      >`select listing_id, locale::text as locale, title, summary, description, address_translated,
               services_tags, seo_title, seo_description, translation_status::text as translation_status
        from public.listing_translations where listing_id = any(${ids}::uuid[])`,
      tx<Array<{ listing_id: string; alias: string; transliteration: string | null }>>`
        select listing_id, alias, transliteration from public.listing_aliases
        where listing_id = any(${ids}::uuid[]) order by alias`,
      tx<
        Array<{
          id: string;
          listing_id: string;
          channel: ContactChannel;
          contact_value: string;
          is_public: boolean;
          is_verified: boolean;
        }>
      >`select id, listing_id, channel::text as channel, contact_value, is_public, is_verified
        from public.listing_contacts where listing_id = any(${ids}::uuid[]) order by created_at, id`,
      tx<
        Array<{
          listing_id: string;
          day_of_week: number;
          opens_at: string | null;
          closes_at: string | null;
          is_closed: boolean;
          exception_note: string | null;
        }>
      >`select listing_id, day_of_week, to_char(opens_at, 'HH24:MI') as opens_at,
               to_char(closes_at, 'HH24:MI') as closes_at, is_closed, exception_note
        from public.listing_hours where listing_id = any(${ids}::uuid[]) order by day_of_week`,
      tx<
        Array<{
          listing_id: string;
          signal_key: StoredTrustSignal['signalKey'];
          source: string;
          observation_window: string;
          published_value: string;
        }>
      >`select listing_id, signal_key, source, observation_window, published_value
        from public.trust_signals where listing_id = any(${ids}::uuid[]) order by signal_key`,
      // RLS exposes placements of active campaigns only.
      tx<Array<{ listing_id: string }>>`
        select distinct listing_id from public.placements
        where listing_id = any(${ids}::uuid[])`,
      // Visible to partner members/staff only; anonymous visitors get no rows (popularity 0).
      tx<Array<{ listing_id: string; score: string }>>`
        select listing_id,
               sum(views_count + 3 * contact_clicks_count + 2 * favorites_count + 5 * requests_matched_count) as score
        from public.listing_metrics_daily
        where listing_id = any(${ids}::uuid[]) and metric_date >= current_date - 90
        group by listing_id`,
      tx<
        Array<{
          id: string;
          author_user_id: string;
          listing_id: string;
          traceable_interaction_type: string;
          traceable_interaction_id: string;
          overall_rating: number | null;
          criteria_ratings: StoredReview['criteriaRatings'];
          comment: string;
          partner_reply: string | null;
          partner_replied_at: Date | null;
          status: StoredReview['status'];
          created_at: Date;
        }>
      >`select id, author_user_id, listing_id, traceable_interaction_type, traceable_interaction_id,
               overall_rating, criteria_ratings, comment, partner_reply, partner_replied_at,
               status, created_at
        from public.reviews where listing_id = any(${ids}::uuid[]) order by created_at desc`,
      tx<
        Array<{
          id: string;
          listing_id: string;
          storage_path: string;
          media_type: string;
          credit_text: string | null;
        }>
      >`select id, listing_id, storage_path, media_type, credit_text
        from public.listing_media
        where listing_id = any(${ids}::uuid[]) and moderation_status = 'approved'
        order by sort_order asc, created_at asc`,
      tx<Array<{ listing_id: string; attribute_key: string; attribute_value: unknown }>>`
        select listing_id, attribute_key, attribute_value
        from public.listing_attributes
        where listing_id = any(${ids}::uuid[])`,
      tx<Array<{ source_listing_id: string; target_listing_id: string }>>`
        select source_listing_id, target_listing_id
        from public.listing_relations
        where source_listing_id = any(${ids}::uuid[])`
    ]);

  const sponsored = new Set(placements.map((p) => p.listing_id));
  const popularity = new Map(metrics.map((m) => [m.listing_id, Number(m.score) || 0]));
  const slugById = new Map<string, string>();

  for (const row of listings) {
    slugById.set(row.id, row.slug);
    const wgs84 = { lat: Number(row.lat), lng: Number(row.lng) };
    const gcjLat = num(row.gcj02_lat);
    const gcjLng = num(row.gcj02_lng);
    const listing: StoredListing = {
      id: row.id,
      organizationId: row.organization_id,
      primaryCategoryId: row.primary_category_id,
      categoryKey: row.category_key,
      slug: row.slug,
      officialName: row.official_name,
      commonName: row.common_name,
      status: row.status,
      trustStatus: row.trust_status,
      cityCode: row.city_code,
      districtId: row.district_id,
      districtSlug: row.district_slug,
      districtName: row.district_name,
      addressZh: row.address_zh,
      nearestMetroOrLandmark: row.nearest_metro_or_landmark,
      coordinatesWgs84: wgs84,
      coordinatesGcj02:
        gcjLat !== null && gcjLng !== null ? { lat: gcjLat, lng: gcjLng } : wgs84ToGcj02(wgs84),
      spokenLanguages: row.spoken_languages,
      priceBand: row.price_band,
      lastCheckedAt: iso(row.last_checked_at),
      verificationExpiresAt: iso(row.verification_expires_at),
      isSponsoredPlacement: sponsored.has(row.id),
      popularityScore: popularity.get(row.id) ?? 0,
      translations: {},
      aliases: [],
      contacts: [],
      hours: [],
      trustSignals: [],
      media: [],
      attributes: row.attributes && typeof row.attributes === 'object' ? { ...row.attributes } : {},
      relatedListingIds: [],
      publishedAt: iso(row.published_at),
      createdAt: iso(row.created_at) ?? new Date(0).toISOString(),
      updatedAt: iso(row.updated_at) ?? new Date(0).toISOString()
    };
    target.listings.set(listing.id, listing);
  }

  for (const t of translations) {
    const listing = target.listings.get(t.listing_id);
    if (!listing) continue;
    listing.translations[t.locale] = {
      locale: t.locale,
      title: t.title,
      summary: t.summary,
      description: t.description,
      addressTranslated: t.address_translated,
      servicesTags: t.services_tags,
      ...(t.seo_title ? { seoTitle: t.seo_title } : {}),
      ...(t.seo_description ? { seoDescription: t.seo_description } : {}),
      translationStatus: t.translation_status
    };
  }
  for (const a of aliases) {
    const listing = target.listings.get(a.listing_id);
    if (!listing) continue;
    listing.aliases.push(a.alias);
    if (a.transliteration) listing.aliases.push(a.transliteration);
  }
  for (const c of contacts) {
    target.listings.get(c.listing_id)?.contacts.push({
      id: c.id,
      channel: c.channel,
      contactValue: c.contact_value,
      isPublic: c.is_public,
      isVerified: c.is_verified
    });
  }
  for (const h of hours) {
    const entry: OpeningHourEntry = {
      dayOfWeek: h.day_of_week,
      opensAt: h.opens_at,
      closesAt: h.closes_at,
      isClosed: h.is_closed,
      ...(h.exception_note ? { exceptionNote: h.exception_note } : {})
    };
    target.listings.get(h.listing_id)?.hours.push(entry);
  }
  for (const s of signals) {
    target.listings.get(s.listing_id)?.trustSignals.push({
      signalKey: s.signal_key,
      source: s.source,
      observationWindow: s.observation_window,
      publishedValue: s.published_value
    });
  }
  for (const m of mediaRows) {
    target.listings.get(m.listing_id)?.media?.push({
      id: m.id,
      url: m.storage_path,
      mediaType: m.media_type,
      creditText: m.credit_text
    });
  }
  for (const attr of attributeRows) {
    const listing = target.listings.get(attr.listing_id);
    if (!listing) continue;
    if (!listing.attributes) listing.attributes = {};
    listing.attributes[attr.attribute_key] = attr.attribute_value;
  }
  for (const rel of relationRows) {
    target.listings.get(rel.source_listing_id)?.relatedListingIds?.push(rel.target_listing_id);
  }
  for (const r of reviews) {
    target.reviews.set(r.id, {
      id: r.id,
      authorUserId: r.author_user_id,
      listingId: r.listing_id,
      listingSlug: slugById.get(r.listing_id) ?? '',
      traceableInteractionType: r.traceable_interaction_type,
      traceableInteractionId: r.traceable_interaction_id,
      overallRating: r.overall_rating,
      criteriaRatings: r.criteria_ratings,
      comment: r.comment,
      partnerReply: r.partner_reply,
      partnerRepliedAt: iso(r.partner_replied_at),
      status: r.status,
      createdAt: iso(r.created_at) ?? new Date(0).toISOString()
    });
  }
  return target;
}

/** Loads the guides the current role may read (RLS: published guides for `anon`). */
export async function loadGuidesSnapshot(
  tx: SqlTransaction,
  target: MemoryDatabaseState = createEmptyMemoryState()
): Promise<MemoryDatabaseState> {
  const guides = await tx<
    Array<{
      id: string;
      slug: string;
      city_code: PilotCityCode | null;
      status: StoredGuide['status'];
      is_sponsored: boolean;
      version: number;
      last_checked_at: Date | null;
      expires_at: Date | null;
      published_at: Date | null;
    }>
  >`select id, slug, city_code, status, is_sponsored, version, last_checked_at, expires_at, published_at
    from public.guides order by published_at desc nulls last, slug`;
  if (guides.length === 0) return target;

  const translations = await tx<
    Array<{
      guide_id: string;
      locale: SupportedLocale;
      title: string;
      excerpt: string;
      body_mdx: string;
      seo_title: string | null;
      seo_description: string | null;
      related_listing_ids: string[];
      translation_status: StoredGuideTranslation['translationStatus'];
    }>
  >`select guide_id, locale::text as locale, title, excerpt, body_mdx, seo_title, seo_description,
           related_listing_ids::text[] as related_listing_ids, translation_status::text as translation_status
    from public.guide_translations where guide_id = any(${guides.map((g) => g.id)}::uuid[])`;

  const byId = new Map<string, StoredGuide>();
  for (const g of guides) {
    const guide: StoredGuide = {
      id: g.id,
      slug: g.slug,
      cityCode: g.city_code,
      status: g.status,
      isSponsored: g.is_sponsored,
      version: g.version,
      lastCheckedAt: iso(g.last_checked_at),
      expiresAt: iso(g.expires_at),
      publishedAt: iso(g.published_at),
      translations: {}
    };
    byId.set(g.id, guide);
    target.guides.set(g.slug, guide);
  }
  for (const t of translations) {
    const guide = byId.get(t.guide_id);
    if (!guide) continue;
    guide.translations[t.locale] = {
      locale: t.locale,
      title: t.title,
      excerpt: t.excerpt,
      bodyMdx: t.body_mdx,
      ...(t.seo_title ? { seoTitle: t.seo_title } : {}),
      ...(t.seo_description ? { seoDescription: t.seo_description } : {}),
      relatedListingIds: t.related_listing_ids,
      translationStatus: t.translation_status
    };
  }
  return target;
}
