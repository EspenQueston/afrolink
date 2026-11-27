import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useRouter } from 'expo-router';
import { getDictionary } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';
import {
  MobileOfflineBanner,
  MobileSponsoredPill,
  MobileTrustBadge
} from '@afrolink/ui-mobile';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';

const FALLBACK_LISTINGS: ListingPublicSummary[] = [
  {
    id: '33333333-3333-4333-8333-333333333301',
    slug: 'sahel-pearl-logistics-baiyun',
    officialName: 'Guangzhou Sahel Pearl International Freight Co., Ltd.',
    commonName: 'Sahel Pearl Cargo',
    categoryKey: 'freight',
    cityCode: 'guangzhou',
    districtSlug: 'baiyun-logistics',
    districtName: 'Baiyun',
    addressZh: '广州市白云区石井大道货运中心B栋108号',
    addressTranslated: 'Shijing Freight Hub, Baiyun, Guangzhou',
    nearestMetroOrLandmark: 'Metro Shijing',
    coordinatesWgs84: { lat: 23.2015, lng: 113.2412 },
    coordinatesGcj02: { lat: 23.1988, lng: 113.2465 },
    spokenLanguages: ['fr', 'en', 'zh-CN'],
    priceBand: 2,
    trustLevel: 'performance_observed',
    lastCheckedAt: '2026-10-18T09:00:00.000Z',
    isSponsoredPlacement: false,
    title: 'Sahel Pearl Cargo — Baiyun',
    summary: 'Groupage LCL/FCL et fret aérien vers l’Afrique.',
    servicesTags: ['LCL', 'FCL', 'Air']
  },
  {
    id: '33333333-3333-4333-8333-333333333303',
    slug: 'lecong-louvre-furniture-sourcing-desk',
    officialName: 'Foshan Kora Sourcing & Quality Control Advisory Ltd.',
    commonName: 'Kora Sourcing Foshan',
    categoryKey: 'sourcing',
    cityCode: 'foshan',
    districtSlug: 'shunde-lecong',
    districtName: 'Lecong',
    addressZh: '佛山市顺德区乐从镇家具大道商会大厦904室',
    addressTranslated: 'Chamber of Commerce Tower, Lecong, Foshan',
    nearestMetroOrLandmark: 'Lecong Furniture City',
    coordinatesWgs84: { lat: 22.9564, lng: 113.0972 },
    coordinatesGcj02: { lat: 22.9538, lng: 113.1027 },
    spokenLanguages: ['fr', 'en', 'pt', 'zh-CN'],
    priceBand: 3,
    trustLevel: 'identity_checked',
    lastCheckedAt: '2026-09-25T10:00:00.000Z',
    isSponsoredPlacement: true,
    title: 'Kora Sourcing Foshan',
    summary: 'Mobilier hôtelier, céramique et contrôle qualité usine.',
    servicesTags: ['Mobilier', 'QC']
  }
];

export default function MobileExploreScreen() {
  const router = useRouter();
  const locale = useMobileUiStore((s) => s.locale);
  const setLocale = useMobileUiStore((s) => s.setLocale);
  const isOffline = useMobileUiStore((s) => s.isOfflineSimulated);
  const setOffline = useMobileUiStore((s) => s.setOfflineSimulated);
  const userEmail = useMobileUiStore((s) => s.userEmail);
  const dict = getDictionary(locale);

  const [query, setQuery] = useState('');
  const [city, setCity] = useState<'' | 'guangzhou' | 'foshan'>('');
  const [items, setItems] = useState<ListingPublicSummary[]>(FALLBACK_LISTINGS);
  const [refreshing, setRefreshing] = useState(false);

  const loadListings = useCallback(async () => {
    setRefreshing(true);
    try {
      const params = new URLSearchParams({ locale });
      if (query.trim()) params.set('q', query.trim());
      if (city) params.set('city', city);
      const res = await mobileApiRequest<{ items?: ListingPublicSummary[] }>(
        `/catalog/listings?${params.toString()}`
      );
      if (res.ok && Array.isArray(res.data.items)) {
        setItems(res.data.items);
        setOffline(false);
      }
    } catch {
      setOffline(true);
      setItems(FALLBACK_LISTINGS);
    } finally {
      setRefreshing(false);
    }
  }, [locale, query, city, setOffline]);

  useEffect(() => {
    void loadListings();
  }, [loadListings]);

  return (
    <View style={styles.container}>
      <MobileOfflineBanner visible={isOffline} locale={locale} />

      <View style={styles.header}>
        <View style={styles.topRow}>
          <Text style={styles.brand}>AfroLink · GZ ↔ FS</Text>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => setLocale(locale === 'fr' ? 'en' : 'fr')}
              style={styles.pillBtn}
            >
              <Text style={styles.pillBtnText}>{locale === 'fr' ? 'EN' : 'FR'}</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/(auth)/sign-in')}
              style={[styles.pillBtn, styles.accentPill]}
            >
              <Text style={styles.accentPillText}>
                {userEmail ? '● Compte' : dict.nav.signIn}
              </Text>
            </Pressable>
          </View>
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => void loadListings()}
          placeholder={
            locale === 'fr' ? 'Canaan, Baiyun, Lecong…' : 'Canaan, Baiyun, Lecong…'
          }
          placeholderTextColor="#94A3B8"
          returnKeyType="search"
          style={styles.searchInput}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          {(['', 'guangzhou', 'foshan'] as const).map((c) => {
            const active = city === c;
            return (
              <Pressable
                key={c || 'all'}
                onPress={() => setCity(c)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {c === '' ? (locale === 'fr' ? '2 villes' : 'Both cities') : c.toUpperCase()}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* Compact 2-column mobile feed */}
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.gridContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void loadListings()} />
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/listings/${item.slug}`)}
            style={styles.card}
          >
            <View style={styles.badgeWrap}>
              <MobileTrustBadge trustLevel={item.trustLevel} locale={locale} />
              {item.isSponsoredPlacement ? <MobileSponsoredPill locale={locale} /> : null}
            </View>
            <Text numberOfLines={2} style={styles.cardTitle}>
              {item.title}
            </Text>
            <Text numberOfLines={1} style={styles.cardMeta}>
              {item.cityCode === 'guangzhou' ? 'Guangzhou' : 'Foshan'} · {item.districtName}
            </Text>
            <Text numberOfLines={2} style={styles.cardSummary}>
              {item.summary}
            </Text>
            <Text style={styles.cardLangs}>{item.spokenLanguages.join('·').toUpperCase()}</Text>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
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
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999
  },
  pillBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  accentPill: { backgroundColor: '#FBBF24' },
  accentPillText: { color: '#0F172A', fontSize: 11, fontWeight: '800' },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A'
  },
  chipsRow: { gap: 6 },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999
  },
  chipActive: { backgroundColor: '#FBBF24' },
  chipText: { color: '#D1FAE5', fontSize: 11, fontWeight: '700' },
  chipTextActive: { color: '#0F172A' },
  gridContent: { padding: 10, gap: 10 },
  gridRow: { gap: 10 },
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4
  },
  badgeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cardTitle: { fontSize: 13, fontWeight: '800', color: '#0F172A', marginTop: 2 },
  cardMeta: { fontSize: 10, fontWeight: '600', color: '#64748B' },
  cardSummary: { fontSize: 11, color: '#475569', lineHeight: 15 },
  cardLangs: { fontSize: 10, fontWeight: '700', color: '#047857', marginTop: 4 }
});
