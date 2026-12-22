'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GUANGDONG_CITIES } from '@afrolink/config/guangdong';
import {
  buildExternalMapLinks,
  EXTERNAL_MAP_APPS,
  getPreferredMapUrl,
  type PreferredMapApp
} from '@afrolink/domain';
import { getDictionary, type SupportedLocale } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';
import {
  categoryToIcon,
  EmptySearchState,
  Icon,
  ListingSummaryCard,
  type ClusterMapNode
} from '@afrolink/ui-web';
import { MapAppPickerModal } from '@/components/map-app-picker-modal';
import { useUserLocation } from '@/components/user-location-provider';
import { getStoredPreferredMapApp, setStoredPreferredMapApp } from '@/lib/map-preference';

type ListingItem = ListingPublicSummary & { isOpenNow?: boolean };
type SortKey = 'relevance' | 'recently_checked' | 'proximity' | 'popular_useful' | 'highest_rated';

interface AutocompleteSuggestion {
  label: string;
  slug?: string;
  type?: string;
}

const CATEGORY_KEYS = [
  'markets',
  'freight',
  'sourcing',
  'interpreters',
  'hotels',
  'offices',
  'restaurants',
  'business_services'
] as const;

const LANGUAGE_OPTIONS = [
  { code: 'fr', label: 'FR' },
  { code: 'en', label: 'EN' },
  { code: 'zh-CN', label: '中文' },
  { code: 'pt', label: 'PT' }
] as const;

const SHORT_CAT_LABELS: Record<'fr' | 'en', Record<(typeof CATEGORY_KEYS)[number], string>> = {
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
  }
};

