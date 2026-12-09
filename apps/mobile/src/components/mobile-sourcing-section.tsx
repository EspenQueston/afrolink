import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { estimateSourcingCost } from '@afrolink/domain';
import type { SourcingProfile, SourcingServiceKey } from '@afrolink/schemas';
import { useAppTheme } from '../theme';

export interface MobileSourcingSectionProps {
  locale: 'fr' | 'en' | 'zh-CN';
  profile: SourcingProfile;
  onStartInquiry: (params: {
    sector: string;
    serviceKey: SourcingServiceKey;
    budgetUsd: number;
  }) => void;
}

export function MobileSourcingSection({
  locale,
  profile,
  onStartInquiry
}: MobileSourcingSectionProps) {
  const { isDark } = useAppTheme();
  const isEn = locale === 'en';
  const [orderValueUsd, setOrderValueUsd] = useState(String(Math.max(profile.minOrderUsd, 5000)));
  const [selectedSector, setSelectedSector] = useState(profile.sectors[0] ?? 'Sourcing');
  const [includeQc, setIncludeQc] = useState(true);
  const [includeLoading, setIncludeLoading] = useState(false);

  const estimate = useMemo(
    () =>
      estimateSourcingCost({
        profile,
        orderValueUsd: Number(orderValueUsd) || profile.minOrderUsd,
        includeQcInspection: includeQc,
        includeContainerLoading: includeLoading
      }),
    [profile, orderValueUsd, includeQc, includeLoading]
  );

  const cardBg = isDark ? '#0D1E17' : '#FFFFFF';
  const subtleBg = isDark ? '#132A20' : '#F3F5EE';
  const borderCol = isDark ? '#1E3B2E' : '#DCE5DD';
  const textCol = isDark ? '#F3F6F1' : '#0B1F17';
  const mutedCol = isDark ? '#8FA49A' : '#5F6E66';

  return (
    <View style={styles.wrap}>
      {/* KPIs */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiBox, { backgroundColor: subtleBg, borderColor: borderCol }]}>
          <Text style={[styles.kpiLbl, { color: mutedCol }]}>COMMISSION</Text>
          <Text style={styles.kpiVal}>
            {profile.commissionPercentMin}–{profile.commissionPercentMax}%
          </Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: subtleBg, borderColor: borderCol }]}>
          <Text style={[styles.kpiLbl, { color: mutedCol }]}>AUDIT QC</Text>
          <Text style={[styles.kpiVal, { color: textCol }]}>¥{profile.qcInspectionFeeCny}</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: subtleBg, borderColor: borderCol }]}>
          <Text style={[styles.kpiLbl, { color: mutedCol }]}>MOQ</Text>
          <Text style={[styles.kpiVal, { color: textCol }]}>${profile.minOrderUsd}+</Text>
        </View>
      </View>

      {/* Services & Pricing */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
        <Text style={[styles.sectionTitle, { color: textCol }]}>
          {isEn ? 'Services & Transparent Pricing' : 'Services & Tarification Transparente'}
        </Text>
        <View style={styles.serviceGrid}>
          {profile.services.map((svc) => (
            <Pressable
              key={svc.id}
              onPress={() =>
                onStartInquiry({
                  sector: profile.sectors[0] ?? 'Sourcing',
                  serviceKey: svc.key,
                  budgetUsd: Number(orderValueUsd) || profile.minOrderUsd
                })
              }
              style={[styles.serviceCard, { backgroundColor: subtleBg, borderColor: borderCol }]}
            >
              <Text style={[styles.serviceName, { color: textCol }]}>
                {isEn ? svc.nameEn : svc.nameFr}
              </Text>
              <Text style={styles.servicePrice}>
                {isEn ? svc.pricingLabelEn : svc.pricingLabelFr}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={styles.chipRow}>
          {profile.sectors.map((s) => {
            const active = selectedSector === s;
            return (
              <Pressable
                key={s}
                onPress={() => setSelectedSector(s)}
                style={[
                  styles.sectorChip,
                  {
                    borderColor: active ? '#064E3B' : borderCol,
                    backgroundColor: active ? '#064E3B' : cardBg
                  }
                ]}
              >
                <Text style={[styles.sectorTxt, { color: active ? '#FFFFFF' : textCol }]}>{s}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Budget Estimator */}
      <View style={[styles.card, { backgroundColor: subtleBg, borderColor: borderCol }]}>
        <Text style={[styles.sectionTitle, { color: textCol }]}>
          {isEn ? 'Sourcing Fee Estimator' : 'Simulateur Frais Sourcing'}
        </Text>
        <View style={styles.inputRow}>
          <Text style={[styles.inputLbl, { color: mutedCol }]}>
            {isEn ? 'Order value ($ USD)' : 'Commande ($ USD)'}
          </Text>
          <TextInput
            value={orderValueUsd}
            onChangeText={setOrderValueUsd}
            keyboardType="numeric"
            style={[styles.input, { backgroundColor: cardBg, borderColor: borderCol, color: textCol }]}
          />
        </View>

        <Pressable
          onPress={() => setIncludeQc((v) => !v)}
          style={[styles.toggleRow, { backgroundColor: cardBg, borderColor: borderCol }]}
        >
          <Text style={[styles.toggleTxt, { color: textCol }]}>
            {isEn ? 'Include QC Audit' : 'Inclure Inspection QC'} (¥{profile.qcInspectionFeeCny})
          </Text>
          <Text style={{ color: '#064E3B', fontWeight: '900', fontSize: 14 }}>
            {includeQc ? '☑' : '☐'}
          </Text>
        </Pressable>

        {profile.containerLoadingFeeCny ? (
          <Pressable
            onPress={() => setIncludeLoading((v) => !v)}
            style={[styles.toggleRow, { backgroundColor: cardBg, borderColor: borderCol }]}
          >
            <Text style={[styles.toggleTxt, { color: textCol }]}>
              {isEn ? 'Container loading supervision' : 'Supervision chargement conteneur'} (¥
              {profile.containerLoadingFeeCny})
            </Text>
            <Text style={{ color: '#064E3B', fontWeight: '900', fontSize: 14 }}>
              {includeLoading ? '☑' : '☐'}
            </Text>
          </Pressable>
        ) : null}

        <View style={styles.estimateBox}>
          <Text style={styles.estimateEyebrow}>
            {isEn ? 'INDICATIVE AGENCY FEE' : 'BUDGET AGENCE INDICATIF'}
          </Text>
          <Text style={styles.estimateAmount}>
            ${estimate.estimatedTotalMinUsd} – ${estimate.estimatedTotalMaxUsd}
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, marginTop: 2 }}>
            Commission ${estimate.commissionMinUsd}–${estimate.commissionMaxUsd}
            {estimate.qcFeeCny > 0 ? ` + QC ¥${estimate.qcFeeCny}` : ''}
            {estimate.loadingFeeCny > 0 ? ` + Loading ¥${estimate.loadingFeeCny}` : ''}
          </Text>
        </View>

        <Pressable
          onPress={() =>
            onStartInquiry({
              sector: selectedSector,
              serviceKey: 'factory_search',
              budgetUsd: Number(orderValueUsd) || profile.minOrderUsd
            })
          }
          style={styles.ctaBtn}
        >
          <Text style={styles.ctaTxt}>
            {isEn ? 'Start a Sourcing Inquiry' : 'Lancer une demande Sourcing'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 10 },
  kpiLbl: { fontSize: 9, fontWeight: '800' },
  kpiVal: { fontSize: 15, fontWeight: '900', color: '#064E3B', marginTop: 2 },
  card: { borderRadius: 16, borderWidth: 1, padding: 12, gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '900' },
  serviceGrid: { gap: 8 },
  serviceCard: { borderRadius: 12, borderWidth: 1, padding: 11, gap: 4 },
  serviceName: { fontSize: 13, fontWeight: '800' },
  servicePrice: { fontSize: 12, fontWeight: '900', color: '#064E3B' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sectorChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  sectorTxt: { fontSize: 11, fontWeight: '700' },
  inputRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  inputLbl: { fontSize: 12, fontWeight: '800' },
  input: {
    width: 120,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    textAlign: 'right',
    fontSize: 14,
    fontWeight: '900'
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  toggleTxt: { fontSize: 12, fontWeight: '700' },
  estimateBox: { backgroundColor: '#064E3B', borderRadius: 16, padding: 14 },
  estimateEyebrow: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '800' },
  estimateAmount: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', marginTop: 4 },
  ctaBtn: { backgroundColor: '#F59E0B', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  ctaTxt: { color: '#0B1F17', fontSize: 14, fontWeight: '900' }
});
