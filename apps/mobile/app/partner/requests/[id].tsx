import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { mobileApiRequest } from '../../../src/services/api';
import { openSafeExternalUrl } from '../../../src/services/safe-links';
import { useMobileUiStore } from '../../../src/store/ui-store';
import { colors, useAppTheme } from '../../../src/theme';

interface PartnerAssignmentItem {
  assignmentId?: string;
  id?: string;
  requestId: string;
  referenceCode?: string;
  requestType?: string;
  city?: string;
  summaryNeed?: string;
  status: string;
  creditCost?: number;
  contactUnlocked?: boolean;
  requesterContactDisplay?: string;
  requesterContact?: string | null;
  trackedWhatsAppUrl?: string | null;
}

const PIPELINE_STATUSES = [
  { key: 'contacted', fr: 'Contact établi', en: 'Contacted' },
  { key: 'quoted', fr: 'Devis envoyé', en: 'Quoted' },
  { key: 'won', fr: 'Affaire conclue', en: 'Won' },
  { key: 'lost', fr: 'Non retenu', en: 'Lost' }
] as const;

export default function MobilePartnerRequestDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [item, setItem] = useState<PartnerAssignmentItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mobileApiRequest<{ items?: PartnerAssignmentItem[] }>('/partner/assignments');
      if (res.ok && Array.isArray(res.data.items)) {
        const found = res.data.items.find(
          (a) => a.assignmentId === id || a.id === id || a.requestId === id
        );
        setItem(found ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const assignmentId = item?.assignmentId ?? item?.id ?? id;

  const act = async (endpoint: 'accept' | 'decline' | 'status', body: Record<string, unknown>, msg: string) => {
    if (!assignmentId) return;
    setBusy(true);
    setNotice(null);
    try {
      const res = await mobileApiRequest<{ message?: string }>(
        `/partner/assignments/${assignmentId}/${endpoint}`,
        {
          method: 'POST',
          idempotencyPrefix: `mob-lead-${endpoint}`,
          body
        }
      );
      if (!res.ok) {
        setNotice(res.data.message ?? (isEn ? 'Action failed.' : 'Action refusée.'));
        return;
      }
      setNotice(msg);
      await load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>
          {item?.referenceCode ?? (isEn ? 'Lead Detail' : 'Détail du Lead')}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}>
        {loading ? (
          <ActivityIndicator color={tc.emerald} style={{ marginTop: 40 }} />
        ) : !item ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Text style={{ color: tc.textMuted, fontSize: 13 }}>
              {isEn ? 'Assignment not found.' : 'Lead introuvable.'}
            </Text>
          </View>
        ) : (
          <>
            {notice ? (
              <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>{notice}</Text>
            ) : null}

            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.ref, { color: tc.emerald }]}>{item.referenceCode ?? item.requestId}</Text>
                <View style={[styles.badge, { backgroundColor: tc.emeraldSoft }]}>
                  <Text style={[styles.badgeText, { color: tc.emerald }]}>{item.status}</Text>
                </View>
              </View>
              <Text style={[styles.meta, { color: tc.textMuted }]}>
                {(item.requestType ?? 'B2B').toUpperCase()} · {(item.city ?? 'GD').toUpperCase()}
                {item.creditCost ? ` · ${item.creditCost} ${isEn ? 'credits' : 'crédits'}` : ''}
              </Text>
              {item.summaryNeed ? <Text style={[styles.body, { color: tc.ink }]}>{item.summaryNeed}</Text> : null}

              <View style={[styles.contactBox, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                <Text style={[styles.label, { color: tc.textMuted }]}>
                  {isEn ? 'Requester contact' : 'Coordonnées acheteur'}
                </Text>
                <Text style={{ fontSize: 14, fontWeight: '800', color: tc.ink }}>
                  {item.requesterContact ??
                    item.requesterContactDisplay ??
                    (isEn ? 'Masked until acceptance' : 'Masqué jusqu’à acceptation')}
                </Text>
                {item.trackedWhatsAppUrl ? (
                  <Pressable
                    onPress={() => void openSafeExternalUrl(item.trackedWhatsAppUrl!)}
                    style={[styles.primaryBtn, { backgroundColor: colors.emerald, marginTop: 8 }]}
                  >
                    <Text style={styles.primaryText}>WhatsApp →</Text>
                  </Pressable>
                ) : null}
              </View>

              {item.status === 'offered' || item.status === 'proposed' ? (
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                  <Pressable
                    disabled={busy}
                    onPress={() =>
                      void act(
                        'accept',
                        {},
                        isEn ? 'Lead accepted — contact unlocked ✓' : 'Lead accepté — contact déverrouillé ✓'
                      )
                    }
                    style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.emerald }]}
                  >
                    <Text style={styles.primaryText}>{isEn ? 'Accept lead' : 'Accepter le lead'}</Text>
                  </Pressable>
                  <Pressable
                    disabled={busy}
                    onPress={() =>
                      void act('decline', { reason: 'capacity_full' }, isEn ? 'Lead declined.' : 'Lead décliné.')
                    }
                    style={[styles.declineBtn, { borderColor: tc.line }]}
                  >
                    <Text style={{ color: tc.alert, fontWeight: '800', fontSize: 13 }}>
                      {isEn ? 'Decline' : 'Décliner'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}

              {['accepted', 'contacted', 'quoted'].includes(item.status) ? (
                <View style={{ gap: 8, marginTop: 8 }}>
                  <Text style={[styles.label, { color: tc.textMuted }]}>
                    {isEn ? 'Update deal progress' : 'Mettre à jour l’avancement'}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {PIPELINE_STATUSES.map((st) => (
                      <Pressable
                        key={st.key}
                        disabled={busy}
                        onPress={() =>
                          void act(
                            'status',
                            { status: st.key },
                            isEn ? `Status updated: ${st.en}` : `Statut mis à jour : ${st.fr}`
                          )
                        }
                        style={[
                          styles.statusBtn,
                          { borderColor: item.status === st.key ? colors.emerald : tc.line },
                          item.status === st.key && { backgroundColor: colors.emerald }
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '800',
                            color: item.status === st.key ? '#FFFFFF' : tc.ink
                          }}
                        >
                          {isEn ? st.en : st.fr}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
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
  card: { borderRadius: 16, borderWidth: 1, borderTopWidth: 3, padding: 14, gap: 10 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  ref: { fontSize: 15, fontWeight: '900' },
  badge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  meta: { fontSize: 11, fontWeight: '700' },
  body: { fontSize: 13, lineHeight: 19 },
  label: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  contactBox: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
  notice: { fontSize: 12, fontWeight: '700', padding: 10, borderRadius: 10 },
  primaryBtn: { borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  declineBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, justifyContent: 'center' },
  statusBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8 }
});
