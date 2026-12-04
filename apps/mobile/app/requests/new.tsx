import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { GUANGDONG_CITIES, type GuangdongCityKey } from '@afrolink/config/guangdong';
import { getDictionary } from '@afrolink/i18n';
import type { RequestType } from '@afrolink/schemas';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

const VERTICALS: RequestType[] = [
  'freight',
  'sourcing',
  'interpretation',
  'office',
  'accommodation',
  'business_support'
];

export default function MobileNewRequestScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ city?: string; type?: string }>();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const dict = getDictionary(locale);
  const isEn = locale === 'en';

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [requestType, setRequestType] = useState<RequestType>(
    VERTICALS.includes(params.type as RequestType) ? (params.type as RequestType) : 'freight'
  );
  const [city, setCity] = useState<GuangdongCityKey>(
    GUANGDONG_CITIES.some((c) => c.code === params.city)
      ? (params.city as GuangdongCityKey)
      : 'guangzhou'
  );
  const [summaryNeed, setSummaryNeed] = useState('');
  const [contactValue, setContactValue] = useState('+221771234567');
  const [otpCode, setOtpCode] = useState('000000');
  const [maxRecipients, setMaxRecipients] = useState<1 | 2>(2);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [referenceCode, setReferenceCode] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submitDraft = async () => {
    setFeedback(null);
    if (summaryNeed.trim().length < 20) {
      setFeedback(isEn ? 'Describe your need in at least 20 characters.' : 'Décrivez votre besoin (20 caractères min).');
      return;
    }
    setBusy(true);
    const details =
      requestType === 'freight'
        ? {
            mode: 'sea_lcl',
            destinationCountry: 'SN',
            estimatedVolumeCbm: 3.5,
            estimatedWeightKg: 400,
            cargoDescription: summaryNeed.trim()
          }
        : requestType === 'sourcing'
          ? {
              productCategory: 'Textiles / Furniture',
              targetMoq: 150,
              needsFactoryAudit: true,
              needsPreShipmentQc: true
            }
          : requestType === 'interpretation'
            ? {
                sourceLanguage: 'fr',
                targetLanguage: 'zh-CN',
                durationDays: 2,
                missionContext: 'wholesale_market'
              }
            : requestType === 'office'
              ? {
                  workspaceType: 'meeting_room',
                  seatsRequired: 4,
                  durationUnit: 'days',
                  durationCount: 2
                }
              : requestType === 'accommodation'
                ? { guestsCount: 1, nightsCount: 4, preferredDistrict: 'yuexiu-xiaobei' }
                : { serviceScope: 'company_setup_orientation', companyStage: 'existing_importer' };

    try {
      const res = await mobileApiRequest<{ id?: string; referenceCode?: string; message?: string }>(
        '/requests',
        {
          method: 'POST',
          idempotencyPrefix: 'mob-req-new',
          body: {
            requestType,
            city,
            targetDateStart: '2026-12-10',
            preferredLanguage: isEn ? 'en' : 'fr',
            preferredChannel: 'whatsapp',
            urgencyDays: 7,
            summaryNeed: summaryNeed.trim(),
            details
          }
        }
      );
      if (res.status === 401) {
        setFeedback(isEn ? 'Sign in first to submit a request.' : 'Connectez-vous d’abord pour soumettre une demande.');
        return;
      }
      if (!res.ok || !res.data.id) {
        setFeedback(res.data.message ?? (isEn ? 'Check description (min 20 chars).' : 'Vérifiez la description (20 car. min).'));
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
        body: { channel: 'whatsapp', contactValue, otpCode }
      });
      if (!vRes.ok) {
        setFeedback(isEn ? 'Invalid OTP code (use 000000 in pilot).' : 'Code OTP invalide (utilisez 000000 en pilote).');
        return;
      }
      const cRes = await mobileApiRequest(`/requests/${requestId}/consent`, {
        method: 'POST',
        idempotencyPrefix: 'mob-cns',
        body: { maxRecipients, policyVersion: '2026.11', explicitConsentAccepted: true }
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
        <Text style={[styles.topTitle, { color: tc.ink }]}>{dict.requests.ctaTitle}</Text>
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
              {isEn ? '1. Business vertical' : '1. Verticale métier'}
            </Text>
            <View style={styles.wrapRow}>
              {VERTICALS.map((v) => {
                const active = requestType === v;
                return (
                  <Pressable
                    key={v}
                    onPress={() => setRequestType(v)}
                    style={[
                      styles.pill,
                      { borderColor: active ? colors.emerald : tc.line },
                      active && { backgroundColor: colors.emerald }
                    ]}
                  >
                    <Text style={[styles.pillText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                      {v}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.label, { color: tc.textSecondary }]}>{isEn ? '2. City (Guangdong)' : '2. Ville (Guangdong)'}</Text>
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

            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? '3. Describe your need (min 20 chars)' : '3. Description du besoin (20 car. min)'}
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
            <Text style={[styles.label, { color: tc.textSecondary }]}>Contact WhatsApp</Text>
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
                ? `Request verified & consented (max ${maxRecipients} partners). Your contact remains masked until acceptance.`
                : `Demande vérifiée et consentie (max ${maxRecipients} partenaires). Contact masqué jusqu’à acceptation.`}
            </Text>
            {requestId ? (
              <Pressable
                onPress={() => router.replace(`/requests/${requestId}`)}
                style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
              >
                <Text style={styles.primaryText}>
                  {isEn ? 'Track my request →' : 'Suivre ma demande →'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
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
  ref: { fontSize: 17, fontWeight: '900' }
});
