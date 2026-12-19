import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  ImageBackground,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  formatCityLabel,
  GUANGDONG_CITIES,
  GUANGDONG_MARKETS,
  GUANGDONG_SOURCING_ROUTES,
  type GuangdongCityKey
} from '@afrolink/config/guangdong';
import { CORRIDOR_MEDIA, getGuideMedia, getListingMedia } from '@afrolink/config/media';
import type { InitialCategoryKey, ListingPublicSummary } from '@afrolink/schemas';
import { MobileOfflineBanner, MobileSponsoredPill, MobileTrustBadge } from '@afrolink/ui-mobile';
import { approximateDistanceMeters, formatDistanceLabel } from '@afrolink/utils';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import { useLiveForegroundSync } from '../../src/hooks/use-live-sync';
import { getAppDictionary } from '../../src/i18n';
import { mobileApiRequest } from '../../src/services/api';
import { detectMobileCurrentLocation, notifyMobileScrollActivity } from '../../src/services/location';
import { openAddressInPreferredMap } from '../../src/services/maps';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, radius, shadow, useAppTheme, type ThemeColors } from '../../src/theme';

const LOGO = require('../../assets/app-icon-small.png');

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const BIG_TILES: Array<{ key: InitialCategoryKey; icon: IconName }> = [
  { key: 'markets', icon: 'storefront' },
  { key: 'freight', icon: 'boat' },
  { key: 'sourcing', icon: 'cube' },
  { key: 'interpreters', icon: 'chatbubbles' },
  { key: 'hotels', icon: 'bed' }
];

const SMALL_TILES: Array<{ key: InitialCategoryKey | 'guides' | 'trips'; icon: IconName }> = [
  { key: 'offices', icon: 'business' },
  { key: 'restaurants', icon: 'restaurant' },
  { key: 'business_services', icon: 'briefcase' },
  { key: 'guides', icon: 'book' },
  { key: 'trips', icon: 'map' }
];

interface GuideItem {
  id: string;
  slug: string;
  cityCode: string;
  title: string;
  excerpt: string;
}

