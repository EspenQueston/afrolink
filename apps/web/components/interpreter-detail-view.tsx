'use client';

import React, { useMemo, useState } from 'react';
import type { ListingAlbum } from '@afrolink/config/media';
import { estimateInterpreterCost, type ExternalMapLinks } from '@afrolink/domain';
import { formatLocalizedDate, type PublicLocale } from '@afrolink/i18n';
import type {
  InterpreterMissionKey,
  InterpreterProfile,
  ListingPublicSummary,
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
    <div className="space-y-5">
      {/* Hero + Language Pairs & Rate */}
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
              {profile.cantonFairExperienced && (
                <span className="rounded-full bg-[#F59E0B]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[#B45309] dark:text-[#FBBF24]">
                  Canton Fair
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

            {/* Prominent Language Pairs */}
            <div className="flex flex-wrap gap-2">
              {profile.languagePairs.map((pair) => (
                <span
                  key={pair}
                  className="rounded-xl bg-[#064E3B] px-3 py-1.5 text-xs font-extrabold text-white"
                >
                  {pair}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-2xl bg-[#F3F5EE] p-3 dark:bg-[#132A20]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? `In ${profile.baseCity}` : `Dans ${profile.baseCity}`}
                </p>
                <p className="mt-0.5 text-base font-extrabold text-[#064E3B] dark:text-[#34D399]">
                  ¥{profile.dailyRateCny}
                  <span className="text-xs font-normal text-[#5F6E66] dark:text-[#8FA49A]">
                    /{isEn ? 'day' : 'jour'}
                  </span>
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F5EE] p-3 dark:bg-[#132A20]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Outside city' : 'Hors ville'}
                </p>
                <p className="mt-0.5 text-base font-extrabold text-[#B45309] dark:text-[#FBBF24]">
                  ¥{profile.dailyRateCny + profile.outOfCitySupplementCny}
                  <span className="text-xs font-normal text-[#5F6E66] dark:text-[#8FA49A]">
                    /{isEn ? 'day' : 'jour'}
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="w-full rounded-xl bg-[#064E3B] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#053D2E]"
            >
              {isEn ? 'Book this Interpreter' : 'Réserver cet interprète'}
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
          </div>
        </div>
      </div>

      {/* Missions & Rates + Interactive Days/City Simulator */}
      <div className="grid gap-4 lg:grid-cols-12">
        <section className="rounded-3xl border border-[#DCE5DD] bg-white p-5 dark:border-[#1E3B2E] dark:bg-[#0D1E17] lg:col-span-7">
          <h2 className="mb-3 text-base font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
            {isEn ? 'Missions & Daily Rates' : 'Missions & Tarifs Journaliers'}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {profile.missions.map((m) => {
              const active = m.key === selectedMission;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedMission(m.key)}
                  className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-[#064E3B] bg-[#064E3B]/8 dark:bg-[#064E3B]/25'
                      : 'border-[#DCE5DD] bg-[#F3F5EE] hover:border-[#064E3B] dark:border-[#1E3B2E] dark:bg-[#132A20]'
                  }`}
                >
                  <p className="text-sm font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                    {isEn ? m.nameEn : m.nameFr}
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-[#064E3B] dark:text-[#34D399]">
                      ¥{m.rateCny} / {isEn ? 'day' : 'jour'}
                    </span>
                    <span className="text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                      {m.hoursIncluded}h · ~${Math.round(m.rateCny / 7.2)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {profile.specialties.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {profile.specialties.map((sp) => (
                <span
                  key={sp}
                  className="rounded-full border border-[#DCE5DD] bg-white px-3 py-1 text-xs font-bold text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#0B1812] dark:text-[#F3F6F1]"
                >
                  {sp}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Days & City Simulator */}
        <section className="flex flex-col justify-between gap-4 rounded-3xl border border-[#DCE5DD] bg-[#F3F5EE] p-5 dark:border-[#1E3B2E] dark:bg-[#132A20] lg:col-span-5">
          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
              {isEn ? 'Days & City Simulator' : 'Simulateur Jours & Ville'}
            </h2>

            <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 dark:bg-[#0D1E17]">
              <span className="text-xs font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
                {isEn ? 'Duration' : 'Durée'}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDays((d) => Math.max(1, d - 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F3F5EE] font-extrabold text-[#0B1F17] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                >
                  −
                </button>
                <span className="w-12 text-center text-sm font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                  {days} {isEn ? (days > 1 ? 'days' : 'day') : days > 1 ? 'jours' : 'jour'}
                </span>
                <button
                  type="button"
                  onClick={() => setDays((d) => Math.min(7, d + 1))}
                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#064E3B] font-extrabold text-white"
                >
                  +
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[11px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Target city' : 'Ville d’intervention'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {profile.citiesCovered.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setTargetCity(c)}
                    className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                      targetCity === c
                        ? 'bg-[#064E3B] text-white'
                        : 'bg-white text-[#0B1F17] dark:bg-[#0D1E17] dark:text-[#F3F6F1]'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#064E3B] p-4 text-white">
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/80">
                {isEn ? 'Estimated budget' : 'Budget estimé'}
              </p>
              <p className="mt-1 text-2xl font-extrabold">
                ¥{estimate.totalCny.toLocaleString()}{' '}
                <span className="text-sm font-semibold text-white/80">
                  (~${estimate.approxUsd})
                </span>
              </p>
              <p className="mt-1 text-[11px] text-white/80">
                {days}j × ¥{estimate.dailyRateCny}
                {estimate.outOfCityApplied
                  ? ` + ¥${estimate.outOfCitySupplementTotalCny} (${isEn ? 'inter-city travel' : 'déplacement hors-ville'})`
                  : ''}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="w-full rounded-xl bg-[#F59E0B] py-2.5 text-sm font-extrabold text-[#0B1F17] transition hover:bg-[#D97706] hover:text-white"
          >
            {isEn ? 'Reserve dates' : 'Réserver mes dates'}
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
        mode="interpreter"
        listingSlug={listing.slug}
        listingName={titleName}
        contacts={listing.contacts}
        defaultGuestName={viewer.displayName}
        initialMissionType={selectedMission}
        initialCity={targetCity}
        initialDays={days}
        initialLanguagePair={profile.languagePairs[0] ?? 'FR ↔ 中文'}
        initialEstimatedCny={estimate.totalCny}
        availableCities={profile.citiesCovered}
        availableLanguagePairs={profile.languagePairs}
      />
    </div>
  );
}
