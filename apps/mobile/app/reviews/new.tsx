import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

type InteractionType = 'accepted_request_assignment' | 'logged_contact_event' | 'partner_qr_scan';

export default function MobileNewReviewScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    slug?: string;
    listingId?: string;
    title?: string;
    interactionId?: string;
    interactionType?: string;
    qr?: string;
  }>();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [interactionType, setInteractionType] = useState<InteractionType>(
    params.interactionType === 'logged_contact_event' || params.interactionType === 'partner_qr_scan'
      ? params.interactionType
      : 'accepted_request_assignment'
  );
  const [interactionId, setInteractionId] = useState(params.interactionId ?? '');
  const [responsiveness, setResponsiveness] = useState(5);
  const [transparency, setTransparency] = useState(5);
  const [accuracy, setAccuracy] = useState(5);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [qrToken, setQrToken] = useState(params.qr ?? '');
  const [qrVerifying, setQrVerifying] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const verifyQrToken = async (tokenValue: string) => {
    if (!params.slug || !tokenValue.trim()) return;
    setQrVerifying(true);
    setFeedback(null);
    try {
      const res = await mobileApiRequest<{ interactionId?: string; message?: string }>(
        `/listings/${encodeURIComponent(params.slug)}/qr-checkin`,
        {
          method: 'POST',
          idempotencyPrefix: 'mob-qr-checkin',
          body: { token: tokenValue.trim() }
        }
      );
      if (!res.ok || !res.data.interactionId) {
        setFeedback({
          ok: false,
          text:
            res.data.message ??
            (isEn ? 'Invalid or expired partner QR token.' : 'Jeton QR partenaire invalide ou expiré.')
        });
        return;
      }
      setInteractionType('partner_qr_scan');
      setInteractionId(res.data.interactionId);
      setFeedback({
        ok: true,
        text: isEn
          ? 'On-site partner QR verified — interaction UUID filled automatically!'
          : 'QR partenaire sur place vérifié — identifiant d’interaction rempli automatiquement !'
      });
    } finally {
      setQrVerifying(false);
    }
  };

  useEffect(() => {
    if (params.qr && params.slug) {
      void verifyQrToken(params.qr);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.qr, params.slug]);

  const handleSubmit = async () => {
    setFeedback(null);
    if (!params.slug || !params.listingId) {
      setFeedback({ ok: false, text: isEn ? 'Missing listing context.' : 'Contexte de fiche manquant.' });
      return;
    }
    if (!interactionId.trim()) {
      setFeedback({
        ok: false,
        text: isEn
          ? 'AfroLink only accepts verified reviews linked to a traceable interaction ID (accepted request, logged contact, or QR scan).'
          : 'AfroLink n’accepte que les avis vérifiés liés à un identifiant d’interaction traçable (demande acceptée, contact suivi ou scan QR).'
      });
      return;
    }
    if (comment.trim().length < 20) {
      setFeedback({
        ok: false,
        text: isEn ? 'Comment must be at least 20 characters.' : 'Votre avis doit contenir au moins 20 caractères.'
      });
      return;
    }

    setBusy(true);
    try {
      const overallRating = Math.round((responsiveness + transparency + accuracy) / 3);
      const res = await mobileApiRequest<{ message?: string }>(
        `/listings/${encodeURIComponent(params.slug)}/reviews`,
        {
          method: 'POST',
          idempotencyPrefix: 'mob-rev',
          body: {
            listingId: params.listingId,
            traceableInteractionType: interactionType,
            traceableInteractionId: interactionId.trim(),
            overallRating,
            criteriaRatings: { responsiveness, transparency, accuracy },
            comment: comment.trim()
          }
        }
      );
      if (res.status === 401) {
        setFeedback({
          ok: false,
          text: isEn ? 'Please sign in to submit a verified review.' : 'Connectez-vous pour publier un avis vérifié.'
        });
        return;
      }
      if (!res.ok) {
        setFeedback({
          ok: false,
          text:
            res.data.message ??
            (isEn
              ? 'Review rejected: check that the interaction ID belongs to your account.'
              : 'Avis refusé : vérifiez que l’identifiant d’interaction correspond à votre compte.')
        });
        return;
      }
      setFeedback({
        ok: true,
        text: isEn
          ? 'Verified review submitted for moderation. Thank you!'
          : 'Avis vérifié transmis en modération. Merci !'
      });
      setComment('');
    } catch {
      setFeedback({
        ok: false,
        text: isEn ? 'Network error — retry when online.' : 'Erreur réseau — réessayez avec connexion.'
      });
    } finally {
      setBusy(false);
    }
  };

  const renderStars = (label: string, value: number, onChange: (n: number) => void) => (
    <View style={styles.criterionRow}>
      <Text style={[styles.criterionLabel, { color: tc.ink }]}>{label}</Text>
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => onChange(n)} hitSlop={6}>
            <Ionicons name={n <= value ? 'star' : 'star-outline'} size={22} color={colors.gold} />
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn} accessibilityRole="button">
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>
          {isEn ? 'Verified Review' : 'Avis vérifié'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
          <Text style={[styles.listingTitle, { color: tc.ink }]}>{params.title ?? params.slug ?? 'Listing'}</Text>
          <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>
            {isEn
              ? 'Anti-fake guarantee: every review requires a traceable AfroLink interaction and enters moderation before publication.'
              : 'Garantie anti-faux avis : chaque avis exige une interaction traçable AfroLink et passe par la modération.'}
          </Text>

          <Text style={[styles.label, { color: tc.textSecondary }]}>
            {isEn ? 'Interaction proof type' : 'Type de preuve d’interaction'}
          </Text>
          <View style={styles.wrapRow}>
            {(
              [
                ['accepted_request_assignment', isEn ? 'Accepted Request' : 'Demande acceptée'],
                ['logged_contact_event', isEn ? 'Tracked Contact' : 'Contact suivi'],
                ['partner_qr_scan', isEn ? 'On-site QR' : 'QR sur place']
              ] as Array<[InteractionType, string]>
            ).map(([k, lbl]) => {
              const active = interactionType === k;
              return (
                <Pressable
                  key={k}
                  onPress={() => setInteractionType(k)}
                  style={[
                    styles.pill,
                    { borderColor: active ? colors.emerald : tc.line },
                    active && { backgroundColor: colors.emerald }
                  ]}
                >
                  <Text style={[styles.pillText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>{lbl}</Text>
                </Pressable>
              );
            })}
          </View>

          {interactionType === 'partner_qr_scan' ? (
            <View style={{ gap: 6 }}>
              <Text style={[styles.label, { color: tc.textSecondary }]}>
                {isEn ? 'Partner Counter QR Token' : 'Jeton QR Comptoir Partenaire'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  value={qrToken}
                  onChangeText={setQrToken}
                  placeholder="eyJ..."
                  placeholderTextColor={tc.placeholder}
                  autoCapitalize="none"
                  style={[
                    styles.input,
                    { flex: 1, backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }
                  ]}
                />
                <Pressable
                  onPress={() => void verifyQrToken(qrToken)}
                  disabled={qrVerifying}
                  style={[
                    styles.pill,
                    { backgroundColor: colors.gold, borderColor: colors.gold, justifyContent: 'center' }
                  ]}
                >
                  <Text style={[styles.pillText, { color: colors.ink }]}>
                    {qrVerifying ? '…' : isEn ? 'Verify QR' : 'Vérifier QR'}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <Text style={[styles.label, { color: tc.textSecondary }]}>
            {isEn ? 'Interaction UUID' : 'UUID de l’interaction'}
          </Text>
          <TextInput
            value={interactionId}
            onChangeText={setInteractionId}
            placeholder="00000000-0000-4000-8000-000000000000"
            placeholderTextColor={tc.placeholder}
            autoCapitalize="none"
            style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
          />

          {renderStars(isEn ? 'Responsiveness' : 'Réactivité', responsiveness, setResponsiveness)}
          {renderStars(isEn ? 'Transparency' : 'Transparence', transparency, setTransparency)}
          {renderStars(isEn ? 'Accuracy' : 'Conformité', accuracy, setAccuracy)}

          <Text style={[styles.label, { color: tc.textSecondary }]}>
            {isEn ? 'Your factual feedback (min 20 chars)' : 'Votre retour factuel (20 car. min)'}
          </Text>
          <TextInput
            multiline
            numberOfLines={4}
            value={comment}
            onChangeText={setComment}
            placeholder={isEn ? 'Share concrete details (pricing clarity, timing, quality)…' : 'Partagez des faits précis (délais, clarté des tarifs, qualité)…'}
            placeholderTextColor={tc.placeholder}
            style={[styles.textarea, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
          />

          {feedback ? (
            <Text style={[styles.feedbackText, { color: feedback.ok ? tc.emerald : tc.alert }]}>
              {feedback.text}
            </Text>
          ) : null}

          <Pressable
            onPress={() => void handleSubmit()}
            disabled={busy}
            style={[styles.primaryBtn, { backgroundColor: colors.emerald, opacity: busy ? 0.6 : 1 }]}
          >
            <Text style={styles.primaryText}>
              {busy ? (isEn ? 'Submitting…' : 'Envoi…') : isEn ? 'Submit verified review' : 'Publier mon avis vérifié'}
            </Text>
          </Pressable>
        </View>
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
  card: { borderRadius: 14, borderWidth: 1, borderTopWidth: 3, padding: 14, gap: 10 },
  listingTitle: { fontSize: 16, fontWeight: '900' },
  notice: { fontSize: 12, padding: 10, borderRadius: 10, fontWeight: '600' },
  label: { fontSize: 12, fontWeight: '700' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  pillText: { fontSize: 11, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9, fontSize: 13 },
  textarea: { borderWidth: 1, borderRadius: 10, padding: 10, minHeight: 84, fontSize: 13, textAlignVertical: 'top' },
  criterionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2 },
  criterionLabel: { fontSize: 13, fontWeight: '700' },
  starsRow: { flexDirection: 'row', gap: 6 },
  feedbackText: { fontSize: 12, fontWeight: '700' },
  primaryBtn: { borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' }
});
