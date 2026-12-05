import React from 'react';
import Link from 'next/link';
import QRCode from 'qrcode';
import { CORRIDOR_MEDIA, getListingMedia } from '@afrolink/config/media';
import {
  formatCityLabel,
  GUANGDONG_CITIES,
  GUANGDONG_MARKETS,
  GUANGDONG_SOURCING_ROUTES,
  type GuangdongCityKey
} from '@afrolink/config/guangdong';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import type { InitialCategoryKey, TrustLevel } from '@afrolink/schemas';
import { categoryToIcon, Icon, ListingSummaryCard, SponsoredBadge, TrustBadge } from '@afrolink/ui-web';
import { LiveDistanceBadge } from '@/components/live-distance-badge';
import { appHomePath, downloadPath, webBaseUrl } from '@/lib/app-links';

const CATEGORY_KEYS: InitialCategoryKey[] = [
  'markets',
  'freight',
  'sourcing',
  'interpreters',
  'hotels',
  'offices',
  'restaurants',
  'business_services'
];

const SHORT_CATEGORY: Record<'fr' | 'en', Record<InitialCategoryKey, string>> = {
  fr: {
    markets: 'Marchés',
    freight: 'Fret & Cargo',
    sourcing: 'Sourcing',
    interpreters: 'Interprètes',
    hotels: 'Hôtels & Appartements',
    offices: 'Bureaux',
    restaurants: 'Restaurants',
    business_services: 'Conseil B2B'
  },
  en: {
    markets: 'Markets',
    freight: 'Freight',
    sourcing: 'Sourcing',
    interpreters: 'Interpreters',
    hotels: 'Hotels & Apartments',
    offices: 'Offices',
    restaurants: 'Restaurants',
    business_services: 'Advisory'
  }
};

const CITY_CARD_MEDIA: Record<GuangdongCityKey, string> = {
  guangzhou: CORRIDOR_MEDIA.guangzhou.imageUrl,
  foshan: CORRIDOR_MEDIA.foshan.imageUrl,
  shenzhen: getListingMedia('offices').imageUrl,
  dongguan: getListingMedia('markets').imageUrl,
  zhongshan: getListingMedia('sourcing').imageUrl,
  zhaoqing: getListingMedia('hotels').imageUrl
};

const TRUST_STRIP: TrustLevel[] = [
  'claimed',
  'identity_checked',
  'location_checked',
  'performance_observed'
];

