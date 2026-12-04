import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

type ReportCategory =
  | 'closed_or_moved'
  | 'wrong_contact_or_hours'
  | 'scam_or_hidden_fees'
  | 'impersonation'
  | 'inappropriate_content';

const CATEGORIES: Array<{ key: ReportCategory; fr: string; en: string }> = [
  { key: 'closed_or_moved', fr: 'Fermé ou déménagé', en: 'Closed or moved' },
  { key: 'wrong_contact_or_hours', fr: 'Contact / horaires inexacts', en: 'Wrong contact or hours' },
  { key: 'scam_or_hidden_fees', fr: 'Frais cachés / arnaque', en: 'Scam or hidden fees' },
  { key: 'impersonation', fr: 'Usurpation d’identité', en: 'Impersonation' },
  { key: 'inappropriate_content', fr: 'Contenu inapproprié', en: 'Inappropriate content' }
];

export default function MobileReportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ targetType?: string; targetId?: string; title?: string }>();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const entityType =
    params.targetType === 'review' || params.targetType === 'guide' || params.targetType === 'partner'
      ? params.targetType
      : 'listing';

  const [category, setCategory] = useState<ReportCategory>('wrong_contact_or_hours');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async () => {
    setFeedback(null);
    if (!params.targetId) {
      setFeedback({ ok: false, text: isEn ? 'Missing target ID.' : 'Identifiant cible manquant.' });
      return;
    }
    if (description.trim().length < 10) {
      setFeedback({
        ok: false,
        text: isEn ? 'Please provide at least 10 characters of detail.' : 'Décrivez le problème en au moins 10 caractères.'
      });
      return;
    }

    setBusy(true);
    try {
      const res = await mobileApiRequest<{ message?: string }>('/reports', {
        method: 'POST',
        idempotencyPrefix: 'mob-rep',
        body: {
          entityType,
          entityId: params.targetId,
          category,
          description: description.trim()
        }
      });
      if (res.status === 401) {
        setFeedback({
          ok: false,
          text: isEn ? 'Sign in first to submit a report.' : 'Connectez-vous pour envoyer un signalement.'
        });
        return;
      }
      if (!res.ok) {
        setFeedback({
          ok: false,
          text: res.data.message ?? (isEn ? 'Report could not be sent.' : 'Échec de l’envoi du signalement.')
        });
        return;
      }
      setFeedback({
        ok: true,
        text: isEn
          ? 'Report logged for AfroLink Trust & Moderation team. Thank you.'
          : 'Signalement transmis à l’équipe Trust & Modération AfroLink. Merci.'
      });
      setDescription('');
    } catch {
      setFeedback({
        ok: false,
        text: isEn ? 'Network error — retry when online.' : 'Erreur réseau — réessayez avec connexion.'
      });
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
        <Text style={[styles.topTitle, { color: tc.ink }]}>
          {isEn ? 'Report an Issue' : 'Signaler un problème'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.alert }]}>
          <Text style={[styles.title, { color: tc.ink }]}>{params.title ?? entityType}</Text>

          <Text style={[styles.label, { color: tc.textSecondary }]}>
            {isEn ? 'Reason' : 'Motif du signalement'}
          </Text>
          <View style={styles.wrapRow}>
            {CATEGORIES.map((c) => {
              const active = category === c.key;
              return (
                <Pressable
                  key={c.key}
                  onPress={() => setCategory(c.key)}
                  style={[
                    styles.pill,
                    { borderColor: active ? colors.emerald : tc.line },
                    active && { backgroundColor: colors.emerald }
                  ]}
                >
                  <Text style={[styles.pillText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                    {isEn ? c.en : c.fr}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.label, { color: tc.textSecondary }]}>
            {isEn ? 'Details (min 10 chars)' : 'Détails constatés sur le terrain (10 car. min)'}
          </Text>
          <TextInput
            multiline
            numberOfLines={4}
            value={description}
            onChangeText={setDescription}
            placeholder={isEn ? 'What did you observe?' : 'Décrivez précisément le problème constaté…'}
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
            style={[styles.primaryBtn, { backgroundColor: colors.alert, opacity: busy ? 0.6 : 1 }]}
          >
            <Text style={styles.primaryText}>
              {busy ? (isEn ? 'Sending…' : 'Envoi…') : isEn ? 'Send report' : 'Envoyer le signalement'}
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
  title: { fontSize: 16, fontWeight: '900' },
  label: { fontSize: 12, fontWeight: '700' },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  pillText: { fontSize: 11, fontWeight: '700' },
  textarea: { borderWidth: 1, borderRadius: 10, padding: 10, minHeight: 90, fontSize: 13, textAlignVertical: 'top' },
  feedbackText: { fontSize: 12, fontWeight: '700' },
  primaryBtn: { borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' }
});
