import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  formatCityLabel,
  GUANGDONG_CITIES,
  type GuangdongCityKey
} from '@afrolink/config/guangdong';
import { getListingMedia } from '@afrolink/config/media';
import {
  computeBayesianRatingScore,
  computeTrustScore,
  EXTERNAL_MAP_APPS,
  type PreferredMapApp
} from '@afrolink/domain';
import { getDictionary } from '@afrolink/i18n';
import type { InitialCategoryKey, ListingPublicSummary } from '@afrolink/schemas';
import {
  MobileOfflineBanner,
  MobileSponsoredPill,
  MobileTrustBadge
} from '@afrolink/ui-mobile';
import { approximateDistanceMeters, formatDistanceLabel } from '@afrolink/utils';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import { useLiveForegroundSync } from '../../src/hooks/use-live-sync';
import { mobileApiRequest } from '../../src/services/api';
import { detectMobileCurrentLocation, notifyMobileScrollActivity } from '../../src/services/location';
import {
  getMapAppShortLabel,
  getStoredMobileMapApp,
  openAddressInPreferredMap,
  setStoredMobileMapApp
} from '../../src/services/maps';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, tactile, useAppTheme } from '../../src/theme';

type CityFilter = '' | GuangdongCityKey;
type CategoryFilter = '' | InitialCategoryKey;
type LanguageFilter = '' | 'fr' | 'en' | 'zh-CN' | 'pt';

const VALID_CITY_CODES = new Set<string>(GUANGDONG_CITIES.map((c) => c.code));

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const CATEGORY_TILES: Array<{
  key: InitialCategoryKey;
  icon: IconName;
  fr: string;
  en: string;
  badge?: string;
}> = [
  { key: 'markets', icon: 'storefront', fr: 'Marchés', en: 'Markets', badge: '160' },
  { key: 'freight', icon: 'boat', fr: 'Fret & Cargo', en: 'Freight', badge: 'KYB' },
  { key: 'sourcing', icon: 'cube', fr: 'Sourcing', en: 'Sourcing' },
  { key: 'interpreters', icon: 'chatbubbles', fr: 'Interprètes', en: 'Interpreters' },
  { key: 'hotels', icon: 'bed', fr: 'Hôtels', en: 'Hotels' },
  { key: 'offices', icon: 'business', fr: 'Bureaux', en: 'Offices' },
  { key: 'restaurants', icon: 'restaurant', fr: 'Restaurants', en: 'Restaurants' },
  { key: 'business_services', icon: 'briefcase', fr: 'Conseil B2B', en: 'Advisory' }
];

const CATEGORY_KEYS: InitialCategoryKey[] = CATEGORY_TILES.map((t) => t.key);

const LANGUAGES: Array<{ code: LanguageFilter; label: string }> = [
  { code: '', label: 'All' },
  { code: 'fr', label: 'FR' },
  { code: 'en', label: 'EN' },
  { code: 'zh-CN', label: '中文' },
  { code: 'pt', label: 'PT' }
];

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function filterOffline(
  items: ListingPublicSummary[],
  filters: {
    query: string;
    city: CityFilter;
    category: CategoryFilter;
    verifiedOnly: boolean;
    language: LanguageFilter;
  }
): ListingPublicSummary[] {
  const q = normalize(filters.query.trim());
  return items.filter((item) => {
    if (filters.city && item.cityCode !== filters.city) return false;
    if (filters.category && item.categoryKey !== filters.category) return false;
    if (
      filters.verifiedOnly &&
      item.trustLevel !== 'identity_checked' &&
      item.trustLevel !== 'location_checked' &&
      item.trustLevel !== 'performance_observed'
    ) {
      return false;
    }
    if (filters.language && !item.spokenLanguages.includes(filters.language)) return false;
    if (!q) return true;
    const haystack = normalize(
      [
        item.title,
        item.commonName ?? '',
        item.officialName,
        item.summary,
        item.districtName,
        item.addressTranslated,
        ...item.servicesTags
      ].join(' ')
    );
    return haystack.includes(q);
  });
}

