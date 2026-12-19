import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { formatCityLabel } from '@afrolink/config/guangdong';
import { mobileApiRequest } from '../src/services/api';
import { useMobileUiStore } from '../src/store/ui-store';
import { colors, useAppTheme } from '../src/theme';

interface MobileUpdateItem {
  id: string;
  kind: 'platform' | 'listing';
  category: string;
  titleFr: string;
  titleEn: string;
  summaryFr: string;
  summaryEn: string;
  mobileHref: string;
  cityCode: string | null;
  createdAt: string;
  isArchived: boolean;
}

const PERIODS = [3, 7, 14, 30] as const;

const CATEGORIES = [
  { key: 'all', fr: 'Tout', en: 'All' },
  { key: 'platform', fr: 'Plateforme', en: 'Platform' },
  { key: 'freight', fr: 'Fret', en: 'Freight' },
  { key: 'hotels', fr: 'Hôtels', en: 'Hotels' },
  { key: 'markets', fr: 'Marchés', en: 'Markets' },
  { key: 'restaurants', fr: 'Restaurants', en: 'Restaurants' },
  { key: 'sourcing', fr: 'Sourcing', en: 'Sourcing' },
  { key: 'interpreters', fr: 'Interprètes', en: 'Interpreters' }
] as const;

function formatDateTime(iso: string, isEn: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return isEn ? `${mm}/${dd} · ${hh}:${min}` : `${dd}/${mm} · ${hh}:${min}`;
}

export default function MobileUpdatesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [days, setDays] = useState<(typeof PERIODS)[number]>(7);
  const [category, setCategory] = useState<string>('all');
  const [items, setItems] = useState<MobileUpdateItem[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mobileApiRequest<{ items?: MobileUpdateItem[] }>(
        `/announcements?mode=feed&days=${days}&category=${encodeURIComponent(category)}`
      );
      if (res.ok && Array.isArray(res.data.items)) {
        setItems(res.data.items);
      }
    } finally {
      setLoading(false);
    }
  }, [days, category]);

  useEffect(() => {
    void load();
  }, [load]);

  const catLabel = (key: string) => {
    const found = CATEGORIES.find((c) => c.key === key);
    return found ? (isEn ? found.en : found.fr) : key;
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View
        style={[
          styles.topBar,
          { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={[styles.topTitle, { color: tc.ink }]}>
            {isEn ? 'What’s New' : 'Nouveautés'}
          </Text>
          <Text style={{ fontSize: 10, fontWeight: '700', color: tc.textMuted }}>
            {isEn ? `Active 7d · Max 30d (${items.length})` : `Actives 7j · Max 30j (${items.length})`}
          </Text>
        </View>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 32 }]}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={tc.emerald} />
        }
      >
        {/* Period Filter Bar (Max 30 Days) */}
        <View style={[styles.periodBar, { backgroundColor: tc.white, borderColor: tc.line }]}>
          {PERIODS.map((d) => {
            const active = days === d;
            return (
              <Pressable
                key={d}
                onPress={() => setDays(d)}
                style={[styles.periodBtn, active && { backgroundColor: colors.emerald }]}
              >
                <Text style={[styles.periodText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                  {d}
                  {isEn ? 'd' : 'j'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Single-Line Category Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
        >
          {CATEGORIES.map((cat) => {
            const active = category === cat.key;
            return (
              <Pressable
                key={cat.key}
                onPress={() => setCategory(cat.key)}
                style={[
                  styles.catPill,
                  {
                    backgroundColor: active ? colors.emerald : tc.white,
                    borderColor: active ? colors.emerald : tc.line
                  }
                ]}
              >
                <Text style={[styles.catText, { color: active ? '#FFFFFF' : tc.ink }]}>
                  {isEn ? cat.en : cat.fr}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading && items.length === 0 ? (
          <ActivityIndicator color={tc.emerald} style={{ marginTop: 28 }} />
        ) : items.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: tc.textMuted }}>
              {isEn
                ? `No updates in the last ${days} days.`
                : `Aucune nouveauté sur les ${days} derniers jours.`}
            </Text>
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            {items.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => router.push(item.mobileHref as never)}
                style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}
              >
                <View style={styles.cardHead}>
                  <View
                    style={[
                      styles.badge,
                      {
                        backgroundColor:
                          item.kind === 'platform' ? colors.emerald : tc.emeraldSoft
                      }
                    ]}
                  >
                    <Text
                      style={[
                        styles.badgeText,
                        { color: item.kind === 'platform' ? colors.gold : tc.emerald }
                      ]}
                    >
                      {catLabel(item.category)}
                    </Text>
                  </View>
                  <Text style={[styles.dateText, { color: tc.textMuted }]}>
                    {formatDateTime(item.createdAt, isEn)}
                  </Text>
                </View>

                <Text numberOfLines={2} style={[styles.cardTitle, { color: tc.ink }]}>
                  {isEn ? item.titleEn : item.titleFr}
                </Text>
                <Text numberOfLines={2} style={[styles.cardBody, { color: tc.textSecondary }]}>
                  {isEn ? item.summaryEn : item.summaryFr}
                </Text>

                <View style={[styles.cardFoot, { borderTopColor: tc.line }]}>
                  <Text style={{ fontSize: 10.5, fontWeight: '700', color: tc.textMuted }}>
                    {item.cityCode
                      ? formatCityLabel(item.cityCode)
                      : item.isArchived
                        ? isEn
                          ? 'Archive'
                          : 'Ancienne'
                        : isEn
                          ? 'New'
                          : 'Récent'}
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: tc.emerald }}>
                    {isEn ? 'Open →' : 'Voir →'}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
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
    paddingHorizontal: 10,
    paddingBottom: 10,
    borderBottomWidth: 1
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 15, fontWeight: '900' },
  container: { padding: 10, gap: 10 },
  periodBar: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 4
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 9,
    alignItems: 'center'
  },
  periodText: { fontSize: 11.5, fontWeight: '800' },
  catPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6
  },
  catText: { fontSize: 11, fontWeight: '800' },
  emptyCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center'
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 6
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  badge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 9.5, fontWeight: '900', textTransform: 'uppercase' },
  dateText: { fontSize: 10.5, fontWeight: '700' },
  cardTitle: { fontSize: 13.5, fontWeight: '900' },
  cardBody: { fontSize: 11.5, lineHeight: 16 },
  cardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 7,
    marginTop: 2
  }
});
