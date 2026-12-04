import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

interface AssignmentRow {
  id: string;
  organizationName?: string;
  status: string;
  trackingRef?: string | null;
}

interface RequestDetail {
  id: string;
  referenceCode: string;
  requestType: string;
  city: string;
  status: string;
  summaryNeed: string;
  maxConsentedRecipients?: number;
  assignments?: AssignmentRow[];
}

export default function MobileRequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [detail, setDetail] = useState<RequestDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState<number>(5);
  const [comment, setComment] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await mobileApiRequest<{ request?: RequestDetail } & Partial<RequestDetail>>(
        `/requests/${id}`
      );
      const data = res.data.request ?? (res.data.id ? (res.data as RequestDetail) : null);
      if (res.ok && data) setDetail(data);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitFeedback = async () => {
    if (!detail) return;
    setSubmitting(true);
    setMsg(null);
    try {
      const res = await mobileApiRequest<{ message?: string }>(`/requests/${detail.id}/feedback`, {
        method: 'POST',
        idempotencyPrefix: 'mob-req-fb',
        body: {
          actorRole: 'requester',
          contactEstablished: true,
          responseSpeedScore: rating,
          overallSatisfactionScore: rating,
          outcome: 'quoted',
          comment: comment.trim() || undefined
        }
      });
      setMsg(
        res.ok
          ? isEn
            ? 'Feedback recorded. Thank you!'
            : 'Retour enregistré. Merci !'
          : res.data.message ?? (isEn ? 'Could not submit feedback.' : 'Échec de l’envoi du retour.')
      );
      if (res.ok) setComment('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn} accessibilityRole="button">
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>
          {detail?.referenceCode ?? (isEn ? 'Request' : 'Demande')}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={tc.emerald} />}
      >
        {loading && !detail ? (
          <ActivityIndicator color={tc.emerald} style={{ marginTop: 40 }} />
        ) : !detail ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Text style={[styles.body, { color: tc.textSecondary }]}>
              {isEn ? 'Request not found.' : 'Demande introuvable.'}
            </Text>
          </View>
        ) : (
          <>
            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopWidth: 3, borderTopColor: tc.emerald }]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.ref, { color: tc.emerald }]}>{detail.referenceCode}</Text>
                <View style={[styles.badge, { backgroundColor: tc.emeraldSoft }]}>
                  <Text style={[styles.badgeText, { color: tc.emerald }]}>{detail.status}</Text>
                </View>
              </View>
              <Text style={[styles.meta, { color: tc.textMuted }]}>
                {detail.requestType.toUpperCase()} · {detail.city.toUpperCase()} · Max {detail.maxConsentedRecipients ?? 2}{' '}
                {isEn ? 'partners' : 'partenaires'}
              </Text>
              <Text style={[styles.body, { color: tc.ink }]}>{detail.summaryNeed}</Text>
            </View>

            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <Text style={[styles.sectionTitle, { color: tc.ink }]}>
                {isEn ? 'Matched Verified Partners' : 'Partenaires vérifiés assignés'}
              </Text>
              {!detail.assignments || detail.assignments.length === 0 ? (
                <Text style={[styles.body, { color: tc.textMuted }]}>
                  {isEn
                    ? 'AfroLink operations is matching your request to 1–2 KYB-verified partners. Your contact remains masked until acceptance.'
                    : 'L’équipe AfroLink qualifie et oriente votre demande vers 1 à 2 partenaires vérifiés KYB. Vos coordonnées restent masquées jusqu’à acceptation.'}
                </Text>
              ) : (
                detail.assignments.map((a) => (
                  <View key={a.id} style={[styles.assignRow, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.assignTitle, { color: tc.ink }]}>
                        {a.organizationName ?? a.id.slice(0, 8)}
                      </Text>
                      {a.trackingRef ? (
                        <Text style={[styles.meta, { color: tc.textMuted }]}>Ref: {a.trackingRef}</Text>
                      ) : null}
                    </View>
                    <View style={[styles.badge, { backgroundColor: tc.emeraldSoft }]}>
                      <Text style={[styles.badgeText, { color: tc.emerald }]}>{a.status}</Text>
                    </View>
                  </View>
                ))
              )}
            </View>

            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <Text style={[styles.sectionTitle, { color: tc.ink }]}>
                {isEn ? 'Stage 10 · Service Feedback' : 'Étape 10 · Retour sur la mise en relation'}
              </Text>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Pressable key={n} onPress={() => setRating(n)} hitSlop={8}>
                    <Ionicons
                      name={n <= rating ? 'star' : 'star-outline'}
                      size={26}
                      color={colors.gold}
                    />
                  </Pressable>
                ))}
              </View>
              <TextInput
                multiline
                numberOfLines={3}
                value={comment}
                onChangeText={setComment}
                placeholder={isEn ? 'Response speed, quote clarity…' : 'Rapidité de réponse, clarté du devis…'}
                placeholderTextColor={tc.placeholder}
                style={[styles.textarea, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />
              {msg ? <Text style={[styles.meta, { color: tc.emerald }]}>{msg}</Text> : null}
              <Pressable
                onPress={() => void submitFeedback()}
                disabled={submitting}
                style={[styles.primaryBtn, { backgroundColor: colors.emerald, opacity: submitting ? 0.6 : 1 }]}
              >
                <Text style={styles.primaryText}>
                  {isEn ? 'Submit feedback' : 'Envoyer mon retour'}
                </Text>
              </Pressable>
            </View>
          </>
        )}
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
  card: { borderRadius: 14, borderWidth: 1, padding: 14, gap: 10 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ref: { fontSize: 17, fontWeight: '900' },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  meta: { fontSize: 12, fontWeight: '600' },
  body: { fontSize: 13, lineHeight: 19 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  assignRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    gap: 8
  },
  assignTitle: { fontSize: 13, fontWeight: '800' },
  starsRow: { flexDirection: 'row', gap: 8 },
  textarea: { borderWidth: 1, borderRadius: 10, padding: 10, minHeight: 72, fontSize: 13, textAlignVertical: 'top' },
  primaryBtn: { borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' }
});
