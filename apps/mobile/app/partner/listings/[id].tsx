import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { mobileApiRequest } from '../../../src/services/api';
import { useMobileUiStore } from '../../../src/store/ui-store';
import { colors, useAppTheme } from '../../../src/theme';

interface PartnerListingRow {
  id: string;
  slug: string;
  title?: string;
  officialName?: string;
  trustStatus?: string;
  trustLevel?: string;
  summary?: string;
}

export default function MobilePartnerListingEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [listing, setListing] = useState<PartnerListingRow | null>(null);
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mobileApiRequest<{ items?: PartnerListingRow[] }>('/partner/listings');
      if (res.ok && Array.isArray(res.data.items)) {
        const found = res.data.items.find((l) => l.id === id || l.slug === id);
        if (found) {
          setListing(found);
          setSummary(found.summary ?? '');
        }
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    if (!listing) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await mobileApiRequest<{ message?: string }>('/partner/listings', {
        method: 'PATCH',
        idempotencyPrefix: 'mob-partner-listing-patch',
        body: { listingId: listing.id, summary: summary.trim() }
      });
      setNotice(
        res.ok
          ? isEn
            ? 'Listing update saved ✓'
            : 'Mise à jour enregistrée ✓'
          : res.data.message ?? (isEn ? 'Update failed.' : 'Échec de mise à jour.')
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>
          {isEn ? 'Manage Listing' : 'Gérer ma fiche'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}>
        {loading ? (
          <ActivityIndicator color={tc.emerald} style={{ marginTop: 40 }} />
        ) : !listing ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Text style={{ color: tc.textMuted, fontSize: 13 }}>
              {isEn ? 'Partner listing not found.' : 'Fiche partenaire introuvable.'}
            </Text>
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
            <Text style={[styles.title, { color: tc.ink }]}>{listing.title ?? listing.officialName}</Text>
            <Text style={{ fontSize: 11, fontWeight: '800', color: tc.emerald }}>
              KYB: {(listing.trustLevel ?? listing.trustStatus ?? 'claimed').toUpperCase()}
            </Text>
            {notice ? (
              <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>{notice}</Text>
            ) : null}
            <Text style={[styles.label, { color: tc.textMuted }]}>
              {isEn ? 'Public summary' : 'Résumé public'}
            </Text>
            <TextInput
              multiline
              numberOfLines={4}
              value={summary}
              onChangeText={setSummary}
              style={[styles.textarea, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            <Pressable
              disabled={saving}
              onPress={() => void handleSave()}
              style={[styles.primaryBtn, { backgroundColor: colors.emerald, opacity: saving ? 0.6 : 1 }]}
            >
              <Text style={styles.primaryText}>
                {saving ? '…' : isEn ? 'Save listing changes' : 'Enregistrer les modifications'}
              </Text>
            </Pressable>
          </View>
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
  title: { fontSize: 16, fontWeight: '900' },
  label: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  textarea: { borderWidth: 1, borderRadius: 10, padding: 10, minHeight: 96, fontSize: 13, textAlignVertical: 'top' },
  notice: { fontSize: 12, fontWeight: '700', padding: 10, borderRadius: 10 },
  primaryBtn: { borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' }
});
