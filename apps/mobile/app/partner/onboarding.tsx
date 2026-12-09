import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { formatCityLabel, GUANGDONG_CITIES, type GuangdongCityKey } from '@afrolink/config/guangdong';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

export default function MobilePartnerOnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [query, setQuery] = useState('');
  const [city, setCity] = useState<'' | GuangdongCityKey>('');
  const snapLoc = locale === 'en' ? 'en' : 'fr';
  const [items, setItems] = useState<ListingPublicSummary[]>(PILOT_LISTINGS_SNAPSHOT[snapLoc].slice(0, 10));

  useEffect(() => {
    const timer = setTimeout(() => {
      const qs = new URLSearchParams({ locale, limit: '10' });
      if (query.trim()) qs.set('q', query.trim());
      if (city) qs.set('city', city);
      void mobileApiRequest<{ items?: ListingPublicSummary[] }>(`/catalog/listings?${qs.toString()}`)
        .then((res) => {
          if (res.ok && Array.isArray(res.data.items)) {
            setItems(res.data.items);
          }
        })
        .catch(() => {
          const q = query.trim().toLowerCase();
          setItems(
            PILOT_LISTINGS_SNAPSHOT[snapLoc]
              .filter((x) => (!city || x.cityCode === city) && (!q || x.title.toLowerCase().includes(q)))
              .slice(0, 10)
          );
        });
    }, 200);
    return () => clearTimeout(timer);
  }, [query, city, locale]);

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>
          {isEn ? 'Partner Onboarding' : 'Devenir Partenaire'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}>
        <View style={[styles.hero, { backgroundColor: colors.emerald }]}>
          <Text style={styles.heroBadge}>GUANGDONG · KYB B2B</Text>
          <Text style={styles.heroTitle}>
            {isEn ? 'Claim your business & unlock B2B quotes' : 'Revendiquez votre fiche & recevez des devis B2B'}
          </Text>
          <Text style={styles.heroSub}>
            {isEn
              ? 'Max 2 verified partners per quote. Credits debited only when you accept.'
              : 'Max 2 partenaires vérifiés par devis. Crédits débités uniquement à l’acceptation.'}
          </Text>
        </View>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={isEn ? 'Search your business or market…' : 'Rechercher votre entreprise ou marché…'}
          placeholderTextColor={tc.placeholder}
          style={[styles.input, { backgroundColor: tc.white, borderColor: tc.line, color: tc.ink }]}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <Pressable
            onPress={() => setCity('')}
            style={[styles.pill, { borderColor: city === '' ? colors.emerald : tc.line }, city === '' && { backgroundColor: colors.emerald }]}
          >
            <Text style={{ fontSize: 11, fontWeight: '800', color: city === '' ? '#FFFFFF' : tc.ink }}>Guangdong (6)</Text>
          </Pressable>
          {GUANGDONG_CITIES.map((c) => {
            const active = city === c.code;
            return (
              <Pressable
                key={c.code}
                onPress={() => setCity(active ? '' : c.code)}
                style={[styles.pill, { borderColor: active ? colors.emerald : tc.line }, active && { backgroundColor: colors.emerald }]}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#FFFFFF' : tc.ink }}>{c.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={{ gap: 8 }}>
          {items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() =>
                router.push({
                  pathname: '/claim/[slug]',
                  params: { slug: item.slug, listingId: item.id, title: item.title }
                })
              }
              style={[styles.rowCard, { backgroundColor: tc.white, borderColor: tc.line }]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: tc.ink }} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={{ fontSize: 11, color: tc.textMuted }}>
                  {formatCityLabel(item.cityCode)} · {item.districtName}
                </Text>
              </View>
              <View style={[styles.claimPill, { backgroundColor: colors.emerald }]}>
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                  {isEn ? 'Claim →' : 'Revendiquer →'}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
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
  topTitle: { fontSize: 16, fontWeight: '900' },
  container: { padding: 14, gap: 12 },
  hero: { borderRadius: 18, padding: 16, gap: 6 },
  heroBadge: { color: colors.gold, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  heroSub: { color: 'rgba(255,255,255,0.82)', fontSize: 12, lineHeight: 17 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12
  },
  claimPill: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 }
});
