import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { formatCountryName, getSortedCountries } from '@afrolink/config/countries';
import { GUANGDONG_CITIES, type GuangdongCityKey } from '@afrolink/config/guangdong';
import { getDictionary } from '@afrolink/i18n';
import type { RequestType } from '@afrolink/schemas';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

const VERTICAL_ITEMS: Array<{ key: RequestType; fr: string; en: string }> = [
  { key: 'freight', fr: 'Fret & Cargo', en: 'Freight & Cargo' },
  { key: 'sourcing', fr: 'Sourcing Usine', en: 'Factory Sourcing' },
  { key: 'interpretation', fr: 'Interprète', en: 'Interpreter' },
  { key: 'office', fr: 'Bureau / Entrepôt', en: 'Office / Hub' },
  { key: 'accommodation', fr: 'Hôtels & Apparts', en: 'Hotels & Apts' },
  { key: 'business_support', fr: 'Conseil Société', en: 'Business Support' }
];

const CHANNELS = ['whatsapp', 'wechat', 'phone', 'email'] as const;

export default function MobileNewRequestScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ city?: string; type?: string }>();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const dict = getDictionary(locale);
  const isEn = locale === 'en';
  const countries = useMemo(() => getSortedCountries(locale), [locale]);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [requestType, setRequestType] = useState<RequestType>(
    VERTICAL_ITEMS.some((v) => v.key === params.type) ? (params.type as RequestType) : 'freight'
  );
  const [city, setCity] = useState<GuangdongCityKey>(
    GUANGDONG_CITIES.some((c) => c.code === params.city)
      ? (params.city as GuangdongCityKey)
      : 'guangzhou'
  );
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>('whatsapp');
  const [destinationCountryCode, setDestinationCountryCode] = useState('SN');
  const [destinationCity, setDestinationCity] = useState('Dakar');
  const [volumeCbm, setVolumeCbm] = useState('4.5');
  const [weightKg, setWeightKg] = useState('450');
  const [countryModalOpen, setCountryModalOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');

  const [summaryNeed, setSummaryNeed] = useState('');
  const [contactValue, setContactValue] = useState('+221771234567');
  const [otpCode, setOtpCode] = useState('000000');
  const [maxRecipients, setMaxRecipients] = useState<1 | 2>(2);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [referenceCode, setReferenceCode] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.nameFr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [countries, countrySearch]);

  const buildDetails = () => {
    switch (requestType) {
      case 'freight':
        return {
          weightKg: Math.max(1, Number(weightKg) || 400),
          volumeCbm: Math.max(0.1, Number(volumeCbm) || 3.5),
          destinationCountryCode: destinationCountryCode.toUpperCase().slice(0, 2) || 'SN',
          destinationCity: destinationCity.trim().length >= 2 ? destinationCity.trim() : 'Dakar',
          transportMode: 'sea_lcl' as const,
          hasBatteriesOrLiquids: false
        };
      case 'sourcing':
        return {
          productSector: 'Textiles / Furniture / Hardware',
          estimatedPurchaseUsd: 10000,
          needsFactoryInspection: true,
          needsConsolidation: true
        };
      case 'interpretation':
        return {
          sourceLanguage: isEn ? ('en' as const) : ('fr' as const),
          targetLanguage: 'zh-CN' as const,
          durationDays: 2,
          missionContext: 'wholesale_market' as const
        };
      case 'office':
        return {
          surfaceSqmMin: 40,
          workstationsCount: 4,
          durationMonths: 6,
          needsWarehouseAttachment: false
        };
      case 'accommodation':
        return {
          guestsCount: 1,
          nightsCount: 4,
          preferredDistrict: city === 'guangzhou' ? 'Yuexiu / Xiaobei' : 'Center'
        };
      case 'business_support':
        return {
          entityStage: 'existing_foreign_company' as const,
          declaredAdministrativeNeed: 'company_registration_orientation' as const
        };
    }
  };

  const submitDraft = async () => {
    setFeedback(null);
    if (summaryNeed.trim().length < 15) {
      setFeedback(isEn ? 'Describe your need in at least 15 characters.' : 'Décrivez votre besoin (15 caractères min).');
      return;
    }
    setBusy(true);
    const targetDateStart = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);

    try {
      const res = await mobileApiRequest<{ id?: string; referenceCode?: string; message?: string }>(
        '/requests',
        {
          method: 'POST',
          idempotencyPrefix: 'mob-req-new',
          body: {
            requestType,
            city,
            targetDateStart,
            preferredLanguage: isEn ? 'en' : 'fr',
            preferredChannel: channel,
            urgencyDays: 7,
            summaryNeed: summaryNeed.trim(),
            details: buildDetails()
          }
        }
      );
      if (res.status === 401) {
        setFeedback(isEn ? 'Sign in first to submit a quote.' : 'Connectez-vous d’abord pour soumettre un devis.');
        return;
      }
      if (!res.ok || !res.data.id) {
        setFeedback(res.data.message ?? (isEn ? 'Check description (min 15 chars).' : 'Vérifiez la description (15 car. min).'));
        return;
      }
      setRequestId(res.data.id);
      setReferenceCode(res.data.referenceCode ?? null);
      setStep(2);
    } catch {
      setFeedback(isEn ? 'Network error — check API connectivity.' : 'Erreur réseau — vérifiez votre connexion API.');
    } finally {
      setBusy(false);
    }
  };

  const verifyAndConsent = async () => {
    if (!requestId) return;
    setFeedback(null);
    setBusy(true);
    try {
      const vRes = await mobileApiRequest(`/requests/${requestId}/verify-contact`, {
        method: 'POST',
        idempotencyPrefix: 'mob-otp',
        body: { channel, contactValue: contactValue.trim(), otpCode: otpCode.trim() }
      });
      if (!vRes.ok) {
        setFeedback(isEn ? 'Invalid OTP code (use 000000 in pilot).' : 'Code OTP invalide (utilisez 000000 en pilote).');
        return;
      }
      const cRes = await mobileApiRequest(`/requests/${requestId}/consent`, {
        method: 'POST',
        idempotencyPrefix: 'mob-cns',
        body: { requestId, maxRecipients, policyVersion: '2026.11', explicitConsentAccepted: true }
      });
      if (!cRes.ok) {
        setFeedback(isEn ? 'Could not record sharing consent.' : 'Échec enregistrement consentement.');
        return;
      }
      setStep(3);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn} accessibilityRole="button">
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>{isEn ? 'New B2B Quote' : 'Nouveau Devis B2B'}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>
          {dict.requests.maxRecipientsNotice}
        </Text>

        {feedback ? (
          <View style={[styles.errorBox, { borderColor: tc.alert }]}>
            <Text style={[styles.errorText, { color: tc.alert }]}>{feedback}</Text>
            {feedback.includes('Connectez') || feedback.includes('Sign in') ? (
              <Pressable onPress={() => router.push('/(auth)/sign-in')}>
                <Text style={[styles.link, { color: tc.emerald }]}>{isEn ? 'Sign in →' : 'Aller à la connexion →'}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {step === 1 ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? '1. Service vertical' : '1. Service recherché'}
            </Text>
            <View style={styles.wrapRow}>
              {VERTICAL_ITEMS.map((v) => {
                const active = requestType === v.key;
                return (
                  <Pressable
                    key={v.key}
                    onPress={() => setRequestType(v.key)}
                    style={[
                      styles.pill,
                      { borderColor: active ? colors.emerald : tc.line },
                      active && { backgroundColor: colors.emerald }
                    ]}
                  >
                    <Text style={[styles.pillText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                      {isEn ? v.en : v.fr}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? '2. City (Guangdong)' : '2. Ville (Guangdong)'}
            </Text>
            <View style={styles.wrapRow}>
              {GUANGDONG_CITIES.map((c) => {
                const active = city === c.code;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => setCity(c.code)}
                    style={[
                      styles.pill,
                      { borderColor: active ? colors.emerald : tc.line },
                      active && { backgroundColor: colors.emerald }
                    ]}
                  >
                    <Text style={[styles.pillText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {requestType === 'freight' ? (
              <View style={{ gap: 8 }}>
                <Text style={[styles.label, { color: tc.textSecondary }]}>
                  {isEn ? 'Destination country (Africa / China)' : 'Pays de destination (Afrique / Chine)'}
                </Text>
                <Pressable
                  onPress={() => setCountryModalOpen(true)}
                  style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                >
                  <Text style={{ color: tc.ink, fontWeight: '700', fontSize: 13 }}>
                    {formatCountryName(destinationCountryCode, locale)} ({destinationCountryCode})
                  </Text>
                  <Ionicons name="chevron-down" size={16} color={tc.textMuted} />
                </Pressable>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TextInput
                    value={destinationCity}
                    onChangeText={setDestinationCity}
                    placeholder={isEn ? 'Dest. city' : 'Ville dest.'}
                    placeholderTextColor={tc.placeholder}
                    style={[styles.input, { flex: 1.3, backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />
                  <TextInput
                    value={volumeCbm}
                    onChangeText={setVolumeCbm}
                    keyboardType="decimal-pad"
                    placeholder="CBM"
                    placeholderTextColor={tc.placeholder}
                    style={[styles.input, { flex: 0.7, backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />
                  <TextInput
                    value={weightKg}
                    onChangeText={setWeightKg}
                    keyboardType="numeric"
                    placeholder="kg"
                    placeholderTextColor={tc.placeholder}
                    style={[styles.input, { flex: 0.7, backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />
                </View>
              </View>
            ) : null}

            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? '3. Preferred contact channel' : '3. Canal préféré'}
            </Text>
            <View style={styles.wrapRow}>
              {CHANNELS.map((ch) => {
                const active = channel === ch;
                return (
                  <Pressable
                    key={ch}
                    onPress={() => setChannel(ch)}
                    style={[
                      styles.pill,
                      { borderColor: active ? colors.emerald : tc.line },
                      active && { backgroundColor: colors.emerald }
                    ]}
                  >
                    <Text style={[styles.pillText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                      {ch.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? '4. Describe your need (min 15 chars)' : '4. Description du besoin (15 car. min)'}
            </Text>
            <TextInput
              multiline
              numberOfLines={4}
              value={summaryNeed}
              onChangeText={setSummaryNeed}
              placeholder={isEn ? 'Describe cargo/product, volume, timeline…' : 'Décrivez votre besoin, volume, délais…'}
              placeholderTextColor={tc.placeholder}
              style={[styles.textarea, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />

            <Pressable
              onPress={() => void submitDraft()}
              disabled={busy}
              style={[styles.primaryBtn, { backgroundColor: colors.emerald, opacity: busy ? 0.6 : 1 }]}
            >
              <Text style={styles.primaryText}>
                {isEn ? 'Continue to OTP & Consent →' : 'Continuer vers OTP & Consentement →'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {step === 2 ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
            <Text style={[styles.ref, { color: tc.emerald }]}>Réf : {referenceCode}</Text>
            <Text style={[styles.label, { color: tc.textSecondary }]}>Contact ({channel})</Text>
            <TextInput
              value={contactValue}
              onChangeText={setContactValue}
              style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? 'OTP code (pilot: 000000)' : 'Code OTP (pilote : 000000)'}
            </Text>
            <TextInput
              value={otpCode}
              onChangeText={setOtpCode}
              style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? 'Max verified partner recipients' : 'Plafond partenaires vérifiés'}
            </Text>
            <View style={styles.wrapRow}>
              {([1, 2] as const).map((n) => {
                const active = maxRecipients === n;
                return (
                  <Pressable
                    key={n}
                    onPress={() => setMaxRecipients(n)}
                    style={[
                      styles.pill,
                      { borderColor: active ? colors.emerald : tc.line },
                      active && { backgroundColor: colors.emerald }
                    ]}
                  >
                    <Text style={[styles.pillText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                      Max {n} {isEn ? (n > 1 ? 'partners' : 'partner') : `partenaire${n > 1 ? 's' : ''}`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              onPress={() => void verifyAndConsent()}
              disabled={busy}
              style={[styles.primaryBtn, { backgroundColor: colors.emerald, opacity: busy ? 0.6 : 1 }]}
            >
              <Text style={styles.primaryText}>
                {isEn ? 'Confirm OTP & Consent' : 'Confirmer OTP & Consentement'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {step === 3 ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
            <Text style={[styles.ref, { color: tc.emerald }]}>{referenceCode}</Text>
            <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>
              {isEn
                ? `Quote verified & consented (max ${maxRecipients} partners). Your contact remains masked until acceptance.`
                : `Devis vérifié et consenti (max ${maxRecipients} partenaires). Contact masqué jusqu’à acceptation.`}
            </Text>
            {requestId ? (
              <Pressable
                onPress={() => router.replace(`/requests/${requestId}`)}
                style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
              >
                <Text style={styles.primaryText}>
                  {isEn ? 'Track my quote →' : 'Suivre mon devis →'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {/* Country Picker Modal */}
      <Modal
        visible={countryModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCountryModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setCountryModalOpen(false)}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.modalSheet, { backgroundColor: tc.white, paddingBottom: insets.bottom + 16 }]}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={[styles.topTitle, { color: tc.ink }]}>
                {isEn ? 'Select country' : 'Choisir un pays'}
              </Text>
              <Pressable onPress={() => setCountryModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={tc.ink} />
              </Pressable>
            </View>
            <TextInput
              value={countrySearch}
              onChangeText={setCountrySearch}
              placeholder={isEn ? 'Search country…' : 'Rechercher un pays…'}
              placeholderTextColor={tc.placeholder}
              style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            <ScrollView style={{ maxHeight: 340 }}>
              {filteredCountries.map((c) => {
                const active = destinationCountryCode === c.code;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => {
                      setDestinationCountryCode(c.code);
                      setCountryModalOpen(false);
                    }}
                    style={[
                      styles.countryItem,
                      { borderBottomColor: tc.line },
                      active && { backgroundColor: tc.emeraldSoft }
                    ]}
                  >
                    <Text style={{ color: tc.ink, fontWeight: active ? '800' : '600', fontSize: 13 }}>
                      {isEn ? c.nameEn : c.nameFr}
                    </Text>
                    <Text style={{ color: tc.textMuted, fontSize: 12, fontWeight: '700' }}>
                      {c.code} · {c.dialCode}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 16, fontWeight: '900' },
  container: { padding: 14, gap: 12 },
  notice: { fontSize: 12, padding: 10, borderRadius: 10, fontWeight: '600' },
  card: { borderRadius: 14, borderWidth: 1, borderTopWidth: 3, padding: 14, gap: 10 },
  label: { fontSize: 12, fontWeight: '700' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  pillText: { fontSize: 11, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9, fontSize: 13 },
  textarea: { borderWidth: 1, borderRadius: 10, padding: 10, minHeight: 84, fontSize: 13, textAlignVertical: 'top' },
  primaryBtn: { borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  errorBox: { borderWidth: 1, padding: 10, borderRadius: 10, gap: 4 },
  errorText: { fontSize: 12, fontWeight: '700' },
  link: { fontSize: 12, fontWeight: '800', textDecorationLine: 'underline' },
  ref: { fontSize: 17, fontWeight: '900' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(11,31,23,0.6)', justifyContent: 'flex-end' },
  modalSheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, gap: 10 },
  countryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth
  }
});
