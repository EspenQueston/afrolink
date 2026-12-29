'use client';

import React, { useMemo, useState } from 'react';
import type { ListingAlbum } from '@afrolink/config/media';
import type { ExternalMapLinks } from '@afrolink/domain';
import type { PublicLocale } from '@afrolink/i18n';
import type { ListingPublicSummary, TrustLevel } from '@afrolink/schemas';
import { DriverAddressCard, TrustBadge } from '@afrolink/ui-web';
import { ExpandableTitle } from './expandable-title';
import { LiveDistanceBadge } from './live-distance-badge';
import { OfficeAdvisoryCta } from './office-advisory-cta';
import { PlaceAlbumHero } from './place-album-hero';
import { PlaceInteractiveActions } from './place-interactive-actions';
import { PlaceNearbyProviders } from './place-nearby-providers';
import {
  PlaceReviewsSection,
  type PlaceRatingSummary,
  type PlaceReviewItem
} from './place-reviews-section';

const CNY_PER_USD = 7.2;

type OfficeSpaceKey = 'coworking' | 'private_office' | 'meeting_room' | 'domiciliation';
type AdvisoryPackKey = 'wfoe' | 'visa' | 'accounting' | 'contract_audit';

const OFFICE_SPACES: ReadonlyArray<{
  key: OfficeSpaceKey;
  nameFr: string;
  nameEn: string;
  specFr: string;
  specEn: string;
  dailyCny: number;
  monthlyCny: number;
}> = [
  {
    key: 'coworking',
    nameFr: 'Poste Coworking',
    nameEn: 'Coworking Desk',
    specFr: 'Wi-Fi Fibre 1G · Café & Imprimante',
    specEn: '1G Fiber Wi-Fi · Coffee & Printer',
    dailyCny: 180,
    monthlyCny: 1600
  },
  {
    key: 'private_office',
    nameFr: 'Bureau Privé (2–6 pers.)',
    nameEn: 'Private Office (2–6 pax)',
    specFr: 'Accès 24/7 · Adresse fiscale incluse',
    specEn: '24/7 Access · Business address incl.',
    dailyCny: 420,
    monthlyCny: 3800
  },
  {
    key: 'meeting_room',
    nameFr: 'Salle de Réunion',
    nameEn: 'Boardroom / Meeting Room',
    specFr: '8–12 pers. · Écran 4K & Visio',
    specEn: '8–12 pax · 4K Display & Video',
    dailyCny: 680,
    monthlyCny: 5400
  },
  {
    key: 'domiciliation',
    nameFr: 'Domiciliation Export',
    nameEn: 'Registered Trade Address',
    specFr: 'Adresse légale · Courrier & Colis',
    specEn: 'Legal address · Mail & Parcel desk',
    dailyCny: 120,
    monthlyCny: 980
  }
];

const ADVISORY_PACKS: ReadonlyArray<{
  key: AdvisoryPackKey;
  nameFr: string;
  nameEn: string;
  turnaroundFr: string;
  turnaroundEn: string;
  feeCny: number;
  unitFr: string;
  unitEn: string;
}> = [
  {
    key: 'wfoe',
    nameFr: 'Création Société (WFOE / HK)',
    nameEn: 'Company Setup (WFOE / HK)',
    turnaroundFr: '15–25j',
    turnaroundEn: '15–25d',
    feeCny: 9800,
    unitFr: 'forfait',
    unitEn: 'flat fee'
  },
  {
    key: 'visa',
    nameFr: 'Visa Affaires (M) / Résidence (Z)',
    nameEn: 'Business (M) / Work (Z) Visa',
    turnaroundFr: '7–12j',
    turnaroundEn: '7–12d',
    feeCny: 2800,
    unitFr: 'dossier',
    unitEn: 'per file'
  },
  {
    key: 'accounting',
    nameFr: 'Comptabilité & Déclaration Fiscale',
    nameEn: 'Accounting & Tax Filing',
    turnaroundFr: 'Mensuel',
    turnaroundEn: 'Monthly',
    feeCny: 1200,
    unitFr: '/mois',
    unitEn: '/mo'
  },
  {
    key: 'contract_audit',
    nameFr: 'Audit Contrat & Vérif. Fournisseur',
    nameEn: 'Contract & Supplier Legal Audit',
    turnaroundFr: '48h',
    turnaroundEn: '48h',
    feeCny: 1800,
    unitFr: 'audit',
    unitEn: 'per audit'
  }
];

