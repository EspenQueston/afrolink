import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  estimateFreightQuote,
  resolveCorridorCities,
  resolveCorridorCurrency
} from '@afrolink/domain';
import type { FreightMode, FreightProfile } from '@afrolink/schemas';
import { useAppTheme } from '../theme';

const MODE_LABELS: Record<FreightMode, { fr: string; en: string }> = {
  sea_lcl: { fr: 'Bateau LCL', en: 'Sea LCL' },
  sea_fcl: { fr: 'Conteneur FCL', en: 'Sea FCL' },
  air_cargo: { fr: 'Avion', en: 'Air Cargo' },
  express: { fr: 'Express', en: 'Express' }
};

function fmtMoney(amount: number, currency: string): string {
  if (currency === 'XAF' || currency === 'XOF') return `${Math.round(amount).toLocaleString('fr-FR')} FCFA`;
  if (currency === 'CNY') return `¥${amount}`;
  if (currency === 'EUR') return `€${amount}`;
  return `$${amount}`;
}

function fmtUnit(unit: string, isEn: boolean): string {
  if (unit === 'cbm') return 'CBM';
  if (unit === 'piece') return isEn ? 'unit' : 'pièce';
  if (unit === 'carton') return 'carton';
  return 'kg';
}

export interface MobileFreightSectionProps {
  locale: 'fr' | 'en' | 'zh-CN';
  profile: FreightProfile;
  onRequestQuote: (params: {
    destination: string;
    mode: FreightMode;
    volumeOrWeight: string;
    estimatedUsd?: number;
  }) => void;
}

