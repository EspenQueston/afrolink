import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { estimateFreightQuote } from '@afrolink/domain';
import type { FreightMode, FreightProfile } from '@afrolink/schemas';
import { useAppTheme } from '../theme';

const MODE_LABELS: Record<FreightMode, { fr: string; en: string }> = {
  sea_lcl: { fr: 'Mer LCL', en: 'Sea LCL' },
  sea_fcl: { fr: 'Conteneur FCL', en: 'Sea FCL' },
  air_cargo: { fr: 'Aérien', en: 'Air Cargo' },
  express: { fr: 'Express', en: 'Express' }
};

export interface MobileFreightSectionProps {
  locale: 'fr' | 'en';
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
  const [selectedMode, setSelectedMode] = useState<FreightMode>(profile.modes[0] ?? 'sea_lcl');
  const [volumeCbm, setVolumeCbm] = useState('1.5');
  const [weightKg, setWeightKg] = useState('50');

  const activeCorridor = useMemo(
    () => profile.corridors.find((c) => c.countryCode === selectedCountry) ?? profile.corridors[0],
    [profile.corridors, selectedCountry]
  );

  const isAir = selectedMode === 'air_cargo' || selectedMode === 'express';

  const estimate = useMemo(() => {
    if (!activeCorridor) return null;
    return estimateFreightQuote({
      corridor: activeCorridor,
      mode: selectedMode,
      volumeCbm: Number(volumeCbm) || 1,
      weightKg: Number(weightKg) || 10,
      minVolumeCbm: profile.minVolumeCbm,
      minWeightKg: profile.minWeightKg,
      docFeeUsd: profile.docFeeUsd
    });
  }, [activeCorridor, selectedMode, volumeCbm, weightKg, profile]);

  const cardBg = isDark ? '#0D1E17' : '#FFFFFF';
  const subtleBg = isDark ? '#132A20' : '#F3F5EE';
  const borderCol = isDark ? '#1E3B2E' : '#DCE5DD';
  const textCol = isDark ? '#F3F6F1' : '#0B1F17';
  const mutedCol = isDark ? '#8FA49A' : '#5F6E66';

  const handleOpenQuote = () => {
    const dest = activeCorridor
      ? `${isEn ? activeCorridor.countryNameEn : activeCorridor.countryNameFr} (${activeCorridor.portOrHub})`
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

        {/* Corridors Table */}
        <Text style={[styles.sectionTitle, { color: textCol }]}>
          {isEn ? 'Africa Corridors & Indicative Rates' : 'Corridors Afrique & Tarifs Indicatifs'}
        </Text>
        <View style={styles.table}>
          {profile.corridors.map((c) => {
            const active = c.countryCode === selectedCountry;
            return (
              <Pressable
                key={c.countryCode}
                onPress={() => setSelectedCountry(c.countryCode)}
                style={[
                  styles.corridorRow,
                  {
                    backgroundColor: active ? 'rgba(6,78,59,0.12)' : subtleBg,
                    borderColor: active ? '#064E3B' : borderCol
                  }
                ]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={[styles.corridorName, { color: textCol }]}>
                    {c.countryCode} · {isEn ? c.countryNameEn : c.countryNameFr}
                  </Text>
                  <Text style={[styles.corridorMeta, { color: mutedCol }]}>
                    {c.portOrHub} · {c.seaTransitDays ?? c.airTransitDays} ·{' '}
                    {isEn ? c.frequencyEn : c.frequencyFr}
                  </Text>
                </View>
                <View style={styles.rateCol}>
                  {c.seaUsdPerCbm ? (
                    <Text style={styles.seaPrice}>${c.seaUsdPerCbm}/CBM</Text>
                  ) : null}
                  {c.airUsdPerKg ? (
                    <Text style={styles.airPrice}>${c.airUsdPerKg}/kg</Text>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Interactive Calculator */}
      <View style={[styles.card, { backgroundColor: subtleBg, borderColor: borderCol }]}>
        <Text style={[styles.sectionTitle, { color: textCol }]}>
          {isEn ? 'Instant Freight Estimator' : 'Calculateur Fret Indicatif'}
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
                {isEn ? 'INDICATIVE TOTAL' : 'ESTIMATION INDICATIVE'}
              </Text>
              <View style={styles.transitPill}>
                <Text style={styles.transitTxt}>{estimate.transitDays}</Text>
              </View>
            </View>
            <Text style={styles.estimateAmount}>${estimate.estimatedTotalUsd}</Text>
            <Text style={styles.estimateDetail}>
              {estimate.billableUnits} {estimate.unitLabel} × ${estimate.unitRateUsd} + $
              {estimate.docFeeUsd} {isEn ? 'doc fee' : 'dossier'}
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
