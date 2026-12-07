import React, { useCallback, useEffect, useState } from 'react';
import { ImageBackground, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { formatCityLabel, GUANGDONG_CITIES, type GuangdongCityKey } from '@afrolink/config/guangdong';
import { getGuideMedia } from '@afrolink/config/media';
import { getAppDictionary } from '../../src/i18n';
import { useLiveForegroundSync } from '../../src/hooks/use-live-sync';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, radius, shadow, useAppTheme } from '../../src/theme';

interface GuideItem {
  id: string;
  slug: string;
  cityCode: string;
  title: string;
  excerpt: string;
  lastCheckedAt?: string;
  isSponsored?: boolean;
}

type CityFilter = '' | GuangdongCityKey;

export default function GuidesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const t = getAppDictionary(locale);
  const [city, setCity] = useState<CityFilter>('');
  const [items, setItems] = useState<GuideItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ locale });
      if (city) params.set('city', city);
      const res = await mobileApiRequest<{ items?: GuideItem[] }>(`/guides?${params.toString()}`);
      setItems(res.ok && Array.isArray(res.data.items) ? res.data.items : []);
      setFailed(!res.ok);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [city, locale]);

  useEffect(() => {
    void load();
  }, [load]);

  useLiveForegroundSync(load);

  const filters: Array<{ key: CityFilter; label: string }> = [
    { key: '', label: t.guides.all },
    ...GUANGDONG_CITIES.map((c) => ({ key: c.code as CityFilter, label: c.name }))
  ];

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={tc.emerald} />}
        stickyHeaderIndices={[1]}
      >
        <ImageBackground source={{ uri: getGuideMedia('guangzhou').imageUrl }} style={[styles.banner, { paddingTop: insets.top + 28 }]}>
          <View style={styles.bannerShade} />
          <Text style={styles.bannerTitle}>{t.guides.title}</Text>
          <Text style={styles.bannerSub}>{t.guides.subtitle}</Text>
        </ImageBackground>

        <View style={[styles.tabsWrap, { backgroundColor: tc.sand }]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[styles.tabsScroll, { backgroundColor: tc.white }]}
            contentContainerStyle={styles.tabs}
          >
            {filters.map((f) => {
              const active = city === f.key;
              return (
                <Pressable key={f.key || 'all'} onPress={() => setCity(f.key)} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: active }}>
                  <Text style={[styles.tabText, { color: active ? tc.ink : tc.textMuted }, active && styles.tabTextActive]}>{f.label}</Text>
                  <View style={[styles.tabLine, active && styles.tabLineActive]} />
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={[styles.list, { backgroundColor: tc.sand }]}>
          {loading && items.length === 0 ? (
            <View style={styles.grid}>
              {[0, 1, 2, 3].map((i) => (
                <View key={i} style={[styles.card, styles.skeleton, { backgroundColor: tc.white }]} />
              ))}
            </View>
          ) : null}
          {!loading && items.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name={failed ? 'cloud-offline-outline' : 'book-outline'} size={34} color={tc.placeholder} />
              <Text style={[styles.emptyText, { color: tc.textMuted }]}>{t.guides.empty}</Text>
            </View>
          ) : null}
          {items.length > 0 ? (
            <View style={styles.grid}>
              {items.map((g) => (
                <Pressable
                  key={g.id}
                  onPress={() => router.push(`/guides/${g.slug}`)}
                  style={({ pressed }) => [
                    styles.card,
                    {
                      backgroundColor: tc.white,
                      borderColor: tc.line,
                      borderWidth: 1,
                      borderTopWidth: 3,
                      borderTopColor: tc.emerald
                    },
                    pressed && { opacity: 0.9 }
                  ]}
                >
                  <ImageBackground
                    source={{ uri: getGuideMedia(g.cityCode).imageUrl }}
                    style={[styles.cardImage, { backgroundColor: tc.line }]}
                  >
                    <View style={styles.cityTag}>
                      <Ionicons name="location" size={10} color={colors.gold} />
                      <Text style={styles.cityTagText} numberOfLines={1}>
                        {formatCityLabel(g.cityCode)}
                      </Text>
                    </View>
                  </ImageBackground>
                  <View style={styles.cardBody}>
                    <Text style={[styles.cardTitle, { color: tc.ink }]} numberOfLines={2}>
                      {g.title}
                    </Text>
                    <Text style={[styles.cardExcerpt, { color: tc.textSecondary }]} numberOfLines={2}>
                      {g.excerpt}
                    </Text>
                    <View style={styles.cardFoot}>
                      {g.lastCheckedAt ? (
                        <View style={styles.checked}>
                          <Ionicons name="checkmark-circle" size={12} color={tc.emerald} />
                          <Text style={[styles.checkedText, { color: tc.textMuted }]} numberOfLines={1}>
                            {new Date(g.lastCheckedAt).toLocaleDateString(locale === 'en' ? 'en-GB' : 'fr-FR')}
                          </Text>
                        </View>
                      ) : (
                        <View />
                      )}
                      <Text style={[styles.read, { color: tc.emerald }]}>{t.guides.read} →</Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.sand },
  banner: { height: 190, justifyContent: 'flex-end', paddingHorizontal: 20, paddingBottom: 22 },
  bannerShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(6,78,59,0.6)' },
  bannerTitle: { fontSize: 28, fontWeight: '900', color: colors.white, letterSpacing: -0.5 },
  bannerSub: { marginTop: 2, fontSize: 14, fontWeight: '700', color: colors.gold },
  tabsWrap: { backgroundColor: colors.sand, paddingTop: 0 },
  tabsScroll: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    marginTop: -18
  },
  tabs: {
    flexDirection: 'row',
    gap: 20,
    paddingHorizontal: 20,
    paddingTop: 14
  },
  tab: { alignItems: 'center', paddingBottom: 8 },
  tabText: { fontSize: 16, fontWeight: '700', color: colors.textMuted },
  tabTextActive: { fontWeight: '900' },
  tabLine: { marginTop: 6, height: 3, width: 18, borderRadius: 2, backgroundColor: 'transparent' },
  tabLineActive: { backgroundColor: colors.gold },
  list: { padding: 12, backgroundColor: colors.sand },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10
  },
  card: {
    width: '48.5%',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    overflow: 'hidden',
    justifyContent: 'space-between',
    ...shadow.card
  },
  skeleton: { height: 215, opacity: 0.6 },
  cardImage: { height: 104, backgroundColor: colors.line },
  cityTag: {
    position: 'absolute',
    top: 8,
    left: 8,
    maxWidth: '88%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(11,31,23,0.78)',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill
  },
  cityTagText: { color: colors.white, fontSize: 10.5, fontWeight: '800' },
  cardBody: { flex: 1, padding: 10, gap: 5, justifyContent: 'space-between' },
  cardTitle: { fontSize: 13.5, fontWeight: '900', color: colors.ink, lineHeight: 17.5 },
  cardExcerpt: { fontSize: 11.5, color: colors.textSecondary, lineHeight: 15.5 },
  cardFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4, marginTop: 4 },
  checked: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  checkedText: { fontSize: 10, color: colors.textMuted, fontWeight: '600' },
  read: { fontSize: 11.5, fontWeight: '800', color: colors.emerald, flexShrink: 0 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 50 },
  emptyText: { fontSize: 14, color: colors.textMuted, fontWeight: '600' }
});