function makeIdempotencyKey(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function ExploreInteractiveHub({
  locale,
  initialItems,
  initialReformulations,
  initialTotal,
  initialNextCursor = null,
  initialQuery = '',
  initialCity = '',
  initialCategory = '',
  initialSortBy = 'relevance',
  initialVerifiedOnly = false,
  initialMinRating = null,
  isAuthenticated = false
}: {
  locale: SupportedLocale;
  initialItems: ListingItem[];
  initialClusters?: ClusterMapNode[];
  initialReformulations: ReadonlyArray<{ label: string; query: string }>;
  initialTotal: number;
  initialNextCursor?: string | null;
  initialQuery?: string;
  initialCity?: string;
  initialCategory?: string;
  initialSortBy?: SortKey;
  initialVerifiedOnly?: boolean;
  initialMinRating?: number | null;
  supabaseProjectRef?: string | null;
  isAuthenticated?: boolean;
}) {
  const dict = getDictionary(locale);
  const isEn = locale === 'en';
  const { location: userLocation, status: locStatus, locateMe, distanceTo } = useUserLocation();

  const [query, setQuery] = useState(initialQuery);
  const [city, setCity] = useState(initialCity);
  const [category, setCategory] = useState(initialCategory);
  const [language, setLanguage] = useState<string>('');
  const [verifiedOnly, setVerifiedOnly] = useState(initialVerifiedOnly);
  const [openNow, setOpenNow] = useState(false);
  const [sponsoredEntries, setSponsoredEntries] = useState<
    Array<{
      listing: ListingItem;
      ad: { campaignId: string; clearingCpcUsd: number; eCpmUsd: number; trackingToken?: string };
    }>
  >([]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      slot: 'search_top_card',
      locale,
      limit: '2'
    });
    if (city) params.set('city', city);
    if (category) params.set('category', category);
    if (query.trim()) params.set('q', query.trim());
    void fetch(`/api/v1/campaigns/sponsored?${params.toString()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { items?: typeof sponsoredEntries } | null) => {
        if (active && Array.isArray(d?.items)) {
          setSponsoredEntries(d.items);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [city, category, query, locale]);

  const trackSponsoredClick = useCallback((campaignId: string, trackingToken?: string) => {
    if (!trackingToken) return;
    void fetch(`/api/v1/campaigns/${encodeURIComponent(campaignId)}/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'click', trackingToken }),
      keepalive: true
    }).catch(() => {});
  }, []);
  const [minRating, setMinRating] = useState<number | null>(initialMinRating);
  const [sortBy, setSortBy] = useState<SortKey>(initialSortBy);
  const [nearPoint, setNearPoint] = useState<{ label: string; lat: number; lng: number } | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const fetchAbortRef = useRef<AbortController | null>(null);

  // Preferred external Maps app (persisted in localStorage)
  const [preferredMapApp, setPreferredMapApp] = useState<PreferredMapApp | null>(null);
  const [pickerListing, setPickerListing] = useState<ListingPublicSummary | null>(null);

  const [items, setItems] = useState<ListingItem[]>(initialItems);
  const [nextCursor, setNextCursor] = useState<string | null>(initialNextCursor);
  const [loadingMore, setLoadingMore] = useState(false);
  const [reformulations, setReformulations] = useState(initialReformulations);
  const [totalCount, setTotalCount] = useState(initialTotal);
  const [loading, setLoading] = useState(false);

  const [suggestions, setSuggestions] = useState<AutocompleteSuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const didMount = useRef(false);

  useEffect(() => {
    setPreferredMapApp(getStoredPreferredMapApp());
  }, []);

  const activeMapApp: PreferredMapApp = preferredMapApp ?? 'amap';
  const activeMapMeta = useMemo(
    () => EXTERNAL_MAP_APPS.find((m) => m.id === activeMapApp) ?? EXTERNAL_MAP_APPS[0]!,
    [activeMapApp]
  );

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2400);
  }, []);

  const fetchListings = useCallback(
    async (overrides?: {
      q?: string;
      city?: string;
      category?: string;
      language?: string;
      verifiedOnly?: boolean;
      openNow?: boolean;
      minRating?: number | null;
      sortBy?: SortKey;
      nearPoint?: typeof nearPoint;
    }) => {
      const qVal = overrides?.q ?? query;
      const cityVal = overrides?.city ?? city;
      const catVal = overrides?.category ?? category;
      const langVal = overrides?.language ?? language;
      const verVal = overrides?.verifiedOnly ?? verifiedOnly;
      const openVal = overrides?.openNow ?? openNow;
      const ratingVal = overrides && 'minRating' in overrides ? overrides.minRating : minRating;
      const sortVal = overrides?.sortBy ?? sortBy;
      const nearVal = overrides && 'nearPoint' in overrides ? overrides.nearPoint : nearPoint;

      const params = new URLSearchParams();
      params.set('locale', locale);
      params.set('limit', '50');
      if (qVal.trim()) params.set('q', qVal.trim());
      if (cityVal) params.set('city', cityVal);
      if (catVal) params.set('category', catVal);
      if (langVal) params.set('languages', langVal);
      if (verVal) params.set('trustLevels', 'identity_checked,location_checked,performance_observed');
      if (openVal) params.set('openNow', 'true');
      if (ratingVal !== null && ratingVal !== undefined) params.set('minRating', String(ratingVal));
      if (nearVal) {
        params.set('lat', String(nearVal.lat));
        params.set('lng', String(nearVal.lng));
        params.set('radiusMeters', '15000');
        params.set('sortBy', 'proximity');
      } else {
        params.set('sortBy', sortVal);
      }

      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;

      setLoading(true);
      try {
        const res = await fetch(`/api/v1/catalog/listings?${params.toString()}`, {
          cache: 'no-store',
          signal: controller.signal
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          items: ListingItem[];
          nextCursor?: string | null;
          reformulations?: Array<{ label: string; query: string }>;
          totalCount?: number;
        };
        setItems(data.items ?? []);
        setNextCursor(data.nextCursor ?? null);
        setReformulations(data.reformulations ?? []);
        setTotalCount(data.totalCount ?? data.items?.length ?? 0);
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      } finally {
        if (fetchAbortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [query, city, category, language, verifiedOnly, openNow, minRating, sortBy, nearPoint, locale]
  );

  const handleLoadMore = async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams();
      params.set('locale', locale);
      params.set('limit', '50');
      params.set('limit', '50');
      params.set('cursor', nextCursor);
      if (query.trim()) params.set('q', query.trim());
      if (city) params.set('city', city);
      if (category) params.set('category', category);
      if (language) params.set('languages', language);
      if (verifiedOnly) params.set('trustLevels', 'identity_checked,location_checked,performance_observed');
      if (openNow) params.set('openNow', 'true');
      if (minRating !== null) params.set('minRating', String(minRating));
      if (nearPoint) {
        params.set('lat', String(nearPoint.lat));
        params.set('lng', String(nearPoint.lng));
        params.set('radiusMeters', '15000');
        params.set('sortBy', 'proximity');
      } else {
        params.set('sortBy', sortBy);
      }
      const res = await fetch(`/api/v1/catalog/listings?${params.toString()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { items?: ListingItem[]; nextCursor?: string | null };
      setItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...(data.items ?? []).filter((x) => !seen.has(x.id))];
      });
      setNextCursor(data.nextCursor ?? null);
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    if (!didMount.current) {
      didMount.current = true;
      return;
    }
    const timer = setTimeout(() => {
      void fetchListings();
    }, 140);
    return () => clearTimeout(timer);
  }, [city, category, language, verifiedOnly, openNow, minRating, sortBy, nearPoint, fetchListings]);

  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/v1/catalog/autocomplete?q=${encodeURIComponent(query.trim())}&locale=${locale}&limit=5`
        );
        if (!res.ok) return;
        const data = (await res.json()) as { suggestions?: AutocompleteSuggestion[] };
        setSuggestions(data.suggestions ?? []);
      } catch {
        setSuggestions([]);
      }
    }, 160);
    return () => clearTimeout(timer);
  }, [query, locale]);

  useEffect(() => {
    if (!isAuthenticated) return;
    fetch(`/api/v1/favorites?locale=${locale}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: Array<{ listingId: string }> } | null) => {
        if (data?.items) {
          setSavedIds(new Set(data.items.map((i) => i.listingId)));
        }
      })
      .catch(() => {});
  }, [locale, isAuthenticated]);

  const handleToggleSave = async (listingId: string) => {
    const already = savedIds.has(listingId);
    try {
      const res = already
        ? await fetch(`/api/v1/favorites?listingId=${encodeURIComponent(listingId)}`, {
            method: 'DELETE',
            headers: { 'Idempotency-Key': makeIdempotencyKey('fav-del') }
          })
        : await fetch('/api/v1/favorites', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': makeIdempotencyKey('fav-add')
            },
            body: JSON.stringify({ listingId, collectionName: 'default' })
          });

      if (res.status === 401) {
        showToast(isEn ? 'Sign in to save' : 'Connexion requise');
        return;
      }
      if (res.ok) {
        setSavedIds((prev) => {
          const next = new Set(prev);
          if (already) next.delete(listingId);
          else next.add(listingId);
          return next;
        });
        showToast(already ? (isEn ? 'Removed' : 'Retiré') : isEn ? 'Saved' : 'Enregistré');
      }
    } catch {
      showToast(isEn ? 'Network error' : 'Erreur réseau');
    }
  };

  const handleNearMe = () => {
    if (nearPoint) {
      setNearPoint(null);
      setSortBy('relevance');
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setNearPoint({
            label: isEn ? 'Near me' : 'Proximité',
            lat: pos.coords.latitude,
            lng: pos.coords.longitude
          });
          setSortBy('proximity');
        },
        () => {
          setNearPoint({ label: 'Yuexiu', lat: 23.1445, lng: 113.2775 });
          setSortBy('proximity');
        },
        { enableHighAccuracy: false, timeout: 4000 }
      );
    } else {
      setNearPoint({ label: 'Yuexiu', lat: 23.1445, lng: 113.2775 });
      setSortBy('proximity');
    }
  };

  const resetAllFilters = () => {
    setQuery('');
    setCity('');
    setCategory('');
    setLanguage('');
    setVerifiedOnly(false);
    setOpenNow(false);
    setMinRating(null);
    setNearPoint(null);
    setSortBy('relevance');
    void fetchListings({
      q: '',
      city: '',
      category: '',
      language: '',
      verifiedOnly: false,
      openNow: false,
      minRating: null,
      nearPoint: null,
      sortBy: 'relevance'
    });
  };

  const activeAdvancedCount =
    (verifiedOnly ? 1 : 0) +
    (openNow ? 1 : 0) +
    (minRating !== null ? 1 : 0) +
    (nearPoint ? 1 : 0) +
    (language ? 1 : 0) +
    (sortBy !== 'relevance' && !nearPoint ? 1 : 0);

  const hasAnyActiveFilter = Boolean(query.trim() || city || category || activeAdvancedCount > 0);

  const handleAddressClick = (
    listing: ListingPublicSummary,
    event: React.MouseEvent<HTMLAnchorElement>
  ) => {
    if (!preferredMapApp) {
      event.preventDefault();
      setPickerListing(listing);
    }
  };

  const pickerLinks = useMemo(() => {
    if (!pickerListing) return null;
    return buildExternalMapLinks({
      name: pickerListing.officialName,
      addressZh: pickerListing.addressZh,
      wgs84: pickerListing.coordinatesWgs84,
      gcj02: pickerListing.coordinatesGcj02
    });
  }, [pickerListing]);

  return (
    <div className="space-y-4">
      {toast ? (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#0B1F17] px-4 py-2 text-xs font-semibold text-white shadow-lg md:bottom-6"
        >
          {toast}
        </div>
      ) : null}

      {/* Unified Mobile-First & Desktop Filter Hub */}
      <section
        aria-label={isEn ? 'Search and filters' : 'Recherche et filtres'}
        className="space-y-3 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-3 shadow-sm dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#0D2119] sm:p-4"
      >
        {/* Row 1: Search Input + Desktop inline City & Filter triggers */}
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
          <form
            method="get"
            action={`/${locale}/app`}
            onSubmit={(e) => {
              e.preventDefault();
              setShowSuggestions(false);
              void fetchListings({ q: query });
            }}
            className="relative flex flex-1 items-center gap-2"
          >
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                <Icon name="search" className="h-4 w-4" />
              </span>
              <input
                type="search"
                name="q"
                value={query}
                onFocus={() => setShowSuggestions(true)}
                onBlur={() => setTimeout(() => setShowSuggestions(false), 180)}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isEn
                    ? 'Market, freight, hotel, Canaan, Baiyun, Lecong…'
                    : 'Marché, fret, hôtel, Canaan, Baiyun, Lecong…'
                }
                aria-label={dict.nav.search}
                className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 py-2.5 pl-10 pr-3 text-sm text-[#0B1F17] placeholder:text-slate-400 focus:border-[#064E3B] focus:bg-white focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1] dark:focus:border-emerald-400"
              />

              {showSuggestions && suggestions.length > 0 ? (
                <ul className="absolute inset-x-0 top-full z-30 mt-1.5 overflow-hidden rounded-xl border border-[#E2E7DC] bg-white shadow-lg dark:border-[#223D32] dark:bg-[#0D2119]">
                  {suggestions.map((sug, idx) => (
                    <li key={`${sug.label}-${idx}`}>
                      <button
                        type="button"
                        onMouseDown={() => {
                          setQuery(sug.label);
                          setShowSuggestions(false);
                          void fetchListings({ q: sug.label });
                        }}
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs text-[#0B1F17] hover:bg-[#F3F5EE] dark:text-[#F3F6F1] dark:hover:bg-[#132C22] sm:text-sm"
                      >
                        <span className="font-medium">{sug.label}</span>
                        <span className="text-[10px] font-semibold uppercase text-[#064E3B] dark:text-emerald-300">
                          {sug.type ?? (isEn ? 'place' : 'lieu')}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>

            <button
              type="submit"
              className="shrink-0 rounded-xl bg-[#064E3B] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#047857] sm:text-sm"
            >
              {dict.nav.search}
            </button>
          </form>

          {/* Guangdong 6-City Switcher + Filters Toggle */}
          <div className="flex items-center justify-between gap-2 md:justify-end">
            <div
              role="group"
              aria-label={isEn ? 'Guangdong cities' : 'Villes du Guangdong'}
              className="no-scrollbar inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-xl bg-[#F3F5EE] p-1 ring-1 ring-[#E2E7DC] dark:bg-[#091812] dark:ring-[#223D32]"
            >
              <button
                type="button"
                onClick={() => setCity('')}
                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                  city === ''
                    ? 'bg-[#064E3B] text-white shadow-sm'
                    : 'text-[#4B5B53] hover:text-[#0B1F17] dark:text-[#C2D1C9] dark:hover:text-white'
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
                    onClick={() => setCity(c.code)}
                    className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'bg-[#064E3B] text-white shadow-sm'
                        : 'text-[#4B5B53] hover:text-[#0B1F17] dark:text-[#C2D1C9] dark:hover:text-white'
                    }`}
                  >
                    {c.name}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setFiltersOpen((v) => !v)}
              aria-expanded={filtersOpen}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${
                filtersOpen || activeAdvancedCount > 0
                  ? 'border-[#064E3B] bg-[#ECFDF5] text-[#064E3B] dark:border-emerald-400 dark:bg-emerald-950/60 dark:text-emerald-200'
                  : 'border-[#E2E7DC] bg-white text-[#0B1F17] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-slate-200'
              }`}
            >
              <Icon name="sliders" className="h-3.5 w-3.5" />
              <span>{isEn ? 'Filters' : 'Filtres'}</span>
              {activeAdvancedCount > 0 ? (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#064E3B] px-1 text-[10px] font-extrabold text-white">
                  {activeAdvancedCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>

        {/* Row 2: Dianping "King Kong" (金刚区) Squircle Category Grid (4×2 on Mobile, 8×1 on Desktop) */}
        <div
          role="group"
          aria-label={isEn ? 'Categories' : 'Catégories'}
          className="rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/55 p-3 dark:border-[#223D32] dark:bg-[#091812] sm:p-3.5"
        >
          <div className="grid grid-cols-4 gap-x-2 gap-y-3 md:grid-cols-8">
            {CATEGORY_KEYS.map((key, idx) => {
              const active = category === key;
              const badge = key === 'markets' ? '160' : key === 'freight' ? 'KYB' : null;
              const baseTone =
                idx === 0
                  ? 'bg-[#064E3B] text-[#F59E0B] shadow-sm'
                  : idx === 1
                    ? 'bg-[#F59E0B] text-[#0B1F17] shadow-sm'
                    : idx === 2
                      ? 'bg-[#0B1F17] text-[#F59E0B] shadow-sm'
                      : idx === 3
                        ? 'bg-[#064E3B] text-white shadow-sm'
                        : idx === 4
                          ? 'bg-[#F59E0B] text-[#0B1F17] shadow-sm'
                          : idx === 5
                            ? 'bg-[#0B1F17] text-white shadow-sm'
                            : idx === 6
                              ? 'bg-[#064E3B] text-[#F59E0B] shadow-sm'
                              : 'bg-[#F59E0B] text-[#064E3B] shadow-sm';

              return (
                <button
                  key={key}
                  type="button"
                  data-no-liquid="true"
                  onClick={() => setCategory(active ? '' : key)}
                  aria-pressed={active}
                  className="group flex flex-col items-center gap-1.5 overflow-visible pt-1.5 text-center transition active:scale-95"
                >
                  <div
                    className={`relative flex h-11 w-11 items-center justify-center rounded-[15px] transition group-hover:-translate-y-0.5 sm:h-12 sm:w-12 sm:rounded-[16px] ${baseTone} ${
                      active
                        ? 'ring-2 ring-[#F59E0B] ring-offset-2 ring-offset-[#F3F5EE] dark:ring-offset-[#091812] scale-[1.04]'
                        : category
                          ? 'opacity-65 group-hover:opacity-100'
                          : ''
                    }`}
                  >
                    <Icon name={categoryToIcon(key)} className="h-5 w-5" />
                    {badge ? (
                      <span className="absolute -right-1.5 -top-1.5 rounded-full bg-[#F59E0B] px-1.5 py-[1px] text-[9px] font-black leading-tight text-[#0B1F17] ring-2 ring-white dark:ring-[#091812]">
                        {badge}
                      </span>
                    ) : null}
                  </div>
                  <span
                    className={`line-clamp-2 w-full text-[10.5px] leading-tight sm:text-[11px] ${
                      active
                        ? 'font-black text-[#064E3B] dark:text-[#F59E0B]'
                        : 'font-bold text-[#0B1F17] dark:text-[#F3F6F1]'
                    }`}
                  >
                    {key === 'hotels'
                      ? isEn
                        ? 'Hotels & Apts'
                        : 'Hôtels & App.'
                      : (isEn ? SHORT_CAT_LABELS.en : SHORT_CAT_LABELS.fr)[key]}
                  </span>
                </button>
              );
            })}
          </div>
          {category ? (
            <div className="mt-2.5 flex items-center justify-between border-t border-[#E2E7DC]/80 pt-2 text-[11px] dark:border-[#223D32]">
              <span className="font-bold text-[#064E3B] dark:text-[#34D399]">
                {isEn ? 'Active category:' : 'Catégorie active :'}{' '}
                {(isEn ? SHORT_CAT_LABELS.en : SHORT_CAT_LABELS.fr)[category as (typeof CATEGORY_KEYS)[number]]}
              </span>
              <button
                type="button"
                onClick={() => setCategory('')}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 font-extrabold text-[#0B1F17] ring-1 ring-[#E2E7DC] hover:text-[#064E3B] dark:bg-[#0D2119] dark:text-white dark:ring-[#223D32]"
              >
                <span>{isEn ? 'All categories' : 'Toutes'}</span>
                <Icon name="x" className="h-3 w-3" />
              </button>
            </div>
          ) : null}
        </div>

        {/* Expandable Filter Panel (Quick toggles, Languages, Sort, Preferred Maps App) */}
        {filtersOpen ? (
          <div className="grid gap-4 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#091812] md:grid-cols-2 lg:grid-cols-4">
            {/* Column 1: Quick Toggles (incl. Province & Cities) */}
            <div className="space-y-2.5 md:col-span-2 lg:col-span-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isEn ? 'Quick filters' : 'Filtres rapides'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setVerifiedOnly((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    verifiedOnly
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-white text-slate-700 ring-1 ring-[#E2E7DC] dark:bg-[#0D2119] dark:text-slate-200 dark:ring-[#223D32]'
                  }`}
                >
                  <Icon name="check" className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Verified KYB' : 'Vérifiés KYB'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOpenNow((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    openNow
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-white text-slate-700 ring-1 ring-[#E2E7DC] dark:bg-[#0D2119] dark:text-slate-200 dark:ring-[#223D32]'
                  }`}
                >
                  <Icon name="clock" className="h-3.5 w-3.5" />
                  <span>{dict.common.openNow}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMinRating((v) => (v === 4 ? null : 4))}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    minRating === 4
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-white text-slate-700 ring-1 ring-[#E2E7DC] dark:bg-[#0D2119] dark:text-slate-200 dark:ring-[#223D32]'
                  }`}
                >
                  <span aria-hidden="true" className="text-[#F59E0B]">★</span>
                  <span>4★+</span>
                </button>
                <button
                  type="button"
                  onClick={handleNearMe}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    nearPoint
                      ? 'bg-[#F59E0B] text-[#0B1F17]'
                      : 'bg-white text-slate-700 ring-1 ring-[#E2E7DC] dark:bg-[#0D2119] dark:text-slate-200 dark:ring-[#223D32]'
                  }`}
                >
                  <Icon name="pin" className="h-3.5 w-3.5" />
                  <span>{nearPoint ? nearPoint.label : isEn ? 'Near me' : 'Proche'}</span>
                </button>
              </div>

              <div className="space-y-1.5 pt-1">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isEn ? 'Province & Cities' : 'Province & Villes'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCity('')}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                      city === ''
                        ? 'bg-[#064E3B] text-white'
                        : 'bg-white text-slate-700 ring-1 ring-[#E2E7DC] dark:bg-[#0D2119] dark:text-slate-200 dark:ring-[#223D32]'
                    }`}
                  >
                    {isEn ? 'Guangdong Province (All 6)' : 'Province du Guangdong (6)'}
                  </button>
                  {GUANGDONG_CITIES.map((c) => {
                    const active = city === c.code;
                    return (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => setCity(active ? '' : c.code)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-[#064E3B] text-white'
                            : 'bg-white text-slate-700 ring-1 ring-[#E2E7DC] dark:bg-[#0D2119] dark:text-slate-200 dark:ring-[#223D32]'
                        }`}
                      >
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Column 2: Spoken Languages */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isEn ? 'Spoken language' : 'Langue parlée'}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setLanguage('')}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    language === ''
                      ? 'bg-[#064E3B] text-white'
                      : 'bg-white text-slate-700 ring-1 ring-[#E2E7DC] dark:bg-[#0D2119] dark:text-slate-200 dark:ring-[#223D32]'
                  }`}
                >
                  {isEn ? 'Any' : 'Toutes'}
                </button>
                {LANGUAGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => setLanguage(language === opt.code ? '' : opt.code)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      language === opt.code
                        ? 'bg-[#064E3B] text-white'
                        : 'bg-white text-slate-700 ring-1 ring-[#E2E7DC] dark:bg-[#0D2119] dark:text-slate-200 dark:ring-[#223D32]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Column 3: Sort */}
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isEn ? 'Sort results' : 'Trier par'}
              </p>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label={isEn ? 'Sort results' : 'Trier par'}
                className="w-full rounded-lg border border-[#E2E7DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#F3F6F1]"
              >
                <option value="relevance">{isEn ? 'Relevance' : 'Pertinence'}</option>
                <option value="highest_rated">
                  {isEn ? 'Highest rated ★' : 'Mieux notés ★'}
                </option>
                <option value="recently_checked">
                  {isEn ? 'Recently verified' : 'Vérifiés récemment'}
                </option>
                <option value="popular_useful">{isEn ? 'Most useful' : 'Les plus utiles'}</option>
                {nearPoint ? (
                  <option value="proximity">{isEn ? 'Distance (nearest)' : 'Distance (proche)'}</option>
                ) : null}
              </select>
            </div>
          </div>
        ) : null}

        {/* Dianping-Style Quick Sort & Rating Filter Strip */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => {
              const next = sortBy === 'highest_rated' ? 'relevance' : 'highest_rated';
              setNearPoint(null);
              setSortBy(next);
            }}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-bold transition ${
              sortBy === 'highest_rated'
                ? 'border-[#F59E0B] bg-[#FEF3C7] text-[#92400E] dark:bg-amber-950/60 dark:text-[#F59E0B]'
                : 'border-[#E2E7DC] bg-white text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
            }`}
          >
            <span aria-hidden="true" className="text-[#F59E0B]">★</span>
            <span>{isEn ? 'Top rated' : 'Mieux notés'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMinRating((v) => (v === 4 ? null : 4))}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-bold transition ${
              minRating === 4
                ? 'border-[#064E3B] bg-[#064E3B] text-white'
                : 'border-[#E2E7DC] bg-white text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
            }`}
          >
            <span>4★+</span>
          </button>
          <button
            type="button"
            onClick={() => setVerifiedOnly((v) => !v)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-bold transition ${
              verifiedOnly
                ? 'border-[#064E3B] bg-[#064E3B] text-white'
                : 'border-[#E2E7DC] bg-white text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
            }`}
          >
            <Icon name="check" className="h-3 w-3" />
            <span>{isEn ? 'Verified KYB' : 'Vérifiés KYB'}</span>
          </button>
          <button
            type="button"
            onClick={() => setOpenNow((v) => !v)}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-bold transition ${
              openNow
                ? 'border-[#064E3B] bg-[#064E3B] text-white'
                : 'border-[#E2E7DC] bg-white text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
            }`}
          >
            <Icon name="clock" className="h-3 w-3" />
            <span>{dict.common.openNow}</span>
          </button>

          <span aria-hidden="true" className="mx-0.5 h-4 w-px shrink-0 bg-[#E2E7DC] dark:bg-[#223D32]" />

          {/* Province + 6 Guangdong Cities directly in Quick Filter Strip */}
          <button
            type="button"
            onClick={() => setCity('')}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1 font-bold transition ${
              city === ''
                ? 'border-[#064E3B] bg-[#064E3B] text-white'
                : 'border-[#E2E7DC] bg-white text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
            }`}
          >
            <Icon name="pin" className={`h-3 w-3 ${city === '' ? 'text-[#F59E0B]' : 'text-[#064E3B] dark:text-[#34D399]'}`} />
            <span>{isEn ? 'Guangdong Province' : 'Province Guangdong'}</span>
          </button>
          {GUANGDONG_CITIES.map((c) => {
            const active = city === c.code;
            return (
              <button
                key={`qf-${c.code}`}
                type="button"
                onClick={() => setCity(active ? '' : c.code)}
                className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 font-bold transition ${
                  active
                    ? 'border-[#064E3B] bg-[#064E3B] text-white'
                    : 'border-[#E2E7DC] bg-white text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>

        {/* Row 3: Compact Status, Active Filter Chips & Preferred Maps Shortcut */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3F5EE] pt-2.5 text-xs dark:border-[#223D32]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
              {loading
                ? '…'
                : isEn
                  ? `${items.length} of ${totalCount} places`
                  : `${items.length} sur ${totalCount} adresses`}
            </span>

            {verifiedOnly ? (
              <button
                type="button"
                onClick={() => setVerifiedOnly(false)}
                className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#064E3B]"
              >
                <span>{isEn ? 'Verified' : 'Vérifiés'}</span>
                <Icon name="x" className="h-3 w-3" />
              </button>
            ) : null}
            {openNow ? (
              <button
                type="button"
                onClick={() => setOpenNow(false)}
                className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#064E3B]"
              >
                <span>{dict.common.openNow}</span>
                <Icon name="x" className="h-3 w-3" />
              </button>
            ) : null}
            {language ? (
              <button
                type="button"
                onClick={() => setLanguage('')}
                className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#064E3B]"
              >
                <span>{language.toUpperCase()}</span>
                <Icon name="x" className="h-3 w-3" />
              </button>
            ) : null}
            {nearPoint ? (
              <button
                type="button"
                onClick={() => {
                  setNearPoint(null);
                  setSortBy('relevance');
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[11px] font-semibold text-[#92400E]"
              >
                <span>{nearPoint.label}</span>
                <Icon name="x" className="h-3 w-3" />
              </button>
            ) : null}
            {hasAnyActiveFilter ? (
              <button
                type="button"
                onClick={resetAllFilters}
                className="ml-1 text-[11px] font-bold text-[#064E3B] underline dark:text-emerald-300"
              >
                {isEn ? 'Clear all' : 'Effacer'}
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={locStatus === 'locating'}
              onClick={() => {
                if (nearPoint) {
                  setNearPoint(null);
                  setSortBy('relevance');
                  void fetchListings({ nearPoint: null, sortBy: 'relevance' });
                  return;
                }
                if (userLocation) {
                  const pt = { label: userLocation.label, lat: userLocation.lat, lng: userLocation.lng };
                  setNearPoint(pt);
                  setSortBy('proximity');
                  void fetchListings({ nearPoint: pt, sortBy: 'proximity' });
                  return;
                }
                void locateMe(locale === 'en' ? 'en' : 'fr').then((res) => {
                  if (res) {
                    const pt = { label: res.label, lat: res.lat, lng: res.lng };
                    setNearPoint(pt);
                    setSortBy('proximity');
                    void fetchListings({ nearPoint: pt, sortBy: 'proximity' });
                  }
                });
              }}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                nearPoint || sortBy === 'proximity'
                  ? 'border-[#064E3B] bg-[#064E3B] text-white'
                  : 'border-[#E2E7DC] bg-white text-[#064E3B] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#34D399]'
              }`}
            >
              <Icon name="compass" className="h-3 w-3 text-[#F59E0B]" />
              <span>
                {locStatus === 'locating'
                  ? isEn
                    ? 'Locating…'
                    : 'GPS…'
                  : isEn
                    ? 'Nearest'
                    : 'Plus proches'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFiltersOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-[#064E3B] dark:text-slate-300 dark:hover:text-emerald-300"
            >
              <Icon name="pin" className="h-3.5 w-3.5 text-[#B45309] dark:text-[#F59E0B]" />
              <span>
                {isEn ? 'Maps:' : 'GPS :'} <strong>{activeMapMeta.shortLabel}</strong>
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* AdRank B2B Sponsored Strip (max 2 cards, strictly separated from KYB verification) */}
      {sponsoredEntries.length > 0 ? (
        <section
          aria-label={isEn ? 'Sponsored partners' : 'Partenaires sponsorisés'}
          className="space-y-2"
        >
          <div className="flex items-center justify-between px-0.5">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#92400E] dark:text-[#F59E0B]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
              {isEn ? 'Sponsored' : 'Sponsorisé'}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4">
            {sponsoredEntries.map(({ listing, ad }) => {
              const links = buildExternalMapLinks({
                name: listing.officialName,
                addressZh: listing.addressZh,
                wgs84: listing.coordinatesWgs84,
                gcj02: listing.coordinatesGcj02
              });
              return (
                <div
                  key={`ad-${ad.campaignId}`}
                  onClick={() => trackSponsoredClick(ad.campaignId, ad.trackingToken)}
                  className="rounded-2xl ring-1 ring-[#F59E0B]/40"
                >
                  <ListingSummaryCard
                    listing={{ ...listing, isSponsoredPlacement: true }}
                    locale={locale}
                    href={`/${locale}/places/${listing.slug}`}
                    isOpenNow={listing.isOpenNow}
                    isSaved={savedIds.has(listing.id)}
                    onToggleSave={handleToggleSave}
                    mapHref={getPreferredMapUrl(links, activeMapApp)}
                    mapAppLabel={activeMapMeta.shortLabel}
                    onAddressClick={handleAddressClick}
                  />
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Responsive Directory Grid: 2 columns on mobile & tablet, 4 columns on desktop */}
      {items.length > 0 ? (
        <div className="space-y-5">
          <section
            aria-label={isEn ? 'Verified directory' : 'Catalogue vérifié'}
            className={`grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4 ${
              loading ? 'opacity-60 transition-opacity' : ''
            }`}
          >
            {[...items]
              .filter((l) => !sponsoredEntries.some((s) => s.listing.id === l.id))
              .map((listing) => {
                const computedDist = distanceTo(listing.coordinatesWgs84);
                return computedDist !== null
                  ? { ...listing, distanceMeters: computedDist }
                  : listing;
              })
              .sort((a, b) => {
                if ((sortBy === 'proximity' || nearPoint) && a.distanceMeters !== undefined && b.distanceMeters !== undefined) {
                  return a.distanceMeters - b.distanceMeters;
                }
                return 0;
              })
              .map((listing, idx) => {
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
                    isOpenNow={listing.isOpenNow}
                    isSaved={savedIds.has(listing.id)}
                    onToggleSave={handleToggleSave}
                    mapHref={getPreferredMapUrl(links, activeMapApp)}
                    mapAppLabel={activeMapMeta.shortLabel}
                    onAddressClick={handleAddressClick}
                  />
                </div>
              );
            })}
          </section>

          {nextCursor ? (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void handleLoadMore()}
                className="inline-flex items-center gap-2 rounded-full border border-[#064E3B] bg-white px-6 py-2.5 text-xs font-extrabold text-[#064E3B] shadow-sm transition hover:-translate-y-0.5 hover:bg-[#064E3B] hover:text-white active:scale-95 disabled:opacity-50 dark:border-[#10B981] dark:bg-[#0D2119] dark:text-[#34D399]"
              >
                <span>
                  {loadingMore
                    ? isEn
                      ? 'Loading…'
                      : 'Chargement…'
                    : isEn
                      ? `Load more (${items.length}/${totalCount})`
                      : `Afficher plus (${items.length}/${totalCount})`}
                </span>
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <EmptySearchState
          locale={locale}
          reformulations={reformulations}
          onSelectQuery={(nextQ) => {
            setQuery(nextQ);
            setCategory('');
            setCity('');
            void fetchListings({ q: nextQ, category: '', city: '' });
          }}
        />
      )}

      {/* Preferred Map App Picker Modal (triggers on first address tap if user hasn't picked a default yet) */}
      {pickerListing && pickerLinks ? (
        <MapAppPickerModal
          open
          locale={locale}
          title={pickerListing.title}
          addressZh={pickerListing.addressZh}
          addressTranslated={pickerListing.addressTranslated}
          links={pickerLinks}
          currentPreferred={preferredMapApp}
          onSelect={(app, remember) => {
            if (remember) {
              setPreferredMapApp(app);
              setStoredPreferredMapApp(app);
            }
            setPickerListing(null);
          }}
          onClose={() => setPickerListing(null)}
        />
      ) : null}
    </div>
  );
}