export default function MobileExploreScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const locale = useMobileUiStore((s) => s.locale);
  const setLocale = useMobileUiStore((s) => s.setLocale);
  const isOffline = useMobileUiStore((s) => s.isOfflineSimulated);
  const setOffline = useMobileUiStore((s) => s.setOfflineSimulated);
  const userLocation = useMobileUiStore((s) => s.userLocation);
  const setUserLocation = useMobileUiStore((s) => s.setUserLocation);
  const { colors: tc, isDark } = useAppTheme();
  const [sortMode, setSortMode] = useState<'default' | 'nearest' | 'highest_rated'>('default');
  const [minRatingOnly, setMinRatingOnly] = useState(false);
  const [locating, setLocating] = useState(false);
  const dict = getDictionary(locale);
  const isEn = locale === 'en';
  const snapshot = PILOT_LISTINGS_SNAPSHOT[isEn ? 'en' : 'fr'];

  const params = useLocalSearchParams<{ q?: string; city?: string; category?: string; verified?: string }>();
  const [query, setQuery] = useState(params.q ?? '');
  const [city, setCity] = useState<CityFilter>(
    params.city && VALID_CITY_CODES.has(params.city) ? (params.city as CityFilter) : ''
  );
  const [category, setCategory] = useState<CategoryFilter>(
    CATEGORY_KEYS.includes(params.category as InitialCategoryKey) ? (params.category as CategoryFilter) : ''
  );
  const [verifiedOnly, setVerifiedOnly] = useState(params.verified === '1');
  const [openNow, setOpenNow] = useState(false);
  const [language, setLanguage] = useState<LanguageFilter>('');
  const [hotelFilter, setHotelFilter] = useState<
    'all' | 'hotel' | 'serviced_apartment' | 'foreign_ok' | 'under_300' | 'monthly'
  >('all');
  const [foodFilter, setFoodFilter] = useState<
    'all' | 'halal' | 'grill' | 'private_room' | 'delivery'
  >('all');
  const [freightFilter, setFreightFilter] = useState<
    'all' | 'ddp' | 'sea_lcl' | 'air_cargo' | 'express' | 'CG' | 'CD' | 'TG' | 'SN' | 'CI' | 'CM' | 'NG' | 'KE'
  >('all');
  const [sourcingFilter, setSourcingFilter] = useState<
    'all' | 'qc' | 'furniture' | 'apparel' | 'electronics'
  >('all');
  const [interpreterFilter, setInterpreterFilter] = useState<
    'all' | 'FR' | 'EN' | 'PT' | 'AR' | 'canton_fair'
  >('all');
  const [filtersSheetOpen, setFiltersSheetOpen] = useState(false);
  const [preferredMap, setPreferredMap] = useState<PreferredMapApp | null>(null);
  const [sponsoredEntries, setSponsoredEntries] = useState<
    Array<{
      listing: ListingPublicSummary;
      ad: { campaignId: string; clearingCpcUsd: number; trackingToken?: string };
    }>
  >([]);

  useEffect(() => {
    void getStoredMobileMapApp().then(setPreferredMap);
  }, []);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      slot: 'search_top_card',
      locale,
      limit: '2'
    });
    if (city) qs.set('city', city);
    if (category) qs.set('category', category);
    if (query.trim()) qs.set('q', query.trim());
    void mobileApiRequest<{ items?: typeof sponsoredEntries }>(`/campaigns/sponsored?${qs.toString()}`)
      .then((res) => {
        if (active && res.ok && Array.isArray(res.data.items)) {
          setSponsoredEntries(res.data.items);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [city, category, query, locale]);

  const handleOpenSponsored = (item: ListingPublicSummary, campaignId: string, trackingToken?: string) => {
    if (trackingToken) {
      void mobileApiRequest(`/campaigns/${encodeURIComponent(campaignId)}/track`, {
        method: 'POST',
        idempotencyPrefix: 'mob-ad-click',
        body: { event: 'click', trackingToken }
      }).catch(() => {});
    }
    router.push(`/listings/${item.slug}`);
  };

  useEffect(() => {
    if (params.q !== undefined) setQuery(params.q);
    if (params.city !== undefined) {
      setCity(VALID_CITY_CODES.has(params.city) ? (params.city as CityFilter) : '');
    }
    if (params.category !== undefined) {
      setCategory(
        CATEGORY_KEYS.includes(params.category as InitialCategoryKey)
          ? (params.category as CategoryFilter)
          : ''
      );
    }
    if (params.verified !== undefined) setVerifiedOnly(params.verified === '1');
  }, [params.q, params.city, params.category, params.verified]);

  const [items, setItems] = useState<ListingPublicSummary[]>(snapshot);
  const [totalCount, setTotalCount] = useState<number>(snapshot.length);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [cityPickerOpen, setCityPickerOpen] = useState(false);

  // Exact 2-column responsive layout on mobile app (phone & tablet)
  const columns = 2;
  void width;

  const buildQueryParams = useCallback(
    (cursor?: string | null) => {
      const qs = new URLSearchParams({ locale, limit: '50' });
      if (query.trim()) qs.set('q', query.trim());
      if (city) qs.set('city', city);
      if (category) qs.set('category', category);
      if (verifiedOnly) qs.set('trustLevels', 'identity_checked,location_checked,performance_observed');
      if (openNow) qs.set('openNow', 'true');
      if (minRatingOnly) qs.set('minRating', '4');
      if (sortMode === 'highest_rated') qs.set('sortBy', 'highest_rated');
      if (language) qs.set('languages', language);
      if (cursor) qs.set('cursor', cursor);
      return qs;
    },
    [locale, query, city, category, verifiedOnly, openNow, minRatingOnly, sortMode, language]
  );

  const loadListings = useCallback(async () => {
    setRefreshing(true);
    try {
      const qs = buildQueryParams();
      const res = await mobileApiRequest<{
        items?: ListingPublicSummary[];
        nextCursor?: string | null;
        totalCount?: number;
      }>(`/catalog/listings?${qs.toString()}`);
      if (!res.ok || !Array.isArray(res.data.items)) {
        throw new Error(`catalog request failed: ${res.status}`);
      }
      setItems(res.data.items);
      setNextCursor(res.data.nextCursor ?? null);
      setTotalCount(typeof res.data.totalCount === 'number' ? res.data.totalCount : res.data.items.length);
      setOffline(false);
    } catch {
      setOffline(true);
      const offlineList = filterOffline(snapshot, { query, city, category, verifiedOnly, language });
      setItems(offlineList);
      setTotalCount(offlineList.length);
      setNextCursor(null);
    } finally {
      setRefreshing(false);
    }
  }, [buildQueryParams, snapshot, query, city, category, verifiedOnly, language, setOffline]);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore || refreshing) return;
    setLoadingMore(true);
    try {
      const qs = buildQueryParams(nextCursor);
      const res = await mobileApiRequest<{
        items?: ListingPublicSummary[];
        nextCursor?: string | null;
        totalCount?: number;
      }>(`/catalog/listings?${qs.toString()}`);
      if (res.ok && Array.isArray(res.data.items)) {
        setItems((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...res.data.items!.filter((x) => !seen.has(x.id))];
        });
        setNextCursor(res.data.nextCursor ?? null);
        if (typeof res.data.totalCount === 'number') setTotalCount(res.data.totalCount);
      }
    } finally {
      setLoadingMore(false);
    }
  }, [buildQueryParams, nextCursor, loadingMore, refreshing]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadListings();
    }, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, query, city, category, verifiedOnly, openNow, minRatingOnly, sortMode, language, params.q]);

  useLiveForegroundSync(loadListings);

  const categoryChips = useMemo(
    () => [
      { key: '' as CategoryFilter, label: isEn ? 'All' : 'Tout' },
      ...CATEGORY_KEYS.map((key) => ({ key: key as CategoryFilter, label: dict.categories[key] }))
    ],
    [dict, isEn]
  );

  const activeAdvancedCount =
    (verifiedOnly ? 1 : 0) + (openNow ? 1 : 0) + (minRatingOnly ? 1 : 0) + (language ? 1 : 0);

  const resetFilters = () => {
    setQuery('');
    setCity('');
    setCategory('');
    setVerifiedOnly(false);
    setOpenNow(false);
    setMinRatingOnly(false);
    setLanguage('');
    setHotelFilter('all');
    setFoodFilter('all');
    setFreightFilter('all');
    setSourcingFilter('all');
    setInterpreterFilter('all');
    setSortMode('default');
  };

  const displayItems = useMemo(() => {
    const base = items.filter((it) => {
      if (minRatingOnly && !(typeof it.averageScore === 'number' && it.averageScore >= 4 && (it.reviewCount ?? 0) > 0)) {
        return false;
      }
      if (category === 'hotels' && hotelFilter !== 'all') {
        const acc = it.accommodationSummary;
        if (!acc) return false;
        if (hotelFilter === 'hotel' && acc.propertyType !== 'hotel') return false;
        if (hotelFilter === 'serviced_apartment' && acc.propertyType !== 'serviced_apartment') return false;
        if (hotelFilter === 'foreign_ok' && !acc.foreignGuestRegistration) return false;
        if (hotelFilter === 'under_300' && acc.startingPriceCny > 300) return false;
        if (hotelFilter === 'monthly' && !acc.monthlyRateFromCny) return false;
      }
      if (category === 'restaurants' && foodFilter !== 'all') {
        const rest = it.restaurantSummary;
        if (!rest) return false;
        if (foodFilter === 'halal' && !rest.halalCertified) return false;
        if (foodFilter === 'private_room' && !rest.privateRoomAvailable) return false;
        if (foodFilter === 'delivery' && !rest.deliveryAvailable) return false;
        if (foodFilter === 'grill' && !rest.cuisineTags.join(' ').toLowerCase().includes('grill')) return false;
      }
      if (category === 'freight' && freightFilter !== 'all') {
        const fr = it.freightSummary;
        if (!fr) return false;
        if (freightFilter === 'ddp' && !fr.ddpAvailable) return false;
        if (
          (freightFilter === 'sea_lcl' ||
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
      if (category === 'sourcing' && sourcingFilter !== 'all') {
        const src = it.sourcingSummary;
        if (!src) return false;
        if (sourcingFilter === 'qc' && !src.factoryAuditAvailable) return false;
        const secLower = src.sectors.join(' ').toLowerCase();
        if (sourcingFilter === 'furniture' && !secLower.includes('mobilier') && !secLower.includes('céramique')) return false;
        if (sourcingFilter === 'apparel' && !secLower.includes('mode') && !secLower.includes('tissus')) return false;
        if (sourcingFilter === 'electronics' && !secLower.includes('électronique') && !secLower.includes('solaire')) return false;
      }
      if (category === 'interpreters' && interpreterFilter !== 'all') {
        const itp = it.interpreterSummary;
        if (!itp) return false;
        if (interpreterFilter === 'canton_fair' && !itp.cantonFairExperienced) return false;
        if (
          ['FR', 'EN', 'PT', 'AR'].includes(interpreterFilter) &&
          !itp.languagePairs.some((lp) => lp.toUpperCase().includes(interpreterFilter))
        ) {
          return false;
        }
      }
      return true;
    });
    const withDist = base.map((it) => {
      if (!userLocation) return it;
      return { ...it, distanceMeters: approximateDistanceMeters(userLocation, it.coordinatesWgs84) };
    });
    if (sortMode === 'nearest' && userLocation) {
      return [...withDist].sort(
        (a, b) => (a.distanceMeters ?? Number.MAX_SAFE_INTEGER) - (b.distanceMeters ?? Number.MAX_SAFE_INTEGER)
      );
    }
    if (sortMode === 'highest_rated') {
      return [...withDist].sort(
        (a, b) => (b.averageScore ?? -1) - (a.averageScore ?? -1) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
      );
    }
    if (
      sortMode === 'default' &&
      (category === 'freight' || category === 'sourcing' || category === 'interpreters')
    ) {
      const wsm = (it: ListingPublicSummary): number => {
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
      return [...withDist].sort((a, b) => wsm(b) - wsm(a));
    }
    return withDist;
  }, [items, userLocation, sortMode, minRatingOnly, category, hotelFilter, foodFilter, freightFilter, sourcingFilter, interpreterFilter]);

  return (
    <View style={[styles.container, { backgroundColor: tc.sand }]}>
      <MobileOfflineBanner visible={isOffline} locale={locale} />

      {/* Mobile-First Unified Header & Filter Bar */}
      <View style={[styles.header, { backgroundColor: isDark ? tc.emeraldDeep : colors.emerald, paddingTop: insets.top + 8 }]}>
        <View style={styles.topRow}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/home'))}
            hitSlop={12}
            style={styles.pillBtn}
            accessibilityRole="button"
            accessibilityLabel={isEn ? 'Back' : 'Retour'}
          >
            <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.brand}>{dict.nav.explore}</Text>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => setLocale(isEn ? 'fr' : 'en')}
              style={styles.pillBtn}
              accessibilityRole="button"
            >
              <Text style={styles.pillBtnText}>{isEn ? 'FR' : 'EN'}</Text>
            </Pressable>
          </View>
        </View>

        {/* Search + Filter Drawer Trigger */}
        <View style={styles.searchRow}>
          <View style={[styles.searchBox, { backgroundColor: tc.white }]}>
            <Ionicons name="search" size={16} color={tc.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => void loadListings()}
              placeholder={
                isEn
                  ? 'Market, freight, Canaan, Baiyun, Lecong…'
                  : 'Marché, fret, Canaan, Baiyun, Lecong…'
              }
              placeholderTextColor={tc.placeholder}
              returnKeyType="search"
              style={[styles.searchInput, { color: tc.ink }]}
            />
          </View>
          <Pressable
            onPress={() => setFiltersSheetOpen(true)}
            style={[
              styles.filterBtn,
              activeAdvancedCount > 0 ? { backgroundColor: colors.gold } : null
            ]}
            accessibilityRole="button"
          >
            <Ionicons
              name="options-outline"
              size={18}
              color={activeAdvancedCount > 0 ? colors.ink : '#FFFFFF'}
            />
            {activeAdvancedCount > 0 ? (
              <Text style={styles.filterBadgeText}>{activeAdvancedCount}</Text>
            ) : null}
          </Pressable>
        </View>

        {/* Guangdong 6-City Horizontal Pill Bar */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          <Pressable
            onPress={() => setCity('')}
            style={[styles.cityPill, city === '' && styles.citySegItemActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: city === '' }}
          >
            <Text style={[styles.citySegText, city === '' && styles.citySegTextActive]}>
              Guangdong (6)
            </Text>
          </Pressable>
          {GUANGDONG_CITIES.map((c) => {
            const active = city === c.code;
            return (
              <Pressable
                key={c.code}
                onPress={() => setCity(active ? '' : c.code)}
                style={[styles.cityPill, active && styles.citySegItemActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.citySegText, active && styles.citySegTextActive]}>
                  {c.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        key={`grid-${columns}`}
        data={displayItems}
        keyExtractor={(item) => item.id}
        numColumns={columns}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews
        columnWrapperStyle={columns > 1 ? styles.gridRow : undefined}
        contentContainerStyle={styles.gridContent}
        onScrollBeginDrag={notifyMobileScrollActivity}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void loadListings()} tintColor={tc.emerald} />
        }
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            {/* Dianping-Style 4×2 King Kong Squircle Category Grid */}
            <View style={[styles.dianpingCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
              {[CATEGORY_TILES.slice(0, 4), CATEGORY_TILES.slice(4, 8)].map((row, rowIdx) => (
                <View key={rowIdx} style={[styles.dianpingRow, rowIdx > 0 && { marginTop: 10 }]}>
                  {row.map((tile, colIdx) => {
                    const idx = rowIdx * 4 + colIdx;
                    const active = category === tile.key;
                    const bg =
                      idx === 0 || idx === 3 || idx === 6
                        ? colors.emerald
                        : idx === 1 || idx === 4 || idx === 7
                          ? colors.gold
                          : colors.ink;
                    const iconColor =
                      idx === 1 || idx === 4
                        ? colors.ink
                        : idx === 0 || idx === 2 || idx === 6
                          ? colors.gold
                          : idx === 7
                            ? colors.emerald
                            : '#FFFFFF';
                    return (
                      <Pressable
                        key={tile.key}
                        onPress={() => setCategory(active ? '' : tile.key)}
                        style={styles.dianpingCell}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                      >
                        <View
                          style={[
                            styles.dianpingSquircle,
                            { backgroundColor: bg },
                            active && styles.dianpingSquircleActive,
                            category !== '' && !active && { opacity: 0.6 }
                          ]}
                        >
                          <Ionicons name={tile.icon} size={20} color={iconColor} />
                          {tile.badge ? (
                            <View style={styles.dianpingBadge}>
                              <Text style={styles.dianpingBadgeText}>{tile.badge}</Text>
                            </View>
                          ) : null}
                        </View>
                        <Text
                          style={[
                            styles.dianpingLabel,
                            { color: active ? tc.emerald : tc.ink },
                            active && { fontWeight: '900' }
                          ]}
                          numberOfLines={1}
                        >
                          {isEn ? tile.en : tile.fr}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
              {category ? (
                <View style={[styles.activeCatBar, { borderTopColor: tc.line }]}>
                  <Text style={[styles.activeCatText, { color: tc.emerald }]}>
                    {isEn ? 'Category:' : 'Catégorie :'} {dict.categories[category]}
                  </Text>
                  <Pressable onPress={() => setCategory('')} style={[styles.clearCatBtn, { backgroundColor: tc.sand }]}>
                    <Text style={[styles.clearCatText, { color: tc.ink }]}>{isEn ? 'All ×' : 'Tout ×'}</Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
              <Pressable
                disabled={locating}
                onPress={() => {
                  if (sortMode === 'nearest') {
                    setSortMode('default');
                    return;
                  }
                  if (userLocation) {
                    setSortMode('nearest');
                    return;
                  }
                  setLocating(true);
                  void detectMobileCurrentLocation(locale)
                    .then((res) => {
                      if (res.ok) {
                        setUserLocation(res.location);
                        setSortMode('nearest');
                      }
                    })
                    .finally(() => setLocating(false));
                }}
                style={[
                  styles.nearTogglePill,
                  sortMode === 'nearest'
                    ? { backgroundColor: colors.emerald, borderColor: colors.emerald }
                    : { backgroundColor: tc.white, borderColor: tc.line }
                ]}
                accessibilityRole="button"
              >
                <Ionicons name="navigate" size={11} color={colors.gold} />
                <Text style={[styles.nearToggleText, { color: sortMode === 'nearest' ? '#FFFFFF' : tc.emerald }]}>
                  {locating ? 'GPS…' : isEn ? 'Nearest' : 'Plus proches'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setSortMode((m) => (m === 'highest_rated' ? 'default' : 'highest_rated'))}
                style={[
                  styles.nearTogglePill,
                  sortMode === 'highest_rated'
                    ? { backgroundColor: '#FEF3C7', borderColor: colors.gold }
                    : { backgroundColor: tc.white, borderColor: tc.line }
                ]}
                accessibilityRole="button"
              >
                <Ionicons name="star" size={11} color={colors.gold} />
                <Text style={[styles.nearToggleText, { color: sortMode === 'highest_rated' ? '#92400E' : tc.ink }]}>
                  {isEn ? 'Top rated' : 'Mieux notés'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setMinRatingOnly((v) => !v)}
                style={[
                  styles.nearTogglePill,
                  minRatingOnly
                    ? { backgroundColor: colors.emerald, borderColor: colors.emerald }
                    : { backgroundColor: tc.white, borderColor: tc.line }
                ]}
                accessibilityRole="button"
              >
                <Text style={[styles.nearToggleText, { color: minRatingOnly ? '#FFFFFF' : tc.ink }]}>4★+</Text>
              </Pressable>

              <Pressable
                onPress={() => setVerifiedOnly((v) => !v)}
                style={[
                  styles.nearTogglePill,
                  verifiedOnly
                    ? { backgroundColor: colors.emerald, borderColor: colors.emerald }
                    : { backgroundColor: tc.white, borderColor: tc.line }
                ]}
                accessibilityRole="button"
              >
                <Ionicons name="shield-checkmark" size={11} color={verifiedOnly ? colors.gold : tc.emerald} />
                <Text style={[styles.nearToggleText, { color: verifiedOnly ? '#FFFFFF' : tc.ink }]}>
                  {isEn ? 'Verified' : 'Vérifiés'}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setCityPickerOpen(true)}
                style={[
                  styles.nearTogglePill,
                  {
                    backgroundColor: colors.emerald,
                    borderColor: colors.emerald,
                    paddingHorizontal: 11
                  }
                ]}
                accessibilityRole="button"
                accessibilityLabel={isEn ? 'Select city or province' : 'Choisir la ville ou la province'}
              >
                <Ionicons name="location" size={12} color={colors.gold} />
                <Text style={[styles.nearToggleText, { color: '#FFFFFF' }]} numberOfLines={1}>
                  {city
                    ? formatCityLabel(city)
                    : isEn
                      ? 'Guangdong Province'
                      : 'Province Guangdong'}
                </Text>
                <Ionicons name="chevron-down" size={12} color="#FFFFFF" />
              </Pressable>
            </ScrollView>

            {/* Phase 3 Meituan Hotels / Restaurants 1-Tap Sub-Filters */}
            {category === 'hotels' ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 8, gap: 6 }}
              >
                {(
                  [
                    { k: 'all', fr: 'Tous', en: 'All' },
                    { k: 'hotel', fr: 'Hôtels', en: 'Hotels' },
                    { k: 'serviced_apartment', fr: 'Appartements', en: 'Apartments' },
                    { k: 'foreign_ok', fr: '✓ Passeport OK', en: '✓ Passport OK' },
                    { k: 'under_300', fr: '≤ ¥300/nuit', en: '≤ ¥300/n' },
                    { k: 'monthly', fr: 'Mensuel', en: 'Monthly' }
                  ] as const
                ).map((f) => {
                  const active = hotelFilter === f.k;
                  return (
                    <Pressable
                      key={`hf-${f.k}`}
                      onPress={() => setHotelFilter(f.k)}
                      style={[
                        styles.nearTogglePill,
                        active
                          ? { backgroundColor: colors.emerald, borderColor: colors.emerald }
                          : { backgroundColor: tc.white, borderColor: tc.line }
                      ]}
                    >
                      <Text style={[styles.nearToggleText, { color: active ? '#FFFFFF' : tc.ink }]}>
                        {isEn ? f.en : f.fr}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {category === 'restaurants' ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 8, gap: 6 }}
              >
                {(
                  [
                    { k: 'all', fr: 'Tous', en: 'All' },
                    { k: 'halal', fr: '✓ Halal', en: '✓ Halal' },
                    { k: 'grill', fr: 'Grillades', en: 'Grill' },
                    { k: 'private_room', fr: 'Salon privé', en: 'Private Room' },
                    { k: 'delivery', fr: 'Livraison', en: 'Delivery' }
                  ] as const
                ).map((f) => {
                  const active = foodFilter === f.k;
                  return (
                    <Pressable
                      key={`ff-${f.k}`}
                      onPress={() => setFoodFilter(f.k)}
                      style={[
                        styles.nearTogglePill,
                        active
                          ? { backgroundColor: colors.emerald, borderColor: colors.emerald }
                          : { backgroundColor: tc.white, borderColor: tc.line }
                      ]}
                    >
                      <Text style={[styles.nearToggleText, { color: active ? '#FFFFFF' : tc.ink }]}>
                        {isEn ? f.en : f.fr}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {category === 'freight' ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 8, gap: 6 }}
              >
                {(
                  [
                    { k: 'all', fr: 'Tous', en: 'All' },
                    { k: 'air_cargo', fr: 'Avion', en: 'Air' },
                    { k: 'express', fr: 'Express', en: 'Express' },
                    { k: 'sea_lcl', fr: 'Bateau LCL', en: 'Sea LCL' },
                    { k: 'CG', fr: 'CG · Congo', en: 'CG · Congo' },
                    { k: 'CD', fr: 'CD · Kinshasa', en: 'CD · Kinshasa' },
                    { k: 'TG', fr: 'TG · Lomé', en: 'TG · Lomé' },
                    { k: 'SN', fr: 'SN · Dakar', en: 'SN · Dakar' },
                    { k: 'CI', fr: 'CI · Abidjan', en: 'CI · Abidjan' },
                    { k: 'CM', fr: 'CM · Douala', en: 'CM · Douala' },
                    { k: 'NG', fr: 'NG · Lagos', en: 'NG · Lagos' },
                    { k: 'KE', fr: 'KE · Nairobi', en: 'KE · Nairobi' }
                  ] as const
                ).map((f) => {
                  const active = freightFilter === f.k;
                  return (
                    <Pressable
                      key={`frf-${f.k}`}
                      onPress={() => setFreightFilter(f.k)}
                      style={[
                        styles.nearTogglePill,
                        active
                          ? { backgroundColor: colors.emerald, borderColor: colors.emerald }
                          : { backgroundColor: tc.white, borderColor: tc.line }
                      ]}
                    >
                      <Text style={[styles.nearToggleText, { color: active ? '#FFFFFF' : tc.ink }]}>
                        {isEn ? f.en : f.fr}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {category === 'sourcing' ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 8, gap: 6 }}
              >
                {(
                  [
                    { k: 'all', fr: 'Tous', en: 'All' },
                    { k: 'qc', fr: '✓ Audit QC', en: '✓ QC Audit' },
                    { k: 'furniture', fr: 'Mobilier & BTP', en: 'Furniture & BTP' },
                    { k: 'apparel', fr: 'Mode & Textile', en: 'Apparel & Textile' },
                    { k: 'electronics', fr: 'Électronique', en: 'Electronics' }
                  ] as const
                ).map((f) => {
                  const active = sourcingFilter === f.k;
                  return (
                    <Pressable
                      key={`srcf-${f.k}`}
                      onPress={() => setSourcingFilter(f.k)}
                      style={[
                        styles.nearTogglePill,
                        active
                          ? { backgroundColor: colors.emerald, borderColor: colors.emerald }
                          : { backgroundColor: tc.white, borderColor: tc.line }
                      ]}
                    >
                      <Text style={[styles.nearToggleText, { color: active ? '#FFFFFF' : tc.ink }]}>
                        {isEn ? f.en : f.fr}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            {category === 'interpreters' ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 8, gap: 6 }}
              >
                {(
                  [
                    { k: 'all', fr: 'Tous', en: 'All' },
                    { k: 'FR', fr: 'FR ↔ 中文', en: 'FR ↔ 中文' },
                    { k: 'EN', fr: 'EN ↔ 中文', en: 'EN ↔ 中文' },
                    { k: 'PT', fr: 'PT ↔ 中文', en: 'PT ↔ 中文' },
                    { k: 'AR', fr: 'AR ↔ 中文', en: 'AR ↔ 中文' },
                    { k: 'canton_fair', fr: '✓ Canton Fair', en: '✓ Canton Fair' }
                  ] as const
                ).map((f) => {
                  const active = interpreterFilter === f.k;
                  return (
                    <Pressable
                      key={`itpf-${f.k}`}
                      onPress={() => setInterpreterFilter(f.k)}
                      style={[
                        styles.nearTogglePill,
                        active
                          ? { backgroundColor: colors.emerald, borderColor: colors.emerald }
                          : { backgroundColor: tc.white, borderColor: tc.line }
                      ]}
                    >
                      <Text style={[styles.nearToggleText, { color: active ? '#FFFFFF' : tc.ink }]}>
                        {isEn ? f.en : f.fr}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            <View style={styles.summaryStrip}>
              <Text style={[styles.resultCount, { color: tc.textMuted }]}>
                {(() => {
                  const shown = displayItems.length;
                  const total = Math.max(shown, totalCount);
                  if (isEn) {
                    return shown < total
                      ? `${shown} of ${total} places`
                      : `${total} place${total !== 1 ? 's' : ''}`;
                  }
                  return shown < total
                    ? `${shown} sur ${total} adresses`
                    : `${total} adresse${total > 1 ? 's' : ''}`;
                })()}
              </Text>
              <Pressable
                onPress={() => setFiltersSheetOpen(true)}
                style={styles.mapPrefBtn}
                accessibilityRole="button"
              >
                <Ionicons name="navigate-outline" size={13} color={colors.goldText} />
                <Text style={[styles.mapPrefText, { color: tc.emerald }]}>
                  {getMapAppShortLabel(preferredMap)}
                </Text>
              </Pressable>
            </View>

            {/* AdRank B2B Sponsored Strip (max 2 cards, strictly separated from KYB verification) */}
            {sponsoredEntries.length > 0 ? (
              <View style={{ paddingHorizontal: 10, paddingBottom: 8, gap: 6 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 2 }}>
                  <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.gold }} />
                  <Text style={{ fontSize: 10.5, fontWeight: '800', letterSpacing: 0.6, color: colors.goldText }}>
                    {isEn ? 'SPONSORED' : 'SPONSORISÉ'}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {sponsoredEntries.map(({ listing, ad }) => {
                    const adMedia = getListingMedia(listing.categoryKey, listing.slug);
                    return (
                      <Pressable
                        key={`ad-${ad.campaignId}`}
                        onPress={() => handleOpenSponsored(listing, ad.campaignId, ad.trackingToken)}
                        style={({ pressed }) => [
                          styles.card,
                          {
                            flex: 1,
                            maxWidth: '50%',
                            backgroundColor: tc.white,
                            borderColor: colors.gold,
                            borderTopColor: colors.gold
                          },
                          pressed && tactile.cardPressed
                        ]}
                      >
                        <View style={styles.cardImageWrap}>
                          <Image source={{ uri: adMedia.imageUrl }} style={styles.cardImage} resizeMode="cover" />
                        </View>
                        <View style={styles.cardBodyTop}>
                          <View style={[styles.badgeWrap, { flexDirection: 'row', flexWrap: 'wrap', gap: 4 }]}>
                            <MobileSponsoredPill locale={locale} />
                            <MobileTrustBadge trustLevel={listing.trustLevel} locale={locale} />
                          </View>
                          <Text numberOfLines={2} style={[styles.cardTitle, { color: tc.ink }]}>
                            {listing.commonName ?? listing.title}
                          </Text>
                        </View>
                        <View style={styles.cardBodyBottom}>
                          <Text style={[styles.cardLangs, { color: tc.textMuted }]} numberOfLines={1}>
                            {formatCityLabel(listing.cityCode)}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        }
        onEndReached={() => void loadMore()}
        onEndReachedThreshold={0.45}
        ListFooterComponent={
          nextCursor ? (
            <View style={styles.footerLoadWrap}>
              <Pressable
                onPress={() => void loadMore()}
                disabled={loadingMore}
                style={[styles.footerLoadBtn, { backgroundColor: tc.white, borderColor: tc.emerald }]}
                accessibilityRole="button"
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color={tc.emerald} />
                ) : (
                  <Text style={[styles.footerLoadText, { color: tc.emerald }]}>
                    {isEn
                      ? `Load more (${displayItems.length} / ${Math.max(displayItems.length, totalCount)})`
                      : `Charger plus (${displayItems.length} / ${Math.max(displayItems.length, totalCount)})`}
                  </Text>
                )}
              </Pressable>
            </View>
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={[styles.emptyTitle, { color: tc.ink }]}>
              {isEn ? 'No place matches' : 'Aucune adresse ne correspond'}
            </Text>
            <Text style={[styles.emptyText, { color: tc.textSecondary }]}>
              {isEn
                ? 'Try another word (e.g. “freight”, “Canaan”) or reset filters.'
                : 'Essayez un autre mot (ex. « fret », « Canaan ») ou réinitialisez vos filtres.'}
            </Text>
            <Pressable onPress={resetFilters} style={styles.emptyButton} accessibilityRole="button">
              <Text style={styles.emptyButtonText}>
                {isEn ? 'Reset filters' : 'Réinitialiser les filtres'}
              </Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => {
          const media = getListingMedia(item.categoryKey, item.slug);
          return (
            <View
              style={[
                styles.card,
                {
                  maxWidth: `${100 / columns}%` as `${number}%`,
                  backgroundColor: tc.white,
                  borderColor: tc.line,
                  borderTopColor: tc.emerald
                }
              ]}
            >
              <Pressable
                onPress={() => router.push(`/listings/${item.slug}`)}
                accessibilityRole="button"
                accessibilityLabel={item.title}
                style={({ pressed }) => (pressed ? tactile.cardPressed : undefined)}
              >
                <View style={styles.cardImageWrap}>
                  <Image
                    source={{ uri: media.imageUrl }}
                    style={styles.cardImage}
                    resizeMode="cover"
                    accessibilityLabel={isEn ? media.altEn : media.altFr}
                  />
                  <View style={styles.cardImageLabel}>
                    <Text numberOfLines={1} style={styles.cardImageLabelText}>
                      {item.accommodationSummary
                        ? `¥${item.accommodationSummary.startingPriceCny}/${isEn ? 'n' : 'nuit'}`
                        : item.restaurantSummary
                          ? `¥${item.restaurantSummary.avgSpendCny}/pers`
                          : item.freightSummary?.startingRateLabel
                            ? item.freightSummary.startingRateLabel
                            : item.freightSummary?.startingSeaUsdPerCbm
                            ? `$${item.freightSummary.startingSeaUsdPerCbm}/CBM`
                            : item.freightSummary?.startingAirUsdPerKg
                              ? `$${item.freightSummary.startingAirUsdPerKg}/kg`
                              : item.sourcingSummary
                                ? `${item.sourcingSummary.commissionPercentMin}% · QC ¥${item.sourcingSummary.qcInspectionFeeCny}`
                                : item.interpreterSummary
                                  ? `¥${item.interpreterSummary.dailyRateCny}/${isEn ? 'd' : 'j'}`
                                  : dict.categories[item.categoryKey]}
                    </Text>
                  </View>
                  {typeof item.distanceMeters === 'number' ? (
                    <View style={styles.cardDistBadge}>
                      <Ionicons name="navigate" size={10} color={colors.gold} />
                      <Text style={styles.cardDistText}>
                        {formatDistanceLabel(item.distanceMeters, locale)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <View style={styles.cardBodyTop}>
                  <View style={styles.badgeWrap}>
                    <MobileTrustBadge trustLevel={item.trustLevel} locale={locale} />
                    {item.isSponsoredPlacement ? <MobileSponsoredPill locale={locale} /> : null}
                  </View>
                  <Text numberOfLines={2} style={[styles.cardTitle, { color: tc.ink }]}>
                    {item.commonName ?? item.title}
                  </Text>
                  {typeof item.averageScore === 'number' && (item.reviewCount ?? 0) > 0 ? (
                    <View style={styles.cardScorePill}>
                      <Ionicons name="star" size={10} color={colors.gold} />
                      <Text style={styles.cardScoreText}>
                        {item.averageScore.toFixed(1)} / 5 ({item.reviewCount})
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>

              <View style={styles.cardBodyBottom}>
                {/* Compact Accueil-style address link -> Opens Preferred Maps App */}
                <Pressable
                  onPress={() =>
                    void openAddressInPreferredMap(
                      {
                        name: item.officialName,
                        addressZh: item.addressZh,
                        wgs84: item.coordinatesWgs84,
                        gcj02: item.coordinatesGcj02
                      },
                      locale,
                      { onPreferredChange: setPreferredMap }
                    )
                  }
                  style={styles.addressCompactRow}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.addressTranslated} — ${isEn ? 'Open in Maps' : 'Ouvrir dans Maps'}`}
                >
                  <Ionicons name="location-outline" size={12} color={tc.emerald} />
                  <Text numberOfLines={1} style={[styles.addressCompactText, { color: tc.textSecondary }]}>
                    {item.addressTranslated || item.districtName}
                  </Text>
                </Pressable>

                <Text style={[styles.cardLangs, { color: tc.textMuted }]} numberOfLines={1}>
                  {formatCityLabel(item.cityCode)}
                </Text>
              </View>
            </View>
          );
        }}
      />

      {/* Slide-Up Filter & Preferred Maps Bottom Sheet */}
      <Modal
        visible={filtersSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setFiltersSheetOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setFiltersSheetOpen(false)}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.modalSheet,
              {
                backgroundColor: tc.white,
                borderTopColor: tc.emerald,
                paddingBottom: insets.bottom + 20
              }
            ]}
          >
            <View style={styles.modalHead}>
              <Text style={[styles.modalTitle, { color: tc.ink }]}>
                {isEn ? 'Filters & Preferred Maps' : 'Filtres & App GPS préférée'}
              </Text>
              <Pressable onPress={() => setFiltersSheetOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={tc.ink} />
              </Pressable>
            </View>

            <Text style={[styles.sheetLabel, { color: tc.textMuted }]}>
              {isEn ? 'Province & Cities' : 'Province & Villes'}
            </Text>
            <View style={styles.wrapRow}>
              <Pressable
                onPress={() => setCity('')}
                style={[
                  styles.sheetChip,
                  { borderColor: city === '' ? colors.emerald : tc.line },
                  city === '' && { backgroundColor: colors.emerald }
                ]}
              >
                <Text style={[styles.sheetChipText, { color: city === '' ? '#FFFFFF' : tc.ink }]}>
                  {isEn ? 'Guangdong Province (6)' : 'Province du Guangdong (6)'}
                </Text>
              </Pressable>
              {GUANGDONG_CITIES.map((c) => {
                const active = city === c.code;
                return (
                  <Pressable
                    key={`sheet-${c.code}`}
                    onPress={() => setCity(active ? '' : c.code)}
                    style={[
                      styles.sheetChip,
                      { borderColor: active ? colors.emerald : tc.line },
                      active && { backgroundColor: colors.emerald }
                    ]}
                  >
                    <Text style={[styles.sheetChipText, { color: active ? '#FFFFFF' : tc.ink }]}>
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.sheetLabel, { color: tc.textMuted }]}>
              {isEn ? 'Quick toggles' : 'Filtres rapides'}
            </Text>
            <View style={styles.wrapRow}>
              <Pressable
                onPress={() => setVerifiedOnly((v) => !v)}
                style={[
                  styles.sheetChip,
                  { borderColor: verifiedOnly ? colors.emerald : tc.line },
                  verifiedOnly && { backgroundColor: colors.emerald }
                ]}
              >
                <Text style={[styles.sheetChipText, { color: verifiedOnly ? '#FFFFFF' : tc.ink }]}>
                  {isEn ? 'Verified KYB only' : 'Vérifiés KYB uniquement'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setOpenNow((v) => !v)}
                style={[
                  styles.sheetChip,
                  { borderColor: openNow ? colors.emerald : tc.line },
                  openNow && { backgroundColor: colors.emerald }
                ]}
              >
                <Text style={[styles.sheetChipText, { color: openNow ? '#FFFFFF' : tc.ink }]}>
                  {dict.common.openNow}
                </Text>
              </Pressable>
            </View>

            <Text style={[styles.sheetLabel, { color: tc.textMuted }]}>
              {isEn ? 'Spoken language' : 'Langue parlée'}
            </Text>
            <View style={styles.wrapRow}>
              {LANGUAGES.map((l) => {
                const active = language === l.code;
                return (
                  <Pressable
                    key={l.code || 'any'}
                    onPress={() => setLanguage(l.code)}
                    style={[
                      styles.sheetChip,
                      { borderColor: active ? colors.emerald : tc.line },
                      active && { backgroundColor: colors.emerald }
                    ]}
                  >
                    <Text style={[styles.sheetChipText, { color: active ? '#FFFFFF' : tc.ink }]}>
                      {l.code === '' ? (isEn ? 'Any' : 'Toutes') : l.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.sheetActions}>
              <Pressable
                onPress={() => {
                  resetFilters();
                  setFiltersSheetOpen(false);
                }}
                style={[styles.resetBtn, { borderColor: tc.line }]}
              >
                <Text style={[styles.resetText, { color: tc.textSecondary }]}>
                  {isEn ? 'Reset' : 'Effacer'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setFiltersSheetOpen(false)}
                style={[styles.applyBtn, { backgroundColor: colors.emerald }]}
              >
                <Text style={styles.applyText}>
                  {(() => {
                    const count = Math.max(displayItems.length, totalCount);
                    return isEn
                      ? `Show ${count} result${count !== 1 ? 's' : ''}`
                      : `Voir ${count} résultat${count > 1 ? 's' : ''}`;
                  })()}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* City & Province Dropdown Bottom-Sheet Picker */}
      <Modal
        visible={cityPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCityPickerOpen(false)}
      >
        <Pressable
          style={{ flex: 1, backgroundColor: 'rgba(11,31,23,0.55)', justifyContent: 'flex-end' }}
          onPress={() => setCityPickerOpen(false)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={{
              backgroundColor: tc.white,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              paddingHorizontal: 16,
              paddingTop: 12,
              paddingBottom: Math.max(insets.bottom + 14, 24),
              gap: 6
            }}
          >
            <View
              style={{
                alignSelf: 'center',
                width: 38,
                height: 4,
                borderRadius: 2,
                backgroundColor: tc.line,
                marginBottom: 6
              }}
            />
            <Text style={{ fontSize: 15, fontWeight: '900', color: tc.ink, marginBottom: 4 }}>
              {isEn ? 'Choose Location' : 'Choisir la zone'}
            </Text>

            <Pressable
              onPress={() => {
                setCity('');
                setCityPickerOpen(false);
              }}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 12,
                paddingHorizontal: 12,
                borderRadius: 12,
                backgroundColor: city === '' ? tc.emeraldSoft : 'transparent'
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="map" size={16} color={colors.emerald} />
                <Text style={{ fontSize: 14, fontWeight: '800', color: tc.ink }}>
                  {isEn ? 'Guangdong Province (All 6 cities)' : 'Province Guangdong (6 villes)'}
                </Text>
              </View>
              {city === '' ? <Ionicons name="checkmark-circle" size={18} color={colors.emerald} /> : null}
            </Pressable>

            {GUANGDONG_CITIES.map((c) => {
              const active = city === c.code;
              return (
                <Pressable
                  key={`pick-${c.code}`}
                  onPress={() => {
                    setCity(c.code);
                    setCityPickerOpen(false);
                  }}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 11,
                    paddingHorizontal: 12,
                    borderRadius: 12,
                    backgroundColor: active ? tc.emeraldSoft : 'transparent'
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: tc.ink }}>
                      {c.name} <Text style={{ fontSize: 12, color: tc.textMuted }}>{c.zhName}</Text>
                    </Text>
                    <Text style={{ fontSize: 11, color: tc.textSecondary }} numberOfLines={1}>
                      {isEn ? c.specialtyEn : c.specialtyFr}
                    </Text>
                  </View>
                  {active ? <Ionicons name="checkmark-circle" size={18} color={colors.emerald} /> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 14,
    paddingBottom: 12,
    gap: 10
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: '#ECFDF5', fontSize: 17, fontWeight: '900' },
  headerActions: { flexDirection: 'row', gap: 6 },
  pillBtn: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    minHeight: 36,
    justifyContent: 'center'
  },
  pillBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44
  },
  searchInput: { flex: 1, fontSize: 14, height: '100%' },
  filterBtn: {
    height: 44,
    minWidth: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4
  },
  filterBadgeText: { fontSize: 12, fontWeight: '900', color: '#0B1F17' },
  citySegment: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 12,
    padding: 3,
    gap: 3
  },
  citySegItem: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center'
  },
  cityPill: {
    backgroundColor: 'rgba(0,0,0,0.22)',
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999
  },
  citySegItemActive: { backgroundColor: '#F59E0B' },
  citySegText: { color: '#D1FAE5', fontSize: 12, fontWeight: '800' },
  citySegTextActive: { color: '#0B1F17' },
  chipsRow: { gap: 6 },
  categoryChip: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999
  },
  categoryChipActive: { backgroundColor: '#ECFDF5', borderColor: '#ECFDF5' },
  categoryChipText: { color: '#ECFDF5', fontSize: 12, fontWeight: '600' },
  categoryChipTextActive: { color: '#064E3B', fontWeight: '800' },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    paddingBottom: 4
  },
  resultCount: { fontSize: 12, fontWeight: '700' },
  mapPrefBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  mapPrefText: { fontSize: 12, fontWeight: '800' },
  nearTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4
  },
  nearToggleText: { fontSize: 11, fontWeight: '800' },
  dianpingCard: {
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 12
  },
  dianpingRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dianpingCell: { flex: 1, alignItems: 'center', gap: 5 },
  dianpingSquircle: {
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dianpingSquircleActive: {
    borderWidth: 2.5,
    borderColor: '#F59E0B',
    transform: [{ scale: 1.05 }]
  },
  dianpingBadge: {
    position: 'absolute',
    top: -5,
    right: -6,
    backgroundColor: '#F59E0B',
    borderRadius: 999,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1.5,
    borderColor: '#FFFFFF'
  },
  dianpingBadgeText: { fontSize: 8.5, fontWeight: '900', color: '#0B1F17' },
  dianpingLabel: { fontSize: 11, fontWeight: '700', textAlign: 'center', paddingHorizontal: 2 },
  activeCatBar: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4
  },
  activeCatText: { fontSize: 11, fontWeight: '800', flex: 1 },
  clearCatBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  clearCatText: { fontSize: 11, fontWeight: '800' },
  cardDistBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(6,78,59,0.92)',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999
  },
  cardDistText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  gridContent: { paddingHorizontal: 6, paddingVertical: 8, gap: 6, flexGrow: 1 },
  gridRow: { gap: 6 },
  card: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    borderTopWidth: 2.5,
    overflow: 'hidden'
  },
  cardImageWrap: { height: 142, backgroundColor: '#0B1F17' },
  cardImage: { width: '100%', height: '100%' },
  cardImageLabel: { position: 'absolute', left: 6, top: 6, right: 6, alignSelf: 'flex-start' },
  cardImageLabelText: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(6,78,59,0.9)',
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
    overflow: 'hidden'
  },
  cardBody: { padding: 8, gap: 4 },
  cardBodyTop: { paddingHorizontal: 8, paddingTop: 8, paddingBottom: 4, gap: 4 },
  cardBodyBottom: { paddingHorizontal: 8, paddingBottom: 8, gap: 3 },
  footerLoadWrap: { paddingVertical: 14, paddingHorizontal: 8 },
  footerLoadBtn: {
    borderWidth: 1.5,
    borderRadius: 999,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center'
  },
  footerLoadText: { fontSize: 13, fontWeight: '800' },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cardTitle: { fontSize: 13.5, fontWeight: '800', lineHeight: 17 },
  cardSummary: { fontSize: 11, lineHeight: 15 },
  addressCompactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3
  },
  addressCompactText: { flex: 1, fontSize: 11, fontWeight: '600' },
  addressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 2
  },
  addressPillText: { flex: 1, fontSize: 12, fontWeight: '700' },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 2
  },
  cardLangs: { fontSize: 10, fontWeight: '700', flexShrink: 1 },
  cardScorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999
  },
  cardScoreText: { fontSize: 10, fontWeight: '800', color: '#92400E' },
  emptyState: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '800' },
  emptyText: { fontSize: 13, textAlign: 'center', lineHeight: 18 },
  emptyButton: {
    marginTop: 6,
    backgroundColor: '#064E3B',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999
  },
  emptyButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11,31,23,0.65)',
    justifyContent: 'flex-end',
    alignItems: 'center'
  },
  modalSheet: {
    width: '100%',
    maxWidth: 420,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 3,
    padding: 18,
    gap: 12
  },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontSize: 17, fontWeight: '900' },
  sheetLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  sheetChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  sheetChipText: { fontSize: 12, fontWeight: '700' },
  sheetActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  resetBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    alignItems: 'center'
  },
  resetText: { fontSize: 13, fontWeight: '800' },
  applyBtn: { flex: 1, borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  applyText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' }
});
