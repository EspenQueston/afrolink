import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { estimateSourcingCost } from '@afrolink/domain';
import type { SourcingProfile, SourcingServiceKey } from '@afrolink/schemas';
import { useAppTheme } from '../theme';

const ORDER_PRESETS = [2000, 5000, 10000, 25000] as const;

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
  const [selectedService, setSelectedService] = useState<SourcingServiceKey>(
    profile.services[0]?.key ?? 'factory_search'
  );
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

  const cardBg = isDark ? '#12271F' : '#FFFFFF';
  const subtleBg = isDark ? '#091812' : '#F3F5EE';
  const borderCol = isDark ? '#223D32' : '#DCE5DD';
  const textCol = isDark ? '#F3F6F1' : '#0B1F17';
  const mutedCol = isDark ? '#8FA49A' : '#5F6E66';
  const accentGreen = isDark ? '#34D399' : '#064E3B';

  return (
    <View style={styles.wrap}>
      {/* Compact 3-KPI Strip */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.kpiLbl, { color: mutedCol }]}>COMMISSION</Text>
          <Text style={[styles.kpiVal, { color: accentGreen }]}>
            {profile.commissionPercentMin}–{profile.commissionPercentMax}%
          </Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.kpiLbl, { color: mutedCol }]}>AUDIT QC</Text>
          <Text style={[styles.kpiVal, { color: textCol }]}>¥{profile.qcInspectionFeeCny}</Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.kpiLbl, { color: mutedCol }]}>MOQ</Text>
          <Text style={[styles.kpiVal, { color: textCol }]}>${profile.minOrderUsd}+</Text>
        </View>
      </View>

      {/* Services & Selectable Sectors */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
        <Text style={[styles.kicker, { color: accentGreen }]}>
          {isEn ? 'SERVICES & PRICING' : 'SERVICES & TARIFICATION'}
        </Text>
        <View style={styles.serviceGrid}>
          {profile.services.map((svc) => {
            const active = selectedService === svc.key;
            return (
              <Pressable
                key={svc.id}
                onPress={() => setSelectedService(svc.key)}
                style={[
                  styles.serviceCard,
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
                <View style={styles.serviceTop}>
                  <Text style={[styles.serviceName, { color: textCol }]}>
                    {isEn ? svc.nameEn : svc.nameFr}
                  </Text>
                  {(svc.turnaroundFr || svc.turnaroundEn) ? (
                    <View style={[styles.turnPill, { backgroundColor: cardBg, borderColor: borderCol }]}>
                      <Text style={[styles.turnTxt, { color: mutedCol }]}>
                        {isEn ? svc.turnaroundEn : svc.turnaroundFr}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.servicePrice, { color: accentGreen }]}>
                  {isEn ? svc.pricingLabelEn : svc.pricingLabelFr}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {profile.sectors.length > 0 ? (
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
                      borderColor: active ? (isDark ? '#10B981' : '#064E3B') : borderCol,
                      backgroundColor: active ? (isDark ? '#10B981' : '#064E3B') : subtleBg
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.sectorTxt,
                      { color: active ? (isDark ? '#04140E' : '#FFFFFF') : textCol }
                    ]}
                  >
                    {s}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>

      {/* Sourcing Fee Simulator */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
        <Text style={[styles.kicker, { color: accentGreen }]}>
          {isEn ? 'SOURCING FEE SIMULATOR' : 'SIMULATEUR FRAIS SOURCING'}
        </Text>

        <View style={styles.inputRow}>
          <Text style={[styles.inputLbl, { color: textCol }]}>
            {isEn ? 'Order value ($ USD)' : 'Commande ($ USD)'}
          </Text>
          <TextInput
            value={orderValueUsd}
            onChangeText={setOrderValueUsd}
            keyboardType="numeric"
            style={[styles.input, { backgroundColor: subtleBg, borderColor: borderCol, color: textCol }]}
          />
        </View>

        {/* Quick Order Presets */}
        <View style={styles.chipRow}>
          {ORDER_PRESETS.map((amt) => {
            const active = Number(orderValueUsd) === amt;
            return (
              <Pressable
                key={amt}
                onPress={() => setOrderValueUsd(String(amt))}
                style={[
                  styles.presetPill,
                  {
                    backgroundColor: active ? (isDark ? '#10B981' : '#064E3B') : subtleBg,
                    borderColor: active ? (isDark ? '#10B981' : '#064E3B') : borderCol
                  }
                ]}
              >
                <Text
                  style={[
                    styles.presetTxt,
                    { color: active ? (isDark ? '#04140E' : '#FFFFFF') : textCol }
                  ]}
                >
                  ${amt / 1000}k
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => setIncludeQc((v) => !v)}
          style={[styles.toggleRow, { backgroundColor: subtleBg, borderColor: borderCol }]}
        >
          <Text style={[styles.toggleTxt, { color: textCol }]}>
            {isEn ? 'Include QC Audit' : 'Inclure Inspection QC'} (¥{profile.qcInspectionFeeCny})
          </Text>
          <Text style={{ color: accentGreen, fontWeight: '900', fontSize: 15 }}>
            {includeQc ? '☑' : '☐'}
          </Text>
        </Pressable>

        {profile.containerLoadingFeeCny ? (
          <Pressable
            onPress={() => setIncludeLoading((v) => !v)}
            style={[styles.toggleRow, { backgroundColor: subtleBg, borderColor: borderCol }]}
          >
            <Text style={[styles.toggleTxt, { color: textCol }]}>
              {isEn ? 'Container loading supervision' : 'Supervision chargement conteneur'} (¥
              {profile.containerLoadingFeeCny})
            </Text>
            <Text style={{ color: accentGreen, fontWeight: '900', fontSize: 15 }}>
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
          <Text style={styles.estimateDetail}>
            Commission ${estimate.commissionMinUsd}–${estimate.commissionMaxUsd}
            {estimate.qcFeeCny > 0 ? ` + QC ¥${estimate.qcFeeCny}` : ''}
            {estimate.loadingFeeCny > 0 ? ` + Loading ¥${estimate.loadingFeeCny}` : ''}
          </Text>
        </View>

        <Pressable
          onPress={() =>
            onStartInquiry({
              sector: selectedSector,
              serviceKey: selectedService,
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
  wrap: { gap: 12 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 11 },
  kpiLbl: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.4 },
  kpiVal: { fontSize: 15, fontWeight: '900', marginTop: 3 },
  card: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 11 },
  kicker: { fontSize: 10.5, fontWeight: '900', letterSpacing: 1 },
  serviceGrid: { gap: 8 },
  serviceCard: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 5 },
  serviceTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  serviceName: { flex: 1, fontSize: 13, fontWeight: '800' },
  turnPill: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
  turnTxt: { fontSize: 10, fontWeight: '700' },
  servicePrice: { fontSize: 12.5, fontWeight: '900' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sectorChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  sectorTxt: { fontSize: 11, fontWeight: '800' },
  presetPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 },
  presetTxt: { fontSize: 11, fontWeight: '800' },
  inputRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  inputLbl: { fontSize: 12.5, fontWeight: '800' },
  input: {
    width: 124,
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
    paddingVertical: 10,
    gap: 8
  },
  toggleTxt: { flex: 1, fontSize: 12, fontWeight: '700' },
  estimateBox: { backgroundColor: '#064E3B', borderRadius: 16, padding: 14 },
  estimateEyebrow: { color: 'rgba(255,255,255,0.8)', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  estimateAmount: { color: '#FFFFFF', fontSize: 22, fontWeight: '900', marginTop: 4 },
  estimateDetail: { color: 'rgba(255,255,255,0.82)', fontSize: 11, marginTop: 3 },
  ctaBtn: { backgroundColor: '#F59E0B', borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
  ctaTxt: { color: '#0B1F17', fontSize: 14, fontWeight: '900' }
});
