import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAppTheme } from '../theme';

const CNY_PER_USD = 7.2;

type OfficeSpaceKey = 'coworking' | 'private_office' | 'meeting_room' | 'domiciliation';
type AdvisoryPackKey = 'wfoe' | 'visa' | 'accounting' | 'contract_audit';

const OFFICE_SPACES: ReadonlyArray<{
  key: OfficeSpaceKey;
  nameFr: string;
  nameEn: string;
  specFr: string;
  specEn: string;
  dailyCny: number;
  monthlyCny: number;
}> = [
  {
    key: 'coworking',
    nameFr: 'Poste Coworking',
    nameEn: 'Coworking Desk',
    specFr: 'Wi-Fi Fibre 1G · Café & Imprimante',
    specEn: '1G Fiber Wi-Fi · Coffee & Printer',
    dailyCny: 180,
    monthlyCny: 1600
  },
  {
    key: 'private_office',
    nameFr: 'Bureau Privé (2–6 pers.)',
    nameEn: 'Private Office (2–6 pax)',
    specFr: 'Accès 24/7 · Adresse fiscale incluse',
    specEn: '24/7 Access · Business address incl.',
    dailyCny: 420,
    monthlyCny: 3800
  },
  {
    key: 'meeting_room',
    nameFr: 'Salle de Réunion',
    nameEn: 'Boardroom / Meeting Room',
    specFr: '8–12 pers. · Écran 4K & Visio',
    specEn: '8–12 pax · 4K Display & Video',
    dailyCny: 680,
    monthlyCny: 5400
  },
  {
    key: 'domiciliation',
    nameFr: 'Domiciliation Export',
    nameEn: 'Registered Trade Address',
    specFr: 'Adresse légale · Courrier & Colis',
    specEn: 'Legal address · Mail & Parcel desk',
    dailyCny: 120,
    monthlyCny: 980
  }
];

const ADVISORY_PACKS: ReadonlyArray<{
  key: AdvisoryPackKey;
  nameFr: string;
  nameEn: string;
  turnaroundFr: string;
  turnaroundEn: string;
  feeCny: number;
  unitFr: string;
  unitEn: string;
}> = [
  {
    key: 'wfoe',
    nameFr: 'Création Société (WFOE / HK)',
    nameEn: 'Company Setup (WFOE / HK)',
    turnaroundFr: '15–25j',
    turnaroundEn: '15–25d',
    feeCny: 9800,
    unitFr: 'forfait',
    unitEn: 'flat fee'
  },
  {
    key: 'visa',
    nameFr: 'Visa Affaires (M) / Résidence (Z)',
    nameEn: 'Business (M) / Work (Z) Visa',
    turnaroundFr: '7–12j',
    turnaroundEn: '7–12d',
    feeCny: 2800,
    unitFr: 'dossier',
    unitEn: 'per file'
  },
  {
    key: 'accounting',
    nameFr: 'Comptabilité & Déclaration Fiscale',
    nameEn: 'Accounting & Tax Filing',
    turnaroundFr: 'Mensuel',
    turnaroundEn: 'Monthly',
    feeCny: 1200,
    unitFr: '/mois',
    unitEn: '/mo'
  },
  {
    key: 'contract_audit',
    nameFr: 'Audit Contrat & Vérif. Fournisseur',
    nameEn: 'Contract & Supplier Legal Audit',
    turnaroundFr: '48h',
    turnaroundEn: '48h',
    feeCny: 1800,
    unitFr: 'audit',
    unitEn: 'per audit'
  }
];

export interface MobileOfficeAdvisorySectionProps {
  locale: 'fr' | 'en' | 'zh-CN';
  categoryKey: 'offices' | 'business_services';
}

