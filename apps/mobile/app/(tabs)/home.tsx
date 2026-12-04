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
import { formatCityLabel, GUANGDONG_CITIES, type GuangdongCityKey } from '@afrolink/config/guangdong';
import { getGuideMedia, getListingMedia } from '@afrolink/config/media';
import type { InitialCategoryKey, ListingPublicSummary } from '@afrolink/schemas';
import { MobileOfflineBanner, MobileSponsoredPill, MobileTrustBadge } from '@afrolink/ui-mobile';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import { getAppDictionary } from '../../src/i18n';
import { mobileApiRequest } from '../../src/services/api';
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
  { key: 'offices', icon: 'business-outline' },
  { key: 'restaurants', icon: 'restaurant-outline' },
  { key: 'business_services', icon: 'briefcase-outline' },
  { key: 'guides', icon: 'book-outline' },
  { key: 'trips', icon: 'map-outline' }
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
  const { colors: tc, isDark } = useAppTheme();
  const t = getAppDictionary(locale);

  const [city, setCity] = useState<'' | GuangdongCityKey>('');
  const cycleCity = () => {
    const order: Array<'' | GuangdongCityKey> = ['', ...GUANGDONG_CITIES.map((c) => c.code)];
    const nextIdx = (order.indexOf(city) + 1) % order.length;
    setCity(order[nextIdx] ?? '');
  };
  const [query, setQuery] = useState('');
  const [listings, setListings] = useState<ListingPublicSummary[]>(PILOT_LISTINGS_SNAPSHOT[locale]);
  const [guides, setGuides] = useState<GuideItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const params = new URLSearchParams({ locale });
      if (city) params.set('city', city);
      const [l, g] = await Promise.all([
        mobileApiRequest<{ items?: ListingPublicSummary[] }>(`/catalog/listings?${params.toString()}`),
        mobileApiRequest<{ items?: GuideItem[] }>(`/guides?${params.toString()}`)
      ]);
      if (!l.ok || !Array.isArray(l.data.items)) throw new Error('catalog');
      setListings(l.data.items);
      setGuides(g.ok && Array.isArray(g.data.items) ? g.data.items : []);
      setOffline(false);
    } catch {
      setOffline(true);
      setListings(PILOT_LISTINGS_SNAPSHOT[locale].filter((x) => !city || x.cityCode === city));
    } finally {
      setRefreshing(false);
    }
  }, [city, locale, setOffline]);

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
    if (key === 'trips') return router.push('/(tabs)/saved');
    router.push({ pathname: '/(tabs)/explore', params: { category: key, city } });
  };

  const search = (q = query) => router.push({ pathname: '/(tabs)/explore', params: { q, city } });

  return (
    <View style={[styles.root, { backgroundColor: isDark ? tc.emeraldDeep : colors.emerald }]}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <View style={styles.brandRow}>
          <Image source={LOGO} style={styles.logo} />
          <Text style={styles.brand}>AfroLink</Text>
        </View>
        <Pressable
          onPress={cycleCity}
          style={styles.cityPill}
          accessibilityRole="button"
        >
          <Ionicons name="location" size={14} color={colors.gold} />
          <Text style={styles.cityText}>{city ? formatCityLabel(city) : 'Guangdong'}</Text>
          <Ionicons name="chevron-down" size={13} color={colors.white} />
        </Pressable>
      </View>

      <ScrollView
        style={[styles.sheet, { backgroundColor: tc.sand }]}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load()} tintColor={tc.emerald} />}
      >
        <MobileOfflineBanner visible={isOffline} locale={locale} />

        {/* Big photo tiles */}
        <View style={styles.bigTiles}>
          {BIG_TILES.map((tile) => (
            <Pressable key={tile.key} onPress={() => openCategory(tile.key)} style={({ pressed }) => [styles.bigTile, pressed && styles.pressed]}>
              <ImageBackground source={{ uri: getListingMedia(tile.key).imageUrl }} style={styles.bigTileImage} imageStyle={{ borderRadius: radius.lg }}>
                <View style={styles.bigTileShade} />
                <Ionicons name={tile.icon} size={22} color={colors.white} />
                <Text style={styles.bigTileText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
                  {t.tiles[tile.key]}
                </Text>
              </ImageBackground>
            </Pressable>
          ))}
        </View>

        {/* Icon shortcuts */}
        <View style={styles.smallTiles}>
          {SMALL_TILES.map((tile) => (
            <Pressable key={tile.key} onPress={() => openCategory(tile.key)} style={({ pressed }) => [styles.smallTile, pressed && styles.pressed]}>
              <View style={[styles.smallIcon, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Ionicons name={tile.icon} size={22} color={tc.emerald} />
              </View>
              <Text style={[styles.smallText, { color: tc.ink }]} numberOfLines={1}>
                {t.tiles[tile.key]}
              </Text>
            </Pressable>
          ))}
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
              { k: 'map', icon: 'navigate', go: () => router.push({ pathname: '/(tabs)/explore', params: { city } }) }
            ] as Array<{ k: keyof typeof t.home.quick; icon: IconName; go: () => void }>
          ).map((q) => (
            <Pressable key={q.k} onPress={q.go} style={({ pressed }) => [styles.quickCard, { backgroundColor: tc.white, borderColor: tc.line }, pressed && styles.pressed]}>
              <Text style={[styles.quickText, { color: tc.ink }]}>{t.home.quick[q.k]}</Text>
              <Ionicons name={q.icon} size={22} color={colors.gold} />
            </Pressable>
          ))}
        </View>

        {/* Feed */}
        <View style={styles.feedHeader}>
          <Text style={[styles.feedTitle, { color: tc.ink }]}>{t.home.forYou}</Text>
          <Pressable onPress={() => router.push({ pathname: '/(tabs)/explore', params: { city } })}>
            <Text style={[styles.more, { color: tc.emerald }]}>{t.home.more}</Text>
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
                    locale={locale}
                    tc={tc}
                    onPress={() => router.push(`/listings/${item.listing.slug}`)}
                  />
                ) : (
                  <GuideCard key={item.guide.id} guide={item.guide} label={t.home.guide} onPress={() => router.push(`/guides/${item.guide.slug}`)} />
                )
              )}
            </View>
          ))}
        </View>
      </ScrollView>

    </View>
  );
}

