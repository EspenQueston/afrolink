import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { createRepositories, resolveExecutionMode } from '@afrolink/database';
import { buildLocalBusinessJsonLd } from '@afrolink/domain';
import { formatLocalizedDate, getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { DriverAddressCard, SponsoredBadge, TrustBadge } from '@afrolink/ui-web';
import { buildTrackedWhatsAppUrl, generateTrackingReference } from '@afrolink/utils';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const repos = createRepositories({ mode: resolveExecutionMode(), actor: null });
  const listing = repos.catalog.getBySlug(slug, locale);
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

  const repos = createRepositories({ mode: resolveExecutionMode(), actor: null });
  const listing = repos.catalog.getBySlug(slug, locale);
  if (!listing) {
    notFound();
  }

  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';
  const canonicalUrl = `${baseUrl}/${locale}/places/${listing.slug}`;
  const jsonLd = buildLocalBusinessJsonLd(listing, canonicalUrl);
  const mapLinks = listing.externalMapLinks;
  const sampleTrackingRef = generateTrackingReference('AFL');
  const primaryWhatsApp =
    listing.contacts.find((c) => c.channel === 'whatsapp')?.displayValue ?? '+8613800138000';
  const whatsappUrl = buildTrackedWhatsAppUrl(
    primaryWhatsApp,
    sampleTrackingRef,
    `Bonjour, je vous contacte depuis AfroLink concernant "${listing.title}"`
  );

  return (
    <article className="space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <TrustBadge trustLevel={listing.trustLevel} locale={locale} />
          {listing.isSponsoredPlacement ? <SponsoredBadge locale={locale} /> : null}
          {listing.lastCheckedAt ? (
            <span className="text-xs text-slate-500">
              {dict.common.lastCheckedPrefix}{' '}
              {formatLocalizedDate(listing.lastCheckedAt, locale)}
            </span>
          ) : null}
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {listing.isOpenNow ? dict.common.openNow : dict.common.closedNow}
          </span>
        </div>

        <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          {listing.title}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {listing.officialName} · {listing.cityCode === 'guangzhou' ? 'Guangzhou' : 'Foshan'} (
          {listing.districtName})
        </p>

        <p className="mt-4 text-base leading-relaxed text-slate-700">{listing.description}</p>

        <div className="mt-6">
          <DriverAddressCard
            addressZh={listing.addressZh}
            addressTranslated={listing.addressTranslated}
            nearestMetroOrLandmark={listing.nearestMetroOrLandmark}
            locale={locale}
          />
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-emerald-800 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            WhatsApp ({sampleTrackingRef})
          </a>
          <Link
            href={`/${locale}/request`}
            className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            {dict.requests.ctaTitle}
          </Link>
          <a
            href={mapLinks.amapGaodeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Ouvrir dans Amap (高德地图)
          </a>
          <a
            href={mapLinks.appleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Apple Plans
          </a>
          <a
            href={mapLinks.googleMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Google Maps
          </a>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
          <span>{dict.common.reportListing}</span>
          <Link
            href={`/${locale}/claim/${listing.slug}`}
            className="font-semibold text-emerald-800 hover:underline"
          >
            {locale === 'fr' ? 'Revendiquer cette fiche' : 'Claim this listing'}
          </Link>
        </div>
      </div>
    </article>
  );
}
