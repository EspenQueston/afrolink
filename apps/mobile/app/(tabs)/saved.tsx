import React, { useCallback, useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getDictionary } from '@afrolink/i18n';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import { useLiveForegroundSync } from '../../src/hooks/use-live-sync';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

interface FavRow {
  listingId: string;
  slug?: string;
  title?: string;
  collectionName: string;
}

interface TripRow {
  id: string;
  title: string;
  startDate?: string | null;
  endDate?: string | null;
  items: Array<{ id: string; listingId?: string }>;
}

export default function MobileSavedTripsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc, isDark } = useAppTheme();
  const dict = getDictionary(locale);
  const isEn = locale === 'en';

  const [tab, setTab] = useState<'trips' | 'favorites'>('trips');
  const [favorites, setFavorites] = useState<FavRow[]>([]);
  const [trips, setTrips] = useState<TripRow[]>([]);
  const [activeCollection, setActiveCollection] = useState<string>('ALL');
  const [customLists, setCustomLists] = useState<string[]>([]);
  const [showNewList, setShowNewList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [movingId, setMovingId] = useState<string | null>(null);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const collections = useMemo(
    () => Array.from(new Set([...favorites.map((f) => f.collectionName), ...customLists])),
    [favorites, customLists]
  );

  const filteredFavorites = useMemo(
    () =>
      activeCollection === 'ALL'
        ? favorites
        : favorites.filter((f) => f.collectionName === activeCollection),
    [favorites, activeCollection]
  );

  const createList = () => {
    const trimmed = newListName.trim();
    if (!trimmed) return;
    if (!collections.includes(trimmed)) {
      setCustomLists((prev) => [...prev, trimmed]);
    }
    setActiveCollection(trimmed);
    setNewListName('');
    setShowNewList(false);
  };

  const moveFavoriteToList = async (listingId: string, collectionName: string) => {
    setMovingId(null);
    setFavorites((prev) =>
      prev.map((f) => (f.listingId === listingId ? { ...f, collectionName } : f))
    );
    try {
      await mobileApiRequest('/favorites', {
        method: 'POST',
        body: { listingId, collectionName },
        idempotencyPrefix: 'mob-fav-mv'
      });
    } catch {
      void load();
    }
  };

  const listingNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of PILOT_LISTINGS_SNAPSHOT[isEn ? 'en' : 'fr']) {
      map.set(item.id, item.commonName ?? item.title);
    }
    return map;
  }, [isEn]);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [fRes, tRes] = await Promise.all([
        mobileApiRequest<{ items?: FavRow[] }>(`/favorites?locale=${locale}`),
        mobileApiRequest<{ items?: TripRow[] }>('/trips')
      ]);
      if (fRes.status === 401 || tRes.status === 401) {
        setNeedsAuth(true);
        return;
      }
      setNeedsAuth(false);
      setFavorites(fRes.data.items ?? []);
      setTrips(tRes.data.items ?? []);
    } catch {
      // Offline resilient
    } finally {
      setRefreshing(false);
    }
  }, [locale]);

  const removeFavorite = async (listingId: string) => {
    setFavorites((prev) => prev.filter((f) => f.listingId !== listingId));
    try {
      await mobileApiRequest(`/favorites?listingId=${encodeURIComponent(listingId)}`, {
        method: 'DELETE',
        idempotencyPrefix: 'mob-saved-del'
      });
    } catch {
      void load();
    }
  };

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useLiveForegroundSync(load);

  return (
    <ScrollView
      style={{ backgroundColor: tc.sand }}
      contentContainerStyle={[
        styles.container,
        { backgroundColor: tc.sand, paddingTop: insets.top + 12, paddingBottom: 40 }
      ]}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void load()} tintColor={tc.emerald} />
      }
    >
      {/* Clean Header — Single Primary CTA */}
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: tc.ink }]}>{dict.nav.saved}</Text>
        {!needsAuth ? (
          <Pressable
            onPress={() => router.push('/planner')}
            style={[styles.newBtn, { backgroundColor: isDark ? colors.gold : colors.emerald }]}
            accessibilityRole="button"
          >
            <Ionicons name="navigate" size={14} color={isDark ? colors.ink : '#FFFFFF'} />
            <Text style={[styles.primaryText, { color: isDark ? colors.ink : '#FFFFFF' }]}>
              {isEn ? 'Plan 1–7d' : 'Planifier 1–7j'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {needsAuth ? (
        <View style={[styles.authBox, { backgroundColor: tc.white, borderColor: tc.line }]}>
          <Text style={[styles.body, { color: tc.textSecondary }]}>
            {isEn
              ? 'Sign in to sync your saved places and itineraries.'
              : 'Connectez-vous pour synchroniser vos favoris et itinéraires.'}
          </Text>
          <Pressable
            onPress={() => router.push('/(auth)/sign-in')}
            style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
          >
            <Text style={styles.primaryText}>{isEn ? 'Sign in →' : 'Se connecter →'}</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* Clean 2-Tab Segmented Switcher */}
          <View style={[styles.tabBar, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Pressable
              onPress={() => setTab('trips')}
              style={[styles.tabBtn, tab === 'trips' && { backgroundColor: tc.emerald }]}
            >
              <Text style={[styles.tabText, { color: tab === 'trips' ? '#FFFFFF' : tc.textSecondary }]}>
                {isEn ? `Itineraries (${trips.length})` : `Itinéraires (${trips.length})`}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTab('favorites')}
              style={[styles.tabBtn, tab === 'favorites' && { backgroundColor: tc.emerald }]}
            >
              <Text style={[styles.tabText, { color: tab === 'favorites' ? '#FFFFFF' : tc.textSecondary }]}>
                {isEn ? `Favorites (${favorites.length})` : `Favoris (${favorites.length})`}
              </Text>
            </Pressable>
          </View>

          {tab === 'trips' ? (
            trips.length === 0 ? (
              <Pressable
                onPress={() => router.push('/planner')}
                style={[styles.emptyCard, { backgroundColor: tc.white, borderColor: tc.line }]}
              >
                <Ionicons name="map-outline" size={24} color={tc.emerald} />
                <Text style={[styles.favTitle, { color: tc.ink }]}>
                  {isEn ? 'Create your first itinerary' : 'Créez votre premier itinéraire'}
                </Text>
                <Text style={[styles.body, { color: tc.textMuted }]}>
                  {isEn
                    ? 'Generate a 1–7 day optimized route with Amap links and Chinese driver cards.'
                    : 'Générez un parcours 1–7 jours optimisé avec liens Amap et adresses chauffeur.'}
                </Text>
              </Pressable>
            ) : (
              <View style={{ gap: 10 }}>
                {trips.map((t) => {
                  const previewNames = t.items
                    .map((it) => (it.listingId ? listingNameById.get(it.listingId) : undefined))
                    .filter((n): n is string => Boolean(n))
                    .slice(0, 3);
                  return (
                    <Pressable
                      key={t.id}
                      onPress={() => router.push(`/trips/${t.id}`)}
                      style={[
                        styles.tripCard,
                        { backgroundColor: tc.white, borderColor: tc.line }
                      ]}
                    >
                      <View style={[styles.tripIconBox, { backgroundColor: tc.emeraldSoft }]}>
                        <Ionicons name="map" size={18} color={tc.emerald} />
                      </View>
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={styles.tripTitleRow}>
                          <Text numberOfLines={1} style={[styles.favTitle, { color: tc.ink, flex: 1 }]}>
                            {t.title}
                          </Text>
                          <View style={[styles.countPill, { backgroundColor: tc.sand }]}>
                            <Text style={[styles.countPillText, { color: tc.emerald }]}>
                              {t.items.length} {isEn ? 'stops' : 'étapes'}
                            </Text>
                          </View>
                        </View>
                        {previewNames.length > 0 ? (
                          <Text numberOfLines={1} style={[styles.previewText, { color: tc.textSecondary }]}>
                            {previewNames.join(' · ')}
                            {t.items.length > previewNames.length ? '…' : ''}
                          </Text>
                        ) : (
                          <Text style={[styles.previewText, { color: tc.textMuted }]}>
                            {isEn ? 'Offline ready' : 'Prêt hors ligne'}
                            {t.startDate ? ` · ${t.startDate}` : ''}
                          </Text>
                        )}
                      </View>
                      <Ionicons name="chevron-forward" size={18} color={tc.textMuted} />
                    </Pressable>
                  );
                })}
              </View>
            )
          ) : (
            <View style={{ gap: 10 }}>
              {/* Named Favorite Lists Bar */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
              >
                <Pressable
                  onPress={() => setActiveCollection('ALL')}
                  style={[
                    styles.listPill,
                    {
                      backgroundColor: activeCollection === 'ALL' ? tc.emerald : tc.white,
                      borderColor: activeCollection === 'ALL' ? tc.emerald : tc.line
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.listPillText,
                      { color: activeCollection === 'ALL' ? '#FFFFFF' : tc.ink }
                    ]}
                  >
                    {isEn ? 'All' : 'Tout'}
                  </Text>
                </Pressable>
                {collections.map((c) => {
                  const active = activeCollection === c;
                  return (
                    <Pressable
                      key={c}
                      onPress={() => setActiveCollection(c)}
                      style={[
                        styles.listPill,
                        {
                          backgroundColor: active ? tc.emerald : tc.white,
                          borderColor: active ? tc.emerald : tc.line
                        }
                      ]}
                    >
                      <Text style={[styles.listPillText, { color: active ? '#FFFFFF' : tc.ink }]}>
                        {c}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  onPress={() => setShowNewList((v) => !v)}
                  style={[
                    styles.listPill,
                    { backgroundColor: tc.emeraldSoft, borderColor: tc.emerald }
                  ]}
                >
                  <Text style={[styles.listPillText, { color: tc.emerald }]}>
                    {isEn ? '+ List' : '+ Liste'}
                  </Text>
                </Pressable>
              </ScrollView>

              {showNewList ? (
                <View style={styles.newListRow}>
                  <TextInput
                    value={newListName}
                    onChangeText={setNewListName}
                    placeholder={isEn ? 'e.g. Textile Markets, Hotels...' : 'Ex : Marchés Textile, Hôtels...'}
                    placeholderTextColor={tc.textMuted}
                    maxLength={40}
                    style={[
                      styles.newListInput,
                      { backgroundColor: tc.white, borderColor: tc.line, color: tc.ink }
                    ]}
                  />
                  <Pressable
                    onPress={createList}
                    style={[styles.newListBtn, { backgroundColor: colors.emerald }]}
                  >
                    <Text style={styles.primaryText}>{isEn ? 'Add' : 'Créer'}</Text>
                  </Pressable>
                </View>
              ) : null}

              {filteredFavorites.length === 0 ? (
                <View style={[styles.emptyCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
                  <Ionicons name="heart-outline" size={22} color={tc.emerald} />
                  <Text style={[styles.favTitle, { color: tc.ink }]}>
                    {activeCollection === 'ALL'
                      ? isEn
                        ? 'No favorites yet'
                        : 'Aucun favori'
                      : isEn
                        ? `Empty list “${activeCollection}”`
                        : `Liste « ${activeCollection} » vide`}
                  </Text>
                </View>
              ) : (
                <View style={styles.twoCol}>
                  {filteredFavorites.map((fav) => (
                    <View
                      key={fav.listingId}
                      style={[
                        styles.favCard,
                        { backgroundColor: tc.white, borderColor: tc.line }
                      ]}
                    >
                      <View style={styles.favCardHead}>
                        <Pressable
                          onPress={() =>
                            setMovingId((cur) => (cur === fav.listingId ? null : fav.listingId))
                          }
                          style={[styles.folderBadge, { backgroundColor: tc.emeraldSoft }]}
                        >
                          <Text style={[styles.tag, { color: tc.emerald }]} numberOfLines={1}>
                            {fav.collectionName} ▾
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => void removeFavorite(fav.listingId)}
                          hitSlop={8}
                          accessibilityRole="button"
                          accessibilityLabel={isEn ? 'Remove favorite' : 'Retirer des favoris'}
                        >
                          <Ionicons name="heart" size={16} color={colors.gold} />
                        </Pressable>
                      </View>
                      {movingId === fav.listingId && collections.length > 0 ? (
                        <View style={styles.moveWrap}>
                          {collections.map((c) => (
                            <Pressable
                              key={c}
                              onPress={() => void moveFavoriteToList(fav.listingId, c)}
                              style={[
                                styles.moveChip,
                                {
                                  backgroundColor:
                                    c === fav.collectionName ? tc.emerald : tc.sand
                                }
                              ]}
                            >
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.moveChipText,
                                  { color: c === fav.collectionName ? '#FFFFFF' : tc.ink }
                                ]}
                              >
                                {c}
                              </Text>
                            </Pressable>
                          ))}
                        </View>
                      ) : null}
                      <Pressable onPress={() => router.push(`/listings/${fav.slug ?? fav.listingId}`)}>
                        <Text numberOfLines={2} style={[styles.favTitle, { color: tc.ink }]}>
                          {fav.title ?? listingNameById.get(fav.listingId) ?? fav.slug}
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 12, flexGrow: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 20, fontWeight: '900' },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    padding: 4,
    gap: 4
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center'
  },
  tabText: { fontSize: 12, fontWeight: '800' },
  body: { fontSize: 12, lineHeight: 18 },
  authBox: { padding: 16, borderRadius: 16, borderWidth: 1, gap: 12 },
  emptyCard: { padding: 18, borderRadius: 16, borderWidth: 1, gap: 6, alignItems: 'flex-start' },
  primaryBtn: { paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  favCard: {
    width: '48.5%',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    gap: 6
  },
  favCardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  tag: { fontSize: 10, fontWeight: '700' },
  favTitle: { fontSize: 14, fontWeight: '800' },
  tripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1
  },
  tripIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  tripTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  countPill: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  countPillText: { fontSize: 10, fontWeight: '800' },
  previewText: { fontSize: 12, fontWeight: '500' },
  listPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6
  },
  listPillText: { fontSize: 11, fontWeight: '800' },
  newListRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  newListInput: {
    flex: 1,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 12
  },
  newListBtn: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center'
  },
  folderBadge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: '78%'
  },
  moveWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  moveChip: {
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3
  },
  moveChipText: { fontSize: 10, fontWeight: '700' }
});