export function MobileFreightSection({
  locale,
  profile,
  onRequestQuote
}: MobileFreightSectionProps) {
  const { isDark } = useAppTheme();
  const isEn = locale === 'en';

  const [selectedCountry, setSelectedCountry] = useState(
    profile.corridors[0]?.countryCode ?? 'SN'
  );
  const [selectedCity, setSelectedCity] = useState<string>('');
  const [selectedMode, setSelectedMode] = useState<FreightMode>(profile.modes[0] ?? 'sea_lcl');
  const [volumeCbm, setVolumeCbm] = useState('1.5');
  const [weightKg, setWeightKg] = useState('50');
  const [tariffModeFilter, setTariffModeFilter] = useState<'all' | FreightMode>('all');
  const tariffItems = profile.tariffGrid ?? [];
  const filteredTariffs = useMemo(
    () =>
      tariffModeFilter === 'all'
        ? tariffItems
        : tariffItems.filter((t) => t.mode === tariffModeFilter),
    [tariffItems, tariffModeFilter]
  );

  const activeCorridor = useMemo(
    () => profile.corridors.find((c) => c.countryCode === selectedCountry) ?? profile.corridors[0],
    [profile.corridors, selectedCountry]
  );

  const activeCurrency = useMemo(
    () => (activeCorridor ? resolveCorridorCurrency(activeCorridor, profile.currency) : profile.currency ?? 'USD'),
    [activeCorridor, profile.currency]
  );

  const corridorCities = useMemo(
    () => (activeCorridor ? resolveCorridorCities(activeCorridor) : []),
    [activeCorridor]
  );

  const activeCity = useMemo(() => {
    if (corridorCities.length === 0) return null;
    return corridorCities.find((c) => c.city === selectedCity) ?? corridorCities[0]!;
  }, [corridorCities, selectedCity]);

  const isAir = selectedMode === 'air_cargo' || selectedMode === 'express';

  const estimate = useMemo(() => {
    if (!activeCorridor) return null;
    return estimateFreightQuote({
      corridor: activeCorridor,
      mode: selectedMode,
      city: activeCity?.city,
      currency: activeCurrency,
      volumeCbm: Number(volumeCbm) || 1,
      weightKg: Number(weightKg) || 10,
      minVolumeCbm: profile.minVolumeCbm,
      minWeightKg: profile.minWeightKg,
      docFeeUsd: profile.docFeeUsd
    });
  }, [activeCorridor, activeCity, activeCurrency, selectedMode, volumeCbm, weightKg, profile]);

  const cardBg = isDark ? '#0D1E17' : '#FFFFFF';
  const subtleBg = isDark ? '#132A20' : '#F3F5EE';
  const borderCol = isDark ? '#1E3B2E' : '#DCE5DD';
  const textCol = isDark ? '#F3F6F1' : '#0B1F17';
  const mutedCol = isDark ? '#8FA49A' : '#5F6E66';

  const handleOpenQuote = () => {
    const dest = activeCorridor
      ? `${isEn ? activeCorridor.countryNameEn : activeCorridor.countryNameFr} — ${activeCity?.city ?? activeCorridor.portOrHub}`
      : 'Afrique';
    onRequestQuote({
      destination: dest,
      mode: selectedMode,
      volumeOrWeight: isAir ? `${weightKg} kg` : `${volumeCbm} CBM`,
      estimatedUsd: estimate?.estimatedTotalUsd
    });
  };

  return (
    <View style={styles.wrap}>
      {/* Modes & Warehouse Strip */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
        <View style={styles.chipRow}>
          {profile.modes.map((m) => (
            <View key={m} style={[styles.badge, { backgroundColor: subtleBg }]}>
              <Text style={styles.badgeTxt}>{isEn ? MODE_LABELS[m].en : MODE_LABELS[m].fr}</Text>
            </View>
          ))}
          {profile.ddpAvailable && (
            <View style={[styles.badge, { backgroundColor: 'rgba(245,158,11,0.16)' }]}>
              <Text style={[styles.badgeTxt, { color: isDark ? '#FBBF24' : '#B45309' }]}>
                DDP {isEn ? 'Included' : 'Inclus'}
              </Text>
            </View>
          )}
          <View style={[styles.badge, { backgroundColor: subtleBg }]}>
            <Text style={[styles.badgeTxt, { color: textCol }]}>
              {profile.freeStorageDays}j {isEn ? 'free storage' : 'stockage offert'}
            </Text>
          </View>
        </View>

        {/* Destinations & City Rates (Single Currency per Country) */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={[styles.sectionTitle, { color: textCol }]}>
            {isEn ? 'Destinations & Rates' : 'Destinations & Tarifs'}
          </Text>
          <View style={[styles.badge, { backgroundColor: 'rgba(6,78,59,0.14)' }]}>
            <Text style={styles.badgeTxt}>
              {activeCurrency === 'XAF' || activeCurrency === 'XOF' ? 'FCFA' : activeCurrency}
            </Text>
          </View>
        </View>

        {/* Country selector pills */}
        <View style={styles.chipRow}>
          {profile.corridors.map((c) => {
            const active = c.countryCode === activeCorridor?.countryCode;
            const cCur = resolveCorridorCurrency(c, profile.currency);
            return (
              <Pressable
                key={c.countryCode}
                onPress={() => {
                  setSelectedCountry(c.countryCode);
                  setSelectedCity(resolveCorridorCities(c)[0]?.city ?? '');
                }}
                style={[
                  styles.modePill,
                  {
                    backgroundColor: active ? '#064E3B' : subtleBg,
                    borderWidth: 1,
                    borderColor: active ? '#064E3B' : borderCol
                  }
                ]}
              >
                <Text style={[styles.modePillTxt, { color: active ? '#FFFFFF' : textCol }]}>
                  {isEn ? c.countryNameEn : c.countryNameFr} ·{' '}
                  {cCur === 'XAF' || cCur === 'XOF' ? 'FCFA' : cCur}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* City selector cards (single currency for active country) */}
        <View style={styles.table}>
          {corridorCities.map((cityItem) => {
            const isCitySel = activeCity?.city === cityItem.city;
            return (
              <Pressable
                key={cityItem.city}
                onPress={() => setSelectedCity(cityItem.city)}
                style={[
                  styles.corridorRow,
                  {
                    backgroundColor: isCitySel ? 'rgba(6,78,59,0.12)' : subtleBg,
                    borderColor: isCitySel ? '#064E3B' : borderCol
                  }
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.corridorName, { color: textCol }]}>{cityItem.city}</Text>
                  <Text style={[styles.corridorMeta, { color: mutedCol }]}>
                    {cityItem.airTransitDays ?? activeCorridor?.airTransitDays ?? '7–14j'}
                  </Text>
                </View>
                <View style={styles.rateCol}>
                  {cityItem.seaRatePerCbm ? (
                    <Text style={styles.seaPrice}>
                      {fmtMoney(cityItem.seaRatePerCbm, activeCurrency)}/CBM
                    </Text>
                  ) : null}
                  {cityItem.airRatePerKg ? (
                    <Text style={styles.airPrice}>
                      {fmtMoney(cityItem.airRatePerKg, activeCurrency)}/kg
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Product × Mode × Unit × Currency Tariff Grid */}
      {tariffItems.length > 0 && (
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.sectionTitle, { color: textCol }]}>
            {isEn
              ? `Tariff Grid (${profile.currency ?? 'USD'})`
              : `Grille Tarifaire (${profile.currency === 'XAF' || profile.currency === 'XOF' ? 'FCFA' : profile.currency ?? 'USD'})`}
          </Text>
          <View style={styles.chipRow}>
            {(['all', ...profile.modes] as const).map((m) => (
              <Pressable
                key={`tm-${m}`}
                onPress={() => setTariffModeFilter(m)}
                style={[
                  styles.modePill,
                  { backgroundColor: tariffModeFilter === m ? '#064E3B' : subtleBg }
                ]}
              >
                <Text
                  style={[
                    styles.modePillTxt,
                    { color: tariffModeFilter === m ? '#FFFFFF' : textCol }
                  ]}
                >
                  {m === 'all' ? (isEn ? 'All' : 'Tous') : isEn ? MODE_LABELS[m].en : MODE_LABELS[m].fr}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.table}>
            {filteredTariffs.map((t) => (
              <Pressable
                key={t.id}
                onPress={() =>
                  onRequestQuote({
                    destination: t.destinationNote ?? activeCorridor?.portOrHub ?? 'Afrique',
                    mode: t.mode,
                    volumeOrWeight: `1 ${fmtUnit(t.unit, isEn)} (${isEn ? t.productCategoryEn : t.productCategoryFr})`
                  })
                }
                style={[styles.corridorRow, { backgroundColor: subtleBg, borderColor: borderCol }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.corridorName, { color: textCol }]}>
                    {isEn ? t.productCategoryEn : t.productCategoryFr}
                  </Text>
                  <Text style={[styles.corridorMeta, { color: mutedCol }]}>
                    {isEn ? MODE_LABELS[t.mode].en : MODE_LABELS[t.mode].fr} · {t.transitDays}
                    {t.destinationNote ? ` · ${t.destinationNote}` : ''}
                  </Text>
                </View>
                <Text style={styles.seaPrice}>
                  {fmtMoney(t.price, t.currency)}/{fmtUnit(t.unit, isEn)}
                </Text>
              </Pressable>
            ))}
          </View>

          {(profile.paymentTermsFr || profile.roundingRulesFr) ? (
            <View style={{ gap: 4, paddingTop: 4 }}>
              {(isEn ? profile.paymentTermsEn : profile.paymentTermsFr) ? (
                <Text style={{ fontSize: 11, fontWeight: '700', color: isDark ? '#FBBF24' : '#B45309' }}>
                  • {isEn ? profile.paymentTermsEn : profile.paymentTermsFr}
                </Text>
              ) : null}
              {(isEn ? profile.roundingRulesEn : profile.roundingRulesFr) ? (
                <Text style={{ fontSize: 11, color: mutedCol }}>
                  • {isEn ? profile.roundingRulesEn : profile.roundingRulesFr}
                </Text>
              ) : null}
            </View>
          ) : null}

          {profile.africaOffices && profile.africaOffices.length > 0 ? (
            <View style={{ gap: 6, paddingTop: 4 }}>
              {profile.africaOffices.map((off, idx) => (
                <View
                  key={`${off.city}-${idx}`}
                  style={{ borderWidth: 1, borderColor: borderCol, borderRadius: 12, padding: 10 }}
                >
                  <Text style={{ fontSize: 12, fontWeight: '900', color: '#064E3B' }}>
                    {off.city} · {off.phone}
                  </Text>
                  <Text style={{ fontSize: 11, color: textCol, marginTop: 2 }}>{off.address}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      )}

        {/* Interactive Calculator (Country + City + Single Currency) */}
      <View style={[styles.card, { backgroundColor: subtleBg, borderColor: borderCol }]}>
        <Text style={[styles.sectionTitle, { color: textCol }]}>
          {isEn ? 'Freight Estimator' : 'Estimateur Fret'}
        </Text>
        <View style={styles.chipRow}>
          {profile.modes.map((m) => (
            <Pressable
              key={m}
              onPress={() => setSelectedMode(m)}
              style={[
                styles.modePill,
                { backgroundColor: selectedMode === m ? '#064E3B' : cardBg }
              ]}
            >
              <Text
                style={[
                  styles.modePillTxt,
                  { color: selectedMode === m ? '#FFFFFF' : textCol }
                ]}
              >
                {isEn ? MODE_LABELS[m].en : MODE_LABELS[m].fr}
              </Text>
            </Pressable>
          ))}
        </View>

        {corridorCities.length > 1 ? (
          <View style={styles.chipRow}>
            {corridorCities.map((cityItem) => {
              const sel = activeCity?.city === cityItem.city;
              return (
                <Pressable
                  key={`calc-${cityItem.city}`}
                  onPress={() => setSelectedCity(cityItem.city)}
                  style={[
                    styles.modePill,
                    {
                      backgroundColor: sel ? '#F59E0B' : cardBg,
                      borderWidth: 1,
                      borderColor: sel ? '#F59E0B' : borderCol
                    }
                  ]}
                >
                  <Text style={[styles.modePillTxt, { color: sel ? '#0B1F17' : textCol }]}>
                    {cityItem.city}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <View style={styles.calcInputRow}>
          <Text style={[styles.calcLabel, { color: mutedCol }]}>
            {isAir ? (isEn ? 'Weight (kg)' : 'Poids (kg)') : 'Volume (CBM)'}
          </Text>
          <TextInput
            value={isAir ? weightKg : volumeCbm}
            onChangeText={isAir ? setWeightKg : setVolumeCbm}
            keyboardType="decimal-pad"
            style={[styles.calcInput, { backgroundColor: cardBg, borderColor: borderCol, color: textCol }]}
          />
        </View>

        {estimate ? (
          <View style={styles.estimateBox}>
            <View style={styles.estimateTop}>
              <Text style={styles.estimateEyebrow}>
                {estimate.cityLabel.toUpperCase()} · {isEn ? 'TOTAL' : 'ESTIMATION'}
              </Text>
              <View style={styles.transitPill}>
                <Text style={styles.transitTxt}>{estimate.transitDays}</Text>
              </View>
            </View>
            <Text style={styles.estimateAmount}>
              {fmtMoney(estimate.estimatedTotal, estimate.currency)}
            </Text>
            <Text style={styles.estimateDetail}>
              {estimate.billableUnits} {estimate.unitLabel} ×{' '}
              {fmtMoney(estimate.unitRate, estimate.currency)}
              {estimate.docFee > 0 ? ` + ${fmtMoney(estimate.docFee, estimate.currency)}` : ''}
            </Text>
          </View>
        ) : null}

        <Pressable onPress={handleOpenQuote} style={styles.ctaBtn}>
          <Text style={styles.ctaTxt}>
            {isEn ? 'Request exact cargo quote' : 'Demander un devis exact'}
          </Text>
        </Pressable>
      </View>

      {/* Cargo Rules */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
        <Text style={[styles.sectionTitle, { color: textCol }]}>
          {isEn ? 'Cargo Rules' : 'Marchandises acceptées / interdites'}
        </Text>
        <View style={styles.rulesGrid}>
          {profile.acceptedGoods.map((g) => (
            <Text key={g} style={[styles.ruleLine, { color: textCol }]}>
              <Text style={{ color: '#064E3B', fontWeight: '900' }}>✓ </Text>
              {g}
            </Text>
          ))}
          {profile.restrictedGoods.map((g) => (
            <Text key={g} style={[styles.ruleLine, { color: mutedCol }]}>
              <Text style={{ color: '#DC2626', fontWeight: '900' }}>✕ </Text>
              {g}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  badgeTxt: { fontSize: 11, fontWeight: '800', color: '#064E3B' },
  sectionTitle: { fontSize: 15, fontWeight: '900' },
  table: { gap: 8 },
  corridorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8
  },
  corridorName: { fontSize: 13, fontWeight: '800' },
  corridorMeta: { fontSize: 11, marginTop: 2 },
  rateCol: { alignItems: 'flex-end' },
  seaPrice: { fontSize: 13, fontWeight: '900', color: '#064E3B' },
  airPrice: { fontSize: 11, fontWeight: '800', color: '#B45309' },
  modePill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  modePillTxt: { fontSize: 11, fontWeight: '800' },
  calcInputRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  calcLabel: { fontSize: 12, fontWeight: '800' },
  calcInput: {
    width: 110,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    textAlign: 'right',
    fontSize: 14,
    fontWeight: '900'
  },
  estimateBox: { backgroundColor: '#064E3B', borderRadius: 16, padding: 14 },
  estimateTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  estimateEyebrow: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '800' },
  transitPill: { backgroundColor: '#F59E0B', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  transitTxt: { color: '#0B1F17', fontSize: 10, fontWeight: '900' },
  estimateAmount: { color: '#FFFFFF', fontSize: 24, fontWeight: '900', marginTop: 4 },
  estimateDetail: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2 },
  ctaBtn: { backgroundColor: '#F59E0B', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  ctaTxt: { color: '#0B1F17', fontSize: 14, fontWeight: '900' },
  rulesGrid: { gap: 4 },
  ruleLine: { fontSize: 12, fontWeight: '600' }
});
