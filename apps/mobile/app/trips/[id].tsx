import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { MobileDriverAddressBox } from '@afrolink/ui-mobile';
import { mobileApiRequest } from '../../src/services/api';
import { WEB_BASE_URL } from '../../src/services/auth';
import { openAddressInPreferredMap } from '../../src/services/maps';
import { expoSecureSessionStorage } from '../../src/services/secure-storage';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

const tripCacheKey = (tripId: string) => `afrolink_offline_trip_${tripId}`;

interface TripStop {
  id: string;
  listingId: string;
  sortOrder: number;
  privateNote?: string | null;
  listingTitle?: string;
  listingSlug?: string;
  addressZh?: string;
  addressTranslated?: string;
}

interface TripDetail {
  id: string;
  title: string;
  startDate?: string | null;
  endDate?: string | null;
  shareToken?: string | null;
  items: TripStop[];
}

export default function MobileTripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [fromOfflineCache, setFromOfflineCache] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await mobileApiRequest<{ trip?: TripDetail } & Partial<TripDetail>>(`/trips/${id}`);
      const data = res.data.trip ?? (res.data.id ? (res.data as TripDetail) : null);
      if (res.ok && data) {
        setTrip(data);
        setFromOfflineCache(false);
        const nowIso = new Date().toISOString();
        setCachedAt(nowIso);
        void expoSecureSessionStorage.setItem(
          tripCacheKey(id),
          JSON.stringify({ trip: data, cachedAt: nowIso })
        );
        return;
      }
      throw new Error('trip_unavailable');
    } catch {
      const raw = await expoSecureSessionStorage.getItem(tripCacheKey(id));
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as { trip?: TripDetail; cachedAt?: string };
          if (parsed.trip) {
            setTrip(parsed.trip);
            setCachedAt(parsed.cachedAt ?? null);
            setFromOfflineCache(true);
          }
        } catch {
          // ignore malformed cache
        }
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const moveStop = async (index: number, direction: -1 | 1) => {
    if (!trip) return;
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= trip.items.length) return;
    const copy = [...trip.items];
    const [moved] = copy.splice(index, 1);
    if (!moved) return;
    copy.splice(nextIdx, 0, moved);
    setTrip({ ...trip, items: copy });
    const res = await mobileApiRequest<{ trip?: TripDetail }>(`/trips/${trip.id}/reorder`, {
      method: 'PATCH',
      idempotencyPrefix: 'mob-trip-reord',
      body: { itemIds: copy.map((it) => it.id) }
    });
    if (res.ok && res.data.trip) setTrip(res.data.trip);
  };

  const handleShare = async () => {
    if (!trip?.shareToken) {
      setNotice(isEn ? 'Share link not available yet.' : 'Lien de partage indisponible.');
      return;
    }
    const url = `${WEB_BASE_URL}/${locale}/trips/share/${trip.shareToken}`;
    await Share.share({
      title: trip.title,
      message: isEn
        ? `${trip.title} — AfroLink Sourcing Trip (read-only, private notes excluded): ${url}`
        : `${trip.title} — Parcours Sourcing Trip AfroLink (lecture seule, sans notes privées) : ${url}`
    });
  };

  const handleSyncOffline = async () => {
    if (!trip) return;
    try {
      const res = await mobileApiRequest<{
        exportedAt?: string;
        trip?: TripDetail;
        items?: TripStop[];
      }>(`/trips/${trip.id}/offline?locale=${locale}`);
      if (!res.ok) {
        setNotice(isEn ? 'Could not refresh offline snapshot.' : 'Impossible de rafraîchir le pack hors ligne.');
        return;
      }
      const hydratedTrip: TripDetail = {
        ...trip,
        ...(res.data.trip ?? {}),
        items: Array.isArray(res.data.items) && res.data.items.length > 0 ? res.data.items : trip.items
      };
      const exportedAt = res.data.exportedAt ?? new Date().toISOString();
      await expoSecureSessionStorage.setItem(
        tripCacheKey(trip.id),
        JSON.stringify({ trip: hydratedTrip, cachedAt: exportedAt })
      );
      setTrip(hydratedTrip);
      setCachedAt(exportedAt);
      setFromOfflineCache(false);
      setNotice(
        isEn
          ? `Saved offline (${hydratedTrip.items.length} stops with Chinese driver cards).`
          : `Enregistré hors ligne (${hydratedTrip.items.length} étapes avec cartes chauffeur en chinois).`
      );
    } catch {
      setNotice(isEn ? 'Network unavailable — showing local cache.' : 'Réseau indisponible — cache local actif.');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn} accessibilityRole="button">
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text numberOfLines={1} style={[styles.topTitle, { color: tc.ink }]}>
          {trip?.title ?? 'Sourcing Trip'}
        </Text>
        <Pressable onPress={() => void handleShare()} hitSlop={12} style={styles.backBtn} accessibilityRole="button">
          <Ionicons name="share-outline" size={20} color={tc.emerald} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={tc.emerald} />}
      >
        {loading && !trip ? (
          <ActivityIndicator color={tc.emerald} style={{ marginTop: 40 }} />
        ) : !trip ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Text style={[styles.body, { color: tc.textSecondary }]}>
              {isEn ? 'Trip not found or sign-in required.' : 'Parcours introuvable ou connexion requise.'}
            </Text>
          </View>
        ) : (
          <>
            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopWidth: 3, borderTopColor: tc.emerald }]}>
              <Text style={[styles.title, { color: tc.ink }]}>{trip.title}</Text>
              <Text style={[styles.meta, { color: tc.textMuted }]}>
                {trip.items.length} {isEn ? 'stops' : 'étapes'}
                {trip.startDate ? ` · ${trip.startDate}` : ''}
                {trip.endDate ? ` → ${trip.endDate}` : ''}
              </Text>
              <View style={styles.btnRow}>
                <Pressable
                  onPress={() => void handleSyncOffline()}
                  style={[styles.secondaryBtn, { backgroundColor: tc.emeraldSoft, borderColor: tc.emerald }]}
                >
                  <Ionicons name="cloud-download-outline" size={16} color={tc.emerald} />
                  <Text style={[styles.secondaryText, { color: tc.emerald }]}>
                    {isEn ? 'Cache offline' : 'Mode hors ligne'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleShare()}
                  style={[styles.secondaryBtn, { backgroundColor: tc.sand, borderColor: tc.line }]}
                >
                  <Ionicons name="share-social-outline" size={16} color={tc.ink} />
                  <Text style={[styles.secondaryText, { color: tc.ink }]}>
                    {isEn ? 'Share read-only' : 'Partager'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {fromOfflineCache ? (
              <Text style={[styles.notice, { backgroundColor: '#FEF3C7', color: '#92400E' }]}>
                {isEn
                  ? `Offline cache active${cachedAt ? ` · synced ${new Date(cachedAt).toLocaleDateString()}` : ''}`
                  : `Mode hors ligne actif${cachedAt ? ` · synchronisé le ${new Date(cachedAt).toLocaleDateString()}` : ''}`}
              </Text>
            ) : null}

            {notice ? (
              <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>{notice}</Text>
            ) : null}

            {trip.items.map((stop, idx) => (
              <View
                key={stop.id}
                style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}
              >
                <View style={styles.stopHeader}>
                  <View style={[styles.stepNum, { backgroundColor: colors.emerald }]}>
                    <Text style={styles.stepNumText}>{idx + 1}</Text>
                  </View>
                  <Pressable
                    style={{ flex: 1 }}
                    onPress={() => {
                      if (stop.listingSlug) router.push(`/listings/${stop.listingSlug}`);
                    }}
                  >
                    <Text style={[styles.stopTitle, { color: tc.ink }]}>
                      {stop.listingTitle ?? stop.listingSlug ?? stop.listingId}
                    </Text>
                  </Pressable>
                  <View style={styles.reorderRow}>
                    <Pressable onPress={() => void moveStop(idx, -1)} disabled={idx === 0} style={styles.iconMini}>
                      <Ionicons name="arrow-up" size={16} color={idx === 0 ? tc.line : tc.ink} />
                    </Pressable>
                    <Pressable
                      onPress={() => void moveStop(idx, 1)}
                      disabled={idx === trip.items.length - 1}
                      style={styles.iconMini}
                    >
                      <Ionicons
                        name="arrow-down"
                        size={16}
                        color={idx === trip.items.length - 1 ? tc.line : tc.ink}
                      />
                    </Pressable>
                  </View>
                </View>

                {stop.privateNote ? (
                  <Text style={[styles.note, { backgroundColor: tc.sand, color: tc.textSecondary }]}>
                    {isEn ? 'Private note: ' : 'Note privée : '}
                    {stop.privateNote}
                  </Text>
                ) : null}

                {stop.addressZh ? (
                  <MobileDriverAddressBox
                    addressZh={stop.addressZh}
                    addressTranslated={stop.addressTranslated ?? stop.addressZh}
                    locale={locale}
                    onPress={() =>
                      void openAddressInPreferredMap(
                        {
                          name: stop.listingTitle ?? stop.addressTranslated ?? 'AfroLink',
                          addressZh: stop.addressZh!
                        },
                        locale
                      )
                    }
                  />
                ) : null}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 16, fontWeight: '900', flex: 1, textAlign: 'center' },
  container: { padding: 14, gap: 12 },
  card: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 10 },
  title: { fontSize: 19, fontWeight: '900' },
  meta: { fontSize: 12, fontWeight: '600' },
  body: { fontSize: 13, lineHeight: 19 },
  btnRow: { flexDirection: 'row', gap: 8 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10
  },
  secondaryText: { fontSize: 12, fontWeight: '800' },
  notice: { fontSize: 12, fontWeight: '700', padding: 10, borderRadius: 10 },
  stopHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNum: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  stopTitle: { fontSize: 15, fontWeight: '800' },
  reorderRow: { flexDirection: 'row', gap: 4 },
  iconMini: { padding: 6 },
  note: { fontSize: 12, padding: 8, borderRadius: 8 }
});
