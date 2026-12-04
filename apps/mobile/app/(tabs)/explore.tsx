import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Image,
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
import { getListingMedia } from '@afrolink/config/media';
import { getDictionary } from '@afrolink/i18n';
import type { InitialCategoryKey, ListingPublicSummary } from '@afrolink/schemas';
import {
  MobileOfflineBanner,
  MobileSponsoredPill,
  MobileTrustBadge
} from '@afrolink/ui-mobile';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { useAppTheme } from '../../src/theme';

type CityFilter = '' | 'guangzhou' | 'foshan';
type CategoryFilter = '' | InitialCategoryKey;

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

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/** Same filters as the API, applied to the offline snapshot. */
function filterOffline(
  items: ListingPublicSummary[],
  filters: { query: string; city: CityFilter; category: CategoryFilter }
): ListingPublicSummary[] {
  const q = normalize(filters.query.trim());
  return items.filter((item) => {
    if (filters.city && item.cityCode !== filters.city) return false;
    if (filters.category && item.categoryKey !== filters.category) return false;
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
  const { colors: tc, isDark } = useAppTheme();
  const dict = getDictionary(locale);
  const snapshot = PILOT_LISTINGS_SNAPSHOT[locale === 'en' ? 'en' : 'fr'];

  // Opened from the home tiles / search with ?category=, ?city= or ?q=.
  const params = useLocalSearchParams<{ q?: string; city?: string; category?: string }>();
  const [query, setQuery] = useState(params.q ?? '');
  const [city, setCity] = useState<CityFilter>(params.city === 'guangzhou' || params.city === 'foshan' ? params.city : '');
  const [category, setCategory] = useState<CategoryFilter>(
    CATEGORY_KEYS.includes(params.category as InitialCategoryKey) ? (params.category as CategoryFilter) : ''
  );

  useEffect(() => {
    if (params.q !== undefined) setQuery(params.q);
    if (params.city !== undefined) setCity(params.city === 'guangzhou' || params.city === 'foshan' ? params.city : '');
    if (params.category !== undefined) {
      setCategory(CATEGORY_KEYS.includes(params.category as InitialCategoryKey) ? (params.category as CategoryFilter) : '');
    }
  }, [params.q, params.city, params.category]);
  const [items, setItems] = useState<ListingPublicSummary[]>(snapshot);
  const [refreshing, setRefreshing] = useState(false);

  // Phones get 2 columns, small tablets and foldables 3, large tablets 4.
  const columns = width >= 1100 ? 4 : width >= 700 ? 3 : 2;

  const loadListings = useCallback(async () => {
    setRefreshing(true);
    try {
      const params = new URLSearchParams({ locale });
      if (query.trim()) params.set('q', query.trim());
      if (city) params.set('city', city);
      if (category) params.set('category', category);
      const res = await mobileApiRequest<{ items?: ListingPublicSummary[] }>(
        `/catalog/listings?${params.toString()}`
      );
      if (!res.ok || !Array.isArray(res.data.items)) {
        throw new Error(`catalog request failed: ${res.status}`);
      }
      setItems(res.data.items);
      setOffline(false);
    } catch {
      setOffline(true);
      setItems(filterOffline(snapshot, { query, city, category }));
    } finally {
      setRefreshing(false);
    }
  }, [locale, query, city, category, snapshot, setOffline]);

  useEffect(() => {
    void loadListings();
    // Typing only searches on submit; city and category chips reload immediately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, city, category, params.q]);

  const cityLabel = (c: CityFilter) =>
    c === '' ? (locale === 'fr' ? 'Les 2 villes' : 'Both cities') : c === 'guangzhou' ? 'Guangzhou' : 'Foshan';

  const categoryChips = useMemo(
    () => [
      { key: '' as CategoryFilter, label: locale === 'fr' ? 'Tout' : 'All' },
      ...CATEGORY_KEYS.map((key) => ({ key: key as CategoryFilter, label: dict.categories[key] }))
    ],
    [dict, locale]
  );

  const resetFilters = () => {
    setQuery('');
    setCity('');
    setCategory('');
  };

  return (
    <View style={[styles.container, { backgroundColor: tc.sand }]}>
      <MobileOfflineBanner visible={isOffline} locale={locale} />

      <View style={[styles.header, { backgroundColor: isDark ? tc.emeraldDeep : '#064E3B' }]}>
        <View style={[styles.topRow, { paddingTop: insets.top }]}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/home'))}
            hitSlop={12}
            style={styles.pillBtn}
            accessibilityRole="button"
            accessibilityLabel={locale === 'fr' ? 'Retour' : 'Back'}
          >
            <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.brand}>{dict.nav.explore}</Text>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => setLocale(locale === 'fr' ? 'en' : 'fr')}
              style={styles.pillBtn}
              accessibilityRole="button"
            >
              <Text style={styles.pillBtnText}>{locale === 'fr' ? 'EN' : 'FR'}</Text>
            </Pressable>
          </View>
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void loadListings()}
          placeholder={
            locale === 'fr'
              ? 'Marché, fret, hôtel, Canaan, Baiyun, Lecong…'
              : 'Market, freight, hotel, Canaan, Baiyun, Lecong…'
          }
          placeholderTextColor={tc.placeholder}
          returnKeyType="search"
          style={[styles.searchInput, { backgroundColor: tc.white, color: tc.ink }]}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {(['', 'guangzhou', 'foshan'] as const).map((c) => {
            const active = city === c;
            return (
              <Pressable
                key={c || 'all-cities'}
                onPress={() => setCity(c)}
                style={[styles.chip, active && styles.chipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{cityLabel(c)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {categoryChips.map(({ key, label }) => {
            const active = category === key;
            return (
              <Pressable
                key={key || 'all-categories'}
                onPress={() => setCategory(key)}
                style={[styles.categoryChip, active && styles.categoryChipActive]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <Text style={[styles.categoryChipText, active && styles.categoryChipTextActive]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        key={`grid-${columns}`}
        data={items}
        keyExtractor={(item) => item.id}
        numColumns={columns}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.gridContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void loadListings()} />
        }
        ListHeaderComponent={
          <Text style={[styles.resultCount, { color: tc.textMuted }]}>
            {locale === 'fr'
              ? `${items.length} adresse${items.length > 1 ? 's' : ''}`
              : `${items.length} place${items.length > 1 ? 's' : ''}`}
          </Text>
        }
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={[styles.emptyTitle, { color: tc.ink }]}>
              {locale === 'fr' ? 'Aucune adresse ne correspond' : 'No place matches'}
            </Text>
            <Text style={[styles.emptyText, { color: tc.textSecondary }]}>
              {locale === 'fr'
                ? 'Essayez un autre mot (ex. « fret », « Canaan ») ou retirez un filtre.'
                : 'Try another word (e.g. “freight”, “Canaan”) or remove a filter.'}
            </Text>
            <Pressable onPress={resetFilters} style={styles.emptyButton} accessibilityRole="button">
              <Text style={styles.emptyButtonText}>
                {locale === 'fr' ? 'Réinitialiser les filtres' : 'Reset filters'}
              </Text>
            </Pressable>
          </View>
        }
        renderItem={({ item }) => {
          const media = getListingMedia(item.categoryKey);
          return (
            <Pressable
              onPress={() => router.push(`/listings/${item.slug}`)}
              style={[
                styles.card,
                {
                  maxWidth: `${100 / columns}%` as `${number}%`,
                  backgroundColor: tc.white,
                  borderColor: tc.line,
                  borderTopWidth: 3,
                  borderTopColor: tc.emerald
                }
              ]}
              accessibilityRole="button"
              accessibilityLabel={item.title}
            >
              <View style={styles.cardImageWrap}>
                <Image
                  source={{ uri: media.imageUrl }}
                  style={styles.cardImage}
                  resizeMode="cover"
                  accessibilityLabel={locale === 'fr' ? media.altFr : media.altEn}
                />
                <View style={styles.cardImageLabel}>
                  <Text numberOfLines={1} style={styles.cardImageLabelText}>
                    {dict.categories[item.categoryKey]}
                  </Text>
                </View>
              </View>
              <View style={styles.cardBody}>
                <View style={styles.badgeWrap}>
                  <MobileTrustBadge trustLevel={item.trustLevel} locale={locale} />
                  {item.isSponsoredPlacement ? <MobileSponsoredPill locale={locale} /> : null}
                </View>
                <Text numberOfLines={2} style={[styles.cardTitle, { color: tc.ink }]}>
                  {item.title}
                </Text>
                <Text numberOfLines={1} style={[styles.cardMeta, { color: tc.textMuted }]}>
                  {item.cityCode === 'guangzhou' ? 'Guangzhou' : 'Foshan'} · {item.districtName}
                </Text>
                <Text numberOfLines={2} style={[styles.cardSummary, { color: tc.textSecondary }]}>
                  {item.summary}
                </Text>
                <Text style={[styles.cardLangs, { color: tc.emerald }]}>{item.spokenLanguages.join(' · ').toUpperCase()}</Text>
              </View>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F5EE' },
  header: {
    backgroundColor: '#064E3B',
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 10
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { color: '#ECFDF5', fontSize: 16, fontWeight: '900' },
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
  accentPill: { backgroundColor: '#FBBF24' },
  accentPillText: { color: '#0B1F17', fontSize: 12, fontWeight: '800' },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0B1F17'
  },
  chipsRow: { gap: 6 },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999
  },
  chipActive: { backgroundColor: '#FBBF24' },
  chipText: { color: '#D1FAE5', fontSize: 12, fontWeight: '700' },
  chipTextActive: { color: '#0B1F17' },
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
  gridContent: { padding: 10, gap: 10, flexGrow: 1 },
  gridRow: { gap: 10 },
  resultCount: { fontSize: 12, fontWeight: '700', color: '#5F6E66', marginBottom: 2, marginLeft: 2 },
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E7DC',
    overflow: 'hidden'
  },
  cardImageWrap: { height: 110, backgroundColor: '#0B1F17' },
  cardImage: { width: '100%', height: '100%' },
  cardImageLabel: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    right: 8,
    alignSelf: 'flex-start'
  },
  cardImageLabelText: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(6,78,59,0.88)',
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden'
  },
  cardBody: { padding: 10, gap: 4 },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cardTitle: { fontSize: 14, fontWeight: '800', color: '#0B1F17', marginTop: 2 },
  cardMeta: { fontSize: 11, fontWeight: '600', color: '#5F6E66' },
  cardSummary: { fontSize: 12, color: '#4B5B53', lineHeight: 16 },
  cardLangs: { fontSize: 10, fontWeight: '700', color: '#047857', marginTop: 4 },
  emptyState: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 24, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#0B1F17' },
  emptyText: { fontSize: 13, color: '#4B5B53', textAlign: 'center', lineHeight: 18 },
  emptyButton: {
    marginTop: 6,
    backgroundColor: '#064E3B',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999
  },
  emptyButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' }
});
