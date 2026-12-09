import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { AccommodationProfile, AccommodationUnit } from '@afrolink/schemas';
import { colors, useAppTheme } from '../theme';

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

  const propertyLabel =
    profile.propertyType === 'serviced_apartment'
      ? isEn
        ? 'Serviced Apartment'
        : 'Appartement Meublé'
      : profile.propertyType === 'residence'
        ? isEn
          ? 'Business Residence'
          : 'Résidence Affaires'
        : isEn
          ? 'Business Hotel'
          : 'Hôtel d’Affaires';

  return (
    <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.kicker, { color: tc.emerald }]}>
            {isEn ? 'ROOMS & RATES' : 'CHAMBRES & TARIFS'}
          </Text>
          <View style={styles.metaPills}>
            <View style={[styles.typeBadge, { backgroundColor: tc.emerald }]}>
              <Text style={styles.typeBadgeText}>{propertyLabel}</Text>
            </View>
            {profile.foreignGuestRegistration ? (
              <View
                style={[
                  styles.foreignBadge,
                  { backgroundColor: isDark ? '#0B2E22' : '#ECFDF5', borderColor: tc.emerald }
                ]}
              >
                <Text style={[styles.foreignBadgeText, { color: tc.emerald }]}>
                  ✓ {isEn ? 'Passport OK (涉外)' : 'Passeport OK (涉外)'}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
        {hasMonthly ? (
          <View style={[styles.modeToggle, { backgroundColor: tc.sand, borderColor: tc.line }]}>
            <Pressable
              onPress={() => setStayMode('nightly')}
              style={[
                styles.modeBtn,
                stayMode === 'nightly' && { backgroundColor: tc.emerald }
              ]}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  { color: stayMode === 'nightly' ? '#FFFFFF' : tc.textSecondary }
                ]}
              >
                {isEn ? 'Night' : 'Nuit'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setStayMode('monthly')}
              style={[
                styles.modeBtn,
                stayMode === 'monthly' && { backgroundColor: tc.emerald }
              ]}
            >
              <Text
                style={[
                  styles.modeBtnText,
                  { color: stayMode === 'monthly' ? '#FFFFFF' : tc.textSecondary }
                ]}
              >
                {isEn ? '30d+' : 'Mois'}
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

      {/* Amenities Pills */}
      {profile.amenities.length > 0 ? (
        <View style={styles.amenitiesRow}>
          {profile.amenities.map((a) => (
            <View
              key={a}
              style={[styles.amenityChip, { backgroundColor: tc.sand, borderColor: tc.line }]}
            >
              <Text style={[styles.amenityText, { color: tc.textSecondary }]}>{a}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Units List */}
      <View style={styles.unitsList}>
        {profile.units.map((unit) => {
          const useMonthly = stayMode === 'monthly' && Boolean(unit.monthlyRateCny);
          const totalCny = useMonthly ? unit.monthlyRateCny! : unit.pricePerNightCny * nights;
          const totalUsd = Math.round(totalCny / CNY_PER_USD);
          return (
            <View
              key={unit.id}
              style={[styles.unitCard, { backgroundColor: tc.sand, borderColor: tc.line }]}
            >
              <Image source={{ uri: unit.imageUrl }} style={styles.unitImg} />
              <View style={styles.unitBody}>
                <View style={styles.unitTopRow}>
                  <Text style={[styles.unitName, { color: tc.ink }]} numberOfLines={1}>
                    {isEn ? unit.nameEn : unit.nameFr}
                  </Text>
                  <Text style={[styles.unitArea, { color: tc.textSecondary }]}>{unit.areaSqm} m²</Text>
                </View>
                <Text style={[styles.unitSpecs, { color: tc.textSecondary }]} numberOfLines={1}>
                  {isEn ? unit.bedConfigEn : unit.bedConfigFr} · max {unit.maxGuests}
                </Text>
                <View style={styles.unitTags}>
                  {unit.breakfastIncluded ? (
                    <Text style={[styles.unitTag, { color: tc.emerald }]}>
                      {isEn ? 'Breakfast' : 'Petit-déj'}
                    </Text>
                  ) : null}
                  {unit.freeCancellation ? (
                    <Text style={[styles.unitTag, { color: tc.emerald }]}>
                      {isEn ? 'Free cancel' : 'Annul. gratuite'}
                    </Text>
                  ) : null}
                </View>
                <View style={styles.unitFooter}>
                  <View>
                    <Text style={[styles.unitPrice, { color: tc.emerald }]}>¥{totalCny}</Text>
                    <Text style={[styles.unitSubPrice, { color: tc.textMuted }]}>
                      ~${totalUsd} · {useMonthly ? (isEn ? '1 mo' : '1 mois') : `${nights}n`}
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

      {/* Structured Hotel Policies Card */}
      <View style={[styles.policyBox, { backgroundColor: tc.sand, borderColor: tc.line }]}>
        <View style={styles.policyHead}>
          <Text style={[styles.kicker, { color: tc.emerald }]}>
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
                <Text style={[styles.amenityText, { color: tc.emerald }]}>✓ {r}</Text>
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

        <Text style={[styles.policyText, { color: tc.textMuted }]}>
          {(isEn ? profile.policies?.conditionsEn : profile.policies?.conditionsFr) ||
            (isEn ? profile.depositPolicyEn : profile.depositPolicyFr)}
        </Text>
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
  typeBadge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3
  },
  typeBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800'
  },
  foreignBadge: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  foreignBadgeText: {
    fontSize: 10,
    fontWeight: '800'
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
    paddingVertical: 4
  },
  modeBtnText: {
    fontSize: 10,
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
    gap: 10
  },
  unitCard: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden'
  },
  unitImg: {
    width: 96,
    height: '100%',
    minHeight: 108
  },
  unitBody: {
    flex: 1,
    padding: 10,
    justifyContent: 'space-between',
    gap: 4
  },
  unitTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6
  },
  unitName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '900'
  },
  unitArea: {
    fontSize: 10,
    fontWeight: '700'
  },
  unitSpecs: {
    fontSize: 11,
    fontWeight: '600'
  },
  unitTags: {
    flexDirection: 'row',
    gap: 8
  },
  unitTag: {
    fontSize: 10,
    fontWeight: '800'
  },
  unitFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4
  },
  unitPrice: {
    fontSize: 15,
    fontWeight: '900'
  },
  unitSubPrice: {
    fontSize: 10,
    fontWeight: '600'
  },
  bookBtn: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7
  },
  bookBtnText: {
    fontSize: 11,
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
  },
  policyText: {
    fontSize: 11,
    lineHeight: 16
  }
});
