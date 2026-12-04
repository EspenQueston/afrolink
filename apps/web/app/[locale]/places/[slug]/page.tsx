import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatCityLabel } from '@afrolink/config/guangdong';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { buildLocalBusinessJsonLd } from '@afrolink/domain';
import { formatLocalizedDate, getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import {
  DriverAddressCard,
  getListingMedia,
  Icon,
  MediaPreviewBanner,
  SponsoredBadge,
  TrustBadge
} from '@afrolink/ui-web';
import { buildTrackedWhatsAppUrl, generateTrackingReference } from '@afrolink/utils';
import { PlaceInteractiveActions } from '@/components/place-interactive-actions';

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

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const listing = await repos.catalog.getBySlug(slug, locale);
  if (!listing) {
    notFound();
  }

  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';
  const canonicalUrl = `${baseUrl}/${locale}/places/${listing.slug}`;
  const jsonLd = buildLocalBusinessJsonLd(listing, canonicalUrl);
  const sampleTrackingRef = generateTrackingReference('AFL');
  const primaryWhatsApp =
    listing.contacts.find((c) => c.channel === 'whatsapp')?.displayValue ?? '+8613800138000';
  const wechatHandle =
    listing.contacts.find((c) => c.channel === 'wechat')?.displayValue ?? null;
  const whatsappUrl = buildTrackedWhatsAppUrl(
    primaryWhatsApp,
    sampleTrackingRef,
    `Bonjour, je vous contacte depuis AfroLink concernant "${listing.title}"`
  );

  const media = getListingMedia(listing.categoryKey);
  const cityLabel = formatCityLabel(listing.cityCode);

  return (
    <article className="afl-animate-in space-y-5">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Clean Breadcrumb Bar */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[#5F6E66] dark:text-[#8FA49A]">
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
        <span className="truncate font-bold text-[#0B1F17] dark:text-[#F3F6F1]">{listing.title}</span>
      </nav>

      {/* Modern 2-Column Bento Architecture */}
      <div className="grid gap-5 lg:grid-cols-[1.45fr_0.95fr] lg:items-start">
        {/* Left: Live Media Hero + Specs + Clickable Chinese Driver Address + Reviews */}
        <div className="space-y-5">
          <div className="overflow-hidden rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#12271F] sm:p-5">
            <MediaPreviewBanner
              imageUrl={media.imageUrl}
              videoUrl={media.videoUrl}
              alt={isEn ? media.altEn : media.altFr}
              badge={`${cityLabel} · ${listing.districtName}`}
              heightClass="h-52 sm:h-72"
            />

            <div className="mt-5 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <TrustBadge trustLevel={listing.trustLevel} locale={locale} />
                {listing.isSponsoredPlacement ? <SponsoredBadge locale={locale} /> : null}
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
                {listing.lastCheckedAt ? (
                  <span className="text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                    {dict.common.lastCheckedPrefix}{' '}
                    {formatLocalizedDate(listing.lastCheckedAt, locale)}
                  </span>
                ) : null}
              </div>

              <h1 className="text-2xl font-black tracking-tight text-[#0B1F17] dark:text-[#F3F6F1] sm:text-3xl">
                {listing.title}
              </h1>

              <p className="text-xs font-semibold text-[#5F6E66] dark:text-[#8FA49A] sm:text-sm">
                {listing.officialName} · {cityLabel} ({listing.districtName})
              </p>

              {/* Quick Spec Chips */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#F3F5EE] px-2.5 py-1 text-[11px] font-bold text-[#0B1F17] dark:bg-[#091812] dark:text-[#F3F6F1]">
                  <Icon name="interpreters" className="h-3.5 w-3.5 text-[#064E3B] dark:text-[#34D399]" />
                  {listing.spokenLanguages.join(' · ').toUpperCase()}
                </span>
                {listing.servicesTags.slice(0, 4).map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4B5B53] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#C2D1C9]"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <p className="pt-1 text-sm leading-relaxed text-[#4B5B53] dark:text-[#C2D1C9]">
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

          {listing.reviews.length > 0 ? (
            <section className="space-y-3 rounded-2xl border border-[#E2E7DC] bg-white p-4 dark:border-[#223D32] dark:bg-[#12271F] sm:p-5">
              <h2 className="text-sm font-black text-[#0B1F17] dark:text-white">
                {isEn ? `Verified reviews (${listing.reviews.length})` : `Avis vérifiés (${listing.reviews.length})`}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {listing.reviews.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 text-xs dark:border-[#223D32] dark:bg-[#091812]"
                  >
                    <p className="font-extrabold text-[#B45309] dark:text-[#F59E0B]">
                      {r.overallRating ?? 5} ★ · {isEn ? 'Verified interaction' : 'Interaction vérifiée'}
                    </p>
                    <p className="mt-1.5 text-[#4B5B53] dark:text-[#C2D1C9]">{r.comment}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>

        {/* Right: Sticky Action & Conversion Bento Panel */}
        <aside className="rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5 lg:sticky lg:top-20">
          <p className="mb-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Direct Contact & Navigation' : 'Contact & Itinéraire'}
          </p>
          <PlaceInteractiveActions
            locale={locale}
            listingId={listing.id}
            slug={listing.slug}
            title={listing.title}
            addressZh={listing.addressZh}
            addressTranslated={listing.addressTranslated}
            whatsappUrl={whatsappUrl}
            wechatHandle={wechatHandle}
            trackingRef={sampleTrackingRef}
            mapLinks={listing.externalMapLinks}
          />
        </aside>
      </div>
    </article>
  );
}
