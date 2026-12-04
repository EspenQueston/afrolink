import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { buildLocalBusinessJsonLd } from '@afrolink/domain';
import { formatLocalizedDate, getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import {
  DriverAddressCard,
  getListingMedia,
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
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';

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

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const listing = await repos.catalog.getBySlug(slug, locale);
  if (!listing) {
    notFound();
  }

  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';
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

  return (
    <article className="space-y-4 sm:space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="space-y-5 rounded-2xl border border-[#E2E7DC] bg-white p-4 shadow-sm sm:p-6">
        <MediaPreviewBanner
          imageUrl={media.imageUrl}
          videoUrl={media.videoUrl}
          alt={locale === 'en' ? media.altEn : media.altFr}
          badge={`${listing.cityCode === 'guangzhou' ? 'Guangzhou' : 'Foshan'} · ${listing.districtName}`}
          heightClass="h-44 sm:h-64"
        />

        <div>
          <div className="flex flex-wrap items-center gap-2">
            <TrustBadge trustLevel={listing.trustLevel} locale={locale} />
            {listing.isSponsoredPlacement ? <SponsoredBadge locale={locale} /> : null}
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                listing.isOpenNow
                  ? 'bg-emerald-50 text-emerald-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {listing.isOpenNow ? dict.common.openNow : dict.common.closedNow}
            </span>
            {listing.lastCheckedAt ? (
              <span className="text-[11px] text-slate-500">
                {dict.common.lastCheckedPrefix}{' '}
                {formatLocalizedDate(listing.lastCheckedAt, locale)}
              </span>
            ) : null}
          </div>

          <h1 className="mt-2.5 text-xl font-extrabold text-[#0B1F17] dark:text-[#F3F6F1] sm:text-3xl">
            {listing.title}
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-500 sm:text-sm">
            {listing.officialName} · {listing.cityCode === 'guangzhou' ? 'Guangzhou' : 'Foshan'} (
            {listing.districtName})
          </p>

          <p className="mt-3 text-xs leading-relaxed text-slate-700 sm:text-base">
            {listing.description}
          </p>
        </div>

        <DriverAddressCard
          addressZh={listing.addressZh}
          addressTranslated={listing.addressTranslated}
          nearestMetroOrLandmark={listing.nearestMetroOrLandmark}
          locale={locale}
          mapHref={listing.externalMapLinks.amapGaodeUrl}
          mapAppLabel="Amap"
        />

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

        {listing.reviews.length > 0 ? (
          <section className="space-y-2 border-t border-slate-100 pt-4">
            <h2 className="text-sm font-extrabold text-slate-900">
              Avis vérifiés ({listing.reviews.length})
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {listing.reviews.map((r) => (
                <div key={r.id} className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                  <p className="font-bold text-amber-600">{r.overallRating ?? 5} ★ · Interaction vérifiée</p>
                  <p className="mt-1 text-slate-700">{r.comment}</p>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </article>
  );
}