/**
 * AfroLink Live Home — concise, visual, interactive, strictly 5 brand colors.
 */
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);
  const isEn = locale === 'en';

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const featured = (await repos.catalog.searchListings({ limit: 8, sortBy: 'recently_checked' }, locale)).items;

  const installUrl = `${webBaseUrl()}${downloadPath(locale)}`;
  const qrSvg = await QRCode.toString(installUrl, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#064E3B', light: '#FFFFFF' }
  });

  return (
    <>
      {/* 1. Live Cinematic Video Hero + Instant Directory Search */}
      <section className="relative overflow-hidden bg-[#0B1F17] text-white">
        <video
          autoPlay
          muted
          loop
          playsInline
          poster={CORRIDOR_MEDIA.guangzhou.imageUrl}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
        >
          <source src={CORRIDOR_MEDIA.guangzhou.videoUrl} type="video/mp4" />
        </video>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#0B1F17]/95 via-[#064E3B]/80 to-[#0B1F17]/92"
        />

        <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:py-16">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-bold tracking-wide text-[#F59E0B] backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
              <span>Guangdong · 6 {isEn ? 'cities' : 'villes'} · 159+ {isEn ? 'markets' : 'marchés'}</span>
            </div>

            <h1 className="max-w-xl text-3xl font-black leading-[1.1] tracking-tight text-white sm:text-5xl">
              {isEn
                ? 'Verified Guangdong trade directory, built for Africa.'
                : 'L’annuaire vérifié de toute la province du Guangdong.'}
            </h1>

            {/* Live Interactive Search directly in Hero */}
            <form
              method="get"
              action={appHomePath(locale)}
              className="flex flex-col gap-2 rounded-2xl border border-white/15 bg-white/10 p-2 backdrop-blur-md sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5F6E66] dark:text-[#8FA49A]">
                  <Icon name="search" className="h-4 w-4" />
                </span>
                <input
                  type="search"
                  name="q"
                  placeholder={
                    isEn
                      ? 'Canaan, Baiyun freight, Lecong furniture…'
                      : 'Canaan, fret Baiyun, mobilier Lecong…'
                  }
                  aria-label={dict.nav.search}
                  className="w-full rounded-xl bg-white/95 py-2.5 pl-9 pr-3 text-sm font-medium text-[#0B1F17] placeholder:text-[#5F6E66] focus:outline-none dark:bg-[#0D2119] dark:text-white dark:placeholder:text-[#8FA49A]"
                />
              </div>
              <select
                name="city"
                aria-label={isEn ? 'City' : 'Ville'}
                defaultValue=""
                className="rounded-xl bg-white/95 px-3 py-2.5 text-xs font-bold text-[#0B1F17] focus:outline-none dark:bg-[#0D2119] dark:text-white"
              >
                <option value="">Guangdong (6)</option>
                {GUANGDONG_CITIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-xl bg-[#F59E0B] px-5 py-2.5 text-sm font-extrabold text-[#0B1F17] transition hover:bg-[#FBBF24]"
              >
                {dict.nav.search}
              </button>
            </form>

            {/* Compact Actions + Corridor Links */}
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={appHomePath(locale)}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-extrabold text-[#064E3B] transition hover:bg-[#F3F5EE] sm:text-sm"
              >
                <Icon name="compass" className="h-4 w-4" />
                <span>{isEn ? 'Explore directory' : 'Explorer l’annuaire'}</span>
              </Link>
              <Link
                href={`/${locale}/request`}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/5 px-4 py-2.5 text-xs font-bold text-white transition hover:border-[#F59E0B] hover:text-[#F59E0B] sm:text-sm"
              >
                <Icon name="plus" className="h-4 w-4" />
                <span>{isEn ? 'Request a quote (max 2)' : 'Demander un devis (max 2)'}</span>
              </Link>
              <Link
                href={downloadPath(locale)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-white/80 transition hover:text-[#F59E0B]"
              >
                <Icon name="download" className="h-3.5 w-3.5" />
                <span>{isEn ? 'Android APK' : 'App Android'}</span>
              </Link>
            </div>
          </div>

          {/* Right: Live Visual Cards Stack + Desktop QR Pill */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div className="grid grid-cols-2 gap-3">
              {featured.slice(0, 2).map((item) => {
                const media = getListingMedia(item.categoryKey);
                return (
                  <Link
                    key={item.id}
                    href={`/${locale}/places/${item.slug}`}
                    className="group overflow-hidden rounded-2xl border border-white/15 bg-[#0B1F17]/75 backdrop-blur-md transition hover:-translate-y-0.5 hover:border-[#F59E0B]"
                  >
                    <div className="relative h-28 overflow-hidden">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={media.imageUrl}
                        alt={isEn ? media.altEn : media.altFr}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F17]/85 via-transparent to-transparent" />
                      <span className="absolute bottom-2 left-2.5 text-[10px] font-bold uppercase tracking-wider text-[#F59E0B]">
                        {formatCityLabel(item.cityCode)}
                      </span>
                    </div>
                    <div className="space-y-1.5 p-3">
                      <TrustBadge trustLevel={item.trustLevel} locale={locale} compact />
                      <p className="line-clamp-1 text-xs font-bold text-white">{item.title}</p>
                    </div>
                  </Link>
                );
              })}
            </div>

            <Link
              href={downloadPath(locale)}
              className="hidden items-center gap-3.5 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur-md transition hover:border-[#F59E0B] lg:flex"
            >
              <div
                className="afl-keep-light h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white p-1"
                role="img"
                aria-label={isEn ? 'Scan to install AfroLink' : 'Scanner pour installer AfroLink'}
                dangerouslySetInnerHTML={{ __html: qrSvg }}
              />
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-white">
                  {isEn ? 'AfroLink Mobile' : 'Application AfroLink'}
                </p>
                <p className="mt-0.5 text-[11px] text-white/75">
                  {isEn ? 'Scan QR · Offline driver cards & trips' : 'Scannez · Fiches chauffeur hors ligne'}
                </p>
              </div>
              <span className="ml-auto text-xs font-bold text-[#F59E0B]">APK →</span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Categories: Dianping-style King Kong Grid on Mobile + 4-Col Visual Showcase on Desktop */}
      <section className="bg-white dark:bg-[#07140F]">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white sm:text-2xl">
              {isEn ? 'Explore by category' : 'Explorer par métier'}
            </h2>
            <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto text-xs font-bold text-[#064E3B] dark:text-[#34D399]">
              {GUANGDONG_CITIES.map((c) => (
                <Link key={c.code} href={`${appHomePath(locale)}?city=${c.code}`} className="shrink-0 hover:underline">
                  {c.name}
                </Link>
              ))}
            </div>
          </div>

          {/* Mobile Dianping "King Kong" (金刚区) 4×2 Squircle Icon Grid + Instant Filter Strip */}
          <div className="mt-4 space-y-3 md:hidden">
            <div className="grid grid-cols-4 gap-x-2 gap-y-4 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/55 p-3.5 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119]">
              {CATEGORY_KEYS.map((key, idx) => {
                const isPrimaryRow = idx < 4;
                const badge =
                  key === 'markets' ? '160' : key === 'freight' ? 'KYB' : null;
                const tileTone =
                  idx === 0
                    ? 'bg-[#064E3B] text-[#F59E0B] shadow-md'
                    : idx === 1
                      ? 'bg-[#F59E0B] text-[#0B1F17] shadow-md'
                      : idx === 2
                        ? 'bg-[#0B1F17] text-[#F59E0B] shadow-md'
                        : idx === 3
                          ? 'bg-[#064E3B] text-white shadow-md'
                          : idx === 4
                            ? 'bg-[#F59E0B] text-[#0B1F17] shadow-md'
                            : idx === 5
                              ? 'bg-[#0B1F17] text-white shadow-md'
                              : idx === 6
                                ? 'bg-[#064E3B] text-[#F59E0B] shadow-md'
                                : 'bg-[#F59E0B] text-[#064E3B] shadow-md';

                return (
                  <Link
                    key={key}
                    href={`/${locale}/categories/${key}`}
                    className="group flex flex-col items-center gap-1.5 text-center active:scale-95 transition"
                  >
                    <div
                      className={`relative flex h-12 w-12 items-center justify-center rounded-[16px] transition group-hover:-translate-y-0.5 ${tileTone}`}
                    >
                      <Icon
                        name={categoryToIcon(key)}
                        className={isPrimaryRow ? 'h-5 w-5' : 'h-5 w-5'}
                      />
                      {badge ? (
                        <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#F59E0B] px-1.5 py-[1px] text-[9px] font-black leading-tight text-[#0B1F17] ring-2 ring-white dark:ring-[#0D2119]">
                          {badge}
                        </span>
                      ) : null}
                    </div>
                    <span className="line-clamp-2 w-full text-[10.5px] font-bold leading-tight text-[#0B1F17] dark:text-[#F3F6F1]">
                      {key === 'hotels'
                        ? isEn
                          ? 'Hotels & Apts'
                          : 'Hôtels & App.'
                        : SHORT_CATEGORY[locale][key]}
                    </span>
                  </Link>
                );
              })}
            </div>

            {/* Dianping Quick Action Strip */}
            <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
              <Link
                href={`${appHomePath(locale)}?sortBy=highest_rated`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#F59E0B]/40 bg-[#FEF3C7] px-3 py-1.5 text-[11px] font-extrabold text-[#92400E] dark:bg-amber-950/50 dark:text-[#F59E0B]"
              >
                <span aria-hidden="true">★</span>
                <span>{isEn ? 'Top rated 4★+' : 'Mieux notés 4★+'}</span>
              </Link>
              <Link
                href={`${appHomePath(locale)}?verified=1`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#064E3B]/20 bg-[#ECFDF5] px-3 py-1.5 text-[11px] font-extrabold text-[#064E3B] dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-[#34D399]"
              >
                <Icon name="check" className="h-3 w-3" />
                <span>{isEn ? 'Verified KYB' : 'Vérifiés KYB'}</span>
              </Link>
              <Link
                href={`/${locale}/request`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white"
              >
                <Icon name="plus" className="h-3 w-3 text-[#F59E0B]" />
                <span>{isEn ? 'Quick Quote' : 'Devis express'}</span>
              </Link>
              <Link
                href={`/${locale}/guides`}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#E2E7DC] bg-white px-3 py-1.5 text-[11px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]"
              >
                <Icon name="book" className="h-3 w-3 text-[#064E3B] dark:text-[#34D399]" />
                <span>{isEn ? 'Guides' : 'Guides'}</span>
              </Link>
              <Link
                href={appHomePath(locale)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#064E3B] bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white"
              >
                <Icon name="pin" className="h-3 w-3 text-[#F59E0B]" />
                <span>{isEn ? 'Guangdong Province' : 'Province Guangdong'}</span>
              </Link>
              {GUANGDONG_CITIES.map((c) => (
                <Link
                  key={`home-qf-${c.code}`}
                  href={`${appHomePath(locale)}?city=${c.code}`}
                  className="inline-flex shrink-0 items-center rounded-full border border-[#E2E7DC] bg-white px-3 py-1.5 text-[11px] font-bold text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F3F6F1]"
                >
                  {c.name}
                </Link>
              ))}
            </div>
          </div>

          {/* Desktop 4-Column Visual Photo Grid */}
          <div className="mt-5 hidden gap-3 md:grid md:grid-cols-2 lg:grid-cols-4">
            {CATEGORY_KEYS.map((key) => {
              const media = getListingMedia(key);
              return (
                <Link
                  key={key}
                  href={`/${locale}/categories/${key}`}
                  className="group relative overflow-hidden rounded-2xl border border-[#E2E7DC] bg-[#0B1F17] dark:border-[#223D32]"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={media.imageUrl}
                      alt={isEn ? media.altEn : media.altFr}
                      loading="lazy"
                      className="h-full w-full object-cover opacity-85 transition duration-500 group-hover:scale-105 group-hover:opacity-95"
                    />
                  </div>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F17]/90 via-[#0B1F17]/20 to-transparent" />
                  <div className="absolute inset-x-3 bottom-2.5 flex items-center gap-2 text-white">
                    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#064E3B]/90 text-[#F59E0B]">
                      <Icon name={categoryToIcon(key)} className="h-3.5 w-3.5" />
                    </span>
                    <span className="truncate text-xs font-extrabold sm:text-sm">
                      {SHORT_CATEGORY[locale][key]}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2b. Mobile Engagement Block #1: Guangdong 6-City Live Hub Carousel */}
      <section className="bg-[#F3F5EE] dark:bg-[#0A1A14] md:hidden">
        <div className="mx-auto max-w-6xl px-4 py-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
              {isEn ? 'Guangdong hubs' : 'Villes du Guangdong'}
            </h2>
            <span className="rounded-full bg-[#064E3B] px-2.5 py-0.5 text-[10px] font-extrabold text-[#F59E0B]">
              6 {isEn ? 'cities' : 'villes'}
            </span>
          </div>
          <div className="no-scrollbar mt-3.5 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
            {GUANGDONG_CITIES.map((city) => {
              const count = GUANGDONG_MARKETS.filter((m) => m.cityCode === city.code).length;
              return (
                <Link
                  key={city.code}
                  href={`${appHomePath(locale)}?city=${city.code}`}
                  className="afl-card-interactive group relative w-[210px] shrink-0 snap-start overflow-hidden rounded-2xl border border-[#E2E7DC] bg-[#0B1F17] dark:border-[#223D32]"
                >
                  <div className="aspect-[16/10] w-full overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={CITY_CARD_MEDIA[city.code]}
                      alt={city.name}
                      loading="lazy"
                      className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-105"
                    />
                  </div>
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F17] via-[#0B1F17]/35 to-transparent" />
                  <span className="absolute right-2.5 top-2.5 rounded-full bg-[#064E3B]/90 px-2 py-0.5 text-[10px] font-extrabold text-[#F59E0B] backdrop-blur-sm">
                    {count} {isEn ? 'markets' : 'marchés'}
                  </span>
                  <div className="absolute left-2.5 top-2.5">
                    <LiveDistanceBadge coords={city.center} locale={locale} />
                  </div>
                  <div className="absolute inset-x-3 bottom-2.5 text-white">
                    <p className="text-sm font-black tracking-tight">
                      {city.name}{' '}
                      <span className="text-xs font-semibold text-[#F59E0B]">{city.zhName}</span>
                    </p>
                    <p className="mt-0.5 line-clamp-1 text-[11px] text-white/80">
                      {isEn ? city.specialtyEn : city.specialtyFr}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2c. Mobile Engagement Block #2: 1-Day Express Sourcing Routes */}
      <section className="bg-white dark:bg-[#07140F] md:hidden">
        <div className="mx-auto max-w-6xl px-4 py-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-black tracking-tight text-[#0B1F17] dark:text-white">
              {isEn ? '1-day sourcing routes' : 'Itinéraires Express · 1 Jour'}
            </h2>
            <Link
              href={`/${locale}/categories/markets`}
              className="text-xs font-extrabold text-[#064E3B] dark:text-[#34D399]"
            >
              {isEn ? 'All 11 →' : 'Voir 11 →'}
            </Link>
          </div>
          <div className="no-scrollbar mt-3.5 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
            {GUANGDONG_SOURCING_ROUTES.slice(0, 6).map((route) => (
              <Link
                key={route.id}
                href={`/${locale}/categories/markets`}
                className="afl-card-interactive flex w-[235px] shrink-0 snap-start flex-col justify-between rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#12271F]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-[#064E3B] px-2 py-0.5 text-[10px] font-extrabold text-white">
                    {route.cityCode ? formatCityLabel(route.cityCode) : 'Guangdong'}
                  </span>
                  <span className="text-[10px] font-bold text-[#92400E] dark:text-[#F59E0B]">
                    {route.marketNumbers.length} {isEn ? 'stops' : 'arrêts'}
                  </span>
                </div>
                <p className="mt-2.5 line-clamp-1 text-sm font-black text-[#0B1F17] dark:text-white">
                  {isEn ? route.goalEn : route.goalFr}
                </p>
                <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[#4B5B53] dark:text-[#C2D1C9]">
                  {isEn ? route.routeEn : route.routeFr}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Live Verified Directory Showcase */}
      <section className="bg-[#F3F5EE] dark:bg-[#0A1A14]">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-black tracking-tight text-[#0B1F17] dark:text-white sm:text-2xl">
              {isEn ? 'Verified places' : 'Adresses vérifiées'}
            </h2>
            <Link
              href={appHomePath(locale)}
              className="text-xs font-extrabold text-[#064E3B] hover:underline dark:text-[#34D399] sm:text-sm"
            >
              {isEn ? 'View all →' : 'Tout voir →'}
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
            {featured.map((item) => (
              <div key={item.id} className="relative">
                <ListingSummaryCard
                  listing={item}
                  locale={locale}
                  href={`/${locale}/places/${item.slug}`}
                />
                <div className="pointer-events-none absolute right-2 top-2 z-10">
                  <LiveDistanceBadge coords={item.coordinatesWgs84} locale={locale} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Compact 3-Step Flow & Trust Standard (Scannable, No Walls of Text) */}
      <section className="bg-white dark:bg-[#07140F]">
        <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6 sm:py-12">
          <div className="grid gap-3 md:grid-cols-3">
            {(isEn
              ? [
                  { n: '01', title: 'Filter & verify', sub: 'City, category, KYB badge & Chinese address.' },
                  { n: '02', title: 'Open in Maps', sub: '1 tap to Amap, Baidu, Apple or Google Maps.' },
                  { n: '03', title: 'Max 2 partners', sub: 'Masked contact until verified partners accept.' }
                ]
              : [
                  { n: '01', title: 'Filtrer & vérifier', sub: 'Ville, métier, badge KYB et adresse en chinois.' },
                  { n: '02', title: 'Ouvrir dans Maps', sub: '1 clic vers Amap, Baidu, Apple ou Google Maps.' },
                  { n: '03', title: 'Max 2 partenaires', sub: 'Coordonnées masquées jusqu’à acceptation.' }
                ]
            ).map((step) => (
              <div
                key={step.n}
                className="flex items-start gap-3.5 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-[#F3F5EE]/60 p-4 dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#0D2119]"
              >
                <span className="text-lg font-black text-[#F59E0B]">{step.n}</span>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0B1F17] dark:text-white">{step.title}</h3>
                  <p className="mt-0.5 text-xs text-[#4B5B53] dark:text-[#C2D1C9]">{step.sub}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/40 px-4 py-3 dark:border-[#223D32] dark:bg-[#0D2119]">
            <div className="flex flex-wrap items-center gap-2">
              {TRUST_STRIP.map((level) => (
                <TrustBadge key={level} trustLevel={level} locale={locale} compact />
              ))}
              <SponsoredBadge locale={locale} />
            </div>
            <p className="text-xs font-semibold text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Sponsoring never changes KYB trust level.' : 'Le sponsoring ne modifie jamais le niveau KYB.'}
            </p>
          </div>
        </div>
      </section>

      {/* 5. Profitex-Style Rounded Pre-Footer Emerald CTA Card */}
      <section className="bg-[#F3F5EE] px-4 py-10 dark:bg-[#07140F] sm:px-6 sm:py-12">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl bg-[#064E3B] px-6 py-10 text-center text-white shadow-xl sm:px-10 sm:py-12">
          <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
            {isEn ? 'Ready to source across Guangdong?' : 'Prêt pour le Guangdong ?'}
          </h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={appHomePath(locale)}
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-extrabold text-[#064E3B] transition hover:bg-[#F3F5EE]"
            >
              <span>{isEn ? 'Open directory' : 'Ouvrir l’annuaire'}</span>
              <span aria-hidden="true">→</span>
            </Link>
            <Link
              href={`/${locale}/partner`}
              className="inline-flex items-center gap-2 rounded-full border border-[#F59E0B] bg-[#F59E0B] px-6 py-3 text-sm font-extrabold text-[#0B1F17] transition hover:bg-[#FBBF24]"
            >
              <span>{isEn ? 'Partner Hub' : 'Espace Partenaire'}</span>
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
