import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { formatCityLabel } from '@afrolink/config/guangdong';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

interface CandidateStop {
  id: string;
  title: string;
  cityCode: string;
}

export default function MobileNewTripScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ listingId?: string; listingTitle?: string }>();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [title, setTitle] = useState(
    params.listingTitle
      ? `${isEn ? 'Trip' : 'Parcours'} · ${params.listingTitle.slice(0, 32)}`
      : ''
  );
  const [startDate, setStartDate] = useState('2026-12-10');
  const [endDate, setEndDate] = useState('2026-12-14');
  const [selectedIds, setSelectedIds] = useState<string[]>(
    params.listingId ? [params.listingId] : []
  );
  const [candidates, setCandidates] = useState<CandidateStop[]>(
    PILOT_LISTINGS_SNAPSHOT[isEn ? 'en' : 'fr'].map((l) => ({
      id: l.id,
      title: l.title,
      cityCode: l.cityCode
    }))
  );
  const [stopQuery, setStopQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleCandidates = candidates.filter((c) => {
    const q = stopQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      c.title.toLowerCase().includes(q) ||
      formatCityLabel(c.cityCode).toLowerCase().includes(q) ||
      c.cityCode.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    void mobileApiRequest<{ items?: Array<{ listingId: string; title?: string; slug?: string; cityCode?: string }> }>(
      `/favorites?locale=${locale}`
    )
      .then((res) => {
        if (!res.ok || !Array.isArray(res.data.items) || res.data.items.length === 0) return;
        const favStops: CandidateStop[] = res.data.items.map((f) => ({
          id: f.listingId,
          title: f.title ?? f.slug ?? f.listingId,
          cityCode: f.cityCode ?? 'guangzhou'
        }));
        setCandidates((prev) => {
          const seen = new Set(favStops.map((s) => s.id));
          return [...favStops, ...prev.filter((p) => !seen.has(p.id))];
        });
      })
      .catch(() => {});
  }, [locale]);

  const toggleStop = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleCreate = async () => {
    setError(null);
    if (title.trim().length < 3) {
      setError(isEn ? 'Enter a trip title (min 3 characters).' : 'Entrez un titre de parcours (3 car. min).');
      return;
    }
    setBusy(true);
    try {
      const res = await mobileApiRequest<{ id?: string; trip?: { id: string }; message?: string }>(
        '/trips',
        {
          method: 'POST',
          idempotencyPrefix: 'mob-trip-new',
          body: {
            title: title.trim(),
            ...(startDate.trim() ? { startDate: startDate.trim() } : {}),
            ...(endDate.trim() ? { endDate: endDate.trim() } : {}),
            items: selectedIds.map((listingId, idx) => ({ listingId, sortOrder: idx }))
          }
        }
      );
      if (res.status === 401) {
        setError(isEn ? 'Please sign in first to save your trip.' : 'Connectez-vous d’abord pour créer un parcours.');
        return;
      }
      const createdId = res.data.trip?.id ?? res.data.id;
      if (!res.ok || !createdId) {
        setError(res.data.message ?? (isEn ? 'Could not create trip.' : 'Impossible de créer le parcours.'));
        return;
      }
      router.replace(`/trips/${createdId}`);
    } catch {
      setError(isEn ? 'Network error — retry when online.' : 'Erreur réseau — réessayez avec connexion.');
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
          {isEn ? 'New Sourcing Trip' : 'Nouveau Sourcing Trip'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]} keyboardShouldPersistTaps="handled">
        {error ? (
          <View style={[styles.errBox, { borderColor: tc.alert }]}>
            <Text style={[styles.errText, { color: tc.alert }]}>{error}</Text>
            {error.includes('Connectez') || error.includes('sign in') ? (
              <Pressable onPress={() => router.push('/(auth)/sign-in')}>
                <Text style={[styles.link, { color: tc.emerald }]}>{isEn ? 'Go to sign in →' : 'Aller à la connexion →'}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
          <Text style={[styles.label, { color: tc.textSecondary }]}>{isEn ? 'Trip title' : 'Nom du parcours'}</Text>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={isEn ? 'e.g. Canton Fair, Lecong & Shenzhen' : 'ex: Canton Fair, Lecong & Shenzhen'}
            placeholderTextColor={tc.placeholder}
            style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
          />

          <View style={styles.dateRow}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.label, { color: tc.textSecondary }]}>{isEn ? 'Start (YYYY-MM-DD)' : 'Début (AAAA-MM-JJ)'}</Text>
              <TextInput
                value={startDate}
                onChangeText={setStartDate}
                placeholder="2026-12-10"
                placeholderTextColor={tc.placeholder}
                style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.label, { color: tc.textSecondary }]}>{isEn ? 'End (YYYY-MM-DD)' : 'Fin (AAAA-MM-JJ)'}</Text>
              <TextInput
                value={endDate}
                onChangeText={setEndDate}
                placeholder="2026-12-14"
                placeholderTextColor={tc.placeholder}
                style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />
            </View>
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
          <Text style={[styles.sectionTitle, { color: tc.ink }]}>
            {isEn
              ? `Select stops (${selectedIds.length} selected · ${visibleCandidates.length} shown)`
              : `Sélectionner vos étapes (${selectedIds.length} · ${visibleCandidates.length} affichées)`}
          </Text>
          <TextInput
            value={stopQuery}
            onChangeText={setStopQuery}
            placeholder={isEn ? 'Search market or city (e.g. Lecong, Shenzhen)…' : 'Rechercher un marché ou une ville (ex. Lecong, Shenzhen)…'}
            placeholderTextColor={tc.placeholder}
            style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
          />
          {visibleCandidates.slice(0, 40).map((stop) => {
            const active = selectedIds.includes(stop.id);
            return (
              <Pressable
                key={stop.id}
                onPress={() => toggleStop(stop.id)}
                style={[
                  styles.stopRow,
                  {
                    backgroundColor: active ? tc.emeraldSoft : tc.sand,
                    borderColor: active ? tc.emerald : tc.line
                  }
                ]}
              >
                <Ionicons
                  name={active ? 'checkmark-circle' : 'ellipse-outline'}
                  size={20}
                  color={active ? tc.emerald : tc.textMuted}
                />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[styles.stopTitle, { color: tc.ink }]}>
                    {stop.title}
                  </Text>
                  <Text style={[styles.stopCity, { color: tc.textMuted }]}>
                    {formatCityLabel(stop.cityCode)}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => void handleCreate()}
          disabled={busy}
          style={[styles.primaryBtn, { backgroundColor: colors.emerald, opacity: busy ? 0.6 : 1 }]}
        >
          <Text style={styles.primaryText}>
            {busy
              ? isEn
                ? 'Creating…'
                : 'Création…'
              : isEn
                ? 'Create Sourcing Trip'
                : 'Créer le Sourcing Trip'}
          </Text>
        </Pressable>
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
  topTitle: { fontSize: 17, fontWeight: '900' },
  container: { padding: 14, gap: 12 },
  card: { borderRadius: 14, borderWidth: 1, borderTopWidth: 3, padding: 14, gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '800' },
  label: { fontSize: 12, fontWeight: '700' },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 14 },
  dateRow: { flexDirection: 'row', gap: 10 },
  stopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    padding: 10
  },
  stopTitle: { fontSize: 13, fontWeight: '700' },
  stopCity: { fontSize: 11, fontWeight: '600' },
  errBox: { borderWidth: 1, borderRadius: 10, padding: 10, gap: 4 },
  errText: { fontSize: 12, fontWeight: '700' },
  link: { fontSize: 12, fontWeight: '800', textDecorationLine: 'underline' },
  primaryBtn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' }
});
