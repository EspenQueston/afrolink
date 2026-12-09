import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { RestaurantProfile } from '@afrolink/schemas';
import { colors, useAppTheme } from '../theme';

type DishTab = 'all' | 'signature' | 'grill' | 'set_menu';

export interface MobileRestaurantSectionProps {
  locale: 'fr' | 'en' | 'zh-CN';
  profile: RestaurantProfile;
  onReserveTable: () => void;
}

export function MobileRestaurantSection({
  locale,
  profile,
  onReserveTable
}: MobileRestaurantSectionProps) {
  const { colors: tc, isDark } = useAppTheme();
  const isEn = locale === 'en';
  const [dishTab, setDishTab] = useState<DishTab>('all');

  const filteredDishes = useMemo(() => {
    if (dishTab === 'all') return profile.dishes;
    return profile.dishes.filter((d) => d.category === dishTab);
  }, [profile.dishes, dishTab]);

  const tabs: Array<{ key: DishTab; label: string }> = [
    { key: 'all', label: isEn ? `All (${profile.dishes.length})` : `Tous (${profile.dishes.length})` },
    { key: 'signature', label: isEn ? 'Signatures' : 'Phares' },
    { key: 'grill', label: isEn ? 'Grill' : 'Grillades' },
    { key: 'set_menu', label: isEn ? 'Groups' : 'Groupes' }
  ];

  return (
    <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.kicker, { color: tc.emerald }]}>
            {isEn ? 'SIGNATURE DISHES & MENUS' : 'PLATS PHARES & MENUS'}
          </Text>
          <View style={styles.metaPills}>
            {profile.halalCertified ? (
              <View style={[styles.halalBadge, { backgroundColor: tc.emerald }]}>
                <Text style={styles.halalText}>✓ Halal</Text>
              </View>
            ) : null}
            <View style={styles.spendBadge}>
              <Text style={styles.spendText}>
                ¥{profile.avgSpendCny}/{isEn ? 'pers' : 'pers'}
              </Text>
            </View>
            {profile.privateRoomAvailable ? (
              <View style={[styles.softPill, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                <Text style={[styles.softPillText, { color: tc.ink }]}>
                  {isEn ? 'Private B2B Room' : 'Salon Privé'}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
        <Pressable
          onPress={onReserveTable}
          style={[
            styles.reserveBtn,
            { backgroundColor: isDark ? colors.gold : colors.emerald }
          ]}
        >
          <Text style={[styles.reserveBtnText, { color: isDark ? colors.ink : '#FFFFFF' }]}>
            {isEn ? 'Table' : 'Réserver'}
          </Text>
        </Pressable>
      </View>

      {/* Filter Tabs */}
      <View style={styles.tabRow}>
        {tabs.map((t) => {
          const active = dishTab === t.key;
          return (
            <Pressable
              key={t.key}
              onPress={() => setDishTab(t.key)}
              style={[
                styles.tabPill,
                {
                  backgroundColor: active ? tc.emerald : tc.sand,
                  borderColor: active ? tc.emerald : tc.line
                }
              ]}
            >
              <Text
                style={[
                  styles.tabText,
                  { color: active ? '#FFFFFF' : tc.textSecondary }
                ]}
              >
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Dish Cards */}
      <View style={styles.dishList}>
        {filteredDishes.map((dish) => (
          <View
            key={dish.id}
            style={[styles.dishCard, { backgroundColor: tc.sand, borderColor: tc.line }]}
          >
            <Image source={{ uri: dish.imageUrl }} style={styles.dishImg} />
            <View style={styles.dishBody}>
              <View style={styles.dishTop}>
                <Text style={[styles.dishName, { color: tc.ink }]} numberOfLines={1}>
                  {isEn ? dish.nameEn : dish.nameFr}
                </Text>
                {dish.isSignature ? (
                  <View style={styles.topBadge}>
                    <Text style={styles.topBadgeText}>TOP</Text>
                  </View>
                ) : null}
              </View>
              <Text style={[styles.dishZh, { color: tc.textSecondary }]} numberOfLines={1}>
                {dish.nameZh}
              </Text>
              <View style={styles.dishBottom}>
                <Text style={[styles.dishPrice, { color: tc.emerald }]}>¥{dish.priceCny}</Text>
                {dish.servesCount ? (
                  <Text style={[styles.servesText, { color: tc.textMuted }]}>
                    {dish.servesCount} {isEn ? 'pax' : 'pers.'}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 14,
    gap: 12
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8
  },
  kicker: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1
  },
  metaPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 6
  },
  halalBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3
  },
  halalText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800'
  },
  spendBadge: {
    borderRadius: 999,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 9,
    paddingVertical: 3
  },
  spendText: {
    color: '#92400E',
    fontSize: 10,
    fontWeight: '900'
  },
  softPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  softPillText: {
    fontSize: 10,
    fontWeight: '700'
  },
  reserveBtn: {
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7
  },
  reserveBtnText: {
    fontSize: 11,
    fontWeight: '900'
  },
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  tabPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  tabText: {
    fontSize: 11,
    fontWeight: '800'
  },
  dishList: {
    gap: 9
  },
  dishCard: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden'
  },
  dishImg: {
    width: 78,
    height: 78
  },
  dishBody: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: 'space-between'
  },
  dishTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6
  },
  dishName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '900'
  },
  topBadge: {
    borderRadius: 4,
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 5,
    paddingVertical: 1
  },
  topBadgeText: {
    color: '#92400E',
    fontSize: 9,
    fontWeight: '900'
  },
  dishZh: {
    fontSize: 11,
    fontWeight: '600'
  },
  dishBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  dishPrice: {
    fontSize: 14,
    fontWeight: '900'
  },
  servesText: {
    fontSize: 10,
    fontWeight: '700'
  }
});
