import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { formatCityLabel } from '@afrolink/config/guangdong';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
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
  note?: string | null;
  dayNumber?: number | null;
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
  const { colors: tc, isDark } = useAppTheme();
  const isEn = locale === 'en';

  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [fromOfflineCache, setFromOfflineCache] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const listingMap = useMemo(() => {
    const map = new Map<string, ListingPublicSummary>();
    for (const item of PILOT_LISTINGS_SNAPSHOT[isEn ? 'en' : 'fr']) {
      map.set(item.id, item);
    }
    return map;
  }, [isEn]);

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
        ? `${trip.title} — AfroLink Itinerary: ${url}`
        : `${trip.title} — Itinéraire AfroLink : ${url}`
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
          ? `Saved offline (${hydratedTrip.items.length} stops ready).`
          : `Enregistré hors ligne (${hydratedTrip.items.length} étapes prêtes).`
      );
    } catch {
      setNotice(isEn ? 'Offline cache active.' : 'Cache hors ligne actif.');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View
        style={[
          styles.topBar,
          { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn} accessibilityRole="button">
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text numberOfLines={1} style={[styles.topTitle, { color: tc.ink }]}>
          {trip?.title ?? (isEn ? 'Itinerary' : 'Itinéraire')}
        </Text>
        <Pressable onPress={() => void handleShare()} hitSlop={12} style={styles.backBtn} accessibilityRole="button">
          <Ionicons name="share-outline" size={20} color={tc.emerald} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={tc.emerald} />
        }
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
            {/* Compact Summary & Actions Bar (no duplicate title!) */}
            <View style={[styles.summaryBar, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <Text style={[styles.meta, { color: tc.textSecondary }]}>
                {trip.items.length} {isEn ? 'stops' : 'étapes'}
                {trip.startDate ? ` · ${trip.startDate}` : ''}
                {trip.endDate ? ` → ${trip.endDate}` : ''}
              </Text>
              <View style={styles.btnRow}>
                <Pressable
                  onPress={() => void handleSyncOffline()}
                  style={[styles.actionBtn, { backgroundColor: tc.emeraldSoft, borderColor: tc.emerald }]}
                >
                  <Ionicons name="cloud-download-outline" size={14} color={tc.emerald} />
                  <Text style={[styles.actionBtnText, { color: tc.emerald }]}>
                    {isEn ? 'Offline' : 'Hors ligne'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleShare()}
                  style={[styles.actionBtn, { backgroundColor: tc.sand, borderColor: tc.line }]}
                >
                  <Ionicons name="share-social-outline" size={14} color={tc.ink} />
                  <Text style={[styles.actionBtnText, { color: tc.ink }]}>
                    {isEn ? 'Share' : 'Partager'}
                  </Text>
                </Pressable>
              </View>
            </View>

            {fromOfflineCache ? (
              <Text style={[styles.notice, { backgroundColor: '#FEF3C7', color: '#92400E' }]}>
                {isEn
                  ? `Offline cache${cachedAt ? ` · ${new Date(cachedAt).toLocaleDateString()}` : ''}`
                  : `Mode hors ligne${cachedAt ? ` · ${new Date(cachedAt).toLocaleDateString()}` : ''}`}
              </Text>
            ) : null}

            {notice ? (
              <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>
                {notice}
              </Text>
            ) : null}

            {/* Clean Hydrated Timeline Cards */}
            {trip.items.map((stop, idx) => {
              const resolved = listingMap.get(stop.listingId);
              const displayName =
                stop.listingTitle ??
                resolved?.commonName ??
                resolved?.title ??
                (isEn ? `Stop #${idx + 1}` : `Étape #${idx + 1}`);
              const slug = stop.listingSlug ?? resolved?.slug ?? null;
              const addressZh = stop.addressZh ?? resolved?.addressZh ?? null;
              const districtLine = resolved
                ? `${formatCityLabel(resolved.cityCode)} · ${resolved.districtName}`
                : stop.addressTranslated ?? null;
              const noteText = stop.privateNote ?? stop.note ?? null;

              return (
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
                        if (slug) router.push(`/listings/${slug}`);
                      }}
                    >
                      <Text numberOfLines={1} style={[styles.stopTitle, { color: tc.ink }]}>
                        {displayName}
                      </Text>
                      {districtLine ? (
                        <Text numberOfLines={1} style={[styles.stopSub, { color: tc.textSecondary }]}>
                          {districtLine}
                        </Text>
                      ) : null}
                    </Pressable>
                    <View style={styles.reorderRow}>
                      <Pressable
                        onPress={() => void moveStop(idx, -1)}
                        disabled={idx === 0}
                        style={styles.iconMini}
                      >
                        <Ionicons name="arrow-up" size={15} color={idx === 0 ? tc.line : tc.textSecondary} />
                      </Pressable>
                      <Pressable
                        onPress={() => void moveStop(idx, 1)}
                        disabled={idx === trip.items.length - 1}
                        style={styles.iconMini}
                      >
                        <Ionicons
                          name="arrow-down"
                          size={15}
                          color={idx === trip.items.length - 1 ? tc.line : tc.textSecondary}
                        />
                      </Pressable>
                    </View>
                  </View>

                  {noteText ? (
                    <View style={[styles.notePill, { backgroundColor: tc.sand }]}>
                      <Ionicons name="time-outline" size={12} color={tc.emerald} />
                      <Text style={[styles.noteText, { color: tc.ink }]}>{noteText}</Text>
                    </View>
                  ) : null}

                  {addressZh ? (
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.zhAddress,
                        {
                          backgroundColor: isDark ? '#0B2E22' : '#ECFDF5',
                          color: isDark ? '#34D399' : colors.emerald
                        }
                      ]}
                    >
                      {addressZh}
                    </Text>
                  ) : null}

                  <View style={styles.cardFooter}>
                    {slug ? (
                      <Pressable
                        onPress={() => router.push(`/listings/${slug}`)}
                        style={[styles.footerBtn, { backgroundColor: tc.sand, borderColor: tc.line }]}
                      >
                        <Text style={[styles.footerBtnText, { color: tc.ink }]}>
                          {isEn ? 'Details' : 'Voir la fiche'}
                        </Text>
                      </Pressable>
                    ) : null}
                    {addressZh ? (
                      <Pressable
                        onPress={() =>
                          void openAddressInPreferredMap({
                            name: displayName,
                            addressZh,
                            wgs84: resolved?.coordinatesWgs84 ?? { lat: 23.1291, lng: 113.2644 },
                            gcj02: resolved?.coordinatesGcj02 ?? undefined
                          })
                        }
                        style={[
                          styles.footerBtn,
                          { backgroundColor: isDark ? colors.gold : colors.emerald, borderColor: 'transparent' }
                        ]}
                      >
                        <Ionicons name="navigate" size={12} color={isDark ? colors.ink : '#FFFFFF'} />
                        <Text style={[styles.footerBtnText, { color: isDark ? colors.ink : '#FFFFFF' }]}>
                          Amap
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              );
            })}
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
    borderBottomWidth: 1,
    gap: 8
  },
  backBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  topTitle: { flex: 1, fontSize: 16, fontWeight: '900', textAlign: 'center' },
  container: { padding: 14, gap: 10 },
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    gap: 8
  },
  meta: { fontSize: 12, fontWeight: '800' },
  btnRow: { flexDirection: 'row', gap: 6 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1
  },
  actionBtnText: { fontSize: 11, fontWeight: '800' },
  card: { borderRadius: 16, padding: 13, borderWidth: 1, gap: 9 },
  body: { fontSize: 12, lineHeight: 18 },
  notice: { padding: 10, borderRadius: 10, fontSize: 12, fontWeight: '700' },
  stopHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNum: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepNumText: { color: '#FFFFFF', fontWeight: '900', fontSize: 12 },
  stopTitle: { fontSize: 14, fontWeight: '900' },
  stopSub: { fontSize: 11, fontWeight: '600', marginTop: 1 },
  reorderRow: { flexDirection: 'row', gap: 2 },
  iconMini: { padding: 5 },
  notePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10
  },
  noteText: { fontSize: 11, fontWeight: '700' },
  zhAddress: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    fontSize: 12,
    fontWeight: '700'
  },
  cardFooter: { flexDirection: 'row', gap: 8, marginTop: 2 },
  footerBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1
  },
  footerBtnText: { fontSize: 12, fontWeight: '800' }
});
