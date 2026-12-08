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
import {
  optimizeMultiDayItinerary,
  type ItineraryOptimizationResult,
  type TransportMode
} from '@afrolink/domain';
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

function detectDaysCount(trip: TripDetail): number {
  let maxTagDay = 0;
  for (const it of trip.items) {
    const m = it.privateNote?.match(/^J(\d+)\s*\|/i);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n > maxTagDay) maxTagDay = n;
    }
  }
  if (maxTagDay >= 1) return Math.min(7, maxTagDay);
  if (trip.startDate && trip.endDate) {
    const s = Date.parse(trip.startDate);
    const e = Date.parse(trip.endDate);
    if (Number.isFinite(s) && Number.isFinite(e) && e >= s) {
      return Math.min(7, Math.max(1, Math.round((e - s) / 86_400_000) + 1));
    }
  }
  const titleMatch = trip.title.match(/(\d+)\s*(?:j\b|jours?\b|-day\b|days?\b)/i);
  if (titleMatch) {
    const n = Number(titleMatch[1]);
    if (Number.isFinite(n) && n >= 1) return Math.min(7, n);
  }
  return 1;
}

function detectTransportMode(trip: TripDetail): TransportMode {
  const joined = `${trip.title} ${trip.items.map((i) => i.privateNote ?? '').join(' ')}`.toLowerCase();
  if (joined.includes('moto')) return 'moto';
  if (joined.includes('métro') || joined.includes('metro')) return 'metro';
  if (joined.includes('taxi')) return 'taxi';
  if (joined.includes('voiture') || joined.includes('car')) return 'car';
  if (joined.includes('marche') || joined.includes('walk')) return 'walk';
  return 'moto';
}

