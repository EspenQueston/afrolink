import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getDictionary } from '@afrolink/i18n';
import type { RequestType } from '@afrolink/schemas';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';

const VERTICALS: RequestType[] = [
  'freight',
  'sourcing',
  'interpretation',
  'office',
  'accommodation',
  'business_support'
];

export default function MobileRequestsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const locale = useMobileUiStore((s) => s.locale);
  const dict = getDictionary(locale);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [requestType, setRequestType] = useState<RequestType>('freight');
  const [city, setCity] = useState<'guangzhou' | 'foshan'>('guangzhou');
  const [summaryNeed, setSummaryNeed] = useState('');
  const [contactValue, setContactValue] = useState('+221771234567');
  const [otpCode, setOtpCode] = useState('000000');
  const [maxRecipients, setMaxRecipients] = useState<1 | 2>(2);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [referenceCode, setReferenceCode] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const submitDraft = async () => {
    setFeedback(null);
    const details =
      requestType === 'freight'
        ? {
            mode: 'sea_lcl',
            destinationCountry: 'SN',
            estimatedVolumeCbm: 3.5,
            estimatedWeightKg: 400,
            cargoDescription: summaryNeed || 'Merchandise'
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
          idempotencyPrefix: 'mob-req',
          body: {
            requestType,
            city,
            targetDateStart: '2026-12-10',
            preferredLanguage: locale === 'en' ? 'en' : 'fr',
            preferredChannel: 'whatsapp',
            urgencyDays: 7,
            summaryNeed,
            details
          }
        }
      );
      if (res.status === 401) {
        setFeedback('Connectez-vous d’abord pour soumettre une demande.');
        return;
      }
      if (!res.ok || !res.data.id) {
        setFeedback(res.data.message ?? 'Vérifiez la description (20 car. min).');
        return;
      }
      setRequestId(res.data.id);
      setReferenceCode(res.data.referenceCode ?? null);
      setStep(2);
    } catch {
      setFeedback('Erreur réseau — vérifiez votre connexion API.');
    }
  };

  const verifyAndConsent = async () => {
    if (!requestId) return;
    setFeedback(null);
    const vRes = await mobileApiRequest(`/requests/${requestId}/verify-contact`, {
      method: 'POST',
      idempotencyPrefix: 'mob-otp',
      body: { channel: 'whatsapp', contactValue, otpCode }
    });
    if (!vRes.ok) {
      setFeedback('Code OTP invalide (utilisez 000000 en pilote).');
      return;
    }
    const cRes = await mobileApiRequest(`/requests/${requestId}/consent`, {
      method: 'POST',
      idempotencyPrefix: 'mob-cns',
      body: { maxRecipients, policyVersion: '2026.11', accepted: true }
    });
    if (!cRes.ok) {
      setFeedback('Échec enregistrement consentement.');
      return;
    }
    setStep(3);
  };

  return (
    <ScrollView style={{ backgroundColor: '#F7F2E3' }}
      contentContainerStyle={[styles.container, { paddingTop: insets.top + 12, paddingBottom: 40 }]}>
      <Text style={styles.title}>{dict.requests.ctaTitle}</Text>
      <Text style={styles.notice}>{dict.requests.maxRecipientsNotice}</Text>

      {feedback ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{feedback}</Text>
          {feedback.includes('Connectez') ? (
            <Pressable onPress={() => router.push('/(auth)/sign-in')}>
              <Text style={styles.link}>Aller à la connexion →</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      {step === 1 ? (
        <View style={styles.card}>
          <Text style={styles.label}>1. Verticale métier</Text>
          <View style={styles.wrapRow}>
            {VERTICALS.map((v) => (
              <Pressable
                key={v}
                onPress={() => setRequestType(v)}
                style={[styles.pill, requestType === v && styles.pillActive]}
              >
                <Text style={[styles.pillText, requestType === v && styles.pillTextActive]}>
                  {v}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Ville</Text>
          <View style={styles.wrapRow}>
            {(['guangzhou', 'foshan'] as const).map((c) => (
              <Pressable
                key={c}
                onPress={() => setCity(c)}
                style={[styles.pill, city === c && styles.pillActive]}
              >
                <Text style={[styles.pillText, city === c && styles.pillTextActive]}>
                  {c.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Description du besoin (20 car. min)</Text>
          <TextInput
            multiline
            numberOfLines={3}
            value={summaryNeed}
            onChangeText={setSummaryNeed}
            placeholder="Décrivez votre besoin, volume, délais…"
            style={styles.textarea}
          />

          <Pressable onPress={() => void submitDraft()} style={styles.primaryBtn}>
            <Text style={styles.primaryText}>Continuer vers OTP & Consentement →</Text>
          </Pressable>
        </View>
      ) : null}

      {step === 2 ? (
        <View style={styles.card}>
          <Text style={styles.ref}>Réf : {referenceCode}</Text>
          <Text style={styles.label}>Contact WhatsApp</Text>
          <TextInput value={contactValue} onChangeText={setContactValue} style={styles.input} />
          <Text style={styles.label}>Code OTP (pilote : 000000)</Text>
          <TextInput value={otpCode} onChangeText={setOtpCode} style={styles.input} />
          <Text style={styles.label}>Plafond partenaires vérifiés</Text>
          <View style={styles.wrapRow}>
            {([1, 2] as const).map((n) => (
              <Pressable
                key={n}
                onPress={() => setMaxRecipients(n)}
                style={[styles.pill, maxRecipients === n && styles.pillActive]}
              >
                <Text style={[styles.pillText, maxRecipients === n && styles.pillTextActive]}>
                  Max {n} partenaire{n > 1 ? 's' : ''}
                </Text>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => void verifyAndConsent()} style={styles.primaryBtn}>
            <Text style={styles.primaryText}>Confirmer OTP & Consentement ✓</Text>
          </Pressable>
        </View>
      ) : null}

      {step === 3 ? (
        <View style={styles.successBox}>
          <Text style={styles.ref}>{referenceCode}</Text>
          <Text style={styles.notice}>
            Demande vérifiée et consentie (max {maxRecipients} partenaires). Contact masqué jusqu’à
            acceptation.
          </Text>
          <Pressable
            onPress={() => {
              setStep(1);
              setSummaryNeed('');
            }}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryText}>Nouvelle demande</Text>
          </Pressable>
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 10, backgroundColor: '#F7F2E3', flexGrow: 1 },
  title: { fontSize: 18, fontWeight: '800', color: '#0B1F17' },
  notice: {
    fontSize: 12,
    color: '#065F46',
    backgroundColor: '#ECFDF5',
    padding: 10,
    borderRadius: 10
  },
  card: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, gap: 10 },
  label: { fontSize: 12, fontWeight: '700', color: '#34443C' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    borderWidth: 1,
    borderColor: '#D3CDB8',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  pillActive: { backgroundColor: '#065F46', borderColor: '#065F46' },
  pillText: { fontSize: 11, fontWeight: '700', color: '#34443C' },
  pillTextActive: { color: '#FFFFFF' },
  input: {
    borderWidth: 1,
    borderColor: '#D3CDB8',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13
  },
  textarea: {
    borderWidth: 1,
    borderColor: '#D3CDB8',
    borderRadius: 10,
    padding: 10,
    minHeight: 72,
    fontSize: 13,
    textAlignVertical: 'top'
  },
  primaryBtn: {
    backgroundColor: '#065F46',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center'
  },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  errorBox: { backgroundColor: '#FFF1F2', padding: 10, borderRadius: 10, gap: 4 },
  errorText: { color: '#9F1239', fontSize: 12, fontWeight: '700' },
  link: { color: '#065F46', fontSize: 12, fontWeight: '800', textDecorationLine: 'underline' },
  ref: { fontSize: 16, fontWeight: '900', color: '#064E3B' },
  successBox: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 14, gap: 10 }
});
