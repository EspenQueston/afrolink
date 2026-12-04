import React, { useCallback, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ThemePreference } from '@afrolink/config';
import { getAppDictionary } from '../../src/i18n';
import { mobileApiRequest } from '../../src/services/api';
import { loadProfile, signOut, WEB_BASE_URL } from '../../src/services/auth';
import { registerForPushNotificationsAsync, unregisterPushTokenAsync } from '../../src/services/push';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, radius, shadow, useAppTheme } from '../../src/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const OPEN = new Set(['draft', 'contact_verified', 'consented', 'qualified']);
const ACTIVE = new Set(['matched', 'accepted', 'contacted', 'quoted']);

interface Counts {
  favorites: number;
  requests: number;
  trips: number;
  open: number;
  active: number;
  done: number;
  mfa: boolean | null;
}

const EMPTY: Counts = { favorites: 0, requests: 0, trips: 0, open: 0, active: 0, done: 0, mfa: null };

export default function MeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const setLocale = useMobileUiStore((s) => s.setLocale);
  const email = useMobileUiStore((s) => s.userEmail);
  const name = useMobileUiStore((s) => s.displayName);
  const phone = useMobileUiStore((s) => s.phoneE164);
  const { preference: themePref, setPreference: setThemePref, colors: themeColors } = useAppTheme();
  const t = getAppDictionary(locale).me;
  const [counts, setCounts] = useState<Counts>(EMPTY);
  const [refreshing, setRefreshing] = useState(false);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!email) return;
    setRefreshing(true);
    try {
      await loadProfile();
      const [fav, req, trips, mfa] = await Promise.all([
        mobileApiRequest<{ items?: unknown[] }>(`/favorites?locale=${locale}`),
        mobileApiRequest<{ items?: Array<{ status: string }> }>('/requests'),
        mobileApiRequest<{ items?: unknown[] }>('/trips'),
        mobileApiRequest<{ enabled?: boolean }>('/auth/mfa')
      ]);
      const requests = req.ok ? req.data.items ?? [] : [];
      setCounts({
        favorites: fav.ok ? fav.data.items?.length ?? 0 : 0,
        trips: trips.ok ? trips.data.items?.length ?? 0 : 0,
        requests: requests.length,
        open: requests.filter((r) => OPEN.has(r.status)).length,
        active: requests.filter((r) => ACTIVE.has(r.status)).length,
        done: requests.filter((r) => !OPEN.has(r.status) && !ACTIVE.has(r.status)).length,
        mfa: mfa.ok ? Boolean(mfa.data.enabled) : null
      });
    } catch {
      // Offline: keep the last numbers.
    } finally {
      setRefreshing(false);
    }
  }, [email, locale]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  const initials = (name ?? email ?? 'A')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

  const tools: Array<{ key: keyof typeof t.tools; icon: IconName; onPress: () => void }> = [
    { key: 'profile', icon: 'id-card-outline', onPress: () => router.push('/account/security') },
    { key: 'security', icon: 'shield-checkmark-outline', onPress: () => router.push('/account/security') },
    { key: 'language', icon: 'language-outline', onPress: () => setLocale(locale === 'fr' ? 'en' : 'fr') },
    { key: 'partner', icon: 'storefront-outline', onPress: () => router.push('/partner/dashboard') },
    { key: 'legal', icon: 'lock-closed-outline', onPress: () => void Linking.openURL(`${WEB_BASE_URL}/${locale}/legal/privacy`) }
  ];

  const themeOptions: Array<{ id: ThemePreference; label: string; icon: IconName }> = [
    { id: 'light', label: locale === 'en' ? 'Light' : 'Clair', icon: 'sunny-outline' },
    { id: 'system', label: locale === 'en' ? 'System' : 'Système', icon: 'phone-portrait-outline' },
    { id: 'dark', label: locale === 'en' ? 'Dark' : 'Sombre', icon: 'moon-outline' }
  ];

  return (
    <View style={[styles.root, { backgroundColor: themeColors.sand }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load()} tintColor={colors.white} />}
      >
        <View style={[styles.header, { paddingTop: insets.top + 18 }]}>
          <View style={styles.headerDecor} />
          {email ? (
            <View style={styles.profileRow}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{initials}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={styles.name} numberOfLines={1}>
                    {name}
                  </Text>
                  <View style={styles.memberPill}>
                    <Text style={styles.memberText}>{t.member}</Text>
                  </View>
                </View>
                <Text style={styles.email} numberOfLines={1}>
                  {email}
                </Text>
              </View>
            </View>
          ) : (
            <View>
              <Text style={styles.name}>{t.guest}</Text>
              <Text style={[styles.email, { marginTop: 4 }]}>{t.guestHint}</Text>
              <View style={styles.guestButtons}>
                <Pressable onPress={() => router.push('/(auth)/sign-in')} style={[styles.guestBtn, { backgroundColor: colors.gold }]}>
                  <Text style={[styles.guestBtnText, { color: colors.ink }]}>{t.signIn}</Text>
                </Pressable>
                <Pressable onPress={() => router.push('/(auth)/sign-up')} style={[styles.guestBtn, styles.guestBtnOutline]}>
                  <Text style={styles.guestBtnText}>{t.signUp}</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {email ? (
          <Pressable onPress={() => router.push('/account/security')} style={[styles.memberCard, shadow.card]}>
            <Ionicons name={counts.mfa ? 'shield-checkmark' : 'shield-outline'} size={22} color={counts.mfa ? colors.gold : colors.white} />
            <Text style={styles.memberCardText}>{counts.mfa ? t.secured : t.unsecured}</Text>
            <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.7)" />
          </Pressable>
        ) : null}

        {email && !phone ? (
          <Pressable onPress={() => router.push('/account/security')} style={styles.phoneAlert}>
            <Ionicons name="call-outline" size={18} color={colors.goldText} />
            <Text style={styles.phoneAlertText}>{t.phoneMissing}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.goldText} />
          </Pressable>
        ) : null}

        <View style={[styles.card, styles.stats, { backgroundColor: themeColors.white }]}>
          {(
            [
              ['favorites', counts.favorites, () => router.push('/(tabs)/saved')],
              ['requests', counts.requests, () => router.push('/(tabs)/requests')],
              ['trips', counts.trips, () => router.push('/(tabs)/saved')],
              ['reviews', 0, () => router.push('/(tabs)/home')]
            ] as Array<[keyof typeof t.stats, number, () => void]>
          ).map(([k, n, go]) => (
            <Pressable key={k} onPress={go} style={styles.stat}>
              <Text style={[styles.statNumber, { color: themeColors.ink }]}>{email ? n : '–'}</Text>
              <Text style={[styles.statLabel, { color: themeColors.textMuted }]}>{t.stats[k]}</Text>
            </Pressable>
          ))}
        </View>

        <View style={[styles.card, { backgroundColor: themeColors.white }]}>
          <View style={styles.cardHead}>
            <Text style={[styles.cardTitle, { color: themeColors.ink }]}>{t.requests}</Text>
            <Pressable onPress={() => router.push('/(tabs)/requests')} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={[styles.cardLink, { color: themeColors.textMuted }]}>{t.all}</Text>
              <Ionicons name="chevron-forward" size={14} color={themeColors.textMuted} />
            </Pressable>
          </View>
          <View style={styles.row}>
            {(
              [
                ['open', 'hourglass-outline', counts.open],
                ['active', 'chatbubbles-outline', counts.active],
                ['done', 'checkmark-done-outline', counts.done],
                ['all', 'documents-outline', counts.requests]
              ] as Array<[keyof typeof t.status, IconName, number]>
            ).map(([k, icon, n]) => (
              <Pressable key={k} onPress={() => router.push('/(tabs)/requests')} style={styles.cell}>
                <View>
                  <Ionicons name={icon} size={26} color={themeColors.ink} />
                  {email && n > 0 && k !== 'all' ? (
                    <View style={styles.dotBadge}>
                      <Text style={styles.dotBadgeText}>{n}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.cellText, { color: themeColors.textSecondary }]}>{t.status[k]}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {email ? (
          <View style={[styles.card, { backgroundColor: themeColors.white }]}>
            <View style={styles.cardHead}>
              <Text style={[styles.cardTitle, { color: themeColors.ink }]}>
                {locale === 'en' ? 'Push alerts' : 'Alertes push'}
              </Text>
              <Pressable
                onPress={() => {
                  void registerForPushNotificationsAsync().then((res) => {
                    setPushStatus(
                      res.status === 'registered'
                        ? locale === 'en'
                          ? 'Device registered'
                          : 'Appareil enregistré'
                        : res.status === 'denied'
                          ? locale === 'en'
                            ? 'Permission denied'
                            : 'Permission refusée'
                          : locale === 'en'
                            ? 'Available on physical device'
                            : 'Disponible sur appareil physique'
                    );
                  });
                }}
              >
                <Text style={[styles.cardLink, { color: themeColors.emerald, fontWeight: '800' }]}>
                  {locale === 'en' ? 'Sync device' : 'Synchroniser'}
                </Text>
              </Pressable>
            </View>
            <Text style={[styles.statLabel, { color: themeColors.textMuted }]}>
              {pushStatus ??
                (locale === 'en'
                  ? 'Receive instant updates on B2B quotes and partner responses.'
                  : 'Recevez vos alertes devis B2B et réponses partenaires en temps réel.')}
            </Text>
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: themeColors.white }]}>
          <View style={styles.cardHead}>
            <Text style={[styles.cardTitle, { color: themeColors.ink }]}>
              {locale === 'en' ? 'Appearance' : 'Apparence'}
            </Text>
          </View>
          <View style={[styles.themeRow, { backgroundColor: themeColors.sand }]}>
            {themeOptions.map((opt) => {
              const active = themePref === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setThemePref(opt.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.themeBtn,
                    active && { backgroundColor: colors.emerald }
                  ]}
                >
                  <Ionicons
                    name={opt.icon}
                    size={16}
                    color={active ? '#FFFFFF' : themeColors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.themeBtnText,
                      { color: active ? '#FFFFFF' : themeColors.textSecondary }
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: themeColors.white }]}>
          <View style={styles.row}>
            {tools.map((tool) => (
              <Pressable key={tool.key} onPress={tool.onPress} style={styles.cell}>
                <View style={[styles.toolIcon, { backgroundColor: themeColors.emeraldSoft }]}>
                  <Ionicons name={tool.icon} size={22} color={themeColors.emerald} />
                </View>
                <Text style={[styles.cellText, { color: themeColors.textSecondary }]} numberOfLines={1}>
                  {t.tools[tool.key]}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {email ? (
          <Pressable
            onPress={() => {
              void unregisterPushTokenAsync()
                .catch(() => {})
                .then(() => signOut())
                .then(() => setCounts(EMPTY));
            }}
            style={styles.signOut}
          >
            <Text style={styles.signOutText}>{t.signOut}</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.sand },
  header: { backgroundColor: colors.emerald, paddingHorizontal: 20, paddingBottom: 56, overflow: 'hidden' },
  headerDecor: {
    position: 'absolute',
    right: -60,
    top: -40,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(245,158,11,0.12)'
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.35)'
  },
  avatarText: { fontSize: 24, fontWeight: '900', color: colors.ink },
  name: { fontSize: 22, fontWeight: '900', color: colors.white, flexShrink: 1 },
  email: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  memberPill: { borderWidth: 1.5, borderColor: colors.gold, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 1 },
  memberText: { fontSize: 11, fontWeight: '800', color: colors.gold },
  guestButtons: { flexDirection: 'row', gap: 10, marginTop: 16 },
  guestBtn: { height: 42, paddingHorizontal: 18, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  guestBtnOutline: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)' },
  guestBtnText: { fontSize: 14, fontWeight: '800', color: colors.white },
  memberCard: {
    marginHorizontal: 12,
    marginTop: -36,
    backgroundColor: colors.ink,
    borderRadius: radius.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    height: 56
  },
  memberCardText: { flex: 1, color: colors.white, fontSize: 15, fontWeight: '800' },
  phoneAlert: {
    marginHorizontal: 12,
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.goldSoft,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 46
  },
  phoneAlertText: { flex: 1, color: colors.goldText, fontWeight: '800', fontSize: 14 },
  card: { marginHorizontal: 12, marginTop: 12, backgroundColor: colors.white, borderRadius: radius.lg, padding: 14 },
  stats: { flexDirection: 'row', paddingVertical: 16 },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statNumber: { fontSize: 22, fontWeight: '900', color: colors.ink },
  statLabel: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  cardTitle: { fontSize: 16, fontWeight: '900', color: colors.ink },
  cardLink: { fontSize: 13, color: colors.textMuted, fontWeight: '600' },
  row: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', gap: 6 },
  cellText: { fontSize: 12, fontWeight: '600', color: colors.textSecondary },
  dotBadge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4
  },
  dotBadgeText: { fontSize: 10, fontWeight: '900', color: colors.ink },
  toolIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.emeraldSoft, alignItems: 'center', justifyContent: 'center' },
  themeRow: { flexDirection: 'row', gap: 6, padding: 4, borderRadius: radius.md },
  themeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: radius.sm
  },
  themeBtnText: { fontSize: 12, fontWeight: '700' },
  signOut: { alignSelf: 'center', marginTop: 22, padding: 10 },
  signOutText: { color: colors.alert, fontWeight: '800', fontSize: 15 }
});