export default function MobileTripDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc, isDark } = useAppTheme();
  const isEn = locale === 'en';

  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [selectedDay, setSelectedDay] = useState<'all' | number>('all');
  const [transportMode, setTransportMode] = useState<TransportMode>('moto');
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
        setTransportMode(detectTransportMode(data));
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
            setTransportMode(detectTransportMode(parsed.trip));
            setCachedAt(parsed.cachedAt ?? null);
            setFromOfflineCache(true);
          }
        } catch {
          // ignore
        }
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const daysCount = useMemo(() => (trip ? detectDaysCount(trip) : 1), [trip]);

  const computedPlan: ItineraryOptimizationResult | null = useMemo(() => {
    if (!trip || trip.items.length === 0) return null;
    const resolvedStops = trip.items
      .map((it) => listingMap.get(it.listingId))
      .filter((l): l is ListingPublicSummary => Boolean(l));
    if (resolvedStops.length === 0) return null;

    const first = resolvedStops[0]!;
    return optimizeMultiDayItinerary({
      days: daysCount,
      transportMode,
      origin: {
        ...first.coordinatesWgs84,
        label: formatCityLabel(first.cityCode)
      },
      dayStartMinutes: 9 * 60,
      lunchBreakMinutes: 45,
      bufferPercent: 15,
      stops: resolvedStops.map((l) => ({
        id: l.id,
        slug: l.slug,
        title: l.commonName ?? l.title,
        addressZh: l.addressZh,
        cityCode: l.cityCode,
        districtName: l.districtName,
        categoryKey: l.categoryKey,
        coordinates: l.coordinatesWgs84
      }))
    });
  }, [trip, listingMap, daysCount, transportMode]);

  const transportLabels: Record<TransportMode, string> = {
    moto: 'Moto',
    metro: isEn ? 'Metro' : 'Métro',
    taxi: 'Taxi',
    car: isEn ? 'Car' : 'Voiture',
    walk: isEn ? 'Walk' : 'Marche'
  };

  const handleShare = async () => {
    if (!trip?.shareToken) {
      setNotice(isEn ? 'Share link not available yet.' : 'Lien de partage indisponible.');
      return;
    }
    const url = `${WEB_BASE_URL}/${locale}/trips/share/${trip.shareToken}`;
    await Share.share({
      title: trip.title,
      message: isEn ? `${trip.title} — AfroLink: ${url}` : `${trip.title} — AfroLink : ${url}`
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
      if (res.ok) {
        const hydrated: TripDetail = {
          ...trip,
          ...(res.data.trip ?? {}),
          items: Array.isArray(res.data.items) && res.data.items.length > 0 ? res.data.items : trip.items
        };
        const exportedAt = res.data.exportedAt ?? new Date().toISOString();
        await expoSecureSessionStorage.setItem(
          tripCacheKey(trip.id),
          JSON.stringify({ trip: hydrated, cachedAt: exportedAt })
        );
        setTrip(hydrated);
        setCachedAt(exportedAt);
        setFromOfflineCache(false);
        setNotice(isEn ? 'Saved offline ✓' : 'Enregistré hors ligne ✓');
      }
    } catch {
      setNotice(isEn ? 'Offline cache active.' : 'Cache hors ligne actif.');
    }
  };

  const visibleDays =
    computedPlan?.days.filter((d) => selectedDay === 'all' || d.dayNumber === selectedDay) ?? [];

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
            {/* Compact Summary + Actions + 4-Metric KPI Bar */}
            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <View style={styles.summaryTopRow}>
                <View style={styles.dayCountBadge}>
                  <Text style={styles.dayCountText}>
                    {daysCount} {isEn ? (daysCount > 1 ? 'days' : 'day') : daysCount > 1 ? 'jours' : 'jour'}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    setTransportMode(
                      transportMode === 'moto' ? 'metro' : transportMode === 'metro' ? 'taxi' : 'moto'
                    )
                  }
                  style={[styles.actionBtn, { backgroundColor: tc.sand, borderColor: tc.line }]}
                >
                  <Text style={[styles.actionBtnText, { color: tc.ink }]}>
                    {transportLabels[transportMode]} ▾
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleSyncOffline()}
                  style={[styles.actionBtn, { backgroundColor: tc.emeraldSoft, borderColor: tc.emerald }]}
                >
                  <Ionicons name="cloud-download-outline" size={13} color={tc.emerald} />
                  <Text style={[styles.actionBtnText, { color: tc.emerald }]}>
                    {isEn ? 'Offline' : 'Hors ligne'}
                  </Text>
                </Pressable>
              </View>

              {computedPlan ? (
                <View style={styles.kpiRow}>
                  {[
                    { label: isEn ? 'Stops' : 'Lieux', value: String(computedPlan.summary.totalStopsScheduled) },
                    { label: 'km', value: String(computedPlan.summary.totalDistanceKm) },
                    { label: isEn ? 'Transit' : 'Trajet', value: `${computedPlan.summary.totalTravelMinutes}m` },
                    { label: isEn ? 'Fare' : 'Coût', value: `¥${computedPlan.summary.totalEstimatedCostCny}` }
                  ].map((k) => (
                    <View key={k.label} style={[styles.kpiBox, { backgroundColor: tc.sand }]}>
                      <Text style={[styles.kpiVal, { color: tc.ink }]}>{k.value}</Text>
                      <Text style={[styles.kpiLbl, { color: tc.textMuted }]}>{k.label}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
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

            {/* Day Switcher Tabs */}
            {computedPlan && computedPlan.days.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dayTabs}>
                <Pressable
                  onPress={() => setSelectedDay('all')}
                  style={[
                    styles.dayTab,
                    {
                      backgroundColor: selectedDay === 'all' ? tc.emerald : tc.white,
                      borderColor: selectedDay === 'all' ? tc.emerald : tc.line
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.dayTabText,
                      { color: selectedDay === 'all' ? '#FFFFFF' : tc.textSecondary }
                    ]}
                  >
                    {isEn ? `All (${computedPlan.days.length}d)` : `Tous (${computedPlan.days.length}j)`}
                  </Text>
                </Pressable>
                {computedPlan.days.map((d) => (
                  <Pressable
                    key={d.dayNumber}
                    onPress={() => setSelectedDay(d.dayNumber)}
                    style={[
                      styles.dayTab,
                      {
                        backgroundColor: selectedDay === d.dayNumber ? tc.emerald : tc.white,
                        borderColor: selectedDay === d.dayNumber ? tc.emerald : tc.line
                      }
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayTabText,
                        { color: selectedDay === d.dayNumber ? '#FFFFFF' : tc.textSecondary }
                      ]}
                    >
                      {isEn ? `Day ${d.dayNumber}` : `Jour ${d.dayNumber}`} · {formatCityLabel(d.primaryCityCode)}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            {/* Day-by-Day Full Details */}
            {visibleDays.map((day) => (
              <View
                key={day.dayNumber}
                style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}
              >
                <View style={[styles.dayHeader, { borderBottomColor: tc.line }]}>
                  <View style={styles.dayHeaderLeft}>
                    <View style={[styles.dayBadge, { backgroundColor: colors.emerald }]}>
                      <Text style={styles.dayBadgeText}>
                        {isEn ? `Day ${day.dayNumber}` : `Jour ${day.dayNumber}`}
                      </Text>
                    </View>
                    <Text style={[styles.dayCity, { color: tc.ink }]}>
                      {formatCityLabel(day.primaryCityCode)}
                    </Text>
                  </View>
                  <Text style={[styles.dayMeta, { color: tc.textMuted }]}>
                    {day.estimatedStartTime}→{day.estimatedEndTime} · ~¥{day.totalEstimatedCostCny}
                  </Text>
                </View>

                {day.stops.length === 0 ? (
                  <Text style={[styles.body, { color: tc.textMuted }]}>
                    {isEn ? 'Free day / buffer day.' : 'Journée libre / marge achats.'}
                  </Text>
                ) : (
                  day.stops.map((s, idx) => {
                    const resolved = listingMap.get(s.stop.id);
                    return (
                      <View key={`${day.dayNumber}-${s.stop.id}`} style={{ gap: 6 }}>
                        <Text style={[styles.transitLine, { color: tc.textMuted }]}>
                          │ {transportLabels[transportMode]} {s.travelMinutes}m · {s.distanceKm} km · ~¥
                          {s.estimatedCostCny}
                        </Text>
                        <View style={[styles.stopBox, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                          <View style={styles.stopTop}>
                            <View style={[styles.stepNum, { backgroundColor: colors.emerald }]}>
                              <Text style={styles.stepNumText}>{idx + 1}</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text numberOfLines={1} style={[styles.stopTitle, { color: tc.ink }]}>
                                {s.stop.title}
                              </Text>
                              {resolved ? (
                                <Text numberOfLines={1} style={[styles.stopSub, { color: tc.textSecondary }]}>
                                  {formatCityLabel(resolved.cityCode)} · {resolved.districtName}
                                </Text>
                              ) : null}
                            </View>
                            <View style={[styles.timePill, { backgroundColor: tc.emeraldSoft }]}>
                              <Text style={[styles.timePillText, { color: tc.emerald }]}>
                                {s.arrivalTime}–{s.departureTime}
                              </Text>
                            </View>
                          </View>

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
                            {s.stop.addressZh}
                          </Text>

                          <View style={styles.cardFooter}>
                            <Pressable
                              onPress={() => router.push(`/listings/${s.stop.slug}`)}
                              style={[styles.footerBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
                            >
                              <Text style={[styles.footerBtnText, { color: tc.ink }]}>
                                {isEn ? 'Details' : 'Voir la fiche'}
                              </Text>
                            </Pressable>
                            <Pressable
                              onPress={() =>
                                void openAddressInPreferredMap({
                                  name: s.stop.title,
                                  addressZh: s.stop.addressZh,
                                  wgs84: s.stop.coordinates,
                                  gcj02: resolved?.coordinatesGcj02 ?? undefined
                                })
                              }
                              style={[
                                styles.footerBtn,
                                {
                                  backgroundColor: isDark ? colors.gold : colors.emerald,
                                  borderColor: 'transparent'
                                }
                              ]}
                            >
                              <Ionicons name="navigate" size={12} color={isDark ? colors.ink : '#FFFFFF'} />
                              <Text
                                style={[
                                  styles.footerBtnText,
                                  { color: isDark ? colors.ink : '#FFFFFF' }
                                ]}
                              >
                                Amap
                              </Text>
                            </Pressable>
                          </View>
                        </View>
                      </View>
                    );
                  })
                )}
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
    borderBottomWidth: 1,
    gap: 8
  },
  backBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  topTitle: { flex: 1, fontSize: 16, fontWeight: '900', textAlign: 'center' },
  container: { padding: 14, gap: 10 },
  card: { borderRadius: 16, padding: 13, borderWidth: 1, gap: 10 },
  summaryTopRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  dayCountBadge: {
    borderRadius: 999,
    backgroundColor: colors.emerald,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  dayCountText: { color: colors.gold, fontSize: 11, fontWeight: '900' },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1
  },
  actionBtnText: { fontSize: 11, fontWeight: '800' },
  kpiRow: { flexDirection: 'row', gap: 6 },
  kpiBox: { flex: 1, borderRadius: 10, paddingVertical: 8, alignItems: 'center' },
  kpiVal: { fontSize: 14, fontWeight: '900' },
  kpiLbl: { fontSize: 10, fontWeight: '700' },
  dayTabs: { gap: 6, paddingVertical: 2 },
  dayTab: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  dayTabText: { fontSize: 11, fontWeight: '800' },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1
  },
  dayHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dayBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  dayBadgeText: { color: colors.gold, fontSize: 11, fontWeight: '900' },
  dayCity: { fontSize: 14, fontWeight: '900' },
  dayMeta: { fontSize: 11, fontWeight: '700' },
  transitLine: { fontSize: 11, fontWeight: '700', paddingLeft: 6 },
  stopBox: { borderRadius: 14, borderWidth: 1, padding: 11, gap: 8 },
  stopTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepNum: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: '#FFFFFF', fontWeight: '900', fontSize: 11 },
  stopTitle: { fontSize: 13, fontWeight: '900' },
  stopSub: { fontSize: 11, fontWeight: '600' },
  timePill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  timePillText: { fontSize: 10, fontWeight: '900' },
  zhAddress: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: 9, fontSize: 12, fontWeight: '700' },
  cardFooter: { flexDirection: 'row', gap: 8 },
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
  footerBtnText: { fontSize: 12, fontWeight: '800' },
  body: { fontSize: 12, lineHeight: 18 },
  notice: { padding: 10, borderRadius: 10, fontSize: 12, fontWeight: '700' }
});
