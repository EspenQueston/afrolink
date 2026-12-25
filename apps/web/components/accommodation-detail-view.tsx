'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import type { ListingAlbum } from '@afrolink/config/media';
import type { ExternalMapLinks } from '@afrolink/domain';
import type { PublicLocale } from '@afrolink/i18n';
import type {
  AccommodationProfile,
  AccommodationUnit,
  ListingPublicSummary,
  TrustLevel
} from '@afrolink/schemas';
import { DriverAddressCard, SponsoredBadge, TrustBadge } from '@afrolink/ui-web';
import { DirectBookingModal } from './direct-booking-modal';
import { LiveDistanceBadge } from './live-distance-badge';
import { PlaceAlbumHero } from './place-album-hero';
import { PlaceInteractiveActions } from './place-interactive-actions';
import { PlaceNearbyProviders } from './place-nearby-providers';
import {
  PlaceReviewsSection,
  type PlaceRatingSummary,
  type PlaceReviewItem
} from './place-reviews-section';

const CNY_PER_USD = 7.2;

function addDaysIso(baseDate: Date, offsetDays: number): string {
  const safeBase = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;
  const d = new Date(safeBase);
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function diffNights(checkIn: string, checkOut: string): number {
  const start = Date.parse(checkIn);
  const end = Date.parse(checkOut);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return 1;
  return Math.min(60, Math.max(1, Math.round((end - start) / 86_400_000)));
}

export interface AccommodationDetailViewProps {
  locale: PublicLocale;
  cityLabel: string;
  album: ListingAlbum;
  profile: AccommodationProfile;
  listing: {
    id: string;
    slug: string;
    title: string;
    commonName: string | null;
    categoryKey: 'hotels';
    cityCode: string;
    districtName: string;
    addressZh: string;
    addressTranslated: string;
    nearestMetroOrLandmark: string | null;
    coordinatesWgs84: { lat: number; lng: number };
    trustLevel: TrustLevel;
    isSponsoredPlacement: boolean;
    lastCheckedAt: string | null;
    description: string;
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
  viewer: {
    isAuthenticated: boolean;
    displayName: string | null;
    email: string | null;
  };
}

export function AccommodationDetailView({
  locale,
  cityLabel,
  album,
  profile,
  listing,
  ratingSummary,
  whatsappUrl,
  trackingRef,
  viewer
}: AccommodationDetailViewProps) {
  const isEn = locale === 'en';
  const today = useMemo(() => new Date(), []);
  const [checkIn, setCheckIn] = useState(() => addDaysIso(today, 1));
  const [checkOut, setCheckOut] = useState(() => addDaysIso(today, 4));
  const [guests, setGuests] = useState(1);
  const [stayMode, setStayMode] = useState<'nightly' | 'monthly'>('nightly');
  const [bookingUnitId, setBookingUnitId] = useState<string | null>(null);
  const policies = profile.policies;
  const checkInFrom = policies?.checkInFrom ?? profile.checkInTime ?? '12:00';
  const checkOutUntil = policies?.checkOutUntil ?? profile.checkOutTime ?? '14:00';

  const nights = useMemo(() => diffNights(checkIn, checkOut), [checkIn, checkOut]);
  const hasMonthlyRates = Boolean(
    profile.monthlyRateFromCny || profile.units.some((u) => u.monthlyRateCny)
  );
  const displayName = listing.commonName ?? listing.title;

  const propertyLabel =
    profile.propertyType === 'serviced_apartment'
      ? isEn
        ? 'Serviced Apartment'
        : 'Appartement Meublé'
      : profile.propertyType === 'residence'
        ? isEn
          ? 'Business Residence'
          : 'Résidence Affaires'
        : isEn
          ? 'Business Hotel'
          : 'Hôtel d’Affaires';

  const buildBookingHref = (unit: AccommodationUnit) => {
    const unitLabel = isEn ? unit.nameEn : unit.nameFr;
    const params = new URLSearchParams({
      type: 'accommodation',
      city: listing.cityCode,
      place: displayName,
      unit: unitLabel,
      checkIn,
      checkOut,
      guests: String(guests),
      mode: stayMode
    });
    return `/${locale}/request?${params.toString()}`;
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1.45fr_0.95fr] lg:items-start">
      {/* Left Column: Meituan Hotel/Apartment Core */}
      <div className="min-w-0 space-y-5">
        {/* Hero Card */}
        <div className="overflow-hidden rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-3.5 shadow-sm dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#12271F] sm:p-5">
          <PlaceAlbumHero
            locale={locale}
            listingId={listing.id}
            slug={listing.slug}
            placeName={displayName}
            locationBadge={`${cityLabel} · ${listing.districtName}`}
            album={album}
            isAuthenticated={viewer.isAuthenticated}
          />

          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1
                title={displayName}
                className="min-w-0 flex-1 truncate text-lg font-black tracking-tight text-[#0B1F17] dark:text-[#F3F6F1] sm:text-2xl"
              >
                {displayName}
              </h1>
              <div className="shrink-0 text-right">
                <span className="text-lg font-black text-[#064E3B] dark:text-[#34D399]">
                  ¥{stayMode === 'monthly' && profile.monthlyRateFromCny ? profile.monthlyRateFromCny : profile.startingPriceCny}
                </span>
                <span className="ml-1 text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {stayMode === 'monthly' && profile.monthlyRateFromCny
                    ? isEn
                      ? '/month'
                      : '/mois'
                    : isEn
                      ? '/night'
                      : '/nuit'}
                </span>
              </div>
            </div>

            {/* Key Badges */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-[#10B981] dark:text-[#04140E]">
                {propertyLabel}
              </span>
              {profile.foreignGuestRegistration ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#064E3B]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#064E3B] dark:border-[#10B981]/30 dark:bg-emerald-950/60 dark:text-[#34D399]">
                  ✓ {isEn ? 'Foreign Passport OK (涉外)' : 'Passeport Étranger OK (涉外)'}
                </span>
              ) : null}
              <TrustBadge trustLevel={listing.trustLevel} locale={locale} />
              {listing.isSponsoredPlacement ? <SponsoredBadge locale={locale} /> : null}
              <LiveDistanceBadge coords={listing.coordinatesWgs84} locale={locale} showTravelTime />
              {ratingSummary.averageScore !== null ? (
                <a
                  href="#place-reviews"
                  className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-black text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]"
                >
                  ★ {ratingSummary.averageScore.toFixed(1)} ({ratingSummary.reviewCount})
                </a>
              ) : null}
            </div>

            {/* Amenities strip */}
            {profile.amenities.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {profile.amenities.map((amenity) => (
                  <span
                    key={amenity}
                    className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-2.5 py-1 text-[11px] font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]"
                  >
                    {amenity}
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {/* Interactive Meituan Check-in / Check-out Bar + Room / Unit Selector */}
        <section className="rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <h2 className="text-sm font-black uppercase tracking-[0.12em] text-[#064E3B] dark:text-[#34D399]">
              {isEn ? 'Rooms & Rates' : 'Chambres & Tarifs'}
            </h2>
            {hasMonthlyRates ? (
              <div className="inline-flex rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-0.5 dark:border-[#223D32] dark:bg-[#091812]">
                <button
                  type="button"
                  onClick={() => setStayMode('nightly')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    stayMode === 'nightly'
                      ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'text-[#4B5B53] dark:text-[#8FA49A]'
                  }`}
                >
                  {isEn ? 'Nightly' : 'Nuitée'}
                </button>
                <button
                  type="button"
                  onClick={() => setStayMode('monthly')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    stayMode === 'monthly'
                      ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'text-[#4B5B53] dark:text-[#8FA49A]'
                  }`}
                >
                  {isEn ? 'Monthly (30d+)' : 'Mensuel (30j+)'}
                </button>
              </div>
            ) : null}
          </div>

          {/* Date & Guests Bar */}
          <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#091812] sm:grid-cols-4">
            <label className="block">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Check-in' : 'Arrivée'}
              </span>
              <input
                type="date"
                value={checkIn}
                onChange={(e) => {
                  const next = e.target.value;
                  if (!/^\d{4}-\d{2}-\d{2}$/.test(next)) return;
                  setCheckIn(next);
                  if (next >= checkOut) {
                    const d = new Date(next);
                    if (!Number.isNaN(d.getTime())) setCheckOut(addDaysIso(d, 1));
                  }
                }}
                className="mt-1 w-full rounded-lg border border-[#E2E7DC] bg-white px-2 py-1.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]"
              />
            </label>
            <label className="block">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Check-out' : 'Départ'}
              </span>
              <input
                type="date"
                value={checkOut}
                min={addDaysIso(new Date(checkIn), 1)}
                onChange={(e) => setCheckOut(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E2E7DC] bg-white px-2 py-1.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]"
              />
            </label>
            <div className="flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Duration' : 'Durée'}
              </span>
              <div className="mt-1 rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1.5 text-xs font-black text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#34D399]">
                {nights} {isEn ? (nights > 1 ? 'nights' : 'night') : nights > 1 ? 'nuits' : 'nuit'}
              </div>
            </div>
            <div className="flex flex-col justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Guests' : 'Voyageurs'}
              </span>
              <div className="mt-1 flex items-center justify-between rounded-lg border border-[#E2E7DC] bg-white px-2 py-1 dark:border-[#223D32] dark:bg-[#12271F]">
                <button
                  type="button"
                  onClick={() => setGuests((g) => Math.max(1, g - 1))}
                  className="h-6 w-6 rounded-md bg-[#F3F5EE] text-xs font-black text-[#0B1F17] dark:bg-[#091812] dark:text-[#F3F6F1]"
                  aria-label="Decrease guests"
                >
                  −
                </button>
                <span className="text-xs font-black text-[#0B1F17] dark:text-[#F3F6F1]">{guests}</span>
                <button
                  type="button"
                  onClick={() => setGuests((g) => Math.min(6, g + 1))}
                  className="h-6 w-6 rounded-md bg-[#F3F5EE] text-xs font-black text-[#0B1F17] dark:bg-[#091812] dark:text-[#F3F6F1]"
                  aria-label="Increase guests"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Room / Unit List */}
          <div className="mt-4 space-y-3">
            {profile.units.map((unit) => {
              const useMonthly = stayMode === 'monthly' && Boolean(unit.monthlyRateCny);
              const totalCny = useMonthly ? unit.monthlyRateCny! : unit.pricePerNightCny * nights;
              const totalUsd = Math.round(totalCny / CNY_PER_USD);
              return (
                <div
                  key={unit.id}
                  className="flex flex-col gap-3 rounded-2xl border border-[#E2E7DC] bg-white p-3 transition hover:border-[#064E3B]/40 dark:border-[#223D32] dark:bg-[#0B1F17]/50 sm:flex-row sm:items-center"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={unit.imageUrl}
                    alt={isEn ? unit.nameEn : unit.nameFr}
                    className="h-32 w-full shrink-0 rounded-xl object-cover sm:h-24 sm:w-32"
                  />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="truncate text-sm font-black text-[#0B1F17] dark:text-[#F3F6F1]">
                        {isEn ? unit.nameEn : unit.nameFr}
                      </h3>
                      <span className="shrink-0 rounded-md bg-[#F3F5EE] px-2 py-0.5 text-[10px] font-bold text-[#4B5B53] dark:bg-[#12271F] dark:text-[#C2D1C9]">
                        {unit.areaSqm} m²
                      </span>
                    </div>
                    <p className="text-xs font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? unit.bedConfigEn : unit.bedConfigFr} · max {unit.maxGuests}{' '}
                      {isEn ? 'pers.' : 'pers.'}
                      {unit.hasWindow ? (isEn ? ' · Window' : ' · Fenêtre') : ''}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {unit.breakfastIncluded ? (
                        <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#064E3B] dark:bg-emerald-950/60 dark:text-[#34D399]">
                          {isEn ? 'Breakfast included' : 'Petit-déj inclus'}
                        </span>
                      ) : null}
                      {unit.freeCancellation ? (
                        <span className="rounded-md bg-[#ECFDF5] px-2 py-0.5 text-[10px] font-bold text-[#064E3B] dark:bg-emerald-950/60 dark:text-[#34D399]">
                          {isEn ? 'Free cancel' : 'Annulation gratuite'}
                        </span>
                      ) : null}
                      {unit.monthlyRateCny && !useMonthly ? (
                        <span className="rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
                          {isEn ? `Monthly ¥${unit.monthlyRateCny}` : `Mensuel ¥${unit.monthlyRateCny}`}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-[#E2E7DC] pt-2.5 dark:border-[#223D32] sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                    <div className="text-left sm:text-right">
                      <div className="text-base font-black text-[#064E3B] dark:text-[#34D399]">
                        ¥{totalCny}
                      </div>
                      <div className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                        ~${totalUsd} USD ·{' '}
                        {useMonthly
                          ? isEn
                            ? '1 mo'
                            : '1 mois'
                          : `${nights} ${isEn ? 'n' : 'n'}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setBookingUnitId(unit.id)}
                      className="inline-flex items-center justify-center rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#053D2E] dark:bg-[#F59E0B] dark:text-[#0B1F17] dark:hover:bg-[#D97706]"
                    >
                      {isEn ? 'Book' : 'Réserver'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Hotel Policies Section (Structured, Scannable) */}
          <div className="mt-4 space-y-3 border-t border-[#E2E7DC] pt-3.5 dark:border-[#223D32]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-black uppercase tracking-[0.12em] text-[#064E3B] dark:text-[#34D399]">
                {isEn ? 'Hotel Policies & Rules' : 'Politique de l’établissement'}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="rounded-lg bg-[#F3F5EE] px-2.5 py-1 text-[#0B1F17] dark:bg-[#091812] dark:text-[#F3F6F1]">
                  {isEn ? `Check-in ≥ ${checkInFrom}` : `Entrée ≥ ${checkInFrom}`}
                </span>
                <span className="rounded-lg bg-[#F3F5EE] px-2.5 py-1 text-[#0B1F17] dark:bg-[#091812] dark:text-[#F3F6F1]">
                  {isEn ? `Check-out ≤ ${checkOutUntil}` : `Sortie ≤ ${checkOutUntil}`}
                </span>
              </div>
            </div>

            {policies && (policies.allowed.length > 0 || policies.notAllowed.length > 0) ? (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {policies.allowed.length > 0 ? (
                  <div className="rounded-2xl border border-[#064E3B]/20 bg-[#ECFDF5]/60 p-3 dark:border-[#10B981]/25 dark:bg-emerald-950/40">
                    <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
                      {isEn ? 'Accepted' : 'Accepté'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {policies.allowed.map((rule) => (
                        <span
                          key={rule}
                          className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-[#064E3B] dark:bg-[#12271F] dark:text-[#34D399]"
                        >
                          ✓ {rule}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                {policies.notAllowed.length > 0 ? (
                  <div className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#091812]">
                    <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? 'Not Permitted' : 'Non autorisé'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {policies.notAllowed.map((rule) => (
                        <span
                          key={rule}
                          className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-[#4B5B53] dark:bg-[#12271F] dark:text-[#C2D1C9]"
                        >
                          ✕ {rule}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            ) : null}

            <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
              {(isEn ? policies?.conditionsEn : policies?.conditionsFr) ||
                (isEn ? profile.depositPolicyEn : profile.depositPolicyFr)}
            </p>
          </div>
        </section>

        <DirectBookingModal
          open={bookingUnitId !== null}
          onClose={() => setBookingUnitId(null)}
          locale={locale}
          mode="hotel"
          listingSlug={listing.slug}
          listingName={displayName}
          contacts={listing.contacts}
          units={profile.units}
          initialUnitId={bookingUnitId ?? undefined}
          initialCheckIn={checkIn}
          initialCheckOut={checkOut}
          checkInFrom={checkInFrom}
          checkOutUntil={checkOutUntil}
          defaultGuestName={viewer.displayName}
        />

        {/* Full-green Chinese Driver Address Card */}
        <DriverAddressCard
          addressZh={listing.addressZh}
          addressTranslated={listing.addressTranslated}
          nearestMetroOrLandmark={listing.nearestMetroOrLandmark}
          locale={locale}
          mapHref={listing.externalMapLinks.amapGaodeUrl}
          mapAppLabel="Amap"
        />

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

      {/* Right Column: Sticky Concierge & Navigation Hub */}
      <aside className="min-w-0 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5 lg:sticky lg:top-20">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Stay Concierge & Map' : 'Réception & Itinéraire'}
          </p>
          <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-black text-[#064E3B] dark:bg-emerald-950/60 dark:text-[#34D399]">
            ¥{profile.startingPriceCny}+
          </span>
        </div>
        <PlaceInteractiveActions
          locale={locale}
          listingId={listing.id}
          slug={listing.slug}
          title={displayName}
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
          trackingRef={trackingRef}
          mapLinks={listing.externalMapLinks}
          trustLevel={listing.trustLevel}
          isAuthenticated={viewer.isAuthenticated}
          viewerName={viewer.displayName}
          viewerEmail={viewer.email}
        />
      </aside>
    </div>
  );
}
