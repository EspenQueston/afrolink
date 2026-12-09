'use client';

import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  formatCityLabel,
  GUANGDONG_CHINESE_KEYWORDS,
  GUANGDONG_CITIES,
  GUANGDONG_MARKET_CATEGORIES,
  GUANGDONG_MARKETS,
  GUANGDONG_SEARCH_COMBOS,
  GUANGDONG_SOURCING_ROUTES,
  type GuangdongCityKey,
  type GuangdongMarketEntry,
  type MarketSubCategoryKey,
  type MarketVisibility
} from '@afrolink/config/guangdong';
import { getListingMedia } from '@afrolink/config/media';
import {
  buildExternalMapLinks,
  computeBayesianRatingScore,
  computeTrustScore,
  EXTERNAL_MAP_APPS,
  getPreferredMapUrl,
  type PreferredMapApp
} from '@afrolink/domain';
import { getDictionary, type PublicLocale } from '@afrolink/i18n';
import type { InitialCategoryKey, ListingPublicSummary } from '@afrolink/schemas';
import { categoryToIcon, Icon, ListingSummaryCard } from '@afrolink/ui-web';
import { formatDistanceLabel } from '@afrolink/utils';
import { MapAppPickerModal } from '@/components/map-app-picker-modal';
import { MotionReveal } from '@/components/motion-reveal';
import { useUserLocation } from '@/components/user-location-provider';
import { getStoredPreferredMapApp, setStoredPreferredMapApp } from '@/lib/map-preference';
import { SEO_CATEGORY_KEYS } from '@/lib/seo-directory';

const SHORT_CAT: Record<'fr' | 'en' | 'zh-CN', Record<InitialCategoryKey, string>> = {
  fr: {
    markets: 'Marchés',
    freight: 'Fret',
    sourcing: 'Sourcing',
    interpreters: 'Interprètes',
    hotels: 'Hôtels & Appartements',
    offices: 'Bureaux',
    restaurants: 'Restaurants',
    business_services: 'Conseil'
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
  },
  'zh-CN': {
    markets: '批发市场',
    freight: '国际货代',
    sourcing: '采购代理',
    interpreters: '商务翻译',
    hotels: '酒店公寓',
    offices: '办公空间',
    restaurants: '餐饮',
    business_services: '商事服务'
  }
};

interface CategoryExperienceHubProps {
  locale: PublicLocale;
  categoryKey: InitialCategoryKey;
  title: string;
  initialListings: ListingPublicSummary[];
}

