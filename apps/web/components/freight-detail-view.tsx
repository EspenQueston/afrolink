'use client';

import React, { useMemo, useState } from 'react';
import type { ListingAlbum } from '@afrolink/config/media';
import {
  estimateFreightQuote,
  formatFreightMoney,
  formatFreightUnit,
  getFreightCurrencyLabel,
  resolveCorridorCities,
  resolveCorridorCurrency,
  resolveTariffsForSelection,
  type ExternalMapLinks
} from '@afrolink/domain';
import { formatLocalizedDate, type PublicLocale } from '@afrolink/i18n';
import type {
  FreightMode,
  FreightProfile,
  ListingPublicSummary,
  TrustLevel
} from '@afrolink/schemas';
import { DriverAddressCard, SponsoredBadge, TrustBadge } from '@afrolink/ui-web';
import { B2BInquiryModal } from './b2b-inquiry-modal';
import { TrustExplainerPill } from './trust-explainer-pill';
import { PlaceAlbumHero } from './place-album-hero';
import { PlaceInteractiveActions } from './place-interactive-actions';
import { PlaceNearbyProviders } from './place-nearby-providers';
import {
  PlaceReviewsSection,
  type PlaceRatingSummary,
  type PlaceReviewItem
} from './place-reviews-section';

const MODE_LABELS: Record<FreightMode, { fr: string; en: string }> = {
  sea_lcl: { fr: 'Bateau LCL', en: 'Sea LCL' },
  air_cargo: { fr: 'Avion', en: 'Air Cargo' },
  express: { fr: 'Express', en: 'Express' }
};

function formatMoney(amount: number, currency: string): string {
  if (currency === 'XAF' || currency === 'XOF') return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
  if (currency === 'CNY') return `¥${amount.toLocaleString('fr-FR')}`;
  if (currency === 'EUR') return `€${amount.toLocaleString('fr-FR')}`;
  return `$${amount.toLocaleString('fr-FR')}`;
}

function formatUnit(unit: string, isEn: boolean): string {
  if (unit === 'cbm') return 'CBM';
  if (unit === 'piece') return isEn ? 'unit' : 'pièce';
  if (unit === 'carton') return 'carton';
  return 'kg';
}

export interface FreightDetailViewProps {
  locale: PublicLocale;
  cityLabel: string;
  album: ListingAlbum;
  profile: FreightProfile;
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
    externalMapLinks: ExternalMapLinks;
    nearbyProviders?: readonly ListingPublicSummary[];
    reviews: PlaceReviewItem[];
  };
  ratingSummary: PlaceRatingSummary;
  whatsappUrl: string | null;
  trackingRef: string;
  viewer: { isAuthenticated: boolean; displayName: string | null; email: string | null };
}

