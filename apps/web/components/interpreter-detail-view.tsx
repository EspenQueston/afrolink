'use client';

import React, { useMemo, useState } from 'react';
import type { ListingAlbum } from '@afrolink/config/media';
import { estimateInterpreterCost, type ExternalMapLinks } from '@afrolink/domain';
import type { PublicLocale } from '@afrolink/i18n';
import type {
  InterpreterMissionKey,
  InterpreterProfile,
  ListingPublicSummary,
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

export interface InterpreterDetailViewProps {
  locale: PublicLocale;
  cityLabel: string;
  album: ListingAlbum;
  profile: InterpreterProfile;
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

export function InterpreterDetailView({
  locale,
  cityLabel,
  album,
  profile,
  listing,
  ratingSummary,
  whatsappUrl,
  trackingRef,
  viewer
}: InterpreterDetailViewProps) {
  const isEn = locale === 'en';
  const [days, setDays] = useState(2);
  const [targetCity, setTargetCity] = useState(profile.baseCity);
  const [selectedLangPair, setSelectedLangPair] = useState(
    profile.languagePairs[0] ?? 'FR ↔ 中文'
  );
  const [selectedMission, setSelectedMission] = useState<InterpreterMissionKey>(
    profile.missions[0]?.key ?? 'market_tour'
  );
  const [modalOpen, setModalOpen] = useState(false);

  const estimate = useMemo(
    () =>
      estimateInterpreterCost({
        profile,
        days,
        targetCity,
        missionKey: selectedMission
      }),
    [profile, days, targetCity, selectedMission]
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
                  ¥{profile.dailyRateCny}
                </span>
                <span className="ml-0.5 text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  /{isEn ? 'day' : 'j'}
                </span>
              </div>
            </div>

            {/* Strictly capped to 4 badges max (all colors combined) */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  profile.languagePairs[0] ? (
                    <span
                      key="lang"
                      className="inline-flex items-center rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-[#10B981] dark:text-[#04140E]"
                    >
                      {profile.languagePairs[0]}
                    </span>
                  ) : null,
                  profile.cantonFairExperienced ? (
                    <span
                      key="canton"
                      className="inline-flex items-center gap-1 rounded-full border border-[#064E3B]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#064E3B] dark:border-[#10B981]/30 dark:bg-emerald-950/60 dark:text-[#34D399]"
                    >
                      ✓ Canton Fair
                    </span>
                  ) : null,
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

        {/* Languages, Base vs Out-of-City Rates & Selectable Missions */}
        <section className="min-w-0 space-y-4 rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5">
          <h2 className="text-xs font-black uppercase tracking-[0.12em] text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Languages & Daily Rates' : 'Langues & Tarifs Journaliers'}
          </h2>

          {/* Selectable Language Pairs */}
          <div className="flex flex-wrap gap-2">
            {profile.languagePairs.map((pair) => {
              const active = selectedLangPair === pair;
              return (
                <button
                  key={pair}
                  type="button"
                  onClick={() => setSelectedLangPair(pair)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                    active
                      ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]'
                  }`}
                >
                  {pair}
                </button>
              );
            })}
          </div>

          {/* Base vs Out-of-city Rate Tiles */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-3 dark:border-[#223D32] dark:bg-[#091812]">
              <p className="truncate text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? `In ${profile.baseCity}` : `Dans ${profile.baseCity}`}
              </p>
              <p className="mt-0.5 text-lg font-black text-[#064E3B] dark:text-[#34D399]">
                ¥{profile.dailyRateCny}
                <span className="text-xs font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  /{isEn ? 'day' : 'j'}
                </span>
              </p>
            </div>
            <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE] p-3 dark:border-[#223D32] dark:bg-[#091812]">
              <p className="truncate text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Outside city' : 'Hors ville'}
              </p>
              <p className="mt-0.5 text-lg font-black text-[#B45309] dark:text-[#FBBF24]">
                ¥{profile.dailyRateCny + profile.outOfCitySupplementCny}
                <span className="text-xs font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  /{isEn ? 'day' : 'j'}
                </span>
              </p>
            </div>
          </div>

          {/* Missions Grid */}
          <div className="space-y-2.5">
            <h3 className="text-sm font-black text-[#0B1F17] dark:text-[#F3F6F1]">
              {isEn ? 'Missions & Rates' : 'Missions & Tarifs'}
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {profile.missions.map((m) => {
                const active = m.key === selectedMission;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMission(m.key)}
                    className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? 'border-[#064E3B] bg-[#ECFDF5] dark:border-[#10B981] dark:bg-emerald-950/50'
                        : 'border-[#E2E7DC] bg-[#F3F5EE]/70 hover:border-[#064E3B]/50 dark:border-[#223D32] dark:bg-[#091812]'
                    }`}
                  >
                    <p className="text-sm font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                      {isEn ? m.nameEn : m.nameFr}
                    </p>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-black text-[#064E3B] dark:text-[#34D399]">
                        ¥{m.rateCny}/{isEn ? 'day' : 'j'}
                      </span>
                      <span className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                        {m.hoursIncluded}h · ~${Math.round(m.rateCny / 7.2)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Days & City Simulator */}
        <section className="min-w-0 space-y-4 rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5">
          <h2 className="text-xs font-black uppercase tracking-[0.12em] text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Days & City Simulator' : 'Simulateur Jours & Ville'}
          </h2>

          <div className="flex items-center justify-between rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3.5 py-2.5 dark:border-[#223D32] dark:bg-[#091812]">
            <span className="text-xs font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
              {isEn ? 'Duration' : 'Durée'}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDays((d) => Math.max(1, d - 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E2E7DC] bg-white font-black text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]"
              >
                −
              </button>
              <span className="min-w-[56px] text-center text-sm font-black text-[#064E3B] dark:text-[#34D399]">
                {days} {isEn ? (days > 1 ? 'days' : 'day') : days > 1 ? 'jours' : 'jour'}
              </span>
              <button
                type="button"
                onClick={() => setDays((d) => Math.min(14, d + 1))}
                className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#064E3B] font-black text-white dark:bg-[#10B981] dark:text-[#04140E]"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {profile.citiesCovered.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setTargetCity(c)}
                className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  targetCity === c
                    ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#04140E]'
                    : 'border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-[#064E3B] p-4 text-white">
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">
              {isEn ? 'Estimated budget' : 'Budget estimé'}
            </p>
            <p className="mt-1 text-2xl font-black">
              ¥{estimate.totalCny.toLocaleString()}{' '}
              <span className="text-sm font-semibold text-white/80">(~${estimate.approxUsd})</span>
            </p>
            <p className="mt-1 text-[11px] text-white/80">
              {days}j × ¥{estimate.dailyRateCny}
              {estimate.outOfCityApplied
                ? ` + ¥${estimate.outOfCitySupplementTotalCny} (${isEn ? 'inter-city' : 'hors-ville'})`
                : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="w-full rounded-xl bg-[#F59E0B] py-3 text-sm font-black text-[#0B1F17] transition hover:bg-[#D97706] hover:text-white"
          >
            {isEn ? 'Book this Interpreter' : 'Réserver cet interprète'}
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

      {/* Right Column: Sticky Desktop Concierge & Booking Hub */}
      <aside className="min-w-0 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5 lg:sticky lg:top-20">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Booking & Contact' : 'Réservation & Contact'}
          </p>
          <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-black text-[#064E3B] dark:bg-emerald-950/60 dark:text-[#34D399]">
            ¥{estimate.totalCny.toLocaleString()} · {days}j
          </span>
        </div>

        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="mb-3 w-full rounded-xl bg-[#064E3B] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#053D2E] dark:bg-[#F59E0B] dark:text-[#0B1F17] dark:hover:bg-[#D97706]"
        >
          {isEn ? 'Reserve dates' : 'Réserver mes dates'}
        </button>

        <PlaceInteractiveActions
          locale={locale}
          listingId={listing.id}
          slug={listing.slug}
          title={titleName}
          cityCode={listing.cityCode}
          categoryKey="interpreters"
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
        mode="interpreter"
        listingSlug={listing.slug}
        listingName={titleName}
        contacts={listing.contacts}
        defaultGuestName={viewer.displayName}
        initialMissionType={selectedMission}
        initialCity={targetCity}
        initialDays={days}
        initialLanguagePair={selectedLangPair}
        initialEstimatedCny={estimate.totalCny}
        availableCities={profile.citiesCovered}
        availableLanguagePairs={profile.languagePairs}
      />
    </div>
  );
}
