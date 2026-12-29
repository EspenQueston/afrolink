'use client';

import React, { useMemo, useState } from 'react';
import type { ListingAlbum } from '@afrolink/config/media';
import { estimateSourcingCost, type ExternalMapLinks } from '@afrolink/domain';
import { formatLocalizedDate, type PublicLocale } from '@afrolink/i18n';
import type {
  ListingPublicSummary,
  SourcingProfile,
  SourcingServiceKey,
  TrustLevel
} from '@afrolink/schemas';
import { DriverAddressCard, SponsoredBadge, TrustBadge } from '@afrolink/ui-web';
import { B2BInquiryModal } from './b2b-inquiry-modal';
import { TrustExplainerPill } from './trust-explainer-pill';
import { ExpandableTitle } from './expandable-title';
import { PlaceAlbumHero } from './place-album-hero';
import { PlaceInteractiveActions } from './place-interactive-actions';
import { PlaceNearbyProviders } from './place-nearby-providers';
import {
  PlaceReviewsSection,
  type PlaceRatingSummary,
  type PlaceReviewItem
} from './place-reviews-section';

export interface SourcingDetailViewProps {
  locale: PublicLocale;
  cityLabel: string;
  album: ListingAlbum;
  profile: SourcingProfile;
  listing: {
    id: string;
    slug: string;
    title: string;
    commonName: string | null;
    officialName: string;
    cityCode: string;
    districtName: string;
    addressZh: string;
    addressTranslated: string;
    nearestMetroOrLandmark: string | null;
    trustLevel: TrustLevel;
    isSponsoredPlacement: boolean;
    lastCheckedAt?: string | null;
    spokenLanguages: string[];
    hoursConfirmed: boolean;
    isOpenNow: boolean;
    hours: Array<{
      dayOfWeek: number;
      opensAt: string | null;
      closesAt: string | null;
      isClosed: boolean;
    }>;
    contacts: Array<{ channel: string; displayValue: string; isVerified: boolean }>;
    wechatQrUrl?: string | null;
    externalMapLinks: ExternalMapLinks;
    nearbyProviders?: readonly ListingPublicSummary[];
    reviews: PlaceReviewItem[];
  };
  ratingSummary: PlaceRatingSummary;
  whatsappUrl: string | null;
  trackingRef: string;
  viewer: { isAuthenticated: boolean; displayName: string | null; email: string | null };
}

