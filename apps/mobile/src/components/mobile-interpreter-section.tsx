import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { estimateInterpreterCost } from '@afrolink/domain';
import type { InterpreterMissionKey, InterpreterProfile } from '@afrolink/schemas';
import { useAppTheme } from '../theme';

export interface MobileInterpreterSectionProps {
  locale: 'fr' | 'en' | 'zh-CN';
  profile: InterpreterProfile;
  onReserveInterpreter: (params: {
    missionKey: InterpreterMissionKey;
    city: string;
    days: number;
    languagePair: string;
    estimatedCny: number;
  }) => void;
}

export function MobileInterpreterSection({
  locale,
  profile,
  onReserveInterpreter
}: MobileInterpreterSectionProps) {
  const { isDark } = useAppTheme();
  const isEn = locale === 'en';

  const [days, setDays] = useState(2);
  const [targetCity, setTargetCity] = useState(profile.baseCity);
  const [selectedLangPair, setSelectedLangPair] = useState(
    profile.languagePairs[0] ?? 'FR ↔ 中文'
  );
  const [selectedMission, setSelectedMission] = useState<InterpreterMissionKey>(
    profile.missions[0]?.key ?? 'market_tour'
  );

  const estimate = useMemo(
    () =>
      estimateInterpreterCost({
        profile,
        days,
        targetCity,
        missionKey: selectedMission
      }),
    [profile, days, targetCity, selectedMission]
  );

  const cardBg = isDark ? '#12271F' : '#FFFFFF';
  const subtleBg = isDark ? '#091812' : '#F3F5EE';
  const borderCol = isDark ? '#223D32' : '#DCE5DD';
  const textCol = isDark ? '#F3F6F1' : '#0B1F17';
  const mutedCol = isDark ? '#8FA49A' : '#5F6E66';
  const accentGreen = isDark ? '#34D399' : '#064E3B';
  const accentAmber = isDark ? '#FBBF24' : '#B45309';

  return (
    <View style={styles.wrap}>
      {/* Language Pairs & Base/Out-of-City Rates */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
        <Text style={[styles.kicker, { color: accentGreen }]}>
          {isEn ? 'LANGUAGES & DAILY RATES' : 'LANGUES & TARIFS JOURNALIERS'}
        </Text>

        <View style={styles.chipRow}>
          {profile.languagePairs.map((pair) => {
            const active = selectedLangPair === pair;
            return (
              <Pressable
                key={pair}
                onPress={() => setSelectedLangPair(pair)}
                style={[
                  styles.langPill,
                  {
                    backgroundColor: active ? (isDark ? '#10B981' : '#064E3B') : subtleBg,
                    borderWidth: 1,
                    borderColor: active ? (isDark ? '#10B981' : '#064E3B') : borderCol
                  }
                ]}
              >
                <Text
                  style={[
                    styles.langPillTxt,
                    { color: active ? (isDark ? '#04140E' : '#FFFFFF') : textCol }
                  ]}
                >
                  {pair}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.rateRow}>
          <View style={[styles.rateBox, { backgroundColor: subtleBg, borderColor: borderCol }]}>
            <Text style={[styles.rateLabel, { color: mutedCol }]} numberOfLines={1}>
              {isEn ? `IN ${profile.baseCity.toUpperCase()}` : `DANS ${profile.baseCity.toUpperCase()}`}
            </Text>
            <Text style={[styles.rateVal, { color: accentGreen }]}>
              ¥{profile.dailyRateCny}
              <Text style={[styles.rateUnit, { color: mutedCol }]}>/{isEn ? 'day' : 'j'}</Text>
            </Text>
          </View>
          <View style={[styles.rateBox, { backgroundColor: subtleBg, borderColor: borderCol }]}>
            <Text style={[styles.rateLabel, { color: mutedCol }]} numberOfLines={1}>
              {isEn ? 'OUTSIDE CITY' : 'HORS VILLE'}
            </Text>
            <Text style={[styles.rateVal, { color: accentAmber }]}>
              ¥{profile.dailyRateCny + profile.outOfCitySupplementCny}
              <Text style={[styles.rateUnit, { color: mutedCol }]}>/{isEn ? 'day' : 'j'}</Text>
            </Text>
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: textCol }]}>
          {isEn ? 'Select a Mission' : 'Missions & Tarifs'}
        </Text>
        <View style={styles.missionList}>
          {profile.missions.map((m) => {
            const active = m.key === selectedMission;
            return (
              <Pressable
                key={m.id}
                onPress={() => setSelectedMission(m.key)}
                style={[
                  styles.missionCard,
                  {
                    backgroundColor: active
                      ? isDark
                        ? 'rgba(16,185,129,0.16)'
                        : '#ECFDF5'
                      : subtleBg,
                    borderColor: active ? accentGreen : borderCol
                  }
                ]}
              >
                <Text style={[styles.missionName, { color: textCol }]}>
                  {isEn ? m.nameEn : m.nameFr}
                </Text>
                <View style={styles.missionRight}>
                  <Text style={[styles.missionPrice, { color: accentGreen }]}>
                    ¥{m.rateCny}/{isEn ? 'd' : 'j'}
                  </Text>
                  <Text style={[styles.missionHours, { color: mutedCol }]}>
                    {m.hoursIncluded}h · ~${Math.round(m.rateCny / 7.2)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Days & City Simulator */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
        <Text style={[styles.kicker, { color: accentGreen }]}>
          {isEn ? 'DAYS & CITY SIMULATOR' : 'SIMULATEUR JOURS & VILLE'}
        </Text>

        <View style={[styles.stepperCard, { backgroundColor: subtleBg, borderColor: borderCol }]}>
          <Text style={[styles.stepperLbl, { color: textCol }]}>
            {isEn ? 'Duration' : 'Durée'}
          </Text>
          <View style={styles.stepperBtns}>
            <Pressable
              onPress={() => setDays((d) => Math.max(1, d - 1))}
              style={[styles.stepBtn, { backgroundColor: cardBg, borderColor: borderCol, borderWidth: 1 }]}
            >
              <Text style={[styles.stepTxt, { color: textCol }]}>−</Text>
            </Pressable>
            <Text style={[styles.stepVal, { color: accentGreen }]}>
              {days} {isEn ? (days > 1 ? 'days' : 'day') : days > 1 ? 'jours' : 'jour'}
            </Text>
            <Pressable
              onPress={() => setDays((d) => Math.min(14, d + 1))}
              style={[styles.stepBtn, { backgroundColor: isDark ? '#10B981' : '#064E3B' }]}
            >
              <Text style={[styles.stepTxt, { color: isDark ? '#04140E' : '#FFFFFF' }]}>+</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.chipRow}>
          {profile.citiesCovered.map((c) => {
            const active = targetCity === c;
            return (
              <Pressable
                key={c}
                onPress={() => setTargetCity(c)}
                style={[
                  styles.cityPill,
                  {
                    backgroundColor: active ? (isDark ? '#10B981' : '#064E3B') : subtleBg,
                    borderColor: active ? (isDark ? '#10B981' : '#064E3B') : borderCol,
                    borderWidth: 1
                  }
                ]}
              >
                <Text
                  style={[
                    styles.cityTxt,
                    { color: active ? (isDark ? '#04140E' : '#FFFFFF') : textCol }
                  ]}
                >
                  {c}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.estimateBox}>
          <Text style={styles.estimateEyebrow}>
            {isEn ? 'ESTIMATED BUDGET' : 'BUDGET ESTIMÉ'}
          </Text>
          <Text style={styles.estimateAmount}>
            ¥{estimate.totalCny.toLocaleString()}{' '}
            <Text style={styles.estimateUsd}>(~${estimate.approxUsd})</Text>
          </Text>
          <Text style={styles.estimateDetail}>
            {days}j × ¥{estimate.dailyRateCny}
            {estimate.outOfCityApplied
              ? ` + ¥${estimate.outOfCitySupplementTotalCny} (${isEn ? 'out-of-city' : 'hors-ville'})`
              : ''}
          </Text>
        </View>

        <Pressable
          onPress={() =>
            onReserveInterpreter({
              missionKey: selectedMission,
              city: targetCity,
              days,
              languagePair: selectedLangPair,
              estimatedCny: estimate.totalCny
            })
          }
          style={styles.ctaBtn}
        >
          <Text style={styles.ctaTxt}>
            {isEn ? 'Book this Interpreter' : 'Réserver cet interprète'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  card: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 11 },
  kicker: { fontSize: 10.5, fontWeight: '900', letterSpacing: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  langPill: { paddingHorizontal: 11, paddingVertical: 6, borderRadius: 10 },
  langPillTxt: { fontSize: 12, fontWeight: '800' },
  rateRow: { flexDirection: 'row', gap: 8 },
  rateBox: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 11 },
  rateLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.4 },
  rateVal: { fontSize: 17, fontWeight: '900', marginTop: 3 },
  rateUnit: { fontSize: 11, fontWeight: '600' },
  sectionTitle: { fontSize: 14, fontWeight: '900', marginTop: 2 },
  missionList: { gap: 8 },
  missionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    gap: 10
  },
  missionName: { fontSize: 13, fontWeight: '800', flex: 1 },
  missionRight: { alignItems: 'flex-end', flexShrink: 0 },
  missionPrice: { fontSize: 13, fontWeight: '900' },
  missionHours: { fontSize: 10.5, fontWeight: '700' },
  stepperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9
  },
  stepperLbl: { fontSize: 13, fontWeight: '800' },
  stepperBtns: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { fontSize: 16, fontWeight: '900' },
  stepVal: { fontSize: 13, fontWeight: '900', minWidth: 56, textAlign: 'center' },
  cityPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  cityTxt: { fontSize: 12, fontWeight: '800' },
  estimateBox: { backgroundColor: '#064E3B', borderRadius: 16, padding: 14 },
  estimateEyebrow: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  estimateAmount: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', marginTop: 4 },
  estimateUsd: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.82)' },
  estimateDetail: { color: 'rgba(255,255,255,0.82)', fontSize: 11, marginTop: 3 },
  ctaBtn: { backgroundColor: '#F59E0B', borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  ctaTxt: { color: '#0B1F17', fontSize: 14, fontWeight: '900' }
});
