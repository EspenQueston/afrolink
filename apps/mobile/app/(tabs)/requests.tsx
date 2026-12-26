import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getDictionary } from '@afrolink/i18n';
import { getAppDictionary } from '../../src/i18n';
import { useLiveForegroundSync } from '../../src/hooks/use-live-sync';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

type RequestFilter = 'all' | 'open' | 'active' | 'done';

const OPEN_STATUSES = new Set(['draft', 'contact_verified', 'consented', 'qualified']);
const ACTIVE_STATUSES = new Set(['matched', 'accepted', 'contacted', 'quoted']);

function normalizeFilter(raw: string | undefined): RequestFilter {
  if (raw === 'open' || raw === 'active' || raw === 'done' || raw === 'all') return raw;
  return 'all';
}

interface RequestSummary {
  id: string;
  referenceCode: string;
  requestType: string;
  city: string;
  status: string;
  summaryNeed: string;
  createdAt?: string;
}

export default function MobileRequestsTabScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { filter: filterParam } = useLocalSearchParams<{ filter?: string }>();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const dict = getDictionary(locale);
  const statusLabels = getAppDictionary(locale).me.status;
  const isEn = locale === 'en';

  const [items, setItems] = useState<RequestSummary[]>([]);
  const [activeFilter, setActiveFilter] = useState<RequestFilter>(() => normalizeFilter(filterParam));
  const [needsAuth, setNeedsAuth] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    if (filterParam) {
      setActiveFilter(normalizeFilter(filterParam));
    }
  }, [filterParam]);

  const counts = useMemo(
    () => ({
      all: items.length,
      open: items.filter((r) => OPEN_STATUSES.has(r.status)).length,
      active: items.filter((r) => ACTIVE_STATUSES.has(r.status)).length,
      done: items.filter((r) => !OPEN_STATUSES.has(r.status) && !ACTIVE_STATUSES.has(r.status)).length
    }),
    [items]
  );

  const visibleItems = useMemo(() => {
    if (activeFilter === 'open') return items.filter((r) => OPEN_STATUSES.has(r.status));
    if (activeFilter === 'active') return items.filter((r) => ACTIVE_STATUSES.has(r.status));
    if (activeFilter === 'done') {
      return items.filter((r) => !OPEN_STATUSES.has(r.status) && !ACTIVE_STATUSES.has(r.status));
    }
    return items;
  }, [items, activeFilter]);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await mobileApiRequest<{ items?: RequestSummary[] }>('/requests');
      if (res.status === 401) {
        setNeedsAuth(true);
        return;
      }
      setNeedsAuth(false);
      setItems(res.ok && Array.isArray(res.data.items) ? res.data.items : []);
    } catch {
      // Offline resilient
    } finally {
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useLiveForegroundSync(load);

  return (
    <ScrollView
      style={{ backgroundColor: tc.sand }}
      contentContainerStyle={[
        styles.container,
        { backgroundColor: tc.sand, paddingTop: insets.top + 12, paddingBottom: 40 }
      ]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load()} tintColor={tc.emerald} />}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: tc.ink }]}>{dict.requests.ctaTitle}</Text>
        <Pressable
          onPress={() => router.push('/requests/new')}
          style={[styles.newBtn, { backgroundColor: colors.emerald }]}
          accessibilityRole="button"
        >
          <Ionicons name="add" size={16} color="#FFFFFF" />
          <Text style={styles.newBtnText}>{isEn ? 'New' : 'Nouveau'}</Text>
        </Pressable>
      </View>

      <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>
        {dict.requests.maxRecipientsNotice}
      </Text>

      {!needsAuth ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingVertical: 2 }}
        >
          {(['all', 'open', 'active', 'done'] as const).map((key) => {
            const active = activeFilter === key;
            return (
              <Pressable
                key={key}
                onPress={() => setActiveFilter(key)}
                style={[
                  styles.filterPill,
                  {
                    backgroundColor: active ? colors.emerald : tc.white,
                    borderColor: active ? colors.emerald : tc.line
                  }
                ]}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : tc.ink }}>
                  {statusLabels[key]} ({counts[key]})
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {needsAuth ? (
        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
          <Text style={[styles.body, { color: tc.textSecondary }]}>
            {isEn
              ? 'Sign in to submit and track qualified B2B requests (freight, sourcing, interpreters, offices).'
              : 'Connectez-vous pour déposer et suivre vos demandes qualifiées B2B (fret, sourcing, interprètes, bureaux).'}
          </Text>
          <Pressable
            onPress={() => router.push('/(auth)/sign-in')}
            style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
          >
            <Text style={styles.primaryText}>{isEn ? 'Sign in →' : 'Se connecter →'}</Text>
          </Pressable>
        </View>
      ) : items.length === 0 ? (
        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopWidth: 3, borderTopColor: tc.emerald }]}>
          <Ionicons name="flash-outline" size={26} color={colors.gold} />
          <Text style={[styles.cardTitle, { color: tc.ink }]}>
            {isEn ? 'No B2B requests yet' : 'Aucune demande B2B pour le moment'}
          </Text>
          <Text style={[styles.body, { color: tc.textSecondary }]}>
            {isEn
              ? 'Describe your need once. Your contact stays masked until up to 2 KYB-verified partners accept.'
              : 'Décrivez votre besoin une seule fois. Vos coordonnées restent masquées jusqu’à acceptation (max 2 partenaires vérifiés).'}
          </Text>
          <Pressable
            onPress={() => router.push('/requests/new')}
            style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
          >
            <Text style={styles.primaryText}>
              {isEn ? 'Create a qualified request →' : 'Déposer une demande qualifiée →'}
            </Text>
          </Pressable>
        </View>
      ) : visibleItems.length === 0 ? (
        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, alignItems: 'center' }]}>
          <Text style={[styles.body, { color: tc.textMuted, textAlign: 'center' }]}>
            {isEn
              ? `No requests in "${statusLabels[activeFilter]}".`
              : `Aucune demande dans « ${statusLabels[activeFilter]} ».`}
          </Text>
          <Pressable
            onPress={() => setActiveFilter('all')}
            style={[styles.filterPill, { borderColor: colors.emerald, backgroundColor: tc.emeraldSoft }]}
          >
            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.emerald }}>
              {isEn ? 'Show all requests' : 'Afficher toutes les demandes'}
            </Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ gap: 10 }}>
          {visibleItems.map((req) => (
            <Pressable
              key={req.id}
              onPress={() => router.push(`/requests/${req.id}`)}
              style={[
                styles.reqCard,
                { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }
              ]}
            >
              <View style={styles.reqTop}>
                <Text style={[styles.ref, { color: tc.emerald }]}>{req.referenceCode}</Text>
                <View style={[styles.statusBadge, { backgroundColor: tc.emeraldSoft }]}>
                  <Text style={[styles.statusText, { color: tc.emerald }]}>{req.status}</Text>
                </View>
              </View>
              <Text style={[styles.reqMeta, { color: tc.textMuted }]}>
                {req.requestType.toUpperCase()} · {req.city.toUpperCase()}
              </Text>
              <Text numberOfLines={2} style={[styles.body, { color: tc.ink }]}>
                {req.summaryNeed}
              </Text>
              <View style={styles.reqFoot}>
                <Text style={[styles.linkText, { color: tc.emerald }]}>
                  {isEn ? 'Open timeline & feedback →' : 'Suivi & retour d’expérience →'}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 14, gap: 12, flexGrow: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  title: { fontSize: 19, fontWeight: '900', flex: 1 },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999
  },
  newBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  notice: { fontSize: 12, padding: 10, borderRadius: 10, fontWeight: '600' },
  filterPill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7
  },
  card: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 10 },
  cardTitle: { fontSize: 16, fontWeight: '800' },
  body: { fontSize: 13, lineHeight: 19 },
  primaryBtn: { borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  reqCard: { borderRadius: 14, borderWidth: 1, borderTopWidth: 3, padding: 14, gap: 6 },
  reqTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ref: { fontSize: 14, fontWeight: '900' },
  statusBadge: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  statusText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  reqMeta: { fontSize: 11, fontWeight: '700' },
  reqFoot: { marginTop: 4 },
  linkText: { fontSize: 12, fontWeight: '800' }
});
