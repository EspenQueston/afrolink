import React from 'react';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { hydrateActor, SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { formatCityLabel } from '@afrolink/config/guangdong';
import { getListingAlbum } from '@afrolink/config/media';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { buildLocalBusinessJsonLd } from '@afrolink/domain';
import { formatLocalizedDate, getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { DriverAddressCard, SponsoredBadge, TrustBadge } from '@afrolink/ui-web';
import { buildTrackedWhatsAppUrl, generateTrackingReference } from '@afrolink/utils';
import { AccommodationDetailView } from '@/components/accommodation-detail-view';
import { ExpandableTitle } from '@/components/expandable-title';
import { FreightDetailView } from '@/components/freight-detail-view';
import { InterpreterDetailView } from '@/components/interpreter-detail-view';
import { LiveDistanceBadge } from '@/components/live-distance-badge';
import { OfficeAdvisoryCta } from '@/components/office-advisory-cta';
import { PlaceAlbumHero } from '@/components/place-album-hero';
import { PlaceInteractiveActions } from '@/components/place-interactive-actions';
import { PlaceNearbyProviders } from '@/components/place-nearby-providers';
import { PlaceReviewsSection } from '@/components/place-reviews-section';
import { PlaceVisitorGuidance } from '@/components/place-visitor-guidance';
import { RestaurantDetailView } from '@/components/restaurant-detail-view';
import { SourcingDetailView } from '@/components/sourcing-detail-view';
import { TrustExplainerPill } from '@/components/trust-explainer-pill';

export const dynamic = 'force-dynamic';

async function resolveOptionalViewer(): Promise<{
  isAuthenticated: boolean;
  displayName: string | null;
  email: string | null;
}> {
  try {
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawToken) return { isAuthenticated: false, displayName: null, email: null };
    const verified = await verifySignedSessionCookie(rawToken);
    if (!verified || verified.isBlocked || verified.recoveryOnly) {
      return { isAuthenticated: false, displayName: null, email: null };
    }
    const hydrated = await hydrateActor(verified);
    if (!hydrated || hydrated.isBlocked || hydrated.recoveryOnly) {
      return { isAuthenticated: false, displayName: null, email: null };
    }
    const email = hydrated.email ?? null;
    let displayName = email ? email.split('@')[0] ?? null : null;
    try {
      const repos = createDataAccess({ mode: resolveExecutionMode(), actor: hydrated });
      const profile = await repos.account.getProfile();
      if (profile.displayName?.trim()) displayName = profile.displayName.trim();
    } catch {
      // Keep email prefix fallback
    }
    return { isAuthenticated: true, displayName, email };
  } catch {
    return { isAuthenticated: false, displayName: null, email: null };
  }
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const listing = await repos.catalog.getBySlug(slug, locale);
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';

  if (!listing) {
    return { title: 'AfroLink' };
  }

  return {
    title: `${listing.title} | AfroLink`,
    description: listing.summary,
    alternates: {
      canonical: `${baseUrl}/${locale}/places/${listing.slug}`,
      languages: {
        fr: `${baseUrl}/fr/places/${listing.slug}`,
        en: `${baseUrl}/en/places/${listing.slug}`
      }
    }
  };
}

export default async function PlaceDetailPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);
  const isEn = locale === 'en';

  const [repos, viewer] = [
    createDataAccess({ mode: resolveExecutionMode(), actor: null }),
    await resolveOptionalViewer()
  ];
  const listing = await repos.catalog.getBySlug(slug, locale);
  if (!listing) {
    notFound();
  }

  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';
  const canonicalUrl = `${baseUrl}/${locale}/places/${listing.slug}`;
  const jsonLd = buildLocalBusinessJsonLd(listing, canonicalUrl);
  const sampleTrackingRef = generateTrackingReference('AFL');
  const primaryWhatsApp =
    listing.contacts.find((c) => c.channel === 'whatsapp')?.displayValue ?? null;
  const whatsappUrl = primaryWhatsApp
    ? buildTrackedWhatsAppUrl(
        primaryWhatsApp,
        sampleTrackingRef,
        `Bonjour, je vous contacte depuis AfroLink concernant "${listing.title}"`
      )
    : null;

  const album = getListingAlbum(listing.categoryKey, listing.slug, listing.media);
  const cityLabel = formatCityLabel(listing.cityCode);
  const ratingSummary = listing.ratingSummary ?? {
    averageScore: null,
    reviewCount: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    criteriaAverages: null
  };

  return (
    <article className="afl-animate-in space-y-5">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Clean Breadcrumb Bar */}
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-2 text-xs text-[#5F6E66] dark:text-[#8FA49A]"
      >
        <Link href={`/${locale}`} className="font-semibold hover:text-[#064E3B] dark:hover:text-[#34D399]">
          {isEn ? 'Home' : 'Accueil'}
        </Link>
        <span>/</span>
        <Link
          href={`/${locale}/categories/${listing.categoryKey}`}
          className="font-semibold hover:text-[#064E3B] dark:hover:text-[#34D399]"
        >
          {dict.categories[listing.categoryKey]}
        </Link>
        <span>/</span>
        <span className="truncate font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
          {listing.commonName ?? listing.title}
        </span>
      </nav>

      {/* Dedicated Meituan Hotels / Restaurants Single Pages vs. B2B/Market Bento */}
      {listing.categoryKey === 'hotels' && listing.accommodationProfile ? (
        <AccommodationDetailView
          locale={locale}
          cityLabel={cityLabel}
          album={album}
          profile={listing.accommodationProfile}
          listing={{
            ...listing,
            categoryKey: 'hotels'
          }}
          ratingSummary={ratingSummary}
          whatsappUrl={whatsappUrl}
          trackingRef={sampleTrackingRef}
          viewer={viewer}
        />
      ) : listing.categoryKey === 'restaurants' && listing.restaurantProfile ? (
        <RestaurantDetailView
          locale={locale}
          cityLabel={cityLabel}
          album={album}
          profile={listing.restaurantProfile}
          listing={{
            ...listing,
            categoryKey: 'restaurants'
          }}
          ratingSummary={ratingSummary}
          whatsappUrl={whatsappUrl}
          trackingRef={sampleTrackingRef}
          viewer={viewer}
        />
      ) : listing.categoryKey === 'freight' && listing.freightProfile ? (
        <FreightDetailView
          locale={locale}
          cityLabel={cityLabel}
          album={album}
          profile={listing.freightProfile}
          listing={listing}
          ratingSummary={ratingSummary}
          whatsappUrl={whatsappUrl}
          trackingRef={sampleTrackingRef}
          viewer={viewer}
        />
      ) : listing.categoryKey === 'sourcing' && listing.sourcingProfile ? (
        <SourcingDetailView
          locale={locale}
          cityLabel={cityLabel}
          album={album}
          profile={listing.sourcingProfile}
          listing={listing}
          ratingSummary={ratingSummary}
          whatsappUrl={whatsappUrl}
          trackingRef={sampleTrackingRef}
          viewer={viewer}
        />
      ) : listing.categoryKey === 'interpreters' && listing.interpreterProfile ? (
        <InterpreterDetailView
          locale={locale}
          cityLabel={cityLabel}
          album={album}
          profile={listing.interpreterProfile}
          listing={listing}
          ratingSummary={ratingSummary}
          whatsappUrl={whatsappUrl}
          trackingRef={sampleTrackingRef}
          viewer={viewer}
        />
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1.45fr_0.95fr] lg:items-start">
        {/* Left: Interactive Album Hero + Compact Meta + Clickable Chinese Driver Address + Score & Reviews */}
        <div className="min-w-0 space-y-5">
          <div className="overflow-hidden rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#12271F] sm:p-5">
            <PlaceAlbumHero
              locale={locale}
              listingId={listing.id}
              slug={listing.slug}
              placeName={listing.commonName ?? listing.title}
              locationBadge={`${cityLabel} · ${listing.districtName}`}
              album={album}
              isAuthenticated={viewer.isAuthenticated}
            />

            <div className="mt-4 space-y-3">
              <ExpandableTitle
                text={listing.commonName ?? listing.title}
                as="h1"
                className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-[#F3F6F1] sm:text-2xl"
              />

              {/* Trust, Score, Open/Closed & Last Checked Row (no grey subtitle or EN-FR-ZH chip) */}
              <div className="flex flex-wrap items-center gap-2">
                <TrustBadge trustLevel={listing.trustLevel} locale={locale} />
                <TrustExplainerPill trustLevel={listing.trustLevel} locale={locale} />
                {listing.isSponsoredPlacement ? <SponsoredBadge locale={locale} /> : null}
                <LiveDistanceBadge
                  coords={listing.coordinatesWgs84}
                  locale={locale}
                  showTravelTime
                  promptWhenUnset
                />
                {ratingSummary.averageScore !== null ? (
                  <a
                    href="#place-reviews"
                    className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-black text-[#92400E] transition hover:bg-[#FDE68A] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]"
                  >
                    <span>★ {ratingSummary.averageScore.toFixed(1)} / 5</span>
                    <span className="font-semibold opacity-80">({ratingSummary.reviewCount})</span>
                  </a>
                ) : null}
                {listing.hoursConfirmed ? (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      listing.isOpenNow
                        ? 'bg-[#ECFDF5] text-[#064E3B] dark:bg-emerald-950/60 dark:text-[#34D399]'
                        : 'bg-[#F3F5EE] text-[#5F6E66] dark:bg-[#091812] dark:text-[#8FA49A]'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        listing.isOpenNow ? 'bg-[#064E3B] dark:bg-[#34D399]' : 'bg-[#8E9A93]'
                      }`}
                    />
                    {listing.isOpenNow ? dict.common.openNow : dict.common.closedNow}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F3F5EE] px-2.5 py-0.5 text-[11px] font-semibold text-[#5F6E66] dark:bg-[#091812] dark:text-[#8FA49A]">
                    {isEn ? 'Hours unconfirmed' : 'Horaires à confirmer'}
                  </span>
                )}
                {listing.lastCheckedAt ? (
                  <span className="text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                    {dict.common.lastCheckedPrefix}{' '}
                    {formatLocalizedDate(listing.lastCheckedAt, locale)}
                  </span>
                ) : null}
              </div>

              {/* Service / Specialty Tags */}
              {listing.servicesTags.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {listing.servicesTags.slice(0, 5).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-1 text-[11px] font-semibold text-[#4B5B53] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              ) : null}

              <p className="text-sm leading-relaxed text-[#4B5B53] dark:text-[#C2D1C9]">
                {listing.description}
              </p>
            </div>
          </div>

          <DriverAddressCard
            addressZh={listing.addressZh}
            addressTranslated={listing.addressTranslated}
            nearestMetroOrLandmark={listing.nearestMetroOrLandmark}
            locale={locale}
            mapHref={listing.externalMapLinks.amapGaodeUrl}
            mapAppLabel="Amap"
          />

          {listing.visitorGuidance ? (
            <PlaceVisitorGuidance locale={locale} guidance={listing.visitorGuidance} />
          ) : null}

          {listing.nearbyProviders && listing.nearbyProviders.length > 0 ? (
            <PlaceNearbyProviders locale={locale} providers={listing.nearbyProviders} />
          ) : null}

          <PlaceReviewsSection
            locale={locale}
            listingId={listing.id}
            slug={listing.slug}
            initialReviews={listing.reviews}
            initialSummary={ratingSummary}
            isAuthenticated={viewer.isAuthenticated}
            viewerName={viewer.displayName}
          />
        </div>

        {/* Right: Sticky Optimized Contact & Action Hub */}
        <aside className="min-w-0 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5 lg:sticky lg:top-20">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#064E3B] dark:text-[#34D399]">
              {isEn ? 'Contact & Navigation' : 'Contact & Itinéraire'}
            </p>
            {ratingSummary.averageScore !== null ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-black text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
                ★ {ratingSummary.averageScore.toFixed(1)}
              </span>
            ) : null}
          </div>
          {listing.categoryKey === 'offices' || listing.categoryKey === 'business_services' ? (
            <OfficeAdvisoryCta
              locale={locale}
              categoryKey={listing.categoryKey}
              listingSlug={listing.slug}
              listingName={listing.commonName ?? listing.title}
              contacts={listing.contacts}
              viewerName={viewer.displayName}
            />
          ) : null}
          <PlaceInteractiveActions
            locale={locale}
            listingId={listing.id}
            slug={listing.slug}
            title={listing.commonName ?? listing.title}
            cityCode={listing.cityCode}
            categoryKey={listing.categoryKey}
            addressZh={listing.addressZh}
            addressTranslated={listing.addressTranslated}
            whatsappUrl={whatsappUrl}
            wechatQrUrl={listing.wechatQrUrl}
            contacts={listing.contacts}
            hours={listing.hours}
            hoursConfirmed={listing.hoursConfirmed}
            isOpenNow={listing.isOpenNow}
            trackingRef={sampleTrackingRef}
            mapLinks={listing.externalMapLinks}
            trustLevel={listing.trustLevel}
            isAuthenticated={viewer.isAuthenticated}
            viewerName={viewer.displayName}
            viewerEmail={viewer.email}
          />
        </aside>
      </div>
      )}
    </article>
  );
}
