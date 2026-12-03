import React, { useCallback, useEffect, useState } from 'react';
import {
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
import { getDictionary } from '@afrolink/i18n';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';

interface FavRow {
  listingId: string;
  slug?: string;
  title?: string;
  collectionName: string;
}

interface TripRow {
  id: string;
  title: string;
  items: Array<{ id: string }>;
}

export default function MobileSavedTripsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const locale = useMobileUiStore((s) => s.locale);
  const dict = getDictionary(locale);

  const [favorites, setFavorites] = useState<FavRow[]>([]);
  const [trips, setTrips] = useState<TripRow[]>([]);
  const [tripTitle, setTripTitle] = useState('');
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

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreateTrip = async () => {
    if (!tripTitle.trim()) return;
    const res = await mobileApiRequest('/trips', {
      method: 'POST',
      idempotencyPrefix: 'mob-trip',
      body: {
        title: tripTitle.trim(),
        items: [
          {
            listingId: favorites[0]?.listingId ?? '33333333-3333-4333-8333-333333333302',
            sortOrder: 0
          }
        ]
      }
    });
    if (res.ok) {
      setTripTitle('');
      await load();
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: '#F3F5EE' }}
      contentContainerStyle={[styles.container, { paddingTop: insets.top + 12, paddingBottom: 40 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load()} />}
    >
      <Text style={styles.title}>{dict.nav.saved}</Text>

      {needsAuth ? (
        <View style={styles.authBox}>
          <Text style={styles.body}>
            Connectez-vous pour synchroniser vos favoris et parcours Sourcing Trip.
          </Text>
          <Pressable
            onPress={() => router.push('/(auth)/sign-in')}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryText}>Se connecter →</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text style={styles.sectionTitle}>Favoris ({favorites.length})</Text>
          <View style={styles.twoCol}>
            {favorites.map((fav) => (
              <Pressable
                key={fav.listingId}
                onPress={() => router.push(`/listings/${fav.slug ?? fav.listingId}`)}
                style={styles.favCard}
              >
                <Text style={styles.tag}>{fav.collectionName}</Text>
                <Text numberOfLines={2} style={styles.favTitle}>
                  {fav.title ?? fav.slug}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.sectionTitle}>Sourcing Trips ({trips.length})</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={tripTitle}
              onChangeText={setTripTitle}
              placeholder="Nouveau parcours (ex: Canton Déc.)"
              style={styles.input}
            />
            <Pressable onPress={() => void handleCreateTrip()} style={styles.addBtn}>
              <Text style={styles.primaryText}>+ Créer</Text>
            </Pressable>
          </View>
          {trips.map((t) => (
            <View key={t.id} style={styles.tripCard}>
              <Text style={styles.favTitle}>{t.title}</Text>
              <Text style={styles.body}>{t.items.length} étape(s) · prêt hors ligne</Text>
            </View>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 12, backgroundColor: '#F3F5EE', flexGrow: 1 },
  title: { fontSize: 18, fontWeight: '800', color: '#0B1F17' },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: '#0B1F17', marginTop: 4 },
  body: { fontSize: 12, color: '#4B5B53' },
  authBox: { backgroundColor: '#FFFFFF', padding: 14, borderRadius: 12, gap: 10 },
  primaryBtn: {
    backgroundColor: '#065F46',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center'
  },
  primaryText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  favCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E7DC',
    gap: 4
  },
  tag: { fontSize: 10, fontWeight: '700', color: '#065F46' },
  favTitle: { fontSize: 13, fontWeight: '700', color: '#0B1F17' },
  inputRow: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#D3CDB8',
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12
  },
  addBtn: {
    backgroundColor: '#065F46',
    paddingHorizontal: 14,
    justifyContent: 'center',
    borderRadius: 10
  },
  tripCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E7DC',
    gap: 3
  }
});