export function CategoryExperienceHub({
  locale,
  categoryKey,
  title,
  initialListings
}: CategoryExperienceHubProps) {
  const dict = getDictionary(locale);
  const isEn = locale === 'en';
  const isMarkets = categoryKey === 'markets';
  const heroMedia = getListingMedia(categoryKey);
  const { location: userLocation, status: locStatus, locateMe, distanceTo } = useUserLocation();

  // Dynamic Filter State
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const [city, setCity] = useState<'' | GuangdongCityKey>('');
  const [subCat, setSubCat] = useState<'' | MarketSubCategoryKey>('');
  const [visibility, setVisibility] = useState<'' | MarketVisibility>('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [minRatingOnly, setMinRatingOnly] = useState(false);
  const [sortNearest, setSortNearest] = useState(false);
  const [sortTopRated, setSortTopRated] = useState(false);
  const [sortBestMatch, setSortBestMatch] = useState(
    categoryKey === 'freight' || categoryKey === 'sourcing' || categoryKey === 'interpreters'
  );
  // Phase 3 Meituan Hotels & Restaurants 1-click filters
  const [hotelFilter, setHotelFilter] = useState<
    'all' | 'hotel' | 'serviced_apartment' | 'foreign_ok' | 'under_300' | 'mid_300_500' | 'monthly'
  >('all');
  const [foodFilter, setFoodFilter] = useState<
    'all' | 'halal' | 'west_african' | 'grill' | 'private_room' | 'delivery'
  >('all');
  // Phase 3 B2B 1-click filters (Freight, Sourcing, Interpreters)
  const [freightFilter, setFreightFilter] = useState<
    'all' | 'sea_lcl' | 'sea_fcl' | 'air_cargo' | 'express' | 'ddp' | 'CG' | 'CD' | 'TG' | 'SN' | 'CI' | 'CM' | 'NG' | 'KE'
  >('all');
  const [sourcingFilter, setSourcingFilter] = useState<
    'all' | 'qc' | 'furniture' | 'apparel' | 'electronics'
  >('all');
  const [interpreterFilter, setInterpreterFilter] = useState<
    'all' | 'FR' | 'EN' | 'PT' | 'AR' | 'canton_fair'
  >('all');
  const [activeRouteId, setActiveRouteId] = useState<string | null>(null);
  const [marketTab, setMarketTab] = useState<'directory' | 'routes' | 'keywords'>('directory');
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [toast, setToast] = useState<string | null>(null);

  // Preferred External Maps App
  const [preferredMap, setPreferredMap] = useState<PreferredMapApp | null>(null);
  const [pickerTarget, setPickerTarget] = useState<{
    title: string;
    addressZh: string;
    addressTranslated: string;
    wgs84: { lat: number; lng: number };
    gcj02?: { lat: number; lng: number } | null;
  } | null>(null);

  useEffect(() => {
    setPreferredMap(getStoredPreferredMapApp());
  }, []);

  const activeMapApp: PreferredMapApp = preferredMap ?? 'amap';
  const activeMapMeta =
    EXTERNAL_MAP_APPS.find((m) => m.id === activeMapApp) ?? EXTERNAL_MAP_APPS[0]!;

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2200);
  };

  const copyTerm = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback
    }
    notify(isEn ? `Copied: ${text}` : `Copié : ${text}`);
  };

  // Filtered 159 Guangdong Markets (when categoryKey === 'markets')
  const filteredMarkets = useMemo(() => {
    if (!isMarkets) return [];
    const q = deferredSearch.trim().toLowerCase();
    const activeRoute = activeRouteId
      ? GUANGDONG_SOURCING_ROUTES.find((r) => r.id === activeRouteId) ?? null
      : null;

    const list = GUANGDONG_MARKETS.filter((m) => {
      if (activeRoute && !activeRoute.marketNumbers.includes(m.number)) return false;
      if (city && m.cityCode !== city) return false;
      if (subCat && m.subCategory !== subCat) return false;
      if (visibility && m.socialVisibility !== visibility) return false;
      if (q) {
        const hay = `${m.nameEn} ${m.nameZh} ${m.district} ${m.mainProducts} ${m.addressEn} ${m.subCategoryLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortNearest && userLocation) {
      return [...list].sort(
        (a, b) =>
          (distanceTo(a.coordinatesWgs84) ?? Number.MAX_SAFE_INTEGER) -
          (distanceTo(b.coordinatesWgs84) ?? Number.MAX_SAFE_INTEGER)
      );
    }
    return list;
  }, [isMarkets, deferredSearch, city, subCat, visibility, activeRouteId, sortNearest, userLocation, distanceTo]);

  // Filtered Listings (for the other 7 verticals)
  const filteredListings = useMemo(() => {
    if (isMarkets) return [];
    const q = deferredSearch.trim().toLowerCase();
    const list = initialListings
      .filter((item) => {
        if (city && item.cityCode !== city) return false;
        if (
          verifiedOnly &&
          item.trustLevel !== 'identity_checked' &&
          item.trustLevel !== 'location_checked' &&
          item.trustLevel !== 'performance_observed'
        ) {
          return false;
        }
        if (minRatingOnly && ((item.averageScore ?? 0) < 4 || (item.reviewCount ?? 0) === 0)) {
          return false;
        }
        if (categoryKey === 'hotels' && hotelFilter !== 'all') {
          const acc = item.accommodationSummary;
          if (!acc) return false;
          if (hotelFilter === 'hotel' && acc.propertyType !== 'hotel') return false;
          if (hotelFilter === 'serviced_apartment' && acc.propertyType !== 'serviced_apartment') return false;
          if (hotelFilter === 'foreign_ok' && !acc.foreignGuestRegistration) return false;
          if (hotelFilter === 'under_300' && acc.startingPriceCny > 300) return false;
          if (hotelFilter === 'mid_300_500' && (acc.startingPriceCny < 300 || acc.startingPriceCny > 500)) return false;
          if (hotelFilter === 'monthly' && !acc.monthlyRateFromCny) return false;
        }
        if (categoryKey === 'restaurants' && foodFilter !== 'all') {
          const rest = item.restaurantSummary;
          if (!rest) return false;
          if (foodFilter === 'halal' && !rest.halalCertified) return false;
          if (foodFilter === 'private_room' && !rest.privateRoomAvailable) return false;
          if (foodFilter === 'delivery' && !rest.deliveryAvailable) return false;
          const tagsLower = rest.cuisineTags.join(' ').toLowerCase();
          if (foodFilter === 'west_african' && !tagsLower.includes('ouest-africain')) return false;
          if (foodFilter === 'grill' && !tagsLower.includes('grill')) return false;
        }
        if (categoryKey === 'freight' && freightFilter !== 'all') {
          const fr = item.freightSummary;
          if (!fr) return false;
          if (freightFilter === 'ddp' && !fr.ddpAvailable) return false;
          if (
            (freightFilter === 'sea_lcl' ||
              freightFilter === 'sea_fcl' ||
              freightFilter === 'air_cargo' ||
              freightFilter === 'express') &&
            !fr.modes.includes(freightFilter)
          ) {
            return false;
          }
          if (
            ['CG', 'CD', 'TG', 'SN', 'CI', 'CM', 'NG', 'KE'].includes(freightFilter) &&
            !fr.corridorCountries.includes(freightFilter)
          ) {
            return false;
          }
        }
        if (categoryKey === 'sourcing' && sourcingFilter !== 'all') {
          const src = item.sourcingSummary;
          if (!src) return false;
          if (sourcingFilter === 'qc' && !src.factoryAuditAvailable) return false;
          const secLower = src.sectors.join(' ').toLowerCase();
          if (sourcingFilter === 'furniture' && !secLower.includes('mobilier') && !secLower.includes('céramique')) return false;
          if (sourcingFilter === 'apparel' && !secLower.includes('mode') && !secLower.includes('tissus')) return false;
          if (sourcingFilter === 'electronics' && !secLower.includes('électronique') && !secLower.includes('solaire')) return false;
        }
        if (categoryKey === 'interpreters' && interpreterFilter !== 'all') {
          const itp = item.interpreterSummary;
          if (!itp) return false;
          if (interpreterFilter === 'canton_fair' && !itp.cantonFairExperienced) return false;
          if (
            ['FR', 'EN', 'PT', 'AR'].includes(interpreterFilter) &&
            !itp.languagePairs.some((lp) => lp.toUpperCase().includes(interpreterFilter))
          ) {
            return false;
          }
        }
        if (q) {
          const hay = `${item.title} ${item.officialName} ${item.districtName} ${item.summary} ${item.addressTranslated}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((item) => {
        const d = distanceTo(item.coordinatesWgs84);
        return d !== null ? { ...item, distanceMeters: d } : item;
      });

    if (sortNearest && userLocation) {
      return [...list].sort(
        (a, b) => (a.distanceMeters ?? Number.MAX_SAFE_INTEGER) - (b.distanceMeters ?? Number.MAX_SAFE_INTEGER)
      );
    }
    if (sortTopRated) {
      return [...list].sort(
        (a, b) => (b.averageScore ?? -1) - (a.averageScore ?? -1) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
      );
    }
    if (
      sortBestMatch &&
      (categoryKey === 'freight' || categoryKey === 'sourcing' || categoryKey === 'interpreters')
    ) {
      const wsmScore = (it: ListingPublicSummary): number => {
        const trust = computeTrustScore(it.trustLevel);
        const rating = computeBayesianRatingScore(it.averageScore, it.reviewCount);
        const fit =
          it.freightSummary?.ddpAvailable ||
          it.sourcingSummary?.factoryAuditAvailable ||
          it.interpreterSummary?.cantonFairExperienced
            ? 0.95
            : 0.7;
        const price = it.priceBand ? Math.max(0.3, (5 - it.priceBand) / 4) : 0.7;
        return 0.35 * trust + 0.3 * fit + 0.2 * rating + 0.15 * price;
      };
      return [...list].sort((a, b) => wsmScore(b) - wsmScore(a));
    }
    return list;
  }, [isMarkets, initialListings, deferredSearch, city, verifiedOnly, minRatingOnly, sortNearest, sortTopRated, sortBestMatch, userLocation, distanceTo, categoryKey, hotelFilter, foodFilter, freightFilter, sourcingFilter, interpreterFilter]);

  const toggleNearestSort = () => {
    if (sortNearest) {
      setSortNearest(false);
      return;
    }
    if (userLocation) {
      setSortNearest(true);
      return;
    }
    void locateMe(locale).then((res) => {
      if (res) {
        setSortNearest(true);
        notify(isEn ? `Sorted by distance (${res.label})` : `Trié par distance (${res.label})`);
      }
    });
  };

  const pickerLinks = useMemo(() => {
    if (!pickerTarget) return null;
    return buildExternalMapLinks({
      name: pickerTarget.title,
      addressZh: pickerTarget.addressZh,
      wgs84: pickerTarget.wgs84,
      gcj02: pickerTarget.gcj02
    });
  }, [pickerTarget]);

  const resetFilters = () => {
    setSearch('');
    setCity('');
    setSubCat('');
    setVisibility('');
    setVerifiedOnly(false);
    setHotelFilter('all');
    setFoodFilter('all');
    setFreightFilter('all');
    setSourcingFilter('all');
    setInterpreterFilter('all');
    setActiveRouteId(null);
    setVisibleLimit(24);
  };

  const applyRoute = (routeId: string) => {
    setActiveRouteId(routeId);
    setCity('');
    setSubCat('');
    setVisibility('');
    setSearch('');
    setMarketTab('directory');
  };

  const renderMarketCard = (m: GuangdongMarketEntry, idx: number) => {
    const subMeta = GUANGDONG_MARKET_CATEGORIES.find((c) => c.key === m.subCategory);
    const media = getListingMedia('markets', m.slug);
    const links = buildExternalMapLinks({
      name: m.nameEn,
      addressZh: m.addressZh,
      wgs84: m.coordinatesWgs84
    });
    const mapHref = getPreferredMapUrl(links, activeMapApp);

    return (
      <article
        key={m.id}
        style={{ animationDelay: `${Math.min(idx % 8, 7) * 35}ms` }}
        className="afl-animate-in afl-card-interactive group flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#12271F]"
      >
        <div>
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0B1F17]">
            <Link href={`/${locale}/places/${m.slug}`} className="block h-full w-full">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={media.imageUrl}
                alt={m.nameEn}
                loading="lazy"
                className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
              />
            </Link>
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1F17]/85 via-[#0B1F17]/15 to-[#0B1F17]/30" />

            <div className="absolute inset-x-2 top-2 flex items-center justify-between gap-1">
              <span className="truncate rounded-full bg-[#0B1F17]/75 px-2 py-0.5 text-[10px] font-bold text-[#F59E0B] backdrop-blur-sm">
                {isEn ? subMeta?.shortEn : subMeta?.shortFr}
              </span>
              {m.socialVisibility === 'High' ? (
                <span className="shrink-0 rounded-full bg-[#064E3B] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">
                  Top
                </span>
              ) : null}
            </div>

            <div className="pointer-events-none absolute bottom-2 left-2.5 right-2.5 flex items-center justify-between gap-1 text-[10px] font-bold text-white">
              <span className="truncate">
                {formatCityLabel(m.cityCode)} · {m.district}
              </span>
              {(() => {
                const dist = distanceTo(m.coordinatesWgs84);
                return dist !== null ? (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[#064E3B]/90 px-2 py-0.5 text-[10px] font-extrabold text-white backdrop-blur-sm">
                    <Icon name="pin" className="h-2.5 w-2.5 text-[#F59E0B]" />
                    <span>{formatDistanceLabel(dist, locale)}</span>
                  </span>
                ) : (
                  <span className="text-white/75">#{m.number}</span>
                );
              })()}
            </div>
          </div>

          <div className="p-2.5 sm:p-3">
            <Link href={`/${locale}/places/${m.slug}`} className="block focus:outline-none">
              <h3 className="line-clamp-2 text-xs font-extrabold leading-snug text-[#0B1F17] transition group-hover:text-[#064E3B] dark:text-[#F3F6F1] dark:group-hover:text-[#34D399] sm:text-sm">
                {m.nameEn}
              </h3>
              <p lang="zh-CN" className="mt-0.5 truncate text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">
                {m.nameZh}
              </p>
            </Link>

            <p className="mt-1 line-clamp-1 text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
              {m.mainProducts}
            </p>
          </div>
        </div>

        <div className="border-t border-[#F3F5EE] p-2 dark:border-[#223D32] sm:p-2.5">
          <a
            href={mapHref}
            target="_blank"
            rel="noopener noreferrer"
            data-address-map-link="true"
            onClick={(e) => {
              if (!preferredMap) {
                e.preventDefault();
                setPickerTarget({
                  title: m.nameEn,
                  addressZh: m.addressZh,
                  addressTranslated: m.addressEn,
                  wgs84: m.coordinatesWgs84
                });
              }
            }}
            className="flex items-center gap-1.5 rounded-lg bg-[#F3F5EE] px-2 py-1.5 text-[11px] font-semibold text-[#064E3B] transition hover:bg-[#ECFDF5] dark:bg-[#091812] dark:text-[#34D399]"
          >
            <Icon name="pin" className="h-3 w-3 shrink-0 text-[#B45309] dark:text-[#F59E0B]" />
            <span className="truncate">{m.addressEn}</span>
            <Icon name="external" className="ml-auto h-3 w-3 shrink-0 opacity-75" />
          </a>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {toast ? (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#0B1F17] px-4 py-2 text-xs font-bold text-[#F59E0B] shadow-xl md:bottom-6"
        >
          {toast}
        </div>
      ) : null}

      {/* 1. Cinematic Live Video Hero tailored to this vertical */}
      <section className="afl-animate-in relative overflow-hidden rounded-3xl bg-[#0B1F17] text-white shadow-lg">
        <video
          autoPlay
          muted
          loop
          playsInline
          poster={heroMedia.imageUrl}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-40"
        >
          <source src={heroMedia.videoUrl} type="video/mp4" />
        </video>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0B1F17]/95 via-[#064E3B]/80 to-[#0B1F17]/80"
        />

        <div className="relative z-10 space-y-4 p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold tracking-wide text-[#F59E0B] backdrop-blur-sm">
              <Icon name={categoryToIcon(categoryKey)} className="h-3.5 w-3.5" />
              <span>
                {isMarkets
                  ? `Guangdong · ${GUANGDONG_MARKETS.length} ${isEn ? 'markets' : 'marchés'} · 6 ${isEn ? 'cities' : 'villes'}`
                  : `Guangdong · ${initialListings.length} ${isEn ? 'verified places' : 'adresses vérifiées'}`}
              </span>
            </div>

            <Link
              href={`/${locale}/request`}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F59E0B] px-3.5 py-1.5 text-xs font-extrabold text-[#0B1F17] transition hover:bg-[#FBBF24] active:scale-95"
            >
              <Icon name="plus" className="h-3.5 w-3.5" />
              <span>{isEn ? 'Request quote (max 2)' : 'Demander un devis (max 2)'}</span>
            </Link>
          </div>

          <h1 className="max-w-2xl text-2xl font-black tracking-tight sm:text-4xl">{title}</h1>

          {/* Vertical Switcher Strip right inside hero */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pt-1">
            {SEO_CATEGORY_KEYS.map((key) => {
              const active = key === categoryKey;
              return (
                <Link
                  key={key}
                  href={`/${locale}/categories/${key}`}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'border-[#F59E0B] bg-[#F59E0B] text-[#0B1F17]'
                      : 'border-white/20 bg-white/10 text-white/90 backdrop-blur-sm hover:border-[#F59E0B] hover:text-[#F59E0B]'
                  }`}
                >
                  <Icon name={categoryToIcon(key)} className="h-3.5 w-3.5" />
                  <span>{SHORT_CAT[locale][key]}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Sticky Glassmorphic Live Control Ribbon */}
      <section className="sticky top-[62px] z-20 space-y-3 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white/95 p-3 shadow-sm backdrop-blur-md dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#0D2119]/95 sm:p-4">
        {/* Search + 6 Guangdong Cities */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#5F6E66] dark:text-[#8FA49A]">
              <Icon name="search" className="h-4 w-4" />
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleLimit(24);
              }}
              placeholder={
                isMarkets
                  ? isEn
                    ? 'Search Baima, 白马, Huaqiangbei, Lecong, Guzhen, jade…'
                    : 'Rechercher Baima, 白马, Huaqiangbei, Lecong, Guzhen, cuir…'
                  : isEn
                    ? `Search ${dict.categories[categoryKey]} across Guangdong…`
                    : `Rechercher dans ${SHORT_CAT.fr[categoryKey]} au Guangdong…`
              }
              className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 py-2 pl-9 pr-3 text-xs font-medium text-[#0B1F17] placeholder:text-[#5F6E66] focus:border-[#064E3B] focus:bg-white focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white sm:text-sm"
            />
          </div>

          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl bg-[#F3F5EE] p-1 ring-1 ring-[#E2E7DC] dark:bg-[#091812] dark:ring-[#223D32]">
            <button
              type="button"
              onClick={() => {
                setCity('');
                setActiveRouteId(null);
              }}
              className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                city === ''
                  ? 'bg-[#064E3B] text-white shadow-sm'
                  : 'text-[#4B5B53] hover:text-[#0B1F17] dark:text-[#C2D1C9]'
              }`}
            >
              Guangdong
            </button>
            {GUANGDONG_CITIES.map((c) => {
              const active = city === c.code;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setCity(active ? '' : c.code);
                    setActiveRouteId(null);
                  }}
                  className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? 'bg-[#064E3B] text-white shadow-sm'
                      : 'text-[#4B5B53] hover:text-[#0B1F17] dark:text-[#C2D1C9]'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Markets Interactive Tabs + 13 Sub-Categories */}
        {isMarkets ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-[#F3F5EE] p-1 dark:bg-[#091812]">
                {(
                  [
                    ['directory', isEn ? `Markets (${filteredMarkets.length})` : `Marchés (${filteredMarkets.length})`],
                    ['routes', isEn ? 'Sourcing Routes (11)' : 'Itinéraires (11)'],
                    ['keywords', isEn ? 'Chinese Keywords' : 'Mots-clés 中文']
                  ] as const
                ).map(([tabKey, label]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setMarketTab(tabKey)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition ${
                      marketTab === tabKey
                        ? 'bg-[#064E3B] text-white shadow-sm'
                        : 'text-[#4B5B53] hover:text-[#0B1F17] dark:text-[#C2D1C9]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(['', 'High', 'Medium', 'Niche'] as const).map((v) => (
                  <button
                    key={v || 'all-vis'}
                    type="button"
                    onClick={() => setVisibility(v)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      visibility === v
                        ? 'bg-[#F59E0B] text-[#0B1F17]'
                        : 'bg-[#F3F5EE] text-[#4B5B53] hover:text-[#0B1F17] dark:bg-[#091812] dark:text-[#C2D1C9]'
                    }`}
                  >
                    {v === '' ? (isEn ? 'All' : 'Tous') : v === 'High' ? 'Top' : v}
                  </button>
                ))}

                <button
                  type="button"
                  disabled={locStatus === 'locating'}
                  onClick={toggleNearestSort}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    sortNearest
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-[#F3F5EE] text-[#064E3B] hover:bg-[#ECFDF5] dark:bg-[#091812] dark:text-[#34D399]'
                  }`}
                >
                  <Icon name="compass" className="h-3 w-3 text-[#F59E0B]" />
                  <span>
                    {locStatus === 'locating'
                      ? 'GPS…'
                      : isEn
                        ? 'Nearest'
                        : 'Plus proches'}
                  </span>
                </button>
              </div>
            </div>

            {marketTab === 'directory' ? (
              <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setSubCat('');
                    setActiveRouteId(null);
                  }}
                  className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                    subCat === '' && !activeRouteId
                      ? 'border-[#064E3B] bg-[#064E3B] text-white'
                      : 'border-[#E2E7DC] bg-white text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
                  }`}
                >
                  {isEn ? 'All 13 sectors' : '13 filières'}
                </button>
                {GUANGDONG_MARKET_CATEGORIES.map((sc) => {
                  const active = subCat === sc.key;
                  return (
                    <button
                      key={sc.key}
                      type="button"
                      onClick={() => {
                        setSubCat(active ? '' : sc.key);
                        setActiveRouteId(null);
                      }}
                      className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-bold transition ${
                        active
                          ? 'border-[#064E3B] bg-[#064E3B] text-white'
                          : 'border-[#E2E7DC] bg-white text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
                      }`}
                    >
                      {isEn ? sc.shortEn : sc.shortFr}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVerifiedOnly((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold transition ${
                  verifiedOnly
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-[#F3F5EE] text-[#4B5B53] dark:bg-[#091812] dark:text-[#C2D1C9]'
                }`}
              >
                <Icon name="check" className="h-3.5 w-3.5" />
                <span>{isEn ? 'Verified KYB' : 'Vérifiés KYB'}</span>
              </button>
              <button
                type="button"
                disabled={locStatus === 'locating'}
                onClick={toggleNearestSort}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold transition ${
                  sortNearest
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-[#F3F5EE] text-[#064E3B] dark:bg-[#091812] dark:text-[#34D399]'
                }`}
              >
                <Icon name="compass" className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>{locStatus === 'locating' ? 'GPS…' : isEn ? 'Nearest' : 'Plus proches'}</span>
              </button>
              {(categoryKey === 'freight' ||
                categoryKey === 'sourcing' ||
                categoryKey === 'interpreters') && (
                <button
                  type="button"
                  onClick={() => {
                    setSortBestMatch((v) => !v);
                    setSortNearest(false);
                    setSortTopRated(false);
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold transition ${
                    sortBestMatch
                      ? 'bg-[#064E3B] text-[#F59E0B]'
                      : 'bg-[#F3F5EE] text-[#4B5B53] dark:bg-[#091812] dark:text-[#C2D1C9]'
                  }`}
                >
                  <span aria-hidden="true">✦</span>
                  <span>{isEn ? 'Best Match' : 'Meilleur Match'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setSortTopRated((v) => !v);
                  setSortNearest(false);
                  setSortBestMatch(false);
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold transition ${
                  sortTopRated
                    ? 'bg-[#FEF3C7] text-[#92400E] ring-1 ring-[#F59E0B]'
                    : 'bg-[#F3F5EE] text-[#4B5B53] dark:bg-[#091812] dark:text-[#C2D1C9]'
                }`}
              >
                <span aria-hidden="true" className="text-[#F59E0B]">★</span>
                <span>{isEn ? 'Top rated' : 'Mieux notés'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMinRatingOnly((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-bold transition ${
                  minRatingOnly
                    ? 'bg-[#064E3B] text-white'
                    : 'bg-[#F3F5EE] text-[#4B5B53] dark:bg-[#091812] dark:text-[#C2D1C9]'
                }`}
              >
                <span>4★+</span>
              </button>
              <span className="font-bold text-[#0B1F17] dark:text-white">
                {filteredListings.length} {isEn ? 'places' : 'adresses'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              {EXTERNAL_MAP_APPS.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => {
                    setPreferredMap(app.id);
                    setStoredPreferredMapApp(app.id);
                    notify(`GPS : ${app.label}`);
                  }}
                  className={`rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    activeMapApp === app.id
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-[#F3F5EE] text-[#4B5B53] dark:bg-[#091812] dark:text-[#C2D1C9]'
                  }`}
                >
                  {app.shortLabel}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Active Route Banner */}
      {isMarkets && activeRouteId ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#F59E0B] bg-[#FFFBEB] px-4 py-2.5 text-xs dark:bg-amber-950/30">
          <span className="font-bold text-[#0B1F17] dark:text-amber-200">
            {isEn ? 'Active route: ' : 'Itinéraire actif : '}
            {(() => {
              const r = GUANGDONG_SOURCING_ROUTES.find((x) => x.id === activeRouteId);
              return r ? (isEn ? r.goalEn : r.goalFr) : '';
            })()}
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="font-extrabold text-[#064E3B] underline dark:text-[#34D399]"
          >
            {isEn ? 'Show all 159 markets' : 'Voir les 159 marchés'}
          </button>
        </div>
      ) : null}

      {/* 3. Main Dynamic Content Area (4-col desktop, 2-col mobile & tablet) */}
      {isMarkets && marketTab === 'directory' ? (
        <div className="space-y-5">
          {filteredMarkets.length === 0 ? (
            <div className="rounded-2xl border border-[#E2E7DC] bg-white p-8 text-center dark:border-[#223D32] dark:bg-[#0D2119]">
              <p className="text-sm font-bold text-[#0B1F17] dark:text-white">
                {isEn ? 'No market matches these filters.' : 'Aucun marché ne correspond à ces filtres.'}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-3 rounded-full bg-[#064E3B] px-5 py-2 text-xs font-extrabold text-white"
              >
                {isEn ? 'Reset filters' : 'Réinitialiser'}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
                {filteredMarkets.slice(0, visibleLimit).map((m, i) => renderMarketCard(m, i))}
              </div>

              {visibleLimit < filteredMarkets.length ? (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + 32)}
                    className="rounded-full border border-[#064E3B] bg-white px-6 py-2.5 text-xs font-extrabold text-[#064E3B] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#064E3B] hover:text-white active:scale-95 dark:border-[#10B981] dark:bg-[#0D2119] dark:text-[#34D399]"
                  >
                    {isEn
                      ? `Show more (${Math.min(visibleLimit, filteredMarkets.length)}/${filteredMarkets.length})`
                      : `Afficher plus (${Math.min(visibleLimit, filteredMarkets.length)}/${filteredMarkets.length})`}
                  </button>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : null}

      {/* Interactive Sourcing Trip Routes Tab */}
      {isMarkets && marketTab === 'routes' ? (
        <MotionReveal>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {GUANGDONG_SOURCING_ROUTES.map((route) => (
              <button
                key={route.id}
                type="button"
                onClick={() => applyRoute(route.id)}
                className="afl-card-interactive flex flex-col justify-between rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-4 text-left dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#12271F]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-[#F3F5EE] px-2.5 py-0.5 text-[10px] font-extrabold text-[#064E3B] dark:bg-[#091812] dark:text-[#34D399]">
                      {route.suggestedDays} {isEn ? (route.suggestedDays > 1 ? 'days' : 'day') : route.suggestedDays > 1 ? 'jours' : 'jour'}
                    </span>
                    <span className="text-[11px] font-bold text-[#B45309] dark:text-[#F59E0B]">
                      {route.marketNumbers.length} {isEn ? 'stops' : 'arrêts'} →
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-extrabold text-[#0B1F17] dark:text-white">
                    {isEn ? route.goalEn : route.goalFr}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4B5B53] dark:text-[#C2D1C9]">
                    {isEn ? route.routeEn : route.routeFr}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </MotionReveal>
      ) : null}

      {/* Interactive Chinese Keywords Cheat-Sheet Tab */}
      {isMarkets && marketTab === 'keywords' ? (
        <MotionReveal className="space-y-4">
          <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
            {GUANGDONG_CHINESE_KEYWORDS.map((kw) => (
              <button
                key={kw.keyword}
                type="button"
                onClick={() => void copyTerm(kw.keyword)}
                className="afl-card-interactive rounded-2xl border border-[#E2E7DC] bg-white p-3.5 text-left dark:border-[#223D32] dark:bg-[#12271F]"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span lang="zh-CN" className="text-xl font-black text-[#064E3B] dark:text-[#34D399]">
                    {kw.keyword}
                  </span>
                  <span className="text-[11px] font-bold text-[#B45309] dark:text-[#F59E0B]">
                    {kw.pinyin}
                  </span>
                </div>
                <p className="mt-1.5 text-xs font-semibold text-[#0B1F17] dark:text-white">
                  {isEn ? kw.meaningEn : kw.meaningFr}
                </p>
                <p lang="zh-CN" className="mt-1 truncate text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                  {kw.example}
                </p>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {GUANGDONG_SEARCH_COMBOS.map((combo) => (
              <button
                key={combo.term}
                type="button"
                onClick={() => void copyTerm(combo.term)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E2E7DC] bg-white px-3 py-2 text-xs transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F]"
              >
                <span lang="zh-CN" className="font-extrabold text-[#064E3B] dark:text-[#34D399]">
                  {combo.term}
                </span>
                <span className="text-[#5F6E66] dark:text-[#8FA49A]">
                  · {isEn ? combo.meaningEn : combo.meaningFr}
                </span>
              </button>
            ))}
          </div>
        </MotionReveal>
      ) : null}

      {/* Non-Markets Verticals Dynamic Grid (4-col desktop, 2-col mobile & tablet) */}
      {!isMarkets ? (
        <div className="space-y-3">
          {categoryKey === 'hotels' ? (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { k: 'all', fr: 'Tous', en: 'All' },
                  { k: 'hotel', fr: 'Hôtels', en: 'Hotels' },
                  { k: 'serviced_apartment', fr: 'Appartements', en: 'Apartments' },
                  { k: 'foreign_ok', fr: '✓ Passeport étranger OK', en: '✓ Foreign Passport OK' },
                  { k: 'under_300', fr: '≤ ¥300/nuit', en: '≤ ¥300/night' },
                  { k: 'mid_300_500', fr: '¥300–¥500', en: '¥300–¥500' },
                  { k: 'monthly', fr: 'Tarif mensuel', en: 'Monthly rate' }
                ] as const
              ).map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setHotelFilter(f.k)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                    hotelFilter === f.k
                      ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'border border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9]'
                  }`}
                >
                  {isEn ? f.en : f.fr}
                </button>
              ))}
            </div>
          ) : null}

          {categoryKey === 'restaurants' ? (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { k: 'all', fr: 'Tous', en: 'All' },
                  { k: 'halal', fr: '✓ Halal', en: '✓ Halal' },
                  { k: 'west_african', fr: 'Ouest-Africain', en: 'West African' },
                  { k: 'grill', fr: 'Grillades', en: 'Grill' },
                  { k: 'private_room', fr: 'Salon privé B2B', en: 'Private B2B Room' },
                  { k: 'delivery', fr: 'Livraison', en: 'Delivery' }
                ] as const
              ).map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setFoodFilter(f.k)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                    foodFilter === f.k
                      ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'border border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9]'
                  }`}
                >
                  {isEn ? f.en : f.fr}
                </button>
              ))}
            </div>
          ) : null}

          {categoryKey === 'freight' ? (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { k: 'all', fr: 'Tous', en: 'All' },
                  { k: 'air_cargo', fr: 'Avion', en: 'Air' },
                  { k: 'express', fr: 'Express', en: 'Express' },
                  { k: 'sea_lcl', fr: 'Bateau LCL', en: 'Sea LCL' },
                  { k: 'sea_fcl', fr: 'Conteneur FCL', en: 'Sea FCL' },
                  { k: 'ddp', fr: '✓ DDP', en: '✓ DDP' },
                  { k: 'CG', fr: 'CG · Congo', en: 'CG · Congo' },
                  { k: 'CD', fr: 'CD · RD Congo', en: 'CD · DR Congo' },
                  { k: 'TG', fr: 'TG · Togo', en: 'TG · Togo' },
                  { k: 'SN', fr: 'SN · Sénégal', en: 'SN · Senegal' },
                  { k: 'CI', fr: "CI · Côte d'Ivoire", en: "CI · Côte d'Ivoire" },
                  { k: 'CM', fr: 'CM · Cameroun', en: 'CM · Cameroon' },
                  { k: 'NG', fr: 'NG · Nigeria', en: 'NG · Nigeria' },
                  { k: 'KE', fr: 'KE · Kenya', en: 'KE · Kenya' }
                ] as const
              ).map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setFreightFilter(f.k)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                    freightFilter === f.k
                      ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'border border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9]'
                  }`}
                >
                  {isEn ? f.en : f.fr}
                </button>
              ))}
            </div>
          ) : null}

          {categoryKey === 'sourcing' ? (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { k: 'all', fr: 'Tous', en: 'All' },
                  { k: 'qc', fr: '✓ Audit QC Usine', en: '✓ On-site QC Audit' },
                  { k: 'furniture', fr: 'Mobilier & BTP', en: 'Furniture & BTP' },
                  { k: 'apparel', fr: 'Mode & Textile', en: 'Apparel & Textile' },
                  { k: 'electronics', fr: 'Électronique & Solaire', en: 'Electronics & Solar' }
                ] as const
              ).map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setSourcingFilter(f.k)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                    sourcingFilter === f.k
                      ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'border border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9]'
                  }`}
                >
                  {isEn ? f.en : f.fr}
                </button>
              ))}
            </div>
          ) : null}

          {categoryKey === 'interpreters' ? (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
              {(
                [
                  { k: 'all', fr: 'Tous', en: 'All' },
                  { k: 'FR', fr: 'FR ↔ 中文', en: 'FR ↔ 中文' },
                  { k: 'EN', fr: 'EN ↔ 中文', en: 'EN ↔ 中文' },
                  { k: 'PT', fr: 'PT ↔ 中文', en: 'PT ↔ 中文' },
                  { k: 'AR', fr: 'AR ↔ 中文', en: 'AR ↔ 中文' },
                  { k: 'canton_fair', fr: '✓ Canton Fair', en: '✓ Canton Fair' }
                ] as const
              ).map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setInterpreterFilter(f.k)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold transition ${
                    interpreterFilter === f.k
                      ? 'bg-[#064E3B] text-white dark:bg-[#10B981] dark:text-[#04140E]'
                      : 'border border-[#E2E7DC] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#C2D1C9]'
                  }`}
                >
                  {isEn ? f.en : f.fr}
                </button>
              ))}
            </div>
          ) : null}

          {filteredListings.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E7DC] bg-white p-8 text-center dark:border-[#223D32] dark:bg-[#0D2119]">
            <p className="text-sm font-bold text-[#0B1F17] dark:text-white">
              {isEn ? 'No partner matches this filter yet.' : 'Aucun partenaire sur ce filtre pour le moment.'}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-full border border-[#064E3B] px-4 py-2 text-xs font-bold text-[#064E3B] dark:border-[#10B981] dark:text-[#34D399]"
              >
                {isEn ? 'Reset filters' : 'Réinitialiser'}
              </button>
              <Link
                href={`/${locale}/request`}
                className="rounded-full bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white"
              >
                {isEn ? 'Request curated match →' : 'Demander une mise en relation →'}
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
            {filteredListings.map((listing, idx) => {
              const links = buildExternalMapLinks({
                name: listing.officialName,
                addressZh: listing.addressZh,
                wgs84: listing.coordinatesWgs84,
                gcj02: listing.coordinatesGcj02
              });
              return (
                <div
                  key={listing.id}
                  style={{ animationDelay: `${Math.min(idx % 8, 7) * 35}ms` }}
                  className="afl-animate-in"
                >
                  <ListingSummaryCard
                    listing={listing}
                    locale={locale}
                    href={`/${locale}/places/${listing.slug}`}
                    mapHref={getPreferredMapUrl(links, activeMapApp)}
                    mapAppLabel={activeMapMeta.shortLabel}
                    onAddressClick={(item, event) => {
                      if (!preferredMap) {
                        event.preventDefault();
                        setPickerTarget({
                          title: item.title,
                          addressZh: item.addressZh,
                          addressTranslated: item.addressTranslated,
                          wgs84: item.coordinatesWgs84,
                          gcj02: item.coordinatesGcj02
                        });
                      }
                    }}
                  />
                </div>
              );
            })}
          </div>
        )}
        </div>
      ) : null}

      {pickerTarget && pickerLinks ? (
        <MapAppPickerModal
          open
          locale={locale}
          title={pickerTarget.title}
          addressZh={pickerTarget.addressZh}
          addressTranslated={pickerTarget.addressTranslated}
          links={pickerLinks}
          currentPreferred={preferredMap}
          onSelect={(app, remember) => {
            if (remember) {
              setPreferredMap(app);
              setStoredPreferredMapApp(app);
            }
            setPickerTarget(null);
          }}
          onClose={() => setPickerTarget(null)}
        />
      ) : null}
    </div>
  );
}