function ListingCard({
  listing,
  tall,
  locale,
  tc,
  onPress
}: {
  listing: ListingPublicSummary;
  tall: boolean;
  locale: 'fr' | 'en';
  tc: ThemeColors;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }, pressed && styles.pressed]}>
      <Image source={{ uri: getListingMedia(listing.categoryKey).imageUrl }} style={[styles.cardImage, { height: tall ? 190 : 140, backgroundColor: tc.line }]} />
      <View style={styles.cardBody}>
        <View style={styles.badgeRow}>
          <MobileTrustBadge trustLevel={listing.trustLevel} locale={locale} />
          {listing.isSponsoredPlacement ? <MobileSponsoredPill locale={locale} /> : null}
        </View>
        <Text style={[styles.cardTitle, { color: tc.ink }]} numberOfLines={2}>
          {listing.commonName ?? listing.title}
        </Text>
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 18 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 30, height: 30, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)' },
  brand: { fontSize: 22, fontWeight: '900', color: colors.white, letterSpacing: -0.4 },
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
  bigTiles: { flexDirection: 'row', gap: 8, paddingHorizontal: 12, paddingTop: 14 },
  bigTile: { flex: 1, height: 84, borderRadius: radius.lg, ...shadow.card },
  bigTileImage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, overflow: 'hidden', borderRadius: radius.lg },
  bigTileShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(6,78,59,0.62)', borderRadius: radius.lg },
  bigTileText: { color: colors.white, fontSize: 12, fontWeight: '800', paddingHorizontal: 4 },
  smallTiles: { flexDirection: 'row', paddingHorizontal: 8, paddingTop: 14 },
  smallTile: { flex: 1, alignItems: 'center', gap: 6 },
  smallIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line
  },
  smallText: { fontSize: 12, fontWeight: '600', color: colors.ink },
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
  cardBody: { padding: 10, gap: 6 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: colors.ink, lineHeight: 19 },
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
  guideTitle: { fontSize: 16, fontWeight: '900', color: colors.white, lineHeight: 21 }
});
