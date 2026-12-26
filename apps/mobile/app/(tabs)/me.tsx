import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ThemePreference } from '@afrolink/config';
import { formatCountryName, getSortedCountries } from '@afrolink/config/countries';
import { useLiveForegroundSync } from '../../src/hooks/use-live-sync';
import { getAppDictionary } from '../../src/i18n';
import { mobileApiRequest } from '../../src/services/api';
import { loadProfile, restoreSession, signOut, WEB_BASE_URL } from '../../src/services/auth';
import { registerForPushNotificationsAsync, unregisterPushTokenAsync } from '../../src/services/push';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, radius, shadow, tactile, useAppTheme } from '../../src/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const OPEN = new Set(['draft', 'contact_verified', 'consented', 'qualified']);
const ACTIVE = new Set(['matched', 'accepted', 'contacted', 'quoted']);
const CHANNELS = ['whatsapp', 'wechat', 'phone', 'email'] as const;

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
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const setLocale = useMobileUiStore((s) => s.setLocale);
  const email = useMobileUiStore((s) => s.userEmail);
  const name = useMobileUiStore((s) => s.displayName);
  const phone = useMobileUiStore((s) => s.phoneE164);
  const countryCode = useMobileUiStore((s) => s.countryCode);
  const avatarUrl = useMobileUiStore((s) => s.avatarUrl);
  const preferredChannel = useMobileUiStore((s) => s.preferredChannel);
  const setProfile = useMobileUiStore((s) => s.setProfile);
  const { preference: themePref, setPreference: setThemePref, colors: themeColors } = useAppTheme();
  const t = getAppDictionary(locale).me;
  const isEn = locale === 'en';
  const countries = useMemo(() => getSortedCountries(locale), [locale]);

  const [counts, setCounts] = useState<Counts>(EMPTY);
  const [refreshing, setRefreshing] = useState(false);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  // Profile editor modal state (single modal with in-modal country picker view — avoids nested Modal issues on web/iOS)
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileModalView, setProfileModalView] = useState<'form' | 'country'>('form');
  const [countrySearch, setCountrySearch] = useState('');
  const [draftName, setDraftName] = useState('');
  const [draftCountry, setDraftCountry] = useState<string | null>(null);
  const [draftAvatar, setDraftAvatar] = useState('');
  const [draftChannel, setDraftChannel] = useState<(typeof CHANNELS)[number]>('whatsapp');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [isPartner, setIsPartner] = useState(false);

  const openProfileEditor = useCallback(() => {
    setDraftName(name ?? '');
    setDraftCountry(countryCode ?? null);
    setDraftAvatar(avatarUrl ?? '');
    setDraftChannel(preferredChannel);
    setProfileMsg(null);
    setProfileModalView('form');
    setCountrySearch('');
    setProfileModalOpen(true);
  }, [name, countryCode, avatarUrl, preferredChannel]);

  useEffect(() => {
    if (edit === 'profile' && email) {
      openProfileEditor();
      router.setParams({ edit: undefined });
    }
  }, [edit, email, openProfileEditor, router]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.nameFr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        c.dialCode.includes(q)
    );
  }, [countries, countrySearch]);

  const pickAvatarFromGallery = async () => {
    setProfileMsg(null);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setProfileMsg(
        isEn
          ? 'Photo library permission is required to pick an avatar.'
          : 'Autorisez l’accès à la galerie pour choisir une photo.'
      );
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.45,
      base64: true
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const allowedMimes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const mime =
      asset.mimeType && allowedMimes.has(asset.mimeType.toLowerCase())
        ? asset.mimeType.toLowerCase()
        : 'image/jpeg';
    const dataUrl = asset.base64
      ? `data:${mime};base64,${asset.base64}`
      : asset.uri?.startsWith('data:image/')
        ? asset.uri
        : null;
    if (!dataUrl) {
      setProfileMsg(isEn ? 'Unsupported image format (JPG, PNG, WebP only).' : 'Format image non pris en charge (JPG, PNG, WebP uniquement).');
      return;
    }
    // Enforce <= 2 MB decoded payload size client-side.
    if (dataUrl.length > 2_800_000) {
      setProfileMsg(isEn ? 'Image is too large (max 2 MB).' : 'Image trop volumineuse (max 2 Mo).');
      return;
    }
    setDraftAvatar(dataUrl);
  };

  const saveProfileEdits = async () => {
    if (!email) return;
    setSavingProfile(true);
    setProfileMsg(null);
    const trimmedAvatar = draftAvatar.trim();
    try {
      const res = await mobileApiRequest<{ message?: string }>('/me', {
        method: 'PATCH',
        idempotencyPrefix: 'mob-me-patch',
        body: {
          displayName: draftName.trim() || name || email,
          countryCode: draftCountry,
          avatarUrl: trimmedAvatar ? trimmedAvatar : null,
          preferredChannel: draftChannel
        }
      });
      if (!res.ok) {
        setProfileMsg(
          res.data.message ?? (isEn ? 'Could not update profile.' : 'Erreur de mise à jour du profil.')
        );
        return;
      }
      setProfile({
        email,
        displayName: draftName.trim() || name || email,
        phoneE164: phone,
        countryCode: draftCountry,
        avatarUrl: trimmedAvatar ? trimmedAvatar : null,
        preferredChannel: draftChannel
      });
      setProfileModalOpen(false);
    } catch {
      setProfileMsg(isEn ? 'Network error.' : 'Erreur réseau.');
    } finally {
      setSavingProfile(false);
    }
  };

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      await restoreSession();
      const signedInEmail = useMobileUiStore.getState().userEmail;
      if (!signedInEmail) {
        setCounts(EMPTY);
        return;
      }
      const [fav, req, trips, mfa, partnerRes] = await Promise.all([
        mobileApiRequest<{ items?: unknown[] }>(`/favorites?locale=${locale}`),
        mobileApiRequest<{ items?: Array<{ status: string }> }>('/requests'),
        mobileApiRequest<{ items?: unknown[] }>('/trips'),
        mobileApiRequest<{ enabled?: boolean }>('/auth/mfa'),
        mobileApiRequest<{ currentBalance?: number }>('/partner/metrics')
      ]);
      setIsPartner(partnerRes.ok);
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
  }, [locale]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useLiveForegroundSync(load);

  const initials = (name ?? email ?? 'A')
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');

  const tools: Array<{ key: keyof typeof t.tools; icon: IconName; onPress: () => void }> = [
    {
      key: 'profile',
      icon: 'id-card-outline',
      onPress: () => (email ? openProfileEditor() : router.push('/(auth)/sign-in'))
    },
    { key: 'partner', icon: 'storefront-outline', onPress: () => router.push('/partner/dashboard') },
    { key: 'language', icon: 'language-outline', onPress: () => setLocale(locale === 'fr' ? 'en' : 'fr') }
  ];

  const themeOptions: Array<{ id: ThemePreference; label: string; icon: IconName }> = [
    { id: 'light', label: isEn ? 'Light' : 'Clair', icon: 'sunny-outline' },
    { id: 'system', label: isEn ? 'System' : 'Système', icon: 'phone-portrait-outline' },
    { id: 'dark', label: isEn ? 'Dark' : 'Sombre', icon: 'moon-outline' }
  ];

  return (
    <View style={[styles.root, { backgroundColor: themeColors.sand }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load()} tintColor={colors.white} />}
      >
        <View style={[styles.header, { paddingTop: insets.top + 18 }]}>
          <View style={styles.headerDecor} />
          <Pressable
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel={isEn ? 'Settings' : 'Paramètres'}
            style={({ pressed }) => [
              styles.settingsGearBtn,
              { top: insets.top + 12 },
              pressed && { opacity: 0.7 }
            ]}
          >
            <Ionicons name="settings-outline" size={20} color="#FFFFFF" />
          </Pressable>
          {email ? (
            <Pressable onPress={openProfileEditor} style={styles.profileRow} accessibilityRole="button">
              <View style={styles.avatar}>
                {avatarUrl ? (
                  <Image source={{ uri: avatarUrl }} style={styles.avatarImage} />
                ) : (
                  <Text style={styles.avatarText}>{initials}</Text>
                )}
                <View style={styles.avatarEditBadge}>
                  <Ionicons name="camera" size={11} color={colors.ink} />
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name} numberOfLines={1}>
                  {name}
                </Text>
                <Text style={styles.email} numberOfLines={1}>
                  {email}
                </Text>
                {countryCode ? (
                  <Text style={styles.countryLine} numberOfLines={1}>
                    {formatCountryName(countryCode, locale)} ({countryCode})
                  </Text>
                ) : (
                  <Text style={styles.countryLine}>
                    {isEn ? 'Tap to set country & photo →' : 'Modifier pays & photo →'}
                  </Text>
                )}
              </View>
            </Pressable>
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
          <View style={styles.topCardsStack}>
            {isPartner ? (
              <Pressable
                onPress={() => router.push('/partner/dashboard')}
                style={[
                  styles.memberCard,
                  shadow.card,
                  { backgroundColor: '#0B1F17', borderWidth: 1, borderColor: 'rgba(245,158,11,0.35)' }
                ]}
              >
                <View
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: 9,
                    backgroundColor: colors.gold,
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '900', color: '#0B1F17' }}>✓</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.memberCardText, { fontSize: 13 }]}>
                    {isEn ? 'Partner Studio Active' : 'Espace Partenaire actif'}
                  </Text>
                  <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.72)', marginTop: 1 }}>
                    {isEn ? 'Open listings, leads & credits →' : 'Ouvrir fiches, leads & crédits →'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.gold} />
              </Pressable>
            ) : null}

            <Pressable onPress={() => router.push('/account/security')} style={[styles.memberCard, shadow.card]}>
              <Ionicons name={counts.mfa ? 'shield-checkmark' : 'shield-outline'} size={22} color={counts.mfa ? colors.gold : colors.white} />
              <Text style={styles.memberCardText}>{counts.mfa ? t.secured : t.unsecured}</Text>
              <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.7)" />
            </Pressable>
          </View>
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
              ['trips', counts.trips, () => router.push('/(tabs)/planner')],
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
            <Pressable
              onPress={() => router.push({ pathname: '/(tabs)/requests', params: { filter: 'all' } })}
              style={{ flexDirection: 'row', alignItems: 'center' }}
            >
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
              <Pressable
                key={k}
                onPress={() => router.push({ pathname: '/(tabs)/requests', params: { filter: k } })}
                style={styles.cell}
              >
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
          <View style={styles.quickRow}>
            <Pressable
              onPress={() => router.push('/messages')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.quickTile,
                { backgroundColor: themeColors.white, borderColor: themeColors.line },
                pressed && tactile.cardPressed
              ]}
            >
              <View style={[styles.quickTileIcon, { backgroundColor: themeColors.emeraldSoft }]}>
                <Ionicons name="chatbubbles-outline" size={20} color={themeColors.emerald} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.quickTileTitle, { color: themeColors.ink }]} numberOfLines={1}>
                  {isEn ? 'Messages' : 'Messagerie'}
                </Text>
                <Text style={[styles.quickTileSub, { color: themeColors.emerald }]} numberOfLines={1}>
                  {isEn ? 'Encrypted' : 'Chiffrée'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={themeColors.textMuted} />
            </Pressable>

            <Pressable
              onPress={() => router.push('/notifications')}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.quickTile,
                { backgroundColor: themeColors.white, borderColor: themeColors.line },
                pressed && tactile.cardPressed
              ]}
            >
              <View style={[styles.quickTileIcon, { backgroundColor: colors.goldSoft }]}>
                <Ionicons name="notifications-outline" size={20} color={colors.goldText} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.quickTileTitle, { color: themeColors.ink }]} numberOfLines={1}>
                  {isEn ? 'Alerts' : 'Alertes'}
                </Text>
                <Text style={[styles.quickTileSub, { color: themeColors.textMuted }]} numberOfLines={1}>
                  {isEn ? 'Inbox' : 'Boîte'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={themeColors.textMuted} />
            </Pressable>
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: themeColors.white }]}>
          <View style={styles.cardHead}>
            <Text style={[styles.cardTitle, { color: themeColors.ink }]}>
              {isEn ? 'Appearance' : 'Apparence'}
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
                  style={[styles.themeBtn, active && { backgroundColor: colors.emerald }]}
                >
                  <Ionicons name={opt.icon} size={16} color={active ? '#FFFFFF' : themeColors.textSecondary} />
                  <Text style={[styles.themeBtnText, { color: active ? '#FFFFFF' : themeColors.textSecondary }]}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: themeColors.white }]}>
          <View style={styles.toolsGrid}>
            {tools.map((tool) => (
              <Pressable
                key={tool.key}
                onPress={tool.onPress}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.toolTile,
                  { backgroundColor: themeColors.sand, borderColor: themeColors.line },
                  pressed && tactile.cardPressed
                ]}
              >
                <View style={styles.toolTileTop}>
                  <View style={[styles.toolIcon, { backgroundColor: themeColors.emeraldSoft }]}>
                    <Ionicons name={tool.icon} size={19} color={themeColors.emerald} />
                  </View>
                  <Ionicons name="chevron-forward" size={13} color={themeColors.textMuted} />
                </View>
                <Text
                  style={[styles.toolLabel, { color: themeColors.ink }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.84}
                >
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

      {/* Edit Profile Modal with Integrated 55-Country Picker View */}
      <Modal
        visible={profileModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (profileModalView === 'country') setProfileModalView('form');
          else setProfileModalOpen(false);
        }}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => {
            if (profileModalView === 'country') setProfileModalView('form');
            else setProfileModalOpen(false);
          }}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.modalSheet, { backgroundColor: themeColors.white, paddingBottom: insets.bottom + 18 }]}
          >
            {profileModalView === 'country' ? (
              <>
                <View style={styles.modalHead}>
                  <Pressable
                    onPress={() => setProfileModalView('form')}
                    hitSlop={10}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
                  >
                    <Ionicons name="chevron-back" size={20} color={themeColors.emerald} />
                    <Text style={[styles.modalTitle, { color: themeColors.ink }]}>
                      {isEn ? 'Africa & China (55)' : 'Afrique & Chine (55)'}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => setProfileModalOpen(false)} hitSlop={10}>
                    <Ionicons name="close" size={22} color={themeColors.ink} />
                  </Pressable>
                </View>
                <TextInput
                  value={countrySearch}
                  onChangeText={setCountrySearch}
                  placeholder={isEn ? 'Search country…' : 'Rechercher un pays…'}
                  placeholderTextColor={themeColors.placeholder}
                  style={[styles.modalInput, { backgroundColor: themeColors.sand, borderColor: themeColors.line, color: themeColors.ink }]}
                />
                <ScrollView style={{ maxHeight: 340 }}>
                  {filteredCountries.map((c) => {
                    const active = draftCountry === c.code;
                    return (
                      <Pressable
                        key={c.code}
                        onPress={() => {
                          setDraftCountry(c.code);
                          setProfileModalView('form');
                        }}
                        style={[
                          styles.countryItem,
                          { borderBottomColor: themeColors.line },
                          active && { backgroundColor: themeColors.emeraldSoft }
                        ]}
                      >
                        <Text style={{ color: themeColors.ink, fontWeight: active ? '800' : '600', fontSize: 13 }}>
                          {isEn ? c.nameEn : c.nameFr}
                        </Text>
                        <Text style={{ color: themeColors.textMuted, fontSize: 12, fontWeight: '700' }}>
                          {c.code} · {c.dialCode}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            ) : (
              <>
                <View style={styles.modalHead}>
                  <Text style={[styles.modalTitle, { color: themeColors.ink }]}>
                    {isEn ? 'Edit profile' : 'Modifier mon profil'}
                  </Text>
                  <Pressable onPress={() => setProfileModalOpen(false)} hitSlop={10}>
                    <Ionicons name="close" size={22} color={themeColors.ink} />
                  </Pressable>
                </View>

                {profileMsg ? <Text style={{ color: colors.alert, fontSize: 12, fontWeight: '700' }}>{profileMsg}</Text> : null}

                <Text style={[styles.fieldLabel, { color: themeColors.textMuted }]}>
                  {isEn ? 'Display name' : 'Nom d’affichage'}
                </Text>
                <TextInput
                  value={draftName}
                  onChangeText={setDraftName}
                  style={[styles.modalInput, { backgroundColor: themeColors.sand, borderColor: themeColors.line, color: themeColors.ink }]}
                />

                <Text style={[styles.fieldLabel, { color: themeColors.textMuted }]}>
                  {isEn ? 'Profile picture' : 'Photo de profil'}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={[styles.avatar, { width: 48, height: 48, borderRadius: 24 }]}>
                    {draftAvatar.trim() ? (
                      <Image source={{ uri: draftAvatar.trim() }} style={{ width: 48, height: 48, borderRadius: 24 }} />
                    ) : (
                      <Text style={[styles.avatarText, { fontSize: 16 }]}>{initials}</Text>
                    )}
                  </View>
                  <Pressable
                    onPress={() => void pickAvatarFromGallery()}
                    style={[styles.channelChip, { backgroundColor: colors.emerald, borderColor: colors.emerald }]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: '#FFFFFF' }}>
                      {isEn ? 'Pick from gallery' : 'Choisir une photo'}
                    </Text>
                  </Pressable>
                  {draftAvatar.trim() ? (
                    <Pressable
                      onPress={() => setDraftAvatar('')}
                      style={[styles.channelChip, { borderColor: themeColors.line }]}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: themeColors.textSecondary }}>
                        {isEn ? 'Remove' : 'Retirer'}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>

                <Text style={[styles.fieldLabel, { color: themeColors.textMuted }]}>
                  {isEn ? 'Country (Africa 54 + China)' : 'Pays (Afrique 54 + Chine)'}
                </Text>
                <Pressable
                  onPress={() => setProfileModalView('country')}
                  style={[
                    styles.modalInput,
                    {
                      backgroundColor: themeColors.sand,
                      borderColor: themeColors.line,
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }
                  ]}
                >
                  <Text style={{ color: themeColors.ink, fontSize: 13, fontWeight: '700' }}>
                    {draftCountry
                      ? `${formatCountryName(draftCountry, locale)} (${draftCountry})`
                      : isEn
                        ? 'Select country (55)'
                        : 'Choisir un pays (55)'}
                  </Text>
                  <Ionicons name="chevron-down" size={16} color={themeColors.textMuted} />
                </Pressable>

                <Text style={[styles.fieldLabel, { color: themeColors.textMuted }]}>
                  {isEn ? 'Preferred channel' : 'Canal préféré'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {CHANNELS.map((ch) => {
                    const active = draftChannel === ch;
                    return (
                      <Pressable
                        key={ch}
                        onPress={() => setDraftChannel(ch)}
                        style={[
                          styles.channelChip,
                          { borderColor: active ? colors.emerald : themeColors.line },
                          active && { backgroundColor: colors.emerald }
                        ]}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#FFFFFF' : themeColors.ink }}>
                          {ch.toUpperCase()}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Pressable
                  onPress={() => void saveProfileEdits()}
                  disabled={savingProfile}
                  style={[styles.saveBtn, { backgroundColor: colors.emerald, opacity: savingProfile ? 0.6 : 1 }]}
                >
                  <Text style={styles.saveBtnText}>
                    {savingProfile ? '…' : isEn ? 'Save profile' : 'Enregistrer le profil'}
                  </Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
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
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingRight: 44 },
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
  avatarImage: { width: 58, height: 58, borderRadius: 29 },
  avatarEditBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.gold,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.emerald
  },
  avatarText: { fontSize: 24, fontWeight: '900', color: colors.ink },
  name: { fontSize: 22, fontWeight: '900', color: colors.white, flexShrink: 1 },
  email: { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginTop: 2 },
  countryLine: { fontSize: 12, fontWeight: '700', color: colors.gold, marginTop: 3 },
  memberPill: { borderWidth: 1.5, borderColor: colors.gold, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 1 },
  memberText: { fontSize: 11, fontWeight: '800', color: colors.gold },
  guestButtons: { flexDirection: 'row', gap: 10, marginTop: 16 },
  guestBtn: { height: 42, paddingHorizontal: 18, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  guestBtnOutline: { borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.6)' },
  guestBtnText: { fontSize: 14, fontWeight: '800', color: colors.white },
  topCardsStack: {
    marginHorizontal: 12,
    marginTop: -32,
    gap: 10
  },
  memberCard: {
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
  toolIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.emeraldSoft, alignItems: 'center', justifyContent: 'center' },
  quickRow: { flexDirection: 'row', gap: 10, marginHorizontal: 12, marginTop: 12 },
  quickTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: radius.lg,
    borderWidth: 1
  },
  quickTileIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  quickTileTitle: { fontSize: 13.5, fontWeight: '900' },
  quickTileSub: { fontSize: 11, fontWeight: '700', marginTop: 1 },
  toolsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  toolTile: {
    width: '31.5%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    gap: 8
  },
  toolTileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  toolLabel: { fontSize: 12, fontWeight: '800' },
  settingsGearBtn: {
    position: 'absolute',
    right: 16,
    zIndex: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center'
  },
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
  signOutText: { color: colors.alert, fontWeight: '800', fontSize: 15 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(11,31,23,0.62)', justifyContent: 'flex-end', alignItems: 'center' },
  modalSheet: { width: '100%', maxWidth: 420, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, gap: 10 },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  modalTitle: { fontSize: 17, fontWeight: '900' },
  fieldLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.6 },
  modalInput: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  channelChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  saveBtn: { borderRadius: 12, paddingVertical: 13, alignItems: 'center', marginTop: 4 },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  countryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth
  }
});