export function FreightDetailView({
  locale,
  cityLabel,
  album,
  profile,
  listing,
  ratingSummary,
  whatsappUrl,
  trackingRef,
  viewer
}: FreightDetailViewProps) {
  const isEn = locale === 'en';
  const [selectedCountry, setSelectedCountry] = useState(
    profile.corridors[0]?.countryCode ?? 'SN'
  );
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [selectedMode, setSelectedMode] = useState<FreightMode>(profile.modes[0] ?? 'sea_lcl');
  const [volumeCbm, setVolumeCbm] = useState('1.5');
  const [weightKg, setWeightKg] = useState('50');
  const [tariffModeFilter, setTariffModeFilter] = useState<FreightMode>(
    profile.modes[0] ?? 'air_cargo'
  );
  const [selectedTariffId, setSelectedTariffId] = useState(profile.tariffGrid?.[0]?.id ?? '');
  const [tariffQty, setTariffQty] = useState('2');
  const [modalOpen, setModalOpen] = useState(false);

  const activeCorridor = useMemo(
    () =>
      profile.corridors.find((c) => c.countryCode === selectedCountry) ?? profile.corridors[0],
    [profile.corridors, selectedCountry]
  );

  const activeCorridorCurrency = useMemo(
    () => (activeCorridor ? resolveCorridorCurrency(activeCorridor, profile.currency) : profile.currency ?? 'USD'),
    [activeCorridor, profile.currency]
  );

  const corridorCities = useMemo(
    () => (activeCorridor ? resolveCorridorCities(activeCorridor) : []),
    [activeCorridor]
  );

  const activeCity = useMemo(() => {
    if (corridorCities.length === 0) return null;
    return corridorCities.find((c) => c.city === selectedCity) ?? corridorCities[0]!;
  }, [corridorCities, selectedCity]);

  const tariffResult = useMemo(
    () =>
      resolveTariffsForSelection(profile, {
        countryCode: activeCorridor?.countryCode ?? selectedCountry,
        city: activeCity?.city,
        mode: tariffModeFilter
      }),
    [profile, activeCorridor, selectedCountry, activeCity, tariffModeFilter]
  );
  const filteredTariffs = tariffResult.items;
  const activeTariff = useMemo(
    () => filteredTariffs.find((t) => t.id === selectedTariffId) ?? filteredTariffs[0] ?? null,
    [filteredTariffs, selectedTariffId]
  );

  const isAirMode = selectedMode === 'air_cargo' || selectedMode === 'express';

  const estimate = useMemo(() => {
    if (!activeCorridor) return null;
    return estimateFreightQuote({
      corridor: activeCorridor,
      mode: selectedMode,
      city: activeCity?.city,
      currency: activeCorridorCurrency,
      volumeCbm: Number(volumeCbm) || 1,
      weightKg: Number(weightKg) || 10,
      minVolumeCbm: profile.minVolumeCbm,
      minWeightKg: profile.minWeightKg,
      docFeeUsd: profile.docFeeUsd
    });
  }, [activeCorridor, activeCity, activeCorridorCurrency, selectedMode, volumeCbm, weightKg, profile]);

  const titleName = listing.commonName ?? listing.title;

  return (
    <div className="space-y-5">
      {/* Compact Hero + Identity */}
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
              {profile.ddpAvailable && (
                <span className="rounded-full bg-[#F59E0B]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[#B45309] dark:text-[#FBBF24]">
                  DDP {isEn ? 'Customs Included' : 'Dédouanement inclus'}
                </span>
              )}
              {listing.lastCheckedAt && (
                <span className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Checked' : 'Dernier contrôle'} ·{' '}
                  {formatLocalizedDate(listing.lastCheckedAt, locale)}
                </span>
              )}
            </div>

            <h1 className="text-xl font-extrabold leading-tight text-[#0B1F17] dark:text-[#F3F6F1]">
              {titleName}
            </h1>

            <div className="flex flex-wrap gap-1.5">
              {profile.modes.map((m) => (
                <span
                  key={m}
                  className="rounded-lg bg-[#F3F5EE] px-2.5 py-1 text-xs font-bold text-[#064E3B] dark:bg-[#132A20] dark:text-[#34D399]"
                >
                  {isEn ? MODE_LABELS[m].en : MODE_LABELS[m].fr}
                </span>
              ))}
              <span className="rounded-lg bg-[#F3F5EE] px-2.5 py-1 text-xs font-bold text-[#0B1F17] dark:bg-[#132A20] dark:text-[#F3F6F1]">
                {profile.freeStorageDays}j {isEn ? 'free storage' : 'stockage offert'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
              <div className="rounded-2xl bg-[#F3F5EE] p-3 dark:bg-[#132A20]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Warehouse' : 'Entrepôt'}
                </p>
                <p
                  title={profile.warehouseCity}
                  className="mt-0.5 line-clamp-2 font-extrabold leading-snug text-[#0B1F17] dark:text-[#F3F6F1]"
                >
                  {profile.warehouseCity}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F3F5EE] p-3 dark:bg-[#132A20]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Min. shipment' : 'Minimum envoi'}
                </p>
                <p className="mt-0.5 font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                  {profile.minVolumeCbm} CBM · {profile.minWeightKg} kg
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
              {isEn ? 'Request exact cargo quote' : 'Demander un devis exact'}
            </button>
            <PlaceInteractiveActions
              locale={locale}
              listingId={listing.id}
              slug={listing.slug}
              title={titleName}
              cityCode={listing.cityCode}
              categoryKey="freight"
              addressZh={listing.addressZh}
              addressTranslated={listing.addressTranslated}
              whatsappUrl={whatsappUrl}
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

      {/* Unified Country → City → Mode Tariff Grid (Single Currency per Country) */}
      {(profile.tariffGrid?.length ?? 0) > 0 && (
        <section className="rounded-2xl border border-[#DCE5DD] bg-white p-3.5 dark:border-[#1E3B2E] dark:bg-[#0D1E17] sm:rounded-3xl sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[#0B1F17] dark:text-[#F3F6F1] sm:text-base">
              {isEn ? 'Tariff Grid' : 'Grille Tarifaire'}
            </h2>
            <span className="rounded-full bg-[#064E3B]/10 px-2.5 py-0.5 text-[11px] font-extrabold text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#34D399]">
              {activeCorridor
                ? `${isEn ? activeCorridor.countryNameEn : activeCorridor.countryNameFr} · ${tariffResult.currencyLabel}`
                : tariffResult.currencyLabel}
            </span>
          </div>

          {/* Desktop ONLY: 3 Horizontal Dropdowns on 1 Single Line (Country · City · Shipping Mode) */}
          <div className="mb-4 hidden gap-3 md:grid md:grid-cols-3">
            {profile.corridors.length > 0 ? (
              <div className="space-y-1">
                <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Country' : 'Pays'}
                </label>
                <select
                  value={activeCorridor?.countryCode ?? ''}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setSelectedCountry(nextCode);
                    const nextCorridor = profile.corridors.find((c) => c.countryCode === nextCode);
                    setSelectedCity(nextCorridor ? resolveCorridorCities(nextCorridor)[0]?.city ?? '' : '');
                  }}
                  className="w-full cursor-pointer rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-xs font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] focus:border-[#064E3B] focus:bg-white focus:outline-none dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                >
                  {profile.corridors.map((c) => (
                    <option key={`dk-c-${c.countryCode}`} value={c.countryCode}>
                      {isEn ? c.countryNameEn : c.countryNameFr}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div className="space-y-1">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'City' : 'Ville'}
              </label>
              <select
                value={activeCity?.city ?? ''}
                disabled={corridorCities.length <= 1}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="w-full cursor-pointer rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-xs font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] focus:border-[#064E3B] focus:bg-white focus:outline-none disabled:cursor-default disabled:opacity-80 dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
              >
                {corridorCities.map((cityItem) => (
                  <option key={`dk-city-${cityItem.city}`} value={cityItem.city}>
                    {cityItem.city}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Shipping mode' : 'Moyen de transport'}
              </label>
              <select
                value={tariffModeFilter}
                onChange={(e) => setTariffModeFilter(e.target.value as FreightMode)}
                className="w-full cursor-pointer rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-xs font-extrabold text-[#0B1F17] transition hover:border-[#064E3B] focus:border-[#064E3B] focus:bg-white focus:outline-none dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
              >
                {profile.modes.map((m) => (
                  <option key={`dk-mode-${m}`} value={m}>
                    {isEn ? MODE_LABELS[m].en : MODE_LABELS[m].fr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Mobile / PWA ONLY: 3 Compact Horizontal Pill Strips */}
          <div className="md:hidden">
            {/* Line 1: Countries (single horizontal line, no currency badge next to country name) */}
            {profile.corridors.length > 0 && (
              <div className="no-scrollbar mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {profile.corridors.map((c) => {
                  const isActive = c.countryCode === activeCorridor?.countryCode;
                  return (
                    <button
                      key={`tg-c-${c.countryCode}`}
                      type="button"
                      onClick={() => {
                        setSelectedCountry(c.countryCode);
                        setSelectedCity(resolveCorridorCities(c)[0]?.city ?? '');
                      }}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-extrabold transition ${
                        isActive
                          ? 'bg-[#064E3B] text-white'
                          : 'border border-[#DCE5DD] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]'
                      }`}
                    >
                      {isEn ? c.countryNameEn : c.countryNameFr}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Line 2: Cities (single horizontal line) */}
            {corridorCities.length > 1 && (
              <div className="no-scrollbar mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {corridorCities.map((cityItem) => {
                  const isCitySel = activeCity?.city === cityItem.city;
                  return (
                    <button
                      key={`tg-city-${cityItem.city}`}
                      type="button"
                      onClick={() => setSelectedCity(cityItem.city)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                        isCitySel
                          ? 'bg-[#F59E0B] text-[#0B1F17]'
                          : 'border border-[#DCE5DD] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]'
                      }`}
                    >
                      {cityItem.city}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Line 3: Shipping Modes (single horizontal line) */}
            <div className="no-scrollbar mb-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {profile.modes.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTariffModeFilter(m)}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                    tariffModeFilter === m
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-[#F3F5EE] text-[#0B1F17] dark:bg-[#132A20] dark:text-[#F3F6F1]'
                  }`}
                >
                  {isEn ? MODE_LABELS[m].en : MODE_LABELS[m].fr}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3.5 lg:grid-cols-12">
            <div className="overflow-x-auto lg:col-span-8">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5DD] text-[10px] uppercase tracking-wider text-[#5F6E66] dark:border-[#1E3B2E] dark:text-[#8FA49A]">
                    <th className="pb-2 font-bold">{isEn ? 'Product' : 'Produit'}</th>
                    <th className="pb-2 font-bold">{isEn ? 'Mode' : 'Mode'}</th>
                    <th className="pb-2 font-bold">{isEn ? 'Rate / Unit' : 'Tarif / Unité'}</th>
                    <th className="pb-2 font-bold">{isEn ? 'Duration' : 'Durée'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2EE] dark:divide-[#183026]">
                  {filteredTariffs.map((t) => {
                    const isSel = activeTariff?.id === t.id;
                    return (
                      <tr
                        key={t.id}
                        onClick={() => setSelectedTariffId(t.id)}
                        className={`cursor-pointer transition ${
                          isSel
                            ? 'bg-[#064E3B]/10 dark:bg-[#064E3B]/25'
                            : 'hover:bg-[#F3F5EE] dark:hover:bg-[#132A20]'
                        }`}
                      >
                        <td className="py-2.5 pr-2 font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
                          {isEn ? t.productCategoryEn : t.productCategoryFr}
                        </td>
                        <td className="py-2.5 pr-2">
                          <span className="whitespace-nowrap rounded bg-[#F3F5EE] px-2 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#132A20] dark:text-[#34D399]">
                            {isEn ? MODE_LABELS[t.mode].en : MODE_LABELS[t.mode].fr}
                          </span>
                        </td>
                        <td className="whitespace-nowrap py-2.5 pr-2 font-extrabold text-[#064E3B] dark:text-[#34D399]">
                          {formatFreightMoney(t.displayPrice, t.displayCurrency)} /{' '}
                          {formatFreightUnit(t.unit, isEn)}
                        </td>
                        <td className="py-2.5 font-semibold text-[#B45309] dark:text-[#FBBF24]">
                          {t.transitDays}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {activeTariff && (
              <div className="flex flex-col justify-between gap-3 rounded-2xl bg-[#F3F5EE] p-3.5 dark:bg-[#132A20] lg:col-span-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
                      {isEn ? 'Quick Product Estimate' : 'Simulateur Produit'}
                    </p>
                    <span className="text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
                      {activeCity?.city ?? activeCorridor?.portOrHub} ·{' '}
                      {isEn ? MODE_LABELS[activeTariff.mode].en : MODE_LABELS[activeTariff.mode].fr}
                    </span>
                  </div>

                  {/* Quick Country / City / Mode Selectors inside Product Estimator */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      aria-label={isEn ? 'Country' : 'Pays'}
                      value={activeCorridor?.countryCode ?? selectedCountry}
                      onChange={(e) => {
                        const nextCode = e.target.value;
                        setSelectedCountry(nextCode);
                        const nextC = profile.corridors.find((c) => c.countryCode === nextCode);
                        setSelectedCity(nextC ? resolveCorridorCities(nextC)[0]?.city ?? '' : '');
                      }}
                      className="rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#0D1E17] dark:text-[#F3F6F1]"
                    >
                      {profile.corridors.map((c) => (
                        <option key={`qe-c-${c.countryCode}`} value={c.countryCode}>
                          {isEn ? c.countryNameEn : c.countryNameFr}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label={isEn ? 'City' : 'Ville'}
                      value={activeCity?.city ?? ''}
                      onChange={(e) => setSelectedCity(e.target.value)}
                      className="rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#0D1E17] dark:text-[#F3F6F1]"
                    >
                      {corridorCities.map((c) => (
                        <option key={`qe-city-${c.city}`} value={c.city}>
                          {c.city}
                        </option>
                      ))}
                    </select>
                  </div>

                  <p className="text-xs font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                    {isEn ? activeTariff.productCategoryEn : activeTariff.productCategoryFr}
                  </p>
                  <label className="block space-y-1">
                    <span className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? 'Quantity' : 'Quantité'} ({formatFreightUnit(activeTariff.unit, isEn)})
                    </span>
                    <input
                      type="number"
                      min={0.1}
                      step={activeTariff.unit === 'cbm' ? 0.1 : 1}
                      value={tariffQty}
                      onChange={(e) => setTariffQty(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-sm font-extrabold text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#0D1E17] dark:text-[#F3F6F1]"
                    />
                  </label>
                  <div className="rounded-xl bg-[#064E3B] p-3 text-white">
                    <p className="text-[10px] font-bold uppercase text-white/75">
                      {activeTariff.transitDays}
                    </p>
                    <p className="mt-0.5 text-xl font-extrabold">
                      {formatFreightMoney(
                        (Number(tariffQty) || 1) * activeTariff.displayPrice,
                        activeTariff.displayCurrency
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="w-full rounded-xl bg-[#F59E0B] py-2 text-xs font-extrabold text-[#0B1F17]"
                >
                  {isEn ? 'Book this shipment' : 'Expédier ce colis'}
                </button>
              </div>
            )}
          </div>

          {(profile.roundingRulesFr ||
            profile.paymentTermsFr ||
            profile.secondaryWarehouseZh ||
            (profile.africaOffices && profile.africaOffices.length > 0)) && (
            <div className="mt-4 grid items-stretch gap-2.5 border-t border-[#EDF2EE] pt-3 text-xs dark:border-[#183026] sm:grid-cols-3">
              {(isEn ? profile.roundingRulesEn : profile.roundingRulesFr) ? (
                <div className="flex h-full flex-col rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-3 dark:border-[#1E3B2E] dark:bg-[#132A20]">
                  <p className="text-[10px] font-extrabold uppercase text-[#064E3B] dark:text-[#34D399]">
                    {isEn ? 'Rounding Rules' : 'Règles d’arrondi'}
                  </p>
                  <p className="mt-1 leading-relaxed text-[#0B1F17] dark:text-[#F3F6F1]">
                    {isEn ? profile.roundingRulesEn : profile.roundingRulesFr}
                  </p>
                </div>
              ) : null}
              {(isEn ? profile.paymentTermsEn : profile.paymentTermsFr) ? (
                <div className="flex h-full flex-col rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-3 dark:border-[#1E3B2E] dark:bg-[#132A20]">
                  <p className="text-[10px] font-extrabold uppercase text-[#B45309] dark:text-[#FBBF24]">
                    {isEn ? 'Payment Terms' : 'Conditions Paiement'}
                  </p>
                  <p className="mt-1 leading-relaxed text-[#0B1F17] dark:text-[#F3F6F1]">
                    {isEn ? profile.paymentTermsEn : profile.paymentTermsFr}
                  </p>
                </div>
              ) : null}
              {profile.secondaryWarehouseZh ? (
                <div className="flex h-full flex-col rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-3 dark:border-[#1E3B2E] dark:bg-[#132A20]">
                  <p className="text-[10px] font-extrabold uppercase text-[#064E3B] dark:text-[#34D399]">
                    {isEn ? 'Sea Warehouse (China)' : 'Entrepôt Bateau (Chine)'}
                  </p>
                  <p className="mt-1 font-semibold leading-relaxed text-[#0B1F17] dark:text-[#F3F6F1]">
                    {profile.secondaryWarehouseZh}
                  </p>
                </div>
              ) : null}
              {profile.africaOffices?.map((off, idx) => (
                <div
                  key={`${off.city}-${idx}`}
                  className="flex h-full flex-col rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-3 dark:border-[#1E3B2E] dark:bg-[#132A20]"
                >
                  <p className="text-[10px] font-extrabold uppercase text-[#064E3B] dark:text-[#34D399]">
                    {off.city} · {off.phone}
                  </p>
                  <p className="mt-1 leading-relaxed text-[#0B1F17] dark:text-[#F3F6F1]">
                    {off.address}
                  </p>
                  {off.contactName ? (
                    <p className="mt-auto pt-1.5 text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                      {off.contactName}
                    </p>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Corridors & City Rates (Single Currency per Country) + Interactive Estimator */}
      <div className="grid gap-3 sm:gap-4 lg:grid-cols-12">
        <section className="rounded-2xl border border-[#DCE5DD] bg-white p-3.5 dark:border-[#1E3B2E] dark:bg-[#0D1E17] sm:rounded-3xl sm:p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-[#0B1F17] dark:text-[#F3F6F1] sm:text-base">
              {isEn ? 'Destinations & Rates' : 'Destinations & Tarifs'}
            </h2>
            <span className="rounded-full bg-[#064E3B]/10 px-2.5 py-0.5 text-[11px] font-extrabold text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#34D399]">
              {activeCorridorCurrency === 'XAF' || activeCorridorCurrency === 'XOF'
                ? 'FCFA'
                : activeCorridorCurrency}
            </span>
          </div>

          {/* Country Pills (single horizontal line, no currency badge) */}
          <div className="no-scrollbar mb-3 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {profile.corridors.map((c) => {
              const isActive = c.countryCode === activeCorridor?.countryCode;
              return (
                <button
                  key={c.countryCode}
                  type="button"
                  onClick={() => {
                    setSelectedCountry(c.countryCode);
                    const nextCities = resolveCorridorCities(c);
                    setSelectedCity(nextCities[0]?.city ?? '');
                  }}
                  className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                    isActive
                      ? 'bg-[#064E3B] text-white'
                      : 'border border-[#DCE5DD] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]'
                  }`}
                >
                  {isEn ? c.countryNameEn : c.countryNameFr}
                </button>
              );
            })}
          </div>

          {/* City Rate Cards (100% responsive, zero horizontal overflow, single currency) */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {corridorCities.map((cityItem) => {
              const isCitySel = activeCity?.city === cityItem.city;
              return (
                <button
                  key={cityItem.city}
                  type="button"
                  onClick={() => setSelectedCity(cityItem.city)}
                  className={`rounded-2xl border p-3 text-left transition ${
                    isCitySel
                      ? 'border-[#064E3B] bg-[#064E3B]/8 ring-1 ring-[#064E3B]/30 dark:bg-[#064E3B]/25'
                      : 'border-[#DCE5DD] bg-[#F3F5EE]/70 hover:border-[#064E3B]/50 dark:border-[#1E3B2E] dark:bg-[#132A20]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-black text-[#0B1F17] dark:text-[#F3F6F1]">
                      {cityItem.city}
                    </span>
                    <span className="rounded-full bg-[#F59E0B]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#B45309] dark:text-[#FBBF24]">
                      {cityItem.airTransitDays ?? activeCorridor?.airTransitDays ?? '7–14j'}
                    </span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                    {cityItem.seaRatePerCbm ? (
                      <div className="rounded-xl bg-white px-2.5 py-1.5 dark:bg-[#0D1E17]">
                        <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                          {isEn ? 'Sea / CBM' : 'Bateau / CBM'}
                        </p>
                        <p className="mt-0.5 font-black text-[#064E3B] dark:text-[#34D399]">
                          {formatMoney(cityItem.seaRatePerCbm, activeCorridorCurrency)}
                        </p>
                      </div>
                    ) : null}
                    {cityItem.airRatePerKg ? (
                      <div className="rounded-xl bg-white px-2.5 py-1.5 dark:bg-[#0D1E17]">
                        <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                          {isEn ? 'Air / kg' : 'Avion / kg'}
                        </p>
                        <p className="mt-0.5 font-black text-[#B45309] dark:text-[#FBBF24]">
                          {formatMoney(cityItem.airRatePerKg, activeCorridorCurrency)}
                        </p>
                      </div>
                    ) : null}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Interactive CBM / kg Calculator (Country + City + Single Currency) */}
        <section className="flex flex-col justify-between gap-3.5 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE] p-3.5 dark:border-[#1E3B2E] dark:bg-[#132A20] sm:rounded-3xl sm:p-5 lg:col-span-5">
          <div className="space-y-3">
            <h2 className="text-sm font-extrabold text-[#0B1F17] dark:text-[#F3F6F1] sm:text-base">
              {isEn ? 'Freight Estimator' : 'Estimateur Fret'}
            </h2>

            <div className="flex flex-wrap gap-1.5">
              {profile.modes.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setSelectedMode(m)}
                  className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                    selectedMode === m
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-white text-[#0B1F17] dark:bg-[#0D1E17] dark:text-[#F3F6F1]'
                  }`}
                >
                  {isEn ? MODE_LABELS[m].en : MODE_LABELS[m].fr}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Country' : 'Pays'}
                </span>
                <select
                  value={activeCorridor?.countryCode ?? selectedCountry}
                  onChange={(e) => {
                    const nextCode = e.target.value;
                    setSelectedCountry(nextCode);
                    const nextCorridor = profile.corridors.find((c) => c.countryCode === nextCode);
                    setSelectedCity(nextCorridor ? resolveCorridorCities(nextCorridor)[0]?.city ?? '' : '');
                  }}
                  className="w-full rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-2 text-xs font-bold text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#0D1E17] dark:text-[#F3F6F1]"
                >
                  {profile.corridors.map((c) => (
                    <option key={c.countryCode} value={c.countryCode}>
                      {isEn ? c.countryNameEn : c.countryNameFr}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'City' : 'Ville'}
                </span>
                <select
                  value={activeCity?.city ?? ''}
                  onChange={(e) => setSelectedCity(e.target.value)}
                  className="w-full rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-2 text-xs font-bold text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#0D1E17] dark:text-[#F3F6F1]"
                >
                  {corridorCities.map((c) => (
                    <option key={c.city} value={c.city}>
                      {c.city}
                    </option>
                  ))}
                </select>
              </label>

              <label className="col-span-2 block space-y-1">
                <span className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  {isAirMode ? (isEn ? 'Weight (kg)' : 'Poids (kg)') : 'Volume (CBM)'}
                </span>
                <input
                  type="number"
                  min={isAirMode ? 1 : 0.1}
                  step={isAirMode ? 5 : 0.1}
                  value={isAirMode ? weightKg : volumeCbm}
                  onChange={(e) =>
                    isAirMode ? setWeightKg(e.target.value) : setVolumeCbm(e.target.value)
                  }
                  className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-xs font-extrabold text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#0D1E17] dark:text-[#F3F6F1]"
                />
              </label>
            </div>

            {estimate && (
              <div className="rounded-2xl bg-[#064E3B] p-3.5 text-white">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                    {estimate.cityLabel} · {isEn ? 'Total' : 'Estimation'}
                  </span>
                  <span className="rounded-full bg-[#F59E0B] px-2 py-0.5 text-[10px] font-extrabold text-[#0B1F17]">
                    {estimate.transitDays}
                  </span>
                </div>
                <p className="mt-1 text-2xl font-black">
                  {formatMoney(estimate.estimatedTotal, estimate.currency)}
                </p>
                <p className="mt-0.5 text-[11px] text-white/80">
                  {estimate.billableUnits} {estimate.unitLabel} ×{' '}
                  {formatMoney(estimate.unitRate, estimate.currency)}
                  {estimate.docFee > 0
                    ? ` + ${formatMoney(estimate.docFee, estimate.currency)}`
                    : ''}
                </p>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="w-full rounded-xl bg-[#F59E0B] py-2.5 text-sm font-extrabold text-[#0B1F17] transition hover:bg-[#D97706] hover:text-white"
          >
            {isEn ? 'Confirm exact quote' : 'Obtenir le devis exact'}
          </button>
        </section>
      </div>

      {/* Cargo Rules + Driver Address Card */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="rounded-3xl border border-[#DCE5DD] bg-white p-5 dark:border-[#1E3B2E] dark:bg-[#0D1E17] lg:col-span-6">
          <h2 className="mb-3 text-base font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
            {isEn ? 'Warehouse Cargo Rules' : 'Règles Entrepôt & Marchandises'}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase text-[#064E3B] dark:text-[#34D399]">
                ✓ {isEn ? 'Accepted' : 'Accepté'}
              </p>
              <ul className="space-y-1 text-xs text-[#0B1F17] dark:text-[#F3F6F1]">
                {profile.acceptedGoods.map((g) => (
                  <li key={g} className="flex items-start gap-1.5">
                    <span className="font-bold text-[#064E3B] dark:text-[#34D399]">✓</span>
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-1.5">
              <p className="text-[11px] font-extrabold uppercase text-red-700 dark:text-red-400">
                ✕ {isEn ? 'Restricted' : 'Interdit / Soumis à accord'}
              </p>
              <ul className="space-y-1 text-xs text-[#4B5B53] dark:text-[#A3B8AE]">
                {profile.restrictedGoods.map((g) => (
                  <li key={g} className="flex items-start gap-1.5">
                    <span className="font-bold text-red-600 dark:text-red-400">✕</span>
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <DriverAddressCard
            locale={locale}
            addressZh={listing.addressZh}
            addressTranslated={listing.addressTranslated}
            nearestMetroOrLandmark={listing.nearestMetroOrLandmark}
            mapHref={listing.externalMapLinks.amapGaodeUrl}
            mapAppLabel="Amap"
          />
        </div>
      </div>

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
        mode="freight"
        listingSlug={listing.slug}
        listingName={titleName}
        contacts={listing.contacts}
        defaultGuestName={viewer.displayName}
        initialDestination={
          activeCorridor
            ? `${isEn ? activeCorridor.countryNameEn : activeCorridor.countryNameFr} (${activeCorridor.portOrHub})`
            : 'Sénégal (Dakar)'
        }
        initialFreightMode={selectedMode}
        initialVolumeOrWeight={isAirMode ? `${weightKg} kg` : `${volumeCbm} CBM`}
        initialEstimatedUsd={estimate?.estimatedTotalUsd}
      />
    </div>
  );
}
