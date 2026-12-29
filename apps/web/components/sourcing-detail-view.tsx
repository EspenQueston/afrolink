'use client';

import React, { useMemo, useState } from 'react';
import type { ListingAlbum } from '@afrolink/config/media';
import { estimateSourcingCost, type ExternalMapLinks } from '@afrolink/domain';
import type { PublicLocale } from '@afrolink/i18n';
import type {
  ListingPublicSummary,
  SourcingProfile,
  SourcingServiceKey,
  TrustLevel
} from '@afrolink/schemas';
import { DriverAddressCard, TrustBadge } from '@afrolink/ui-web';
import { B2BInquiryModal } from './b2b-inquiry-modal';
import { ExpandableTitle } from './expandable-title';
import { LiveDistanceBadge } from './live-distance-badge';
import { PlaceAlbumHero } from './place-album-hero';
import { PlaceInteractiveActions } from './place-interactive-actions';
import { PlaceNearbyProviders } from './place-nearby-providers';
import {
  PlaceReviewsSection,
  type PlaceRatingSummary,
  type PlaceReviewItem
} from './place-reviews-section';

const ORDER_PRESETS = [2000, 5000, 10000, 25000] as const;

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
    coordinatesWgs84?: { lat: number; lng: number };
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
  const [includeLoading, setIncludeLoading] = useState(false);
  const [selectedSector, setSelectedSector] = useState(profile.sectors[0] ?? 'Sourcing');
  const [selectedService, setSelectedService] = useState<SourcingServiceKey>(
    profile.services[0]?.key ?? 'factory_search'
  );
  const [modalOpen, setModalOpen] = useState(false);

  const estimate = useMemo(
    () =>
      estimateSourcingCost({
        profile,
        orderValueUsd: Number(orderValueUsd) || profile.minOrderUsd,
        includeQcInspection: includeQc,
        includeContainerLoading: includeLoading
      }),
    [profile, orderValueUsd, includeQc, includeLoading]
  );

  const titleName = listing.commonName ?? listing.title;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1.45fr_0.95fr] lg:items-start">
      {/* Left Column: Unified Mobile/PWA & Desktop Core */}
      <div className="min-w-0 space-y-5">
        {/* Hero Card (Zero overflow on iPhone SE 375px + max 4 badges all colors combined) */}
        <div className="overflow-hidden rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#12271F] sm:p-5">
          <PlaceAlbumHero
            locale={locale}
            listingId={listing.id}
            slug={listing.slug}
            placeName={titleName}
            locationBadge={`${cityLabel} · ${listing.districtName}`}
            album={album}
            isAuthenticated={viewer.isAuthenticated}
          />

          <div className="mt-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <ExpandableTitle
                text={titleName}
                as="h1"
                className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-[#F3F6F1] sm:text-2xl"
              />
              <div className="shrink-0 text-right">
                <span className="text-lg font-black text-[#064E3B] dark:text-[#34D399]">
                  {profile.commissionPercentMin}–{profile.commissionPercentMax}%
                </span>
              </div>
            </div>

            {/* Strictly capped to 4 badges max (all colors combined) */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  profile.factoryAuditAvailable ? (
                    <span
                      key="qc"
                      className="inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-[#10B981] dark:text-[#04140E]"
                    >
                      ✓ {isEn ? 'QC Audit' : 'Audit QC Usine'}
                    </span>
                  ) : null,
                  <span
                    key="moq"
                    className="inline-flex items-center rounded-full border border-[#064E3B]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#064E3B] dark:border-[#10B981]/30 dark:bg-emerald-950/60 dark:text-[#34D399]"
                  >
                    MOQ ${profile.minOrderUsd.toLocaleString()}+
                  </span>,
                  <TrustBadge key="trust" trustLevel={listing.trustLevel} locale={locale} />,
                  listing.coordinatesWgs84 ? (
                    <LiveDistanceBadge
                      key="distance"
                      coords={listing.coordinatesWgs84}
                      locale={locale}
                      showTravelTime
                    />
                  ) : null
                ]
                  .filter(Boolean)
                  .slice(0, 4)
              )}
            </div>
          </div>
        </div>

        {/* Compact 3-KPI Strip */}
        <div className="grid grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
            <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              Commission
            </p>
            <p className="mt-0.5 text-base font-black text-[#064E3B] dark:text-[#34D399]">
              {profile.commissionPercentMin}–{profile.commissionPercentMax}%
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
            <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              Audit QC
            </p>
            <p className="mt-0.5 text-base font-black text-[#0B1F17] dark:text-[#F3F6F1]">
              ¥{profile.qcInspectionFeeCny}
            </p>
          </div>
          <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
            <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              MOQ
            </p>
            <p className="mt-0.5 text-base font-black text-[#0B1F17] dark:text-[#F3F6F1]">
              ${profile.minOrderUsd.toLocaleString()}+
            </p>
          </div>
        </div>

        {/* Services & Selectable Sectors */}
        <section className="min-w-0 space-y-4 rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5">
          <h2 className="text-xs font-black uppercase tracking-[0.12em] text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Services & Pricing' : 'Services & Tarification'}
          </h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {profile.services.map((svc) => {
              const active = selectedService === svc.key;
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => setSelectedService(svc.key)}
                  className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-[#064E3B] bg-[#ECFDF5] dark:border-[#10B981] dark:bg-emerald-950/50'
                      : 'border-[#E2E7DC] bg-[#F3F5EE]/70 hover:border-[#064E3B]/50 dark:border-[#223D32] dark:bg-[#091812]'
                  }`}
                >
                  <p className="text-sm font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                    {isEn ? svc.nameEn : svc.nameFr}
                  </p>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-black text-[#064E3B] dark:text-[#34D399]">
                      {isEn ? svc.pricingLabelEn : svc.pricingLabelFr}
                    </span>
                    {(svc.turnaroundFr || svc.turnaroundEn) ? (
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#5F6E66] dark:bg-[#12271F] dark:text-[#8FA49A]">
                        {isEn ? svc.turnaroundEn : svc.turnaroundFr}
                      </span>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>

          {profile.sectors.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {profile.sectors.map((sec) => {
                const active = selectedSector === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setSelectedSector(sec)}
                    className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                      active
                        ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#04140E]'
                        : 'border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]'
                    }`}
                  >
                    {sec}
                  </button>
                );
              })}
            </div>
          ) : null}
        </section>

        {/* Transparent Sourcing Fee Simulator (1:1 Parity with Mobile) */}
        <section className="min-w-0 space-y-4 rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5">
          <h2 className="text-xs font-black uppercase tracking-[0.12em] text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Sourcing Fee Simulator' : 'Simulateur Frais Sourcing'}
          </h2>

          <label className="block space-y-1.5">
            <span className="text-[11px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Order value ($ USD)' : 'Montant commande ($ USD)'}
            </span>
            <input
              type="number"
              min={500}
              step={500}
              value={orderValueUsd}
              onChange={(e) => setOrderValueUsd(e.target.value)}
              className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 text-sm font-black text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]"
            />
          </label>

          {/* Quick Order Presets */}
          <div className="flex flex-wrap gap-1.5">
            {ORDER_PRESETS.map((amt) => {
              const active = Number(orderValueUsd) === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setOrderValueUsd(String(amt))}
                  className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                    active
                      ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]'
                  }`}
                >
                  ${amt / 1000}k
                </button>
              );
            })}
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]">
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

          {profile.containerLoadingFeeCny ? (
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]">
              <span>
                {isEn ? 'Container loading supervision' : 'Supervision chargement conteneur'} (¥
                {profile.containerLoadingFeeCny})
              </span>
              <input
                type="checkbox"
                checked={includeLoading}
                onChange={(e) => setIncludeLoading(e.target.checked)}
                className="h-4 w-4 accent-[#064E3B]"
              />
            </label>
          ) : null}

          <div className="rounded-2xl bg-[#064E3B] p-4 text-white">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">
              {isEn ? 'Indicative agency fee' : 'Budget agence indicatif'}
            </p>
            <p className="mt-1 text-2xl font-black">
              ${estimate.estimatedTotalMinUsd} – ${estimate.estimatedTotalMaxUsd}
            </p>
            <p className="mt-1 text-[11px] text-white/80">
              Commission ${estimate.commissionMinUsd}–${estimate.commissionMaxUsd}
              {estimate.qcFeeCny > 0 ? ` + QC ¥${estimate.qcFeeCny}` : ''}
              {estimate.loadingFeeCny > 0 ? ` + Loading ¥${estimate.loadingFeeCny}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="w-full rounded-xl bg-[#F59E0B] py-3 text-sm font-black text-[#0B1F17] transition hover:bg-[#D97706] hover:text-white"
          >
            {isEn ? 'Send Sourcing Brief' : 'Envoyer mon brief sourcing'}
          </button>
        </section>

        <DriverAddressCard
          locale={locale}
          addressZh={listing.addressZh}
          addressTranslated={listing.addressTranslated}
          nearestMetroOrLandmark={listing.nearestMetroOrLandmark}
          mapHref={listing.externalMapLinks.amapGaodeUrl}
          mapAppLabel="Amap"
        />

        {listing.nearbyProviders && listing.nearbyProviders.length > 0 ? (
          <PlaceNearbyProviders providers={listing.nearbyProviders} locale={locale} />
        ) : null}

        <PlaceReviewsSection
          listingId={listing.id}
          slug={listing.slug}
          locale={locale}
          initialReviews={listing.reviews}
          initialSummary={ratingSummary}
          isAuthenticated={viewer.isAuthenticated}
          viewerName={viewer.displayName}
        />
      </div>

      {/* Right Column: Sticky Desktop Concierge & Inquiry Hub */}
      <aside className="min-w-0 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5 lg:sticky lg:top-20">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Sourcing & Contact' : 'Sourcing & Contact'}
          </p>
          <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-black text-[#064E3B] dark:bg-emerald-950/60 dark:text-[#34D399]">
            ${estimate.estimatedTotalMinUsd}–${estimate.estimatedTotalMaxUsd}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="mb-3 w-full rounded-xl bg-[#064E3B] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#053D2E] dark:bg-[#F59E0B] dark:text-[#0B1F17] dark:hover:bg-[#D97706]"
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
      </aside>

      <B2BInquiryModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        locale={locale}
        mode="sourcing"
        listingSlug={listing.slug}
        listingName={titleName}
        contacts={listing.contacts}
        defaultGuestName={viewer.displayName}
        initialSector={selectedSector}
        initialSourcingService={selectedService}
        initialBudgetUsd={Number(orderValueUsd) || profile.minOrderUsd}
        availableSectors={profile.sectors}
      />
    </div>
  );
}