export interface OfficeAdvisoryDetailViewProps {
  locale: PublicLocale;
  cityLabel: string;
  album: ListingAlbum;
  listing: {
    id: string;
    slug: string;
    title: string;
    commonName: string | null;
    categoryKey: 'offices' | 'business_services';
    cityCode: string;
    districtName: string;
    addressZh: string;
    addressTranslated: string;
    nearestMetroOrLandmark: string | null;
    coordinatesWgs84?: { lat: number; lng: number };
    trustLevel: TrustLevel;
    isSponsoredPlacement: boolean;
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

export function OfficeAdvisoryDetailView({
  locale,
  cityLabel,
  album,
  listing,
  ratingSummary,
  whatsappUrl,
  trackingRef,
  viewer
}: OfficeAdvisoryDetailViewProps) {
  const isEn = locale === 'en';
  const isOffice = listing.categoryKey === 'offices';
  const displayName = listing.commonName ?? listing.title;

  // Office interactive state
  const [selectedSpace, setSelectedSpace] = useState<OfficeSpaceKey>('private_office');
  const [billingMode, setBillingMode] = useState<'monthly' | 'daily'>('monthly');
  const [durationCount, setDurationCount] = useState(1);
  const [teamSize, setTeamSize] = useState(2);

  // Advisory interactive state
  const [selectedPacks, setSelectedPacks] = useState<AdvisoryPackKey[]>(['wfoe']);
  const [expressProcessing, setExpressProcessing] = useState(false);

  const activeSpace = useMemo(
    () => OFFICE_SPACES.find((s) => s.key === selectedSpace) ?? OFFICE_SPACES[1]!,
    [selectedSpace]
  );

  const officeTotalCny = useMemo(() => {
    const unitRate = billingMode === 'monthly' ? activeSpace.monthlyCny : activeSpace.dailyCny;
    const seatMultiplier = selectedSpace === 'coworking' ? teamSize : 1;
    return unitRate * durationCount * seatMultiplier;
  }, [activeSpace, billingMode, durationCount, selectedSpace, teamSize]);

  const advisoryTotalCny = useMemo(() => {
    const base = ADVISORY_PACKS.filter((p) => selectedPacks.includes(p.key)).reduce(
      (sum, p) => sum + p.feeCny,
      0
    );
    const safeBase = base > 0 ? base : ADVISORY_PACKS[0]!.feeCny;
    return expressProcessing ? Math.round(safeBase * 1.25) : safeBase;
  }, [selectedPacks, expressProcessing]);

  const togglePack = (key: AdvisoryPackKey) => {
    setSelectedPacks((prev) => {
      if (prev.includes(key)) {
        return prev.length <= 1 ? prev : prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  const liveTotalCny = isOffice ? officeTotalCny : advisoryTotalCny;
  const liveTotalUsd = Math.round(liveTotalCny / CNY_PER_USD);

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
            placeName={displayName}
            locationBadge={`${cityLabel} · ${listing.districtName}`}
            album={album}
            isAuthenticated={viewer.isAuthenticated}
          />

          <div className="mt-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <ExpandableTitle
                text={displayName}
                as="h1"
                className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-[#F3F6F1] sm:text-2xl"
              />
              <div className="shrink-0 text-right">
                <span className="text-lg font-black text-[#064E3B] dark:text-[#34D399]">
                  {isOffice ? '¥980' : '¥1 200'}
                </span>
                <span className="ml-0.5 text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                  {isOffice ? (isEn ? '/mo+' : '/mois+') : '+'}
                </span>
              </div>
            </div>

            {/* Strictly capped to 4 badges max (all colors combined) */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  <span
                    key="type"
                    className="inline-flex items-center rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[11px] font-bold text-white dark:bg-[#10B981] dark:text-[#04140E]"
                  >
                    {isOffice
                      ? isEn
                        ? 'Office & Coworking'
                        : 'Bureaux & Coworking'
                      : isEn
                        ? 'B2B Corporate Advisory'
                        : 'Conseil & Juridique B2B'}
                  </span>,
                  <span
                    key="highlight"
                    className="inline-flex items-center gap-1 rounded-full border border-[#064E3B]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-bold text-[#064E3B] dark:border-[#10B981]/30 dark:bg-emerald-950/60 dark:text-[#34D399]"
                  >
                    ✓{' '}
                    {isOffice
                      ? isEn
                        ? 'Trade Address OK'
                        : 'Domiciliation OK'
                      : 'FR · EN · 中文'}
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
          {isOffice ? (
            <>
              <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Access' : 'Accès'}
                </p>
                <p className="mt-0.5 text-base font-black text-[#064E3B] dark:text-[#34D399]">
                  24/7
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  Wi-Fi
                </p>
                <p className="mt-0.5 text-base font-black text-[#0B1F17] dark:text-[#F3F6F1]">
                  1G Fibre
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Lease' : 'Contrat'}
                </p>
                <p className="mt-0.5 text-base font-black text-[#0B1F17] dark:text-[#F3F6F1]">
                  {isEn ? 'Flexible' : 'Flexible'}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? '1st Call' : '1er RDV'}
                </p>
                <p className="mt-0.5 text-base font-black text-[#064E3B] dark:text-[#34D399]">
                  {isEn ? 'Free · 30m' : 'Offert · 30m'}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  WFOE
                </p>
                <p className="mt-0.5 text-base font-black text-[#0B1F17] dark:text-[#F3F6F1]">
                  15–25{isEn ? 'd' : 'j'}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E7DC] bg-white p-3 shadow-sm dark:border-[#223D32] dark:bg-[#12271F]">
                <p className="text-[10px] font-bold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Languages' : 'Langues'}
                </p>
                <p className="mt-0.5 text-base font-black text-[#0B1F17] dark:text-[#F3F6F1]">
                  FR/EN/中文
                </p>
              </div>
            </>
          )}
        </div>

        {/* Interactive Spaces (Offices) OR Advisory Packs (Business Services) */}
        {isOffice ? (
          <section className="min-w-0 space-y-4 rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-black uppercase tracking-[0.12em] text-[#064E3B] dark:text-[#34D399]">
                {isEn ? 'Workspaces & Rates' : 'Espaces & Formules'}
              </h2>
              <div className="inline-flex rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-0.5 dark:border-[#223D32] dark:bg-[#091812]">
                <button
                  type="button"
                  onClick={() => setBillingMode('monthly')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    billingMode === 'monthly'
                      ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'text-[#4B5B53] dark:text-[#8FA49A]'
                  }`}
                >
                  {isEn ? 'Monthly' : 'Mensuel'}
                </button>
                <button
                  type="button"
                  onClick={() => setBillingMode('daily')}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    billingMode === 'daily'
                      ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'text-[#4B5B53] dark:text-[#8FA49A]'
                  }`}
                >
                  {isEn ? 'Daily' : 'Journée'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {OFFICE_SPACES.map((space) => {
                const active = selectedSpace === space.key;
                const price = billingMode === 'monthly' ? space.monthlyCny : space.dailyCny;
                return (
                  <button
                    key={space.key}
                    type="button"
                    onClick={() => setSelectedSpace(space.key)}
                    className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? 'border-[#064E3B] bg-[#ECFDF5] dark:border-[#10B981] dark:bg-emerald-950/50'
                        : 'border-[#E2E7DC] bg-[#F3F5EE]/70 hover:border-[#064E3B]/50 dark:border-[#223D32] dark:bg-[#091812]'
                    }`}
                  >
                    <div>
                      <p className="text-sm font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                        {isEn ? space.nameEn : space.nameFr}
                      </p>
                      <p className="mt-0.5 text-[11px] font-medium text-[#5F6E66] dark:text-[#8FA49A]">
                        {isEn ? space.specEn : space.specFr}
                      </p>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-black text-[#064E3B] dark:text-[#34D399]">
                        ¥{price.toLocaleString()}
                        <span className="font-semibold opacity-80">
                          {billingMode === 'monthly' ? (isEn ? '/mo' : '/mois') : isEn ? '/day' : '/j'}
                        </span>
                      </span>
                      <span className="text-[11px] font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
                        ~${Math.round(price / CNY_PER_USD)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Duration & Team Simulator */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex items-center justify-between rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 dark:border-[#223D32] dark:bg-[#091812]">
                <span className="text-[11px] font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
                  {billingMode === 'monthly' ? (isEn ? 'Months' : 'Mois') : isEn ? 'Days' : 'Jours'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setDurationCount((n) => Math.max(1, n - 1))}
                    className="flex h-6 w-6 items-center justify-center rounded-md border border-[#E2E7DC] bg-white text-xs font-black text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]"
                  >
                    −
                  </button>
                  <span className="min-w-[20px] text-center text-xs font-black text-[#064E3B] dark:text-[#34D399]">
                    {durationCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDurationCount((n) => Math.min(12, n + 1))}
                    className="flex h-6 w-6 items-center justify-center rounded-md bg-[#064E3B] text-xs font-black text-white dark:bg-[#10B981] dark:text-[#04140E]"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 dark:border-[#223D32] dark:bg-[#091812]">
                <span className="text-[11px] font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
                  {isEn ? 'Team' : 'Équipe'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTeamSize((n) => Math.max(1, n - 1))}
                    className="flex h-6 w-6 items-center justify-center rounded-md border border-[#E2E7DC] bg-white text-xs font-black text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]"
                  >
                    −
                  </button>
                  <span className="min-w-[20px] text-center text-xs font-black text-[#0B1F17] dark:text-[#F3F6F1]">
                    {teamSize}
                  </span>
                  <button
                    type="button"
                    onClick={() => setTeamSize((n) => Math.min(20, n + 1))}
                    className="flex h-6 w-6 items-center justify-center rounded-md bg-[#064E3B] text-xs font-black text-white dark:bg-[#10B981] dark:text-[#04140E]"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-[#064E3B] p-4 text-white">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                {isEn ? 'Estimated Workspace Budget' : 'Budget Espace Estimé'}
              </p>
              <p className="mt-1 text-2xl font-black">
                ¥{officeTotalCny.toLocaleString()}{' '}
                <span className="text-sm font-semibold text-white/80">(~${liveTotalUsd})</span>
              </p>
              <p className="mt-1 text-[11px] text-white/80">
                {isEn ? activeSpace.nameEn : activeSpace.nameFr} · {durationCount}{' '}
                {billingMode === 'monthly' ? (isEn ? 'mo' : 'mois') : isEn ? 'd' : 'j'} · {teamSize}{' '}
                {isEn ? 'pax' : 'pers.'}
              </p>
            </div>
          </section>
        ) : (
          <section className="min-w-0 space-y-4 rounded-3xl border border-[#E2E7DC] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5">
            <h2 className="text-xs font-black uppercase tracking-[0.12em] text-[#064E3B] dark:text-[#34D399]">
              {isEn ? 'Corporate Services & Packs' : 'Forfaits & Accompagnement B2B'}
            </h2>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {ADVISORY_PACKS.map((pack) => {
                const active = selectedPacks.includes(pack.key);
                return (
                  <button
                    key={pack.key}
                    type="button"
                    onClick={() => togglePack(pack.key)}
                    className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? 'border-[#064E3B] bg-[#ECFDF5] dark:border-[#10B981] dark:bg-emerald-950/50'
                        : 'border-[#E2E7DC] bg-[#F3F5EE]/70 hover:border-[#064E3B]/50 dark:border-[#223D32] dark:bg-[#091812]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                        {isEn ? pack.nameEn : pack.nameFr}
                      </p>
                      <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#5F6E66] dark:bg-[#12271F] dark:text-[#8FA49A]">
                        {isEn ? pack.turnaroundEn : pack.turnaroundFr}
                      </span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-black text-[#064E3B] dark:text-[#34D399]">
                        ¥{pack.feeCny.toLocaleString()}{' '}
                        <span className="font-semibold opacity-80">
                          {isEn ? pack.unitEn : pack.unitFr}
                        </span>
                      </span>
                      <span className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">
                        {active ? '✓' : '+'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3.5 py-2.5 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]">
              <span>
                {isEn ? 'Priority Express Filing (+25%)' : 'Traitement Prioritaire Express (+25%)'}
              </span>
              <input
                type="checkbox"
                checked={expressProcessing}
                onChange={(e) => setExpressProcessing(e.target.checked)}
                className="h-4 w-4 accent-[#064E3B]"
              />
            </label>

            <div className="rounded-2xl bg-[#064E3B] p-4 text-white">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                {isEn ? 'Estimated Advisory Pack' : 'Devis Estimatif Conseil'}
              </p>
              <p className="mt-1 text-2xl font-black">
                ¥{advisoryTotalCny.toLocaleString()}{' '}
                <span className="text-sm font-semibold text-white/80">(~${liveTotalUsd})</span>
              </p>
              <p className="mt-1 text-[11px] text-white/80">
                {selectedPacks.length} {isEn ? 'service(s) selected' : 'service(s) sélectionné(s)'}
                {expressProcessing ? (isEn ? ' · Express' : ' · Express') : ''}
              </p>
            </div>
          </section>
        )}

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

      {/* Right Column: Sticky Desktop Action & Concierge Hub */}
      <aside className="min-w-0 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-5 lg:sticky lg:top-20">
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#064E3B] dark:text-[#34D399]">
            {isOffice
              ? isEn
                ? 'Workspace Booking'
                : 'Réservation Espace'
              : isEn
                ? 'B2B Consultation'
                : 'Consultation B2B'}
          </p>
          <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-black text-[#064E3B] dark:bg-emerald-950/60 dark:text-[#34D399]">
            ¥{liveTotalCny.toLocaleString()}
          </span>
        </div>

        <OfficeAdvisoryCta
          locale={locale}
          categoryKey={listing.categoryKey}
          listingSlug={listing.slug}
          listingName={displayName}
          contacts={listing.contacts}
          viewerName={viewer.displayName}
        />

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