export function MobileOfficeAdvisorySection({
  locale,
  categoryKey
}: MobileOfficeAdvisorySectionProps) {
  const { isDark } = useAppTheme();
  const isEn = locale === 'en';
  const isOffice = categoryKey === 'offices';

  const [selectedSpace, setSelectedSpace] = useState<OfficeSpaceKey>('private_office');
  const [billingMode, setBillingMode] = useState<'monthly' | 'daily'>('monthly');
  const [durationCount, setDurationCount] = useState(1);
  const [teamSize, setTeamSize] = useState(2);

  const [selectedPacks, setSelectedPacks] = useState<AdvisoryPackKey[]>(['wfoe']);
  const [expressProcessing, setExpressProcessing] = useState(false);

  const activeSpace = useMemo(
    () => OFFICE_SPACES.find((s) => s.key === selectedSpace) ?? OFFICE_SPACES[1]!,
    [selectedSpace]
  );

  const officeTotalCny = useMemo(() => {
    const unitRate = billingMode === 'monthly' ? activeSpace.monthlyCny : activeSpace.dailyCny;
    const seatMultiplier = selectedSpace === 'coworking' ? teamSize : 1;
    return unitRate * durationCount * seatMultiplier;
  }, [activeSpace, billingMode, durationCount, selectedSpace, teamSize]);

  const advisoryTotalCny = useMemo(() => {
    const base = ADVISORY_PACKS.filter((p) => selectedPacks.includes(p.key)).reduce(
      (sum, p) => sum + p.feeCny,
      0
    );
    const safeBase = base > 0 ? base : ADVISORY_PACKS[0]!.feeCny;
    return expressProcessing ? Math.round(safeBase * 1.25) : safeBase;
  }, [selectedPacks, expressProcessing]);

  const togglePack = (key: AdvisoryPackKey) => {
    setSelectedPacks((prev) => {
      if (prev.includes(key)) {
        return prev.length <= 1 ? prev : prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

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
        {isOffice ? (
          <>
            <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
              <Text style={[styles.kpiLbl, { color: mutedCol }]}>{isEn ? 'ACCESS' : 'ACCÈS'}</Text>
              <Text style={[styles.kpiVal, { color: accentGreen }]}>24/7</Text>
            </View>
            <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
              <Text style={[styles.kpiLbl, { color: mutedCol }]}>WI-FI</Text>
              <Text style={[styles.kpiVal, { color: textCol }]}>1G Fibre</Text>
            </View>
            <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
              <Text style={[styles.kpiLbl, { color: mutedCol }]}>{isEn ? 'LEASE' : 'CONTRAT'}</Text>
              <Text style={[styles.kpiVal, { color: textCol }]}>Flexible</Text>
            </View>
          </>
        ) : (
          <>
            <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
              <Text style={[styles.kpiLbl, { color: mutedCol }]}>{isEn ? '1ST CALL' : '1ER RDV'}</Text>
              <Text style={[styles.kpiVal, { color: accentGreen }]}>
                {isEn ? 'Free 30m' : 'Offert'}
              </Text>
            </View>
            <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
              <Text style={[styles.kpiLbl, { color: mutedCol }]}>WFOE</Text>
              <Text style={[styles.kpiVal, { color: textCol }]}>15–25{isEn ? 'd' : 'j'}</Text>
            </View>
            <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
              <Text style={[styles.kpiLbl, { color: mutedCol }]}>{isEn ? 'LANGS' : 'LANGUES'}</Text>
              <Text style={[styles.kpiVal, { color: textCol }]}>FR/EN/中文</Text>
            </View>
          </>
        )}
      </View>

      {isOffice ? (
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <View style={styles.headerRow}>
            <Text style={[styles.kicker, { color: accentGreen }]}>
              {isEn ? 'WORKSPACES & RATES' : 'ESPACES & FORMULES'}
            </Text>
            <View style={[styles.modeToggle, { backgroundColor: subtleBg, borderColor: borderCol }]}>
              <Pressable
                onPress={() => setBillingMode('monthly')}
                style={[
                  styles.modeBtn,
                  billingMode === 'monthly' && { backgroundColor: isDark ? '#10B981' : '#064E3B' }
                ]}
              >
                <Text
                  style={[
                    styles.modeTxt,
                    { color: billingMode === 'monthly' ? (isDark ? '#04140E' : '#FFFFFF') : mutedCol }
                  ]}
                >
                  {isEn ? 'Monthly' : 'Mensuel'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setBillingMode('daily')}
                style={[
                  styles.modeBtn,
                  billingMode === 'daily' && { backgroundColor: isDark ? '#10B981' : '#064E3B' }
                ]}
              >
                <Text
                  style={[
                    styles.modeTxt,
                    { color: billingMode === 'daily' ? (isDark ? '#04140E' : '#FFFFFF') : mutedCol }
                  ]}
                >
                  {isEn ? 'Daily' : 'Journée'}
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.list}>
            {OFFICE_SPACES.map((space) => {
              const active = selectedSpace === space.key;
              const price = billingMode === 'monthly' ? space.monthlyCny : space.dailyCny;
              return (
                <Pressable
                  key={space.key}
                  onPress={() => setSelectedSpace(space.key)}
                  style={[
                    styles.optionCard,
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
                  <View style={styles.optionTop}>
                    <Text style={[styles.optionName, { color: textCol }]}>
                      {isEn ? space.nameEn : space.nameFr}
                    </Text>
                    <Text style={[styles.optionPrice, { color: accentGreen }]}>
                      ¥{price.toLocaleString()}
                      {billingMode === 'monthly' ? (isEn ? '/mo' : '/mois') : isEn ? '/d' : '/j'}
                    </Text>
                  </View>
                  <Text style={[styles.optionSpec, { color: mutedCol }]}>
                    {isEn ? space.specEn : space.specFr}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.stepperRow}>
            <View style={[styles.stepperBox, { backgroundColor: subtleBg, borderColor: borderCol }]}>
              <Text style={[styles.stepperLbl, { color: mutedCol }]}>
                {billingMode === 'monthly' ? (isEn ? 'Months' : 'Mois') : isEn ? 'Days' : 'Jours'}
              </Text>
              <View style={styles.stepperCtrls}>
                <Pressable
                  onPress={() => setDurationCount((n) => Math.max(1, n - 1))}
                  style={[styles.stepBtn, { backgroundColor: cardBg, borderColor: borderCol }]}
                >
                  <Text style={[styles.stepTxt, { color: textCol }]}>−</Text>
                </Pressable>
                <Text style={[styles.stepVal, { color: accentGreen }]}>{durationCount}</Text>
                <Pressable
                  onPress={() => setDurationCount((n) => Math.min(12, n + 1))}
                  style={[styles.stepBtn, { backgroundColor: isDark ? '#10B981' : '#064E3B', borderColor: 'transparent' }]}
                >
                  <Text style={[styles.stepTxt, { color: isDark ? '#04140E' : '#FFFFFF' }]}>+</Text>
                </Pressable>
              </View>
            </View>

            <View style={[styles.stepperBox, { backgroundColor: subtleBg, borderColor: borderCol }]}>
              <Text style={[styles.stepperLbl, { color: mutedCol }]}>
                {isEn ? 'Team' : 'Équipe'}
              </Text>
              <View style={styles.stepperCtrls}>
                <Pressable
                  onPress={() => setTeamSize((n) => Math.max(1, n - 1))}
                  style={[styles.stepBtn, { backgroundColor: cardBg, borderColor: borderCol }]}
                >
                  <Text style={[styles.stepTxt, { color: textCol }]}>−</Text>
                </Pressable>
                <Text style={[styles.stepVal, { color: textCol }]}>{teamSize}</Text>
                <Pressable
                  onPress={() => setTeamSize((n) => Math.min(20, n + 1))}
                  style={[styles.stepBtn, { backgroundColor: isDark ? '#10B981' : '#064E3B', borderColor: 'transparent' }]}
                >
                  <Text style={[styles.stepTxt, { color: isDark ? '#04140E' : '#FFFFFF' }]}>+</Text>
                </Pressable>
              </View>
            </View>
          </View>

          <View style={styles.estimateBox}>
            <Text style={styles.estimateEyebrow}>
              {isEn ? 'ESTIMATED WORKSPACE BUDGET' : 'BUDGET ESPACE ESTIMÉ'}
            </Text>
            <Text style={styles.estimateAmount}>
              ¥{officeTotalCny.toLocaleString()}{' '}
              <Text style={styles.estimateUsd}>(~${Math.round(officeTotalCny / CNY_PER_USD)})</Text>
            </Text>
            <Text style={styles.estimateDetail}>
              {isEn ? activeSpace.nameEn : activeSpace.nameFr} · {durationCount}{' '}
              {billingMode === 'monthly' ? (isEn ? 'mo' : 'mois') : isEn ? 'd' : 'j'} · {teamSize}{' '}
              {isEn ? 'pax' : 'pers.'}
            </Text>
          </View>
        </View>
      ) : (
        <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.kicker, { color: accentGreen }]}>
            {isEn ? 'CORPORATE SERVICES & PACKS' : 'FORFAITS & ACCOMPAGNEMENT B2B'}
          </Text>

          <View style={styles.list}>
            {ADVISORY_PACKS.map((pack) => {
              const active = selectedPacks.includes(pack.key);
              return (
                <Pressable
                  key={pack.key}
                  onPress={() => togglePack(pack.key)}
                  style={[
                    styles.optionCard,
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
                  <View style={styles.optionTop}>
                    <Text style={[styles.optionName, { color: textCol }]}>
                      {isEn ? pack.nameEn : pack.nameFr}
                    </Text>
                    <View style={[styles.turnPill, { backgroundColor: cardBg, borderColor: borderCol }]}>
                      <Text style={[styles.turnTxt, { color: mutedCol }]}>
                        {isEn ? pack.turnaroundEn : pack.turnaroundFr}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.optionTop}>
                    <Text style={[styles.optionPrice, { color: accentGreen }]}>
                      ¥{pack.feeCny.toLocaleString()} {isEn ? pack.unitEn : pack.unitFr}
                    </Text>
                    <Text style={{ color: accentGreen, fontWeight: '900', fontSize: 13 }}>
                      {active ? '✓' : '+'}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => setExpressProcessing((v) => !v)}
            style={[styles.toggleRow, { backgroundColor: subtleBg, borderColor: borderCol }]}
          >
            <Text style={[styles.toggleTxt, { color: textCol }]}>
              {isEn ? 'Priority Express Filing (+25%)' : 'Traitement Prioritaire Express (+25%)'}
            </Text>
            <Text style={{ color: accentGreen, fontWeight: '900', fontSize: 15 }}>
              {expressProcessing ? '☑' : '☐'}
            </Text>
          </Pressable>

          <View style={styles.estimateBox}>
            <Text style={styles.estimateEyebrow}>
              {isEn ? 'ESTIMATED ADVISORY PACK' : 'DEVIS ESTIMATIF CONSEIL'}
            </Text>
            <Text style={styles.estimateAmount}>
              ¥{advisoryTotalCny.toLocaleString()}{' '}
              <Text style={styles.estimateUsd}>(~${Math.round(advisoryTotalCny / CNY_PER_USD)})</Text>
            </Text>
            <Text style={styles.estimateDetail}>
              {selectedPacks.length} {isEn ? 'service(s) selected' : 'service(s) sélectionné(s)'}
              {expressProcessing ? ' · Express' : ''}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 11 },
  kpiLbl: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.4 },
  kpiVal: { fontSize: 14, fontWeight: '900', marginTop: 3 },
  card: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 11 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  kicker: { fontSize: 10.5, fontWeight: '900', letterSpacing: 1 },
  modeToggle: { flexDirection: 'row', borderRadius: 10, borderWidth: 1, padding: 2 },
  modeBtn: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4 },
  modeTxt: { fontSize: 10.5, fontWeight: '800' },
  list: { gap: 8 },
  optionCard: { borderRadius: 14, borderWidth: 1, padding: 12, gap: 5 },
  optionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  optionName: { flex: 1, fontSize: 13, fontWeight: '800' },
  optionPrice: { fontSize: 12.5, fontWeight: '900' },
  optionSpec: { fontSize: 11, fontWeight: '600' },
  turnPill: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 2 },
  turnTxt: { fontSize: 10, fontWeight: '700' },
  stepperRow: { flexDirection: 'row', gap: 8 },
  stepperBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 8
  },
  stepperLbl: { fontSize: 11, fontWeight: '800' },
  stepperCtrls: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  stepBtn: {
    width: 24,
    height: 24,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepTxt: { fontSize: 14, fontWeight: '900' },
  stepVal: { fontSize: 13, fontWeight: '900', minWidth: 18, textAlign: 'center' },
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
  estimateUsd: { fontSize: 14, fontWeight: '700', color: 'rgba(255,255,255,0.82)' },
  estimateDetail: { color: 'rgba(255,255,255,0.82)', fontSize: 11, marginTop: 3 }
});
