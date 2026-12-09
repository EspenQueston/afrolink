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

  const cardBg = isDark ? '#0D1E17' : '#FFFFFF';
  const subtleBg = isDark ? '#132A20' : '#F3F5EE';
  const borderCol = isDark ? '#1E3B2E' : '#DCE5DD';
  const textCol = isDark ? '#F3F6F1' : '#0B1F17';
  const mutedCol = isDark ? '#8FA49A' : '#5F6E66';

  return (
    <View style={styles.wrap}>
      {/* Language Pairs & Base Rate */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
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
                    backgroundColor: active ? '#064E3B' : subtleBg,
                    borderWidth: 1,
                    borderColor: active ? '#064E3B' : borderCol
                  }
                ]}
              >
                <Text style={[styles.langPillTxt, { color: active ? '#FFFFFF' : textCol }]}>
                  {pair}
                </Text>
              </Pressable>
            );
          })}
          {profile.cantonFairExperienced && (
            <View style={[styles.langPill, { backgroundColor: 'rgba(245,158,11,0.18)' }]}>
              <Text style={[styles.langPillTxt, { color: isDark ? '#FBBF24' : '#B45309' }]}>
                Canton Fair
              </Text>
            </View>
          )}
          {profile.yearsExperience ? (
            <View style={[styles.langPill, { backgroundColor: subtleBg }]}>
              <Text style={[styles.langPillTxt, { color: textCol }]}>
                {profile.yearsExperience}+ {isEn ? 'yrs' : 'ans'}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1, borderRadius: 12, padding: 10, backgroundColor: subtleBg }}>
            <Text style={{ fontSize: 10, fontWeight: '800', color: mutedCol }}>
              {isEn ? `IN ${profile.baseCity.toUpperCase()}` : `DANS ${profile.baseCity.toUpperCase()}`}
            </Text>
            <Text style={{ fontSize: 16, fontWeight: '900', color: '#064E3B', marginTop: 2 }}>
              ¥{profile.dailyRateCny}/{isEn ? 'day' : 'j'}
            </Text>
          </View>
          <View style={{ flex: 1, borderRadius: 12, padding: 10, backgroundColor: subtleBg }}>
            <Text style={{ fontSize: 10, fontWeight: '800', color: mutedCol }}>
              {isEn ? 'OUTSIDE CITY' : 'HORS VILLE'}
            </Text>
            <Text style={{ fontSize: 16, fontWeight: '900', color: '#B45309', marginTop: 2 }}>
              ¥{profile.dailyRateCny + profile.outOfCitySupplementCny}/{isEn ? 'day' : 'j'}
            </Text>
          </View>
        </View>

        <Text style={[styles.sectionTitle, { color: textCol }]}>
          {isEn ? 'Missions & Daily Rates' : 'Missions & Tarifs Journaliers'}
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
                    backgroundColor: active ? 'rgba(6,78,59,0.12)' : subtleBg,
                    borderColor: active ? '#064E3B' : borderCol
                  }
                ]}
              >
                <Text style={[styles.missionName, { color: textCol }]}>
                  {isEn ? m.nameEn : m.nameFr}
                </Text>
                <Text style={styles.missionPrice}>
                  ¥{m.rateCny}/{isEn ? 'day' : 'j'} · {m.hoursIncluded}h
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Days & City Simulator */}
      <View style={[styles.card, { backgroundColor: subtleBg, borderColor: borderCol }]}>
        <Text style={[styles.sectionTitle, { color: textCol }]}>
          {isEn ? 'Days & City Simulator' : 'Simulateur Jours & Ville'}
        </Text>

        <View style={[styles.stepperCard, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.stepperLbl, { color: textCol }]}>
            {isEn ? 'Duration' : 'Durée'}
          </Text>
          <View style={styles.stepperBtns}>
            <Pressable
              onPress={() => setDays((d) => Math.max(1, d - 1))}
              style={[styles.stepBtn, { backgroundColor: subtleBg }]}
            >
              <Text style={[styles.stepTxt, { color: textCol }]}>−</Text>
            </Pressable>
            <Text style={[styles.stepVal, { color: textCol }]}>
              {days} {isEn ? (days > 1 ? 'days' : 'day') : days > 1 ? 'jours' : 'jour'}
            </Text>
            <Pressable
              onPress={() => setDays((d) => Math.min(7, d + 1))}
              style={[styles.stepBtn, { backgroundColor: '#064E3B' }]}
            >
              <Text style={[styles.stepTxt, { color: '#FFFFFF' }]}>+</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.chipRow}>
          {profile.citiesCovered.map((c) => (
            <Pressable
              key={c}
              onPress={() => setTargetCity(c)}
              style={[styles.cityPill, { backgroundColor: targetCity === c ? '#064E3B' : cardBg }]}
            >
              <Text style={[styles.cityTxt, { color: targetCity === c ? '#FFFFFF' : textCol }]}>
                {c}
              </Text>
            </Pressable>
          ))}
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
  wrap: { gap: 10 },
  card: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 10 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  langPill: { backgroundColor: '#064E3B', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  langPillTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '900' },
  sectionTitle: { fontSize: 15, fontWeight: '900' },
  missionList: { gap: 8 },
  missionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
    gap: 8
  },
  missionName: { fontSize: 13, fontWeight: '800', flex: 1 },
  missionPrice: { fontSize: 12, fontWeight: '900', color: '#064E3B' },
  stepperCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  stepperLbl: { fontSize: 13, fontWeight: '800' },
  stepperBtns: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { fontSize: 16, fontWeight: '900' },
  stepVal: { fontSize: 13, fontWeight: '900', minWidth: 52, textAlign: 'center' },
  cityPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  cityTxt: { fontSize: 12, fontWeight: '800' },
  estimateBox: { backgroundColor: '#064E3B', borderRadius: 16, padding: 14 },
  estimateEyebrow: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '800' },
  estimateAmount: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', marginTop: 4 },
  estimateUsd: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.8)' },
  estimateDetail: { color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2 },
  ctaBtn: { backgroundColor: '#F59E0B', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  ctaTxt: { color: '#0B1F17', fontSize: 14, fontWeight: '900' }
});
