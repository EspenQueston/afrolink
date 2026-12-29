'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import type { ListingAlbum } from '@afrolink/config/media';
import type { ExternalMapLinks } from '@afrolink/domain';
import type { PublicLocale } from '@afrolink/i18n';
import type {
  ListingPublicSummary,
  RestaurantProfile,
  TrustLevel
} from '@afrolink/schemas';
import { DriverAddressCard, SponsoredBadge, TrustBadge } from '@afrolink/ui-web';
import { DirectBookingModal } from './direct-booking-modal';
import { LiveDistanceBadge } from './live-distance-badge';
import { ExpandableTitle } from './expandable-title';
import { PlaceAlbumHero } from './place-album-hero';
import { PlaceInteractiveActions } from './place-interactive-actions';
import { PlaceNearbyProviders } from './place-nearby-providers';
import {
  PlaceReviewsSection,
  type PlaceRatingSummary,
  type PlaceReviewItem
} from './place-reviews-section';

export interface RestaurantDetailViewProps {
  locale: PublicLocale;
  cityLabel: string;
  album: ListingAlbum;
  profile: RestaurantProfile;
  listing: {
    id: string;
    slug: string;
    title: string;
    commonName: string | null;
    categoryKey: 'restaurants';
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

type DishTab = 'all' | 'signature' | 'grill' | 'set_menu';

export function RestaurantDetailView({
  locale,
  cityLabel,
  album,
  profile,
  listing,
  ratingSummary,
  whatsappUrl,
  trackingRef,
  viewer
}: RestaurantDetailViewProps) {
  const isEn = locale === 'en';
  const [dishTab, setDishTab] = useState<DishTab>('all');
  const [bookingOpen, setBookingOpen] = useState(false);
  const displayName = listing.commonName ?? listing.title;

  const filteredDishes = useMemo(() => {
    if (dishTab === 'all') return profile.dishes;
    return profile.dishes.filter((d) => d.category === dishTab);
  }, [profile.dishes, dishTab]);

  const dishTabs: Array<{ key: DishTab; label: string }> = [
    { key: 'all', label: isEn ? `All (${profile.dishes.length})` : `Tous (${profile.dishes.length})` },
    { key: 'signature', label: isEn ? 'Signatures' : 'Plats phares' },
    { key: 'grill', label: isEn ? 'Grill' : 'Grillades' },
    { key: 'set_menu', label: isEn ? 'Group Menus' : 'Menus Groupe' }
  ];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[1.45fr_0.95fr] lg:items-start">
      {/* Left Column: Meituan Food Core */}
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
            <div className="flex flex-wrap items-start justify-between gap-2">
              <ExpandableTitle
                text={displayName}
                as="h1"
                className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-[#F3F6F1] sm:text-2xl"
              />
              <div className="shrink-0 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-black text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
                ¥{profile.avgSpendCny} / {isEn ? 'pers' : 'pers'}
              </div>
            </div>

            {/* Key Food Badges */}
            <div className="flex flex-wrap items-center gap-2">
              {profile.halalCertified ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-[#10B981] dark:text-[#04140E]">
                  ✓ Halal
                </span>
              ) : null}
              <TrustBadge trustLevel={listing.trustLevel} locale={locale} />
              {listing.isSponsoredPlacement ? <SponsoredBadge locale={locale} /> : null}
              <LiveDistanceBadge coords={listing.coordinatesWgs84} locale={locale} showTravelTime />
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
                  {listing.isOpenNow
                    ? isEn
                      ? 'Open now'
                      : 'Ouvert'
                    : isEn
                      ? 'Closed'
                      : 'Fermé'}
                </span>
              ) : null}
              {ratingSummary.averageScore !== null ? (
                <a
                  href="#place-reviews"
                  className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-black text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]"
                >
                  ★ {ratingSummary.averageScore.toFixed(1)} ({ratingSummary.reviewCount})
                </a>
              ) : null}
            </div>

            {/* Cuisine & Practical Strip */}
            <div className="flex flex-wrap gap-1.5">
              {profile.cuisineTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-2.5 py-1 text-[11px] font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]"
                >
                  {tag}
                </span>
              ))}
              {profile.privateRoomAvailable ? (
                <span className="rounded-lg border border-[#064E3B]/25 bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-bold text-[#064E3B] dark:border-[#10B981]/30 dark:bg-emerald-950/60 dark:text-[#34D399]">
                  {isEn ? 'Private B2B Room' : 'Salon Privé B2B'}
                </span>
              ) : null}
              {profile.deliveryAvailable ? (
                <span className="rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] px-2.5 py-1 text-[11px] font-semibold text-[#4B5B53] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#8FA49A]">
                  {isEn ? 'Delivery / Takeaway' : 'Livraison / À emporter'}
                </span>
              ) : null}
            </div>
          </div>
        </div>

        {/* Signature Dishes & Set Menus (Meituan Food Style) */}
        <section className="rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <h2 className="text-sm font-black uppercase tracking-[0.12em] text-[#064E3B] dark:text-[#34D399]">
              {isEn ? 'Signature Dishes & Set Menus' : 'Plats Phares & Menus'}
            </h2>
            <button
              type="button"
              onClick={() => setBookingOpen(true)}
              className="rounded-xl bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#053D2E] dark:bg-[#F59E0B] dark:text-[#0B1F17]"
            >
              {isEn ? 'Reserve Table' : 'Réserver une table'}
            </button>
          </div>

          {/* Filter Pills */}
          <div className="mb-3 flex flex-wrap gap-1.5">
            {dishTabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setDishTab(t.key)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                  dishTab === t.key
                    ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#04140E]'
                    : 'border border-[#E2E7DC] bg-[#F3F5EE] text-[#4B5B53] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#8FA49A]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* 2-Column Dish Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {filteredDishes.map((dish) => (
              <div
                key={dish.id}
                className="flex gap-3 rounded-2xl border border-[#E2E7DC] bg-white p-2.5 dark:border-[#223D32] dark:bg-[#0B1F17]/50"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={dish.imageUrl}
                  alt={isEn ? dish.nameEn : dish.nameFr}
                  className="h-20 w-20 shrink-0 rounded-xl object-cover"
                />
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      <h3 className="line-clamp-1 text-xs font-black text-[#0B1F17] dark:text-[#F3F6F1]">
                        {isEn ? dish.nameEn : dish.nameFr}
                      </h3>
                      {dish.isSignature ? (
                        <span className="shrink-0 rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[9px] font-black text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
                          TOP
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                      {dish.nameZh}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-sm font-black text-[#064E3B] dark:text-[#34D399]">
                      ¥{dish.priceCny}
                    </span>
                    {dish.servesCount ? (
                      <span className="text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                        {dish.servesCount} {isEn ? 'pax' : 'pers.'}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Full-green Chinese Driver Address Card */}
        <DirectBookingModal
          open={bookingOpen}
          onClose={() => setBookingOpen(false)}
          locale={locale}
          mode="restaurant"
          listingSlug={listing.slug}
          listingName={displayName}
          contacts={listing.contacts}
          timeSlots={profile.reservationTimeSlots}
          defaultGuestName={viewer.displayName}
        />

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

      {/* Right Column: Sticky Dining & Navigation Hub */}
      <aside className="min-w-0 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5 lg:sticky lg:top-20">
        <div className="mb-3 flex items-center justify-between">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#064E3B] dark:text-[#34D399]">
            {isEn ? 'Table & Navigation' : 'Table & Itinéraire'}
          </p>
          <span className="rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[11px] font-black text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
            ¥{profile.avgSpendCny}/pers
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
