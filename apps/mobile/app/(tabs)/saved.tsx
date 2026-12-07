import React, { useCallback, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getDictionary } from '@afrolink/i18n';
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
  items: Array<{ id: string }>;
}

export default function MobileSavedTripsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const dict = getDictionary(locale);
  const isEn = locale === 'en';

  const [favorites, setFavorites] = useState<FavRow[]>([]);
  const [trips, setTrips] = useState<TripRow[]>([]);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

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
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load()} tintColor={tc.emerald} />}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: tc.ink }]}>{dict.nav.saved}</Text>
        {!needsAuth ? (
          <Pressable
            onPress={() => router.push('/trips/new')}
            style={[styles.newBtn, { backgroundColor: colors.emerald }]}
            accessibilityRole="button"
          >
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.primaryText}>{isEn ? 'New Trip' : 'Nouveau Trip'}</Text>
          </Pressable>
        ) : null}
      </View>

      {needsAuth ? (
        <View style={[styles.authBox, { backgroundColor: tc.white, borderColor: tc.line }]}>
          <Text style={[styles.body, { color: tc.textSecondary }]}>
            {isEn
              ? 'Sign in to sync your favorites and offline Sourcing Trips.'
              : 'Connectez-vous pour synchroniser vos favoris et parcours Sourcing Trip.'}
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
          <Text style={[styles.sectionTitle, { color: tc.ink }]}>
            {isEn ? `Favorites (${favorites.length})` : `Favoris (${favorites.length})`}
          </Text>
          {favorites.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <Text style={[styles.body, { color: tc.textMuted }]}>
                {isEn ? 'No saved places yet. Explore markets and tap Save.' : 'Aucun favori pour le moment. Enregistrez vos adresses depuis Explorer.'}
              </Text>
            </View>
          ) : (
            <View style={styles.twoCol}>
              {favorites.map((fav) => (
                <View
                  key={fav.listingId}
                  style={[
                    styles.favCard,
                    { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }
                  ]}
                >
                  <View style={styles.favCardHead}>
                    <Text style={[styles.tag, { color: tc.emerald }]} numberOfLines={1}>
                      {fav.collectionName}
                    </Text>
                    <Pressable
                      onPress={() => void removeFavorite(fav.listingId)}
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={isEn ? 'Remove favorite' : 'Retirer des favoris'}
                    >
                      <Ionicons name="heart" size={16} color={colors.gold} />
                    </Pressable>
                  </View>
                  <Pressable onPress={() => router.push(`/listings/${fav.slug ?? fav.listingId}`)}>
                    <Text numberOfLines={2} style={[styles.favTitle, { color: tc.ink }]}>
                      {fav.title ?? fav.slug}
                    </Text>
                  </Pressable>
                </View>
              ))}
            </View>
          )}

          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: tc.ink }]}>
              Sourcing Trips ({trips.length})
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Pressable onPress={() => router.push('/planner')}>
                <Text style={[styles.linkText, { color: colors.gold }]}>
                  {isEn ? 'Auto 1–7d' : 'Auto 1–7j'}
                </Text>
              </Pressable>
              <Pressable onPress={() => router.push('/trips/new')}>
                <Text style={[styles.linkText, { color: tc.emerald }]}>
                  {isEn ? '+ Create' : '+ Créer'}
                </Text>
              </Pressable>
            </View>
          </View>

          {trips.length === 0 ? (
            <Pressable
              onPress={() => router.push('/trips/new')}
              style={[styles.emptyCard, { backgroundColor: tc.white, borderColor: tc.line }]}
            >
              <Ionicons name="map-outline" size={24} color={tc.emerald} />
              <Text style={[styles.favTitle, { color: tc.ink }]}>
                {isEn ? 'Plan your Guangdong Sourcing Trip' : 'Planifiez votre Sourcing Trip Guangdong'}
              </Text>
              <Text style={[styles.body, { color: tc.textMuted }]}>
                {isEn
                  ? 'Order your market stops, access Chinese driver cards offline, and share read-only.'
                  : 'Ordonnez vos arrêts marchés, embarquez les fiches chauffeur hors ligne et partagez en lecture seule.'}
              </Text>
            </Pressable>
          ) : (
            trips.map((t) => (
              <Pressable
                key={t.id}
                onPress={() => router.push(`/trips/${t.id}`)}
                style={[
                  styles.tripCard,
                  { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }
                ]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.favTitle, { color: tc.ink }]}>{t.title}</Text>
                  <Text style={[styles.body, { color: tc.textMuted }]}>
                    {t.items.length} {isEn ? 'stop(s) · offline ready' : 'étape(s) · prêt hors ligne'}
                    {t.startDate ? ` · ${t.startDate}` : ''}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={tc.textMuted} />
              </Pressable>
            ))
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
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  linkText: { fontSize: 13, fontWeight: '800' },
  body: { fontSize: 12, lineHeight: 18 },
  authBox: { padding: 16, borderRadius: 14, borderWidth: 1, gap: 12 },
  emptyCard: { padding: 16, borderRadius: 14, borderWidth: 1, gap: 6 },
  primaryBtn: { paddingVertical: 11, borderRadius: 10, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  favCard: {
    width: '48%',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderTopWidth: 3,
    gap: 6
  },
  favCardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  tag: { fontSize: 10, fontWeight: '700' },
  favTitle: { fontSize: 14, fontWeight: '800' },
  tripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderTopWidth: 3,
    gap: 10
  }
});
