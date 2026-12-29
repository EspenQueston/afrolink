import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AccommodationProfile, AccommodationUnit } from '@afrolink/schemas';
import { colors, useAppTheme } from '../theme';
import { ExpandableTitle } from './expandable-title';

const CNY_PER_USD = 7.2;

export interface MobileAccommodationSectionProps {
  locale: 'fr' | 'en' | 'zh-CN';
  profile: AccommodationProfile;
  onBookUnit: (unit: AccommodationUnit, nights: number, guests: number, mode: 'nightly' | 'monthly') => void;
}

export function MobileAccommodationSection({
  locale,
  profile,
  onBookUnit
}: MobileAccommodationSectionProps) {
  const { colors: tc, isDark } = useAppTheme();
  const isEn = locale === 'en';
  const [nights, setNights] = useState(3);
  const [guests, setGuests] = useState(1);
  const [stayMode, setStayMode] = useState<'nightly' | 'monthly'>('nightly');

  const hasMonthly = useMemo(
    () => Boolean(profile.monthlyRateFromCny || profile.units.some((u) => u.monthlyRateCny)),
    [profile]
  );

  return (
    <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
      <View style={styles.headerRow}>
        <Text style={[styles.kicker, { color: isDark ? '#34D399' : tc.emerald }]}>
          {isEn ? 'ROOMS & RATES' : 'CHAMBRES & TARIFS'}
        </Text>
        {hasMonthly ? (
          <View style={[styles.modeToggle, { backgroundColor: tc.sand, borderColor: tc.line }]}>
            <Pressable
              onPress={() => setStayMode('nightly')}
              style={[
                styles.modeBtn,
                stayMode === 'nightly' && { backgroundColor: isDark ? '#10B981' : tc.emerald }
              ]}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  { color: stayMode === 'nightly' ? (isDark ? '#04140E' : '#FFFFFF') : tc.textSecondary }
                ]}
              >
                {isEn ? 'Nightly' : 'Nuitée'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setStayMode('monthly')}
              style={[
                styles.modeBtn,
                stayMode === 'monthly' && { backgroundColor: isDark ? '#10B981' : tc.emerald }
              ]}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  { color: stayMode === 'monthly' ? (isDark ? '#04140E' : '#FFFFFF') : tc.textSecondary }
                ]}
              >
                {isEn ? 'Monthly (30d+)' : 'Mensuel (30j+)'}
              </Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Compact Meituan Nights & Guests Bar */}
      <View style={[styles.stepperBar, { backgroundColor: tc.sand, borderColor: tc.line }]}>
        <View style={styles.stepperCell}>
          <Text style={[styles.stepperLabel, { color: tc.textMuted }]}>
            {isEn ? 'Nights' : 'Nuits'}
          </Text>
          <View style={styles.stepperControls}>
            <Pressable
              onPress={() => setNights((n) => Math.max(1, n - 1))}
              style={[styles.stepBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
            >
              <Text style={[styles.stepBtnText, { color: tc.ink }]}>−</Text>
            </Pressable>
            <Text style={[styles.stepValue, { color: tc.emerald }]}>{nights}</Text>
            <Pressable
              onPress={() => setNights((n) => Math.min(30, n + 1))}
              style={[styles.stepBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
            >
              <Text style={[styles.stepBtnText, { color: tc.ink }]}>+</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.stepperDivider, { backgroundColor: tc.line }]} />

        <View style={styles.stepperCell}>
          <Text style={[styles.stepperLabel, { color: tc.textMuted }]}>
            {isEn ? 'Guests' : 'Voyageurs'}
          </Text>
          <View style={styles.stepperControls}>
            <Pressable
              onPress={() => setGuests((g) => Math.max(1, g - 1))}
              style={[styles.stepBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
            >
              <Text style={[styles.stepBtnText, { color: tc.ink }]}>−</Text>
            </Pressable>
            <Text style={[styles.stepValue, { color: tc.ink }]}>{guests}</Text>
            <Pressable
              onPress={() => setGuests((g) => Math.min(6, g + 1))}
              style={[styles.stepBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
            >
              <Text style={[styles.stepBtnText, { color: tc.ink }]}>+</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Room Cards — Unified 1:1 with PWA Vertical Card Layout */}
      <View style={styles.unitsList}>
        {profile.units.map((unit) => {
          const useMonthly = stayMode === 'monthly' && Boolean(unit.monthlyRateCny);
          const totalCny = useMonthly ? unit.monthlyRateCny! : unit.pricePerNightCny * nights;
          const totalUsd = Math.round(totalCny / CNY_PER_USD);
          return (
            <View
              key={unit.id}
              style={[styles.unitCard, { backgroundColor: isDark ? 'rgba(11,31,23,0.55)' : tc.white, borderColor: tc.line }]}
            >
              <Image source={{ uri: unit.imageUrl }} style={styles.unitImg} resizeMode="cover" />
              <View style={styles.unitBody}>
                <View style={styles.unitTopRow}>
                  <ExpandableTitle
                    text={isEn ? unit.nameEn : unit.nameFr}
                    style={[styles.unitName, { color: tc.ink }]}
                    containerStyle={{ flex: 1 }}
                  />
                  <View style={[styles.unitAreaPill, { backgroundColor: tc.sand }]}>
                    <Text style={[styles.unitArea, { color: tc.textSecondary }]}>{unit.areaSqm} m²</Text>
                  </View>
                </View>
                <Text style={[styles.unitSpecs, { color: tc.textSecondary }]} numberOfLines={1}>
                  {isEn ? unit.bedConfigEn : unit.bedConfigFr} · max {unit.maxGuests} pers.
                  {unit.hasWindow ? (isEn ? ' · Window' : ' · Fenêtre') : ''}
                </Text>
                {(unit.breakfastIncluded || unit.freeCancellation || (unit.monthlyRateCny && !useMonthly)) ? (
                  <View style={styles.unitTags}>
                    {unit.breakfastIncluded ? (
                      <View
                        style={[
                          styles.unitTagPill,
                          { backgroundColor: isDark ? 'rgba(6,78,59,0.5)' : '#ECFDF5' }
                        ]}
                      >
                        <Text style={[styles.unitTag, { color: isDark ? '#34D399' : colors.emerald }]}>
                          {isEn ? 'Breakfast included' : 'Petit-déj inclus'}
                        </Text>
                      </View>
                    ) : null}
                    {unit.freeCancellation ? (
                      <View
                        style={[
                          styles.unitTagPill,
                          { backgroundColor: isDark ? 'rgba(6,78,59,0.5)' : '#ECFDF5' }
                        ]}
                      >
                        <Text style={[styles.unitTag, { color: isDark ? '#34D399' : colors.emerald }]}>
                          {isEn ? 'Free cancel' : 'Annulation gratuite'}
                        </Text>
                      </View>
                    ) : null}
                    {unit.monthlyRateCny && !useMonthly ? (
                      <View
                        style={[
                          styles.unitTagPill,
                          { backgroundColor: isDark ? 'rgba(245,158,11,0.2)' : '#FEF3C7' }
                        ]}
                      >
                        <Text style={[styles.unitTag, { color: isDark ? '#F59E0B' : '#92400E' }]}>
                          {isEn ? `Monthly ¥${unit.monthlyRateCny}` : `Mensuel ¥${unit.monthlyRateCny}`}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
                <View style={[styles.unitFooter, { borderTopColor: tc.line }]}>
                  <View>
                    <Text style={[styles.unitPrice, { color: isDark ? '#34D399' : colors.emerald }]}>
                      ¥{totalCny}
                    </Text>
                    <Text style={[styles.unitSubPrice, { color: tc.textMuted }]}>
                      ~${totalUsd} USD · {useMonthly ? (isEn ? '1 mo' : '1 mois') : `${nights} n`}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => onBookUnit(unit, nights, guests, stayMode)}
                    style={[
                      styles.bookBtn,
                      { backgroundColor: isDark ? colors.gold : colors.emerald }
                    ]}
                  >
                    <Text
                      style={[
                        styles.bookBtnText,
                        { color: isDark ? colors.ink : '#FFFFFF' }
                      ]}
                    >
                      {isEn ? 'Book' : 'Réserver'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          );
        })}
      </View>

      {/* Structured Hotel Policies Card (Zero grey filler text) */}
      <View style={[styles.policyBox, { backgroundColor: tc.sand, borderColor: tc.line }]}>
        <View style={styles.policyHead}>
          <Text style={[styles.kicker, { color: isDark ? '#34D399' : tc.emerald }]}>
            {isEn ? 'HOTEL POLICIES' : 'POLITIQUE DE L’ÉTABLISSEMENT'}
          </Text>
          <Text style={[styles.policyHours, { color: tc.ink }]}>
            {isEn ? 'In' : 'Entrée'} ≥ {profile.policies?.checkInFrom ?? profile.checkInTime ?? '12:00'} ·{' '}
            {isEn ? 'Out' : 'Sortie'} ≤ {profile.policies?.checkOutUntil ?? profile.checkOutTime ?? '14:00'}
          </Text>
        </View>

        {profile.policies?.allowed?.length ? (
          <View style={styles.amenitiesRow}>
            {profile.policies.allowed.map((r) => (
              <View
                key={`ok-${r}`}
                style={[
                  styles.amenityChip,
                  { backgroundColor: isDark ? '#0B2E22' : '#ECFDF5', borderColor: tc.emerald }
                ]}
              >
                <Text style={[styles.amenityText, { color: isDark ? '#34D399' : tc.emerald }]}>✓ {r}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {profile.policies?.notAllowed?.length ? (
          <View style={styles.amenitiesRow}>
            {profile.policies.notAllowed.map((r) => (
              <View
                key={`no-${r}`}
                style={[styles.amenityChip, { backgroundColor: tc.white, borderColor: tc.line }]}
              >
                <Text style={[styles.amenityText, { color: tc.textSecondary }]}>✕ {r}</Text>
              </View>
            ))}
          </View>
        ) : null}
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  kicker: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1
  },
  modeToggle: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 2
  },
  modeBtn: {
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5
  },
  modeBtnText: {
    fontSize: 10.5,
    fontWeight: '800'
  },
  stepperBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 10
  },
  stepperCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  stepperDivider: {
    width: 1,
    height: 22,
    marginHorizontal: 10
  },
  stepperLabel: {
    fontSize: 11,
    fontWeight: '700'
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  stepBtn: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepBtnText: {
    fontSize: 13,
    fontWeight: '900'
  },
  stepValue: {
    fontSize: 13,
    fontWeight: '900',
    minWidth: 18,
    textAlign: 'center'
  },
  amenitiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  amenityChip: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  amenityText: {
    fontSize: 10,
    fontWeight: '700'
  },
  unitsList: {
    gap: 12
  },
  unitCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    gap: 10
  },
  unitImg: {
    width: '100%',
    height: 136,
    borderRadius: 12
  },
  unitBody: {
    gap: 6
  },
  unitTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  unitName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '900'
  },
  unitAreaPill: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2
  },
  unitArea: {
    fontSize: 10.5,
    fontWeight: '700'
  },
  unitSpecs: {
    fontSize: 12,
    fontWeight: '600'
  },
  unitTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6
  },
  unitTagPill: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3
  },
  unitTag: {
    fontSize: 10.5,
    fontWeight: '800'
  },
  unitFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 2
  },
  unitPrice: {
    fontSize: 16,
    fontWeight: '900'
  },
  unitSubPrice: {
    fontSize: 11,
    fontWeight: '600'
  },
  bookBtn: {
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 9
  },
  bookBtnText: {
    fontSize: 12,
    fontWeight: '900'
  },
  policyBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 11,
    gap: 8
  },
  policyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 4
  },
  policyHours: {
    fontSize: 11,
    fontWeight: '800'
  }
});