type FeedItem = { kind: 'listing'; listing: ListingPublicSummary } | { kind: 'guide'; guide: GuideItem };

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const isOffline = useMobileUiStore((s) => s.isOfflineSimulated);
  const setOffline = useMobileUiStore((s) => s.setOfflineSimulated);
  const userLocation = useMobileUiStore((s) => s.userLocation);
  const setUserLocation = useMobileUiStore((s) => s.setUserLocation);
  const { colors: tc, isDark } = useAppTheme();
  const t = getAppDictionary(locale);
  const [locating, setLocating] = useState(false);

  const handleLocateMe = async () => {
    setLocating(true);
    try {
      const res = await detectMobileCurrentLocation(locale);
      if (res.ok) {
        setUserLocation(res.location);
      }
    } finally {
      setLocating(false);
    }
  };

  const [city, setCity] = useState<'' | GuangdongCityKey>('');
  const cycleCity = () => {
    const order: Array<'' | GuangdongCityKey> = ['', ...GUANGDONG_CITIES.map((c) => c.code)];
    const nextIdx = (order.indexOf(city) + 1) % order.length;
    setCity(order[nextIdx] ?? '');
  };
  const [query, setQuery] = useState('');
  const snapLoc = locale === 'en' ? 'en' : 'fr';
  const [listings, setListings] = useState<ListingPublicSummary[]>(PILOT_LISTINGS_SNAPSHOT[snapLoc]);
  const [totalCount, setTotalCount] = useState<number>(PILOT_LISTINGS_SNAPSHOT[snapLoc].length);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [guides, setGuides] = useState<GuideItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [announcement, setAnnouncement] = useState<{
    id: string;
    titleFr: string;
    titleEn: string;
    bodyFr: string;
    bodyEn: string;
  } | null>(null);
  const [dismissedAnnIds, setDismissedAnnIds] = useState<string[]>([]);

  useEffect(() => {
    void mobileApiRequest<{
      items?: Array<{ id: string; titleFr: string; titleEn: string; bodyFr: string; bodyEn: string }>;
    }>('/announcements')
      .then((res) => {
        if (res.ok && res.data.items?.[0]) {
          setAnnouncement(res.data.items[0]);
        }
      })
      .catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const params = new URLSearchParams({ locale, limit: '50' });
      if (city) params.set('city', city);
      const guideParams = new URLSearchParams({ locale });
      if (city) guideParams.set('city', city);
      const [l, g] = await Promise.all([
        mobileApiRequest<{
          items?: ListingPublicSummary[];
          nextCursor?: string | null;
          totalCount?: number;
        }>(`/catalog/listings?${params.toString()}`),
        mobileApiRequest<{ items?: GuideItem[] }>(`/guides?${guideParams.toString()}`)
      ]);
      if (!l.ok || !Array.isArray(l.data.items)) throw new Error('catalog');
      setListings(l.data.items);
      setNextCursor(l.data.nextCursor ?? null);
      setTotalCount(typeof l.data.totalCount === 'number' ? l.data.totalCount : l.data.items.length);
      setGuides(g.ok && Array.isArray(g.data.items) ? g.data.items : []);
      setOffline(false);
    } catch {
      setOffline(true);
      const fallback = PILOT_LISTINGS_SNAPSHOT[snapLoc].filter((x) => !city || x.cityCode === city);
      setListings(fallback);
      setTotalCount(fallback.length);
      setNextCursor(null);
    } finally {
      setRefreshing(false);
    }
  }, [city, locale, setOffline]);

  const loadMoreHome = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const params = new URLSearchParams({ locale, limit: '50', cursor: nextCursor });
      if (city) params.set('city', city);
      const res = await mobileApiRequest<{
        items?: ListingPublicSummary[];
        nextCursor?: string | null;
        totalCount?: number;
      }>(`/catalog/listings?${params.toString()}`);
      if (res.ok && Array.isArray(res.data.items)) {
        setListings((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...res.data.items!.filter((x) => !seen.has(x.id))];
        });
        setNextCursor(res.data.nextCursor ?? null);
        if (typeof res.data.totalCount === 'number') setTotalCount(res.data.totalCount);
      }
    } finally {
      setLoadingMore(false);
    }
  }, [city, locale, nextCursor, loadingMore]);

  useLiveForegroundSync(load);

  useEffect(() => {
    void load();
  }, [load]);

  // Ctrip-style feed: listings with a guide every few cards, split into two columns.
  const columns = useMemo(() => {
    const feed: FeedItem[] = [];
    listings.forEach((listing, i) => {
      feed.push({ kind: 'listing', listing });
      const guide = guides[Math.floor(i / 3)];
      if (i % 3 === 1 && guide) feed.push({ kind: 'guide', guide });
    });
    const left: FeedItem[] = [];
    const right: FeedItem[] = [];
    let lh = 0;
    let rh = 0;
    feed.forEach((item, i) => {
      const h = item.kind === 'guide' ? 1.25 : i % 2 === 0 ? 1.1 : 0.9;
      if (lh <= rh) {
        left.push(item);
        lh += h;
      } else {
        right.push(item);
        rh += h;
      }
    });
    return [left, right];
  }, [guides, listings]);

  const openCategory = (key: string) => {
    if (key === 'guides') return router.push('/(tabs)/guides');
    if (key === 'trips') return router.push('/planner');
    router.push({ pathname: '/(tabs)/explore', params: { category: key, city } });
  };

  const search = (q = query) => router.push({ pathname: '/(tabs)/explore', params: { q, city } });

  return (
    <View style={[styles.root, { backgroundColor: isDark ? tc.emeraldDeep : colors.emerald }]}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <View style={styles.brandRow}>
          <Image source={LOGO} style={styles.logo} />
          <Text style={styles.brand}>
            Afro<Text style={{ color: colors.gold }}>Link</Text>
          </Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexShrink: 1 }}>
          <Pressable
            onPress={() => void handleLocateMe()}
            disabled={locating}
            style={[
              styles.cityPill,
              { maxWidth: 104, paddingHorizontal: 8 },
              userLocation ? { backgroundColor: 'rgba(245,158,11,0.22)', borderWidth: 1, borderColor: colors.gold } : null
            ]}
            accessibilityRole="button"
          >
            <Ionicons name="navigate" size={12} color={colors.gold} />
            <Text style={[styles.cityText, { fontSize: 12, flexShrink: 1 }]} numberOfLines={1}>
              {locating
                ? 'GPS…'
                : userLocation
                  ? userLocation.label.replace(/^Près de |^Near /, '').replace(/\s*\([^)]*\)$/, '')
                  : locale === 'en'
                    ? 'GPS'
                    : 'Ma pos.'}
            </Text>
          </Pressable>
          <Pressable
            onPress={cycleCity}
            style={[styles.cityPill, { paddingHorizontal: 9 }]}
            accessibilityRole="button"
          >
            <Ionicons name="location" size={13} color={colors.gold} />
            <Text style={[styles.cityText, { fontSize: 12 }]} numberOfLines={1}>
              {city ? formatCityLabel(city) : 'Guangdong'}
            </Text>
            <Ionicons name="chevron-down" size={12} color={colors.white} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={[styles.sheet, { backgroundColor: tc.sand }]}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        onScrollBeginDrag={notifyMobileScrollActivity}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load()} tintColor={tc.emerald} />}
      >
        <MobileOfflineBanner visible={isOffline} locale={locale} />

        {announcement && !dismissedAnnIds.includes(announcement.id) ? (
          <View
            style={{
              marginHorizontal: 10,
              marginTop: 8,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: tc.emerald,
              backgroundColor: tc.white,
              padding: 10,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10
            }}
          >
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 10,
                backgroundColor: colors.emerald,
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Ionicons name="notifications" size={15} color={colors.gold} />
            </View>
            <Pressable
              onPress={() => router.push('/notifications')}
              style={{ flex: 1, gap: 1 }}
            >
              <Text style={{ fontSize: 11, fontWeight: '900', color: tc.ink }} numberOfLines={1}>
                {locale === 'en' ? announcement.titleEn : announcement.titleFr}
              </Text>
              <Text style={{ fontSize: 10.5, color: tc.textSecondary }} numberOfLines={1}>
                {locale === 'en' ? announcement.bodyEn : announcement.bodyFr}
              </Text>
            </Pressable>
            <Pressable
              hitSlop={10}
              onPress={() => setDismissedAnnIds((prev) => [...prev, announcement.id])}
            >
              <Ionicons name="close" size={16} color={tc.textMuted} />
            </Pressable>
          </View>
        ) : null}

        {/* Dianping-Style King Kong (金刚区) 5×2 Squircle Category Panel */}
        <View style={[styles.dianpingCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
          <View style={styles.dianpingRow}>
            {BIG_TILES.map((tile, idx) => {
              const bg =
                idx === 0
                  ? colors.emerald
                  : idx === 1
                    ? colors.gold
                    : idx === 2
                      ? colors.ink
                      : idx === 3
                        ? colors.emerald
                        : colors.gold;
              const iconColor =
                idx === 1 || idx === 4 ? colors.ink : idx === 0 || idx === 2 ? colors.gold : '#FFFFFF';
              const badge = tile.key === 'markets' ? '160' : tile.key === 'freight' ? 'KYB' : null;
              return (
                <Pressable
                  key={tile.key}
                  onPress={() => openCategory(tile.key)}
                  style={({ pressed }) => [styles.dianpingCell, pressed && styles.pressed]}
                >
                  <View style={[styles.dianpingSquircle, { backgroundColor: bg }]}>
                    <Ionicons name={tile.icon} size={22} color={iconColor} />
                    {badge ? (
                      <View style={styles.dianpingBadge}>
                        <Text style={styles.dianpingBadgeText}>{badge}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.dianpingLabel, { color: tc.ink }]} numberOfLines={1}>
                    {t.tiles[tile.key]}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.dianpingRow, { marginTop: 12 }]}>
            {SMALL_TILES.map((tile, idx) => {
              const bg =
                idx === 0
                  ? colors.gold
                  : idx === 1
                    ? colors.ink
                    : idx === 2
                      ? colors.emerald
                      : idx === 3
                        ? colors.gold
                        : colors.ink;
              const iconColor =
                idx === 0
                  ? colors.ink
                  : idx === 1
                    ? '#FFFFFF'
                    : idx === 2 || idx === 4
                      ? colors.gold
                      : colors.emerald;
              return (
                <Pressable
                  key={tile.key}
                  onPress={() => openCategory(tile.key)}
                  style={({ pressed }) => [styles.dianpingCell, pressed && styles.pressed]}
                >
                  <View style={[styles.dianpingSquircle, { backgroundColor: bg }]}>
                    <Ionicons name={tile.icon} size={22} color={iconColor} />
                    {tile.key === 'trips' ? (
                      <View style={styles.dianpingBadge}>
                        <Text style={styles.dianpingBadgeText}>1–7j</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.dianpingLabel, { color: tc.ink }]} numberOfLines={1}>
                    {t.tiles[tile.key]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Search */}
        <View style={[styles.searchCard, { backgroundColor: tc.white, borderWidth: isDark ? 1 : 0, borderColor: tc.line }]}>
          <View style={[styles.searchBox, { borderColor: tc.emerald, backgroundColor: isDark ? tc.sand : colors.white }]}>
            <Ionicons name="search" size={18} color={tc.emerald} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => search()}
              placeholder={t.home.search}
              placeholderTextColor={tc.placeholder}
              returnKeyType="search"
              style={[styles.searchInput, { color: tc.ink }]}
            />
            <Pressable onPress={() => search()} style={[styles.searchButton, { backgroundColor: colors.emerald }]} accessibilityRole="button">
              <Text style={styles.searchButtonText}>{t.home.searchCta}</Text>
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 10 }}>
            {t.home.popular.map((p) => (
              <Pressable key={p} onPress={() => search(p)} style={[styles.chip, { backgroundColor: tc.sand }]}>
                <Text style={[styles.chipText, { color: tc.textSecondary }]}>{p}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        {/* Quick cards */}
        <View style={styles.quickRow}>
          {(
            [
              { k: 'verified', icon: 'shield-checkmark', go: () => router.push({ pathname: '/(tabs)/explore', params: { verified: '1', city } }) },
              { k: 'open', icon: 'time', go: () => router.push({ pathname: '/(tabs)/explore', params: { city } }) },
              { k: 'quote', icon: 'flash', go: () => router.push('/requests/new') },
              { k: 'map', icon: 'navigate', go: () => router.push('/planner') }
            ] as Array<{ k: keyof typeof t.home.quick; icon: IconName; go: () => void }>
          ).map((q) => (
            <Pressable key={q.k} onPress={q.go} style={({ pressed }) => [styles.quickCard, { backgroundColor: tc.white, borderColor: tc.line }, pressed && styles.pressed]}>
              <Text style={[styles.quickText, { color: tc.ink }]}>{t.home.quick[q.k]}</Text>
              <Ionicons name={q.icon} size={22} color={colors.gold} />
            </Pressable>
          ))}
        </View>

        {/* Mobile Engagement Block #1: Guangdong 6-City Live Hub Carousel */}
        <View style={styles.feedHeader}>
          <Text style={[styles.feedTitle, { color: tc.ink }]}>
            {locale === 'en' ? 'Guangdong hubs' : 'Villes du Guangdong'}
          </Text>
          <Text style={[styles.more, { color: colors.gold }]}>6 {locale === 'en' ? 'cities' : 'villes'}</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalDeck}
        >
          {GUANGDONG_CITIES.map((c) => {
            const count = GUANGDONG_MARKETS.filter((m) => m.cityCode === c.code).length;
            const img =
              c.code === 'guangzhou'
                ? CORRIDOR_MEDIA.guangzhou.imageUrl
                : c.code === 'foshan'
                  ? CORRIDOR_MEDIA.foshan.imageUrl
                  : c.code === 'shenzhen'
                    ? getListingMedia('offices').imageUrl
                    : getListingMedia('markets').imageUrl;
            return (
              <Pressable
                key={c.code}
                onPress={() => router.push({ pathname: '/(tabs)/explore', params: { city: c.code } })}
                style={({ pressed }) => [styles.cityCard, pressed && styles.pressed]}
              >
                <ImageBackground source={{ uri: img }} style={styles.cityCardBg} imageStyle={{ borderRadius: radius.lg }}>
                  <View style={styles.cityCardShade} />
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    {userLocation ? (
                      <View style={styles.cityCountPill}>
                        <Text style={styles.cityCountText}>
                          {formatDistanceLabel(approximateDistanceMeters(userLocation, c.center), locale)}
                        </Text>
                      </View>
                    ) : (
                      <View />
                    )}
                    <View style={styles.cityCountPill}>
                      <Text style={styles.cityCountText}>
                        {count} {locale === 'en' ? 'markets' : 'marchés'}
                      </Text>
                    </View>
                  </View>
                  <View>
                    <Text style={styles.cityCardName}>
                      {c.name} <Text style={{ color: colors.gold }}>{c.zhName}</Text>
                    </Text>
                    <Text style={styles.cityCardSpec} numberOfLines={1}>
                      {locale === 'en' ? c.specialtyEn : c.specialtyFr}
                    </Text>
                  </View>
                </ImageBackground>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Mobile Engagement Block #2: 1-Day Express Sourcing Routes */}
        <View style={styles.feedHeader}>
          <Text style={[styles.feedTitle, { color: tc.ink }]}>
            {locale === 'en' ? '1-day sourcing routes' : 'Itinéraires Express · 1 Jour'}
          </Text>
          <Pressable onPress={() => router.push('/planner')}>
            <Text style={[styles.more, { color: tc.emerald }]}>{locale === 'en' ? 'All 11 →' : 'Voir 11 →'}</Text>
          </Pressable>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalDeck}
        >
          {GUANGDONG_SOURCING_ROUTES.map((r) => (
            <Pressable
              key={r.id}
              onPress={() =>
                router.push({
                  pathname: '/planner',
                  params: { route: r.id }
                })
              }
              style={({ pressed }) => [
                styles.routeCard,
                { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: colors.gold },
                pressed && styles.pressed
              ]}
            >
              <View style={styles.routeTop}>
                <View style={styles.routeCityBadge}>
                  <Text style={styles.routeCityText}>
                    {r.cityCode ? formatCityLabel(r.cityCode) : 'Guangdong'}
                  </Text>
                </View>
                <Text style={styles.routeStopsText}>
                  {r.marketNumbers.length} {locale === 'en' ? 'stops' : 'arrêts'}
                </Text>
              </View>
              <Text style={[styles.routeTitle, { color: tc.ink }]} numberOfLines={1}>
                {locale === 'en' ? r.goalEn : r.goalFr}
              </Text>
              <Text style={[styles.routeTip, { color: tc.textSecondary }]} numberOfLines={2}>
                {locale === 'en' ? r.routeEn : r.routeFr}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Feed */}
        <View style={styles.feedHeader}>
          <Text style={[styles.feedTitle, { color: tc.ink }]}>
            {t.home.forYou} ({totalCount})
          </Text>
          <Pressable onPress={() => router.push({ pathname: '/(tabs)/explore', params: { city } })}>
            <Text style={[styles.more, { color: tc.emerald }]}>{t.home.more} →</Text>
          </Pressable>
        </View>
        <View style={styles.feed}>
          {columns.map((col, ci) => (
            <View key={ci} style={styles.feedColumn}>
              {col.map((item, i) =>
                item.kind === 'listing' ? (
                  <ListingCard
                    key={item.listing.id}
                    listing={item.listing}
                    tall={(i + ci) % 2 === 0}
                    locale={snapLoc}
                    tc={tc}
                    distanceLabel={
                      userLocation
                        ? formatDistanceLabel(
                            approximateDistanceMeters(userLocation, item.listing.coordinatesWgs84),
                            locale
                          )
                        : null
                    }
                    onPress={() => router.push(`/listings/${item.listing.slug}`)}
                  />
                ) : (
                  <GuideCard key={item.guide.id} guide={item.guide} label={t.home.guide} onPress={() => router.push(`/guides/${item.guide.slug}`)} />
                )
              )}
            </View>
          ))}
        </View>

        {nextCursor ? (
          <View style={styles.loadMoreWrap}>
            <Pressable
              onPress={() => void loadMoreHome()}
              disabled={loadingMore}
              style={({ pressed }) => [
                styles.loadMoreBtn,
                { backgroundColor: tc.white, borderColor: tc.emerald },
                pressed && styles.pressed
              ]}
              accessibilityRole="button"
            >
              <Text style={[styles.loadMoreText, { color: tc.emerald }]}>
                {loadingMore
                  ? locale === 'en'
                    ? 'Loading more…'
                    : 'Chargement…'
                  : locale === 'en'
                    ? `Load more (${listings.length} / ${totalCount})`
                    : `Charger plus (${listings.length} / ${totalCount})`}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

    </View>
  );
}

function ListingCard({
  listing,
  tall,
  locale,
  tc,
  distanceLabel,
  onPress
}: {
  listing: ListingPublicSummary;
  tall: boolean;
  locale: 'fr' | 'en';
  tc: ThemeColors;
  distanceLabel?: string | null;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }, pressed && styles.pressed]}>
      <View>
        <Image source={{ uri: getListingMedia(listing.categoryKey, listing.slug).imageUrl }} style={[styles.cardImage, { height: tall ? 190 : 140, backgroundColor: tc.line }]} />
        {distanceLabel ? (
          <View style={styles.cardDistancePill}>
            <Ionicons name="navigate" size={10} color={colors.gold} />
            <Text style={styles.cardDistanceText}>{distanceLabel}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.cardBody}>
        <View style={styles.badgeRow}>
          <MobileTrustBadge trustLevel={listing.trustLevel} locale={locale} />
          {listing.isSponsoredPlacement ? <MobileSponsoredPill locale={locale} /> : null}
        </View>
        <Text style={[styles.cardTitle, { color: tc.ink }]} numberOfLines={2}>
          {listing.commonName ?? listing.title}
        </Text>
        {typeof listing.averageScore === 'number' && (listing.reviewCount ?? 0) > 0 ? (
          <View style={styles.cardScoreRow}>
            <Ionicons name="star" size={11} color={colors.gold} />
            <Text style={styles.cardScoreText}>
              {listing.averageScore.toFixed(1)} / 5 ({listing.reviewCount})
            </Text>
          </View>
        ) : null}
        <Pressable
          onPress={(e) => {
            e.stopPropagation();
            void openAddressInPreferredMap(
              {
                name: listing.officialName,
                addressZh: listing.addressZh,
                wgs84: listing.coordinatesWgs84,
                gcj02: listing.coordinatesGcj02
              },
              locale
            );
          }}
          style={styles.cardMeta}
          accessibilityRole="button"
        >
          <Ionicons name="location-outline" size={12} color={colors.goldText} />
          <Text style={[styles.cardMetaText, { color: tc.emerald, fontWeight: '700' }]} numberOfLines={1}>
            {listing.districtName}
          </Text>
          <Ionicons name="open-outline" size={11} color={tc.emerald} />
        </Pressable>
      </View>
    </Pressable>
  );
}

function GuideCard({ guide, label, onPress }: { guide: GuideItem; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <ImageBackground source={{ uri: getGuideMedia(guide.cityCode).imageUrl }} style={styles.guideImage}>
        <View style={styles.guideShade} />
        <View style={styles.guideTag}>
          <Ionicons name="book" size={11} color={colors.ink} />
          <Text style={styles.guideTagText}>{label}</Text>
        </View>
        <Text style={styles.guideTitle} numberOfLines={3}>
          {guide.title}
        </Text>
      </ImageBackground>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.emerald },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingHorizontal: 12, paddingBottom: 14 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  logo: { width: 26, height: 26, borderRadius: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  brand: { fontSize: 18, fontWeight: '900', color: colors.white, letterSpacing: -0.4 },
  cityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 12,
    height: 32,
    borderRadius: radius.pill
  },
  cityText: { color: colors.white, fontWeight: '800', fontSize: 13 },
  sheet: { flex: 1, backgroundColor: colors.sand, borderTopLeftRadius: 24, borderTopRightRadius: 24 },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  dianpingCard: {
    marginHorizontal: 12,
    marginTop: 14,
    paddingHorizontal: 8,
    paddingVertical: 14,
    borderRadius: radius.xl,
    borderWidth: 1,
    ...shadow.card
  },
  dianpingRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dianpingCell: { flex: 1, alignItems: 'center', gap: 6 },
  dianpingSquircle: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dianpingSubSquircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  dianpingBadge: {
    position: 'absolute',
    top: -5,
    right: -6,
    backgroundColor: colors.gold,
    borderRadius: 999,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderWidth: 1.5,
    borderColor: '#FFFFFF'
  },
  dianpingBadgeText: { fontSize: 9, fontWeight: '900', color: colors.ink },
  dianpingLabel: { fontSize: 11, fontWeight: '700', textAlign: 'center', paddingHorizontal: 2 },
  searchCard: {
    marginHorizontal: 12,
    marginTop: 16,
    padding: 12,
    borderRadius: radius.xl,
    backgroundColor: colors.white,
    ...shadow.card
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 48,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.emerald,
    paddingLeft: 12,
    paddingRight: 4
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink, height: '100%' },
  searchButton: { height: 38, paddingHorizontal: 14, borderRadius: 10, backgroundColor: colors.emerald, alignItems: 'center', justifyContent: 'center' },
  searchButtonText: { color: colors.white, fontWeight: '800', fontSize: 14 },
  chip: { paddingHorizontal: 12, height: 30, borderRadius: radius.pill, backgroundColor: colors.sand, justifyContent: 'center' },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.textSecondary },
  quickRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, marginTop: 14 },
  quickCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.line
  },
  quickText: { fontSize: 13, fontWeight: '800', color: colors.ink },
  feedHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginTop: 22, marginBottom: 10 },
  feedTitle: { fontSize: 19, fontWeight: '900', color: colors.ink, letterSpacing: -0.3 },
  more: { fontSize: 13, fontWeight: '800', color: colors.emerald },
  feed: { flexDirection: 'row', gap: 8, paddingHorizontal: 12 },
  feedColumn: { flex: 1, gap: 8 },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    borderTopWidth: 3,
    borderTopColor: colors.emerald,
    overflow: 'hidden',
    ...shadow.card
  },
  cardImage: { width: '100%', backgroundColor: colors.line },
  cardDistancePill: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(6,78,59,0.92)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill
  },
  cardDistanceText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF' },
  cardBody: { padding: 10, gap: 6 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink, lineHeight: 19 },
  cardScoreRow: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill
  },
  cardScoreText: { fontSize: 11, fontWeight: '800', color: '#92400E' },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  cardMetaText: { flex: 1, fontSize: 12, color: colors.textMuted },
  guideImage: { height: 230, justifyContent: 'flex-end', padding: 12 },
  guideShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11,31,23,0.45)' },
  guideTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.gold,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill
  },
  guideTagText: { fontSize: 11, fontWeight: '800', color: colors.ink },
  guideTitle: { fontSize: 16, fontWeight: '900', color: colors.white, lineHeight: 21 },
  horizontalDeck: { paddingHorizontal: 14, gap: 10, paddingBottom: 4 },
  cityCard: { width: 196, height: 120, borderRadius: radius.lg, overflow: 'hidden', ...shadow.card },
  cityCardBg: { flex: 1, justifyContent: 'space-between', padding: 10 },
  cityCardShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11,31,23,0.48)' },
  cityCountPill: {
    alignSelf: 'flex-end',
    backgroundColor: 'rgba(6,78,59,0.9)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill
  },
  cityCountText: { fontSize: 10, fontWeight: '800', color: colors.gold },
  cityCardName: { fontSize: 14, fontWeight: '900', color: colors.white },
  cityCardSpec: { fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  routeCard: {
    width: 224,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderTopWidth: 3,
    padding: 12,
    gap: 6,
    ...shadow.card
  },
  routeTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  routeCityBadge: {
    backgroundColor: colors.emerald,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill
  },
  routeCityText: { fontSize: 10, fontWeight: '800', color: colors.white },
  routeStopsText: { fontSize: 10, fontWeight: '800', color: '#92400E' },
  routeTitle: { fontSize: 13, fontWeight: '900' },
  routeTip: { fontSize: 11, lineHeight: 16 },
  loadMoreWrap: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8 },
  loadMoreBtn: {
    borderWidth: 1.5,
    borderRadius: radius.pill,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  loadMoreText: { fontSize: 13, fontWeight: '800' }
});