export function SourcingDetailView({
  locale,
  cityLabel,
  album,
  profile,
  listing,
  ratingSummary,
  whatsappUrl,
  trackingRef,
  viewer
}: SourcingDetailViewProps) {
  const isEn = locale === 'en';
  const [orderValueUsd, setOrderValueUsd] = useState(String(Math.max(profile.minOrderUsd, 5000)));
  const [includeQc, setIncludeQc] = useState(true);
  const [selectedService, setSelectedService] = useState<SourcingServiceKey>('factory_search');
  const [modalOpen, setModalOpen] = useState(false);

  const estimate = useMemo(
    () =>
      estimateSourcingCost({
        profile,
        orderValueUsd: Number(orderValueUsd) || profile.minOrderUsd,
        includeQcInspection: includeQc
      }),
    [profile, orderValueUsd, includeQc]
  );

  const titleName = listing.commonName ?? listing.title;

  return (
    <div className="space-y-5">
      {/* Hero + Concise Identity */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <PlaceAlbumHero
            locale={locale}
            listingId={listing.id}
            slug={listing.slug}
            placeName={titleName}
            locationBadge={`${cityLabel} · ${listing.districtName}`}
            album={album}
            isAuthenticated={viewer.isAuthenticated}
          />
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#DCE5DD] bg-white p-5 dark:border-[#1E3B2E] dark:bg-[#0D1E17] lg:col-span-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <TrustBadge trustLevel={listing.trustLevel} locale={locale} />
              <TrustExplainerPill trustLevel={listing.trustLevel} locale={locale} />
              {listing.isSponsoredPlacement && <SponsoredBadge locale={locale} />}
              {profile.factoryAuditAvailable && (
                <span className="rounded-full bg-[#F59E0B]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[#B45309] dark:text-[#FBBF24]">
                  {isEn ? 'On-site QC Audit' : 'Inspection QC Usine'}
                </span>
              )}
              {listing.lastCheckedAt && (
                <span className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Last checked' : 'Dernier contrôle'} ·{' '}
                  {formatLocalizedDate(listing.lastCheckedAt, locale)}
                </span>
              )}
            </div>

            <ExpandableTitle
              text={titleName}
              as="h1"
              className="text-xl font-extrabold leading-tight text-[#0B1F17] dark:text-[#F3F6F1]"
            />

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-2xl bg-[#F3F5EE] p-2.5 dark:bg-[#132A20]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  Commission
                </p>
                <p className="mt-0.5 font-extrabold text-[#064E3B] dark:text-[#34D399]">
                  {profile.commissionPercentMin}–{profile.commissionPercentMax}%
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F5EE] p-2.5 dark:bg-[#132A20]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  Audit QC
                </p>
                <p className="mt-0.5 font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                  ¥{profile.qcInspectionFeeCny}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F5EE] p-2.5 dark:bg-[#132A20]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  MOQ
                </p>
                <p className="mt-0.5 font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                  ${profile.minOrderUsd.toLocaleString()}+
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {profile.citiesCovered.map((city) => (
                <span
                  key={city}
                  className="rounded-lg bg-[#F3F5EE] px-2.5 py-1 text-xs font-bold text-[#0B1F17] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                >
                  {city}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="w-full rounded-xl bg-[#064E3B] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#053D2E]"
            >
              {isEn ? 'Start a Sourcing Inquiry' : 'Lancer une demande Sourcing'}
            </button>
            <PlaceInteractiveActions
              locale={locale}
              listingId={listing.id}
              slug={listing.slug}
              title={titleName}
              cityCode={listing.cityCode}
              categoryKey="sourcing"
              addressZh={listing.addressZh}
              addressTranslated={listing.addressTranslated}
              whatsappUrl={whatsappUrl}
              wechatQrUrl={listing.wechatQrUrl}
              contacts={listing.contacts}
              hours={listing.hours}
              hoursConfirmed={listing.hoursConfirmed}
              isOpenNow={listing.isOpenNow}
              trackingRef={trackingRef}
              mapLinks={listing.externalMapLinks}
              trustLevel={listing.trustLevel}
              isAuthenticated={viewer.isAuthenticated}
              viewerName={viewer.displayName}
              viewerEmail={viewer.email}
            />
          </div>
        </div>
      </div>

      {/* 2-Column Services & Pricing + Budget Estimator */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="rounded-3xl border border-[#DCE5DD] bg-white p-5 dark:border-[#1E3B2E] dark:bg-[#0D1E17] lg:col-span-7">
          <h2 className="mb-3 text-base font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
            {isEn ? 'Services & Transparent Pricing' : 'Services & Tarification Transparente'}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {profile.services.map((svc) => (
              <button
                key={svc.id}
                type="button"
                onClick={() => {
                  setSelectedService(svc.key);
                  setModalOpen(true);
                }}
                className="flex flex-col justify-between gap-2 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE] p-3.5 text-left transition hover:border-[#064E3B] dark:border-[#1E3B2E] dark:bg-[#132A20]"
              >
                <p className="text-sm font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                  {isEn ? svc.nameEn : svc.nameFr}
                </p>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-extrabold text-[#064E3B] dark:text-[#34D399]">
                    {isEn ? svc.pricingLabelEn : svc.pricingLabelFr}
                  </span>
                  {(svc.turnaroundFr || svc.turnaroundEn) && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#5F6E66] dark:bg-[#0D1E17] dark:text-[#8FA49A]">
                      {isEn ? svc.turnaroundEn : svc.turnaroundFr}
                    </span>
                  )}
                </div>
              </button>
            ))}
          </div>

          <div className="mt-4">
            <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Product Sectors' : 'Secteurs couverts'}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {profile.sectors.map((sec) => (
                <span
                  key={sec}
                  className="rounded-full border border-[#DCE5DD] bg-white px-3 py-1 text-xs font-bold text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#0B1812] dark:text-[#F3F6F1]"
                >
                  {sec}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Transparent Fee Estimator */}
        <section className="flex flex-col justify-between gap-4 rounded-3xl border border-[#DCE5DD] bg-[#F3F5EE] p-5 dark:border-[#1E3B2E] dark:bg-[#132A20] lg:col-span-5">
          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
              {isEn ? 'Sourcing Fee Estimator' : 'Simulateur Frais de Sourcing'}
            </h2>

            <label className="block space-y-1">
              <span className="text-[11px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Order value (USD)' : 'Montant commande estimé ($ USD)'}
              </span>
              <input
                type="number"
                min={500}
                step={500}
                value={orderValueUsd}
                onChange={(e) => setOrderValueUsd(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-sm font-extrabold text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#0D1E17] dark:text-[#F3F6F1]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl bg-white px-3 py-2.5 text-xs font-bold text-[#0B1F17] dark:bg-[#0D1E17] dark:text-[#F3F6F1]">
              <span>
                {isEn ? 'Include Pre-Shipment QC Audit' : 'Inclure Inspection QC Usine'} (¥
                {profile.qcInspectionFeeCny})
              </span>
              <input
                type="checkbox"
                checked={includeQc}
                onChange={(e) => setIncludeQc(e.target.checked)}
                className="h-4 w-4 accent-[#064E3B]"
              />
            </label>

            <div className="rounded-2xl bg-[#064E3B] p-4 text-white">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                {isEn ? 'Indicative agency fee' : 'Budget agence indicatif'}
              </p>
              <p className="mt-1 text-2xl font-extrabold">
                ${estimate.estimatedTotalMinUsd} – ${estimate.estimatedTotalMaxUsd}
              </p>
              <p className="mt-1 text-[11px] text-white/80">
                {isEn ? 'Commission' : 'Commission'} ${estimate.commissionMinUsd}–$
                {estimate.commissionMaxUsd}
                {includeQc ? ` + QC ¥${estimate.qcFeeCny}` : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="w-full rounded-xl bg-[#F59E0B] py-2.5 text-sm font-extrabold text-[#0B1F17] transition hover:bg-[#D97706] hover:text-white"
          >
            {isEn ? 'Send Sourcing Brief' : 'Envoyer mon brief sourcing'}
          </button>
        </section>
      </div>

      <DriverAddressCard
        locale={locale}
        addressZh={listing.addressZh}
        addressTranslated={listing.addressTranslated}
        nearestMetroOrLandmark={listing.nearestMetroOrLandmark}
        mapHref={listing.externalMapLinks.amapGaodeUrl}
        mapAppLabel="Amap"
      />

      {listing.nearbyProviders && listing.nearbyProviders.length > 0 && (
        <PlaceNearbyProviders providers={listing.nearbyProviders} locale={locale} />
      )}

      <PlaceReviewsSection
        listingId={listing.id}
        slug={listing.slug}
        locale={locale}
        initialReviews={listing.reviews}
        initialSummary={ratingSummary}
        isAuthenticated={viewer.isAuthenticated}
        viewerName={viewer.displayName}
      />

      <B2BInquiryModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        locale={locale}
        mode="sourcing"
        listingSlug={listing.slug}
        listingName={titleName}
        contacts={listing.contacts}
        defaultGuestName={viewer.displayName}
        initialSector={profile.sectors[0] ?? 'Mobilier'}
        initialSourcingService={selectedService}
        initialBudgetUsd={Number(orderValueUsd) || profile.minOrderUsd}
        availableSectors={profile.sectors}
      />
    </div>
  );
}
