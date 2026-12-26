import React, { useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ThemePreference } from '@afrolink/config';
import { GUANGDONG_CITIES } from '@afrolink/config/guangdong';
import { signOut, WEB_BASE_URL } from '../../src/services/auth';
import {
  buildPresetMobileLocation,
  detectMobileCurrentLocation,
  saveMobileLocationPref
} from '../../src/services/location';
import { unregisterPushTokenAsync } from '../../src/services/push';
import { expoSecureSessionStorage } from '../../src/services/secure-storage';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, radius, tactile, useAppTheme } from '../../src/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

interface SettingRowProps {
  icon: IconName;
  label: string;
  value?: string;
  onPress: () => void;
  tc: ReturnType<typeof useAppTheme>['colors'];
  isLast?: boolean;
}

function SettingRow({ icon, label, value, onPress, tc, isLast }: SettingRowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.row,
        !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tc.line },
        pressed && { opacity: 0.7 }
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: tc.emeraldSoft }]}>
        <Ionicons name={icon} size={18} color={tc.emerald} />
      </View>
      <Text style={[styles.rowLabel, { color: tc.ink }]} numberOfLines={1}>
        {label}
      </Text>
      {value ? (
        <Text style={[styles.rowValue, { color: tc.textMuted }]} numberOfLines={1}>
          {value}
        </Text>
      ) : null}
      <Ionicons name="chevron-forward" size={16} color={tc.textMuted} />
    </Pressable>
  );
}

/**
 * Taobao / Pinduoduo-inspired grouped Settings screen for AfroLink Mobile.
 */
export default function MobileSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const setLocale = useMobileUiStore((s) => s.setLocale);
  const email = useMobileUiStore((s) => s.userEmail);
  const userLocation = useMobileUiStore((s) => s.userLocation);
  const setUserLocation = useMobileUiStore((s) => s.setUserLocation);
  const { preference: themePref, setPreference: setThemePref, colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [locBusy, setLocBusy] = useState(false);
  const [locFeedback, setLocFeedback] = useState<string | null>(null);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const appVersion = Constants.expoConfig?.version ?? '0.1.0';
  const themeLabel =
    themePref === 'light'
      ? isEn
        ? 'Light'
        : 'Clair'
      : themePref === 'dark'
        ? isEn
          ? 'Dark'
          : 'Sombre'
        : isEn
          ? 'System'
          : 'Système';

  const cycleTheme = () => {
    const order: ThemePreference[] = ['light', 'system', 'dark'];
    const next = order[(order.indexOf(themePref) + 1) % order.length]!;
    setThemePref(next);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2800);
  };

  const clearLocalCache = async () => {
    let cleared = 0;
    const cacheKeys = [
      'afrolink_mobile_push_prompt_v1',
      'afrolink_mobile_catalog_cache_v1',
      'afrolink_mobile_offline_trips_v1',
      'afrolink_seen_announcements_v1'
    ];
    for (const k of cacheKeys) {
      try {
        await expoSecureSessionStorage.removeItem(k);
        cleared += 1;
      } catch {
        // ignore missing key
      }
    }
    if (Platform.OS === 'web') {
      try {
        const g = globalThis as {
          caches?: { keys: () => Promise<string[]>; delete: (name: string) => Promise<boolean> };
          sessionStorage?: { clear: () => void };
        };
        if (g.caches) {
          const names = await g.caches.keys();
          await Promise.all(names.map((n: string) => g.caches!.delete(n)));
          cleared += names.length;
        }
        g.sessionStorage?.clear();
      } catch {
        // ignore cache API errors
      }
    }
    showToast(
      isEn
        ? `Local cache cleared (${cleared} items).`
        : `Cache local vidé (${cleared} éléments).`
    );
  };

  const handleUseGpsLocation = async () => {
    setLocBusy(true);
    setLocFeedback(null);
    try {
      const res = await detectMobileCurrentLocation(locale);
      if (!res.ok) {
        setLocFeedback(res.message);
        return;
      }
      setUserLocation(res.location);
      await saveMobileLocationPref({
        choice: 'gps',
        location: res.location,
        updatedAt: new Date().toISOString()
      });
      setLocFeedback(`✓ ${res.location.label}`);
      showToast(isEn ? 'Location updated via GPS ✓' : 'Localisation mise à jour via GPS ✓');
    } finally {
      setLocBusy(false);
    }
  };

  const handleSelectCityPreset = async (cityCode: (typeof GUANGDONG_CITIES)[number]['code']) => {
    const preset = buildPresetMobileLocation(cityCode);
    if (!preset) return;
    setUserLocation(preset);
    await saveMobileLocationPref({
      choice: 'preset',
      location: preset,
      updatedAt: new Date().toISOString()
    });
    setLocationModalOpen(false);
    showToast(isEn ? `Location set to ${preset.label}` : `Localisation définie : ${preset.label}`);
  };

  const handleResetLocation = async () => {
    setUserLocation(null);
    await saveMobileLocationPref({
      choice: 'disabled',
      location: null,
      updatedAt: new Date().toISOString()
    });
    setLocFeedback(null);
    setLocationModalOpen(false);
    showToast(isEn ? 'Location reset to Auto.' : 'Localisation réinitialisée (Auto).');
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }
        ]}
      >
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: tc.ink }]}>
          {isEn ? 'Settings' : 'Paramètres'}
        </Text>
        <View style={styles.backBtn} />
      </View>

      {toast ? (
        <View style={styles.toast}>
          <Text style={styles.toastTxt}>{toast}</Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 32, gap: 14 }}>
        {/* Block 1: Account & Security */}
        <View style={styles.group}>
          <Text style={[styles.groupTitle, { color: tc.textMuted }]}>
            {isEn ? 'ACCOUNT & SECURITY' : 'COMPTE & SÉCURITÉ'}
          </Text>
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <SettingRow
              icon="person-circle-outline"
              label={isEn ? 'Account info' : 'Informations du compte'}
              value={email ?? (isEn ? 'Sign in' : 'Connexion')}
              onPress={() =>
                email
                  ? router.push({ pathname: '/(tabs)/me', params: { edit: 'profile' } })
                  : router.push('/(auth)/sign-in')
              }
              tc={tc}
            />
            <SettingRow
              icon="shield-checkmark-outline"
              label={isEn ? 'Security & Connected Devices' : 'Sécurité & Appareils'}
              onPress={() => router.push('/account/security')}
              tc={tc}
              isLast
            />
          </View>
        </View>

        {/* Block 2: Preferences & Notifications */}
        <View style={styles.group}>
          <Text style={[styles.groupTitle, { color: tc.textMuted }]}>
            {isEn ? 'PREFERENCES' : 'PRÉFÉRENCES'}
          </Text>
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <SettingRow
              icon="notifications-outline"
              label={isEn ? 'Notifications & Alerts' : 'Notifications & Alertes'}
              onPress={() => router.push('/settings/notifications')}
              tc={tc}
            />
            <SettingRow
              icon="language-outline"
              label={isEn ? 'Language' : 'Langue'}
              value={locale === 'en' ? 'English' : 'Français'}
              onPress={() => setLocale(locale === 'fr' ? 'en' : 'fr')}
              tc={tc}
            />
            <SettingRow
              icon="contrast-outline"
              label={isEn ? 'Appearance' : 'Apparence'}
              value={themeLabel}
              onPress={cycleTheme}
              tc={tc}
            />
            <SettingRow
              icon="location-outline"
              label={isEn ? 'Location' : 'Localisation'}
              value={userLocation?.label ?? (isEn ? 'Auto' : 'Auto')}
              onPress={() => {
                setLocFeedback(null);
                setLocationModalOpen(true);
              }}
              tc={tc}
              isLast
            />
          </View>
        </View>

        {/* Block 3: Privacy & Legal */}
        <View style={styles.group}>
          <Text style={[styles.groupTitle, { color: tc.textMuted }]}>
            {isEn ? 'PRIVACY & LEGAL' : 'VIE PRIVÉE & LÉGAL'}
          </Text>
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <SettingRow
              icon="lock-closed-outline"
              label={isEn ? 'Privacy & Data' : 'Vie privée & Données'}
              onPress={() => router.push('/settings/privacy')}
              tc={tc}
            />
            <SettingRow
              icon="document-text-outline"
              label={isEn ? 'Legal, Terms & Privacy Policy' : 'Mentions légales, CGU & Confidentialité'}
              onPress={() => void Linking.openURL(`${WEB_BASE_URL}/${locale}/legal/terms`)}
              tc={tc}
              isLast
            />
          </View>
        </View>

        {/* Block 4: About & App */}
        <View style={styles.group}>
          <Text style={[styles.groupTitle, { color: tc.textMuted }]}>
            {isEn ? 'ABOUT APPLICATION' : 'À PROPOS'}
          </Text>
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <SettingRow
              icon="information-circle-outline"
              label={isEn ? 'App version' : 'Version de l’application'}
              value={`v${appVersion}`}
              onPress={() => setAboutModalOpen(true)}
              tc={tc}
            />
            <SettingRow
              icon="trash-outline"
              label={isEn ? 'Clear local cache' : 'Vider le cache local'}
              onPress={() => void clearLocalCache()}
              tc={tc}
              isLast
            />
          </View>
        </View>

        {email ? (
          <Pressable
            onPress={() => {
              void unregisterPushTokenAsync()
                .catch(() => {})
                .then(() => signOut())
                .then(() => router.replace('/(tabs)/me'));
            }}
            style={({ pressed }) => [
              styles.signOutBtn,
              { backgroundColor: tc.white, borderColor: tc.line },
              pressed && tactile.cardPressed
            ]}
          >
            <Text style={styles.signOutTxt}>{isEn ? 'Sign out' : 'Se déconnecter'}</Text>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* Location Settings Modal (GPS + 6 Guangdong Cities + Reset) */}
      <Modal
        visible={locationModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLocationModalOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setLocationModalOpen(false)}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.sheet, { backgroundColor: tc.white, borderColor: tc.line }]}
          >
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: tc.ink }]}>
                {isEn ? 'Location preferences' : 'Localisation'}
              </Text>
              <Pressable onPress={() => setLocationModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={20} color={tc.ink} />
              </Pressable>
            </View>

            <View style={[styles.payRow, { backgroundColor: tc.sand, borderColor: tc.line }]}>
              <Ionicons name="location" size={18} color={colors.emerald} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.payTitle, { color: tc.ink }]}>
                  {userLocation?.label ?? (isEn ? 'Automatic (not set)' : 'Automatique (non définie)')}
                </Text>
                <Text style={[styles.paySub, { color: tc.textMuted }]}>
                  {userLocation
                    ? userLocation.source === 'gps'
                      ? isEn ? 'GPS position active' : 'Position GPS active'
                      : isEn ? 'Selected Guangdong city' : 'Ville Guangdong sélectionnée'
                    : isEn
                      ? 'Choose GPS or a default city below'
                      : 'Activez le GPS ou choisissez une ville'}
                </Text>
              </View>
            </View>

            <Pressable
              disabled={locBusy}
              onPress={() => void handleUseGpsLocation()}
              style={[styles.sheetPrimaryBtn, { opacity: locBusy ? 0.6 : 1 }]}
            >
              <Text style={styles.sheetPrimaryTxt}>
                {locBusy
                  ? '…'
                  : isEn
                    ? 'Use my GPS location'
                    : 'Utiliser ma position GPS'}
              </Text>
            </Pressable>

            {locFeedback ? (
              <Text style={{ fontSize: 12, fontWeight: '700', color: locFeedback.startsWith('✓') ? colors.emerald : colors.alert }}>
                {locFeedback}
              </Text>
            ) : null}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {GUANGDONG_CITIES.map((city) => {
                const active = userLocation?.source === 'preset' && userLocation.label.startsWith(city.name);
                return (
                  <Pressable
                    key={city.code}
                    onPress={() => void handleSelectCityPreset(city.code)}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 8,
                      borderRadius: 10,
                      borderWidth: 1,
                      borderColor: active ? colors.emerald : tc.line,
                      backgroundColor: active ? colors.emerald : tc.sand
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: active ? '#FFFFFF' : tc.ink }}>
                      {city.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {userLocation ? (
              <Pressable
                onPress={() => void handleResetLocation()}
                style={{
                  borderWidth: 1,
                  borderColor: tc.line,
                  borderRadius: radius.md,
                  paddingVertical: 10,
                  alignItems: 'center'
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: tc.textSecondary }}>
                  {isEn ? 'Reset to Auto' : 'Réinitialiser (Auto)'}
                </Text>
              </Pressable>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      {/* App Version Modal */}
      <Modal
        visible={aboutModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAboutModalOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setAboutModalOpen(false)}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.sheet, { backgroundColor: tc.white, borderColor: tc.line }]}
          >
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: tc.ink }]}>AfroLink</Text>
              <Pressable onPress={() => setAboutModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={20} color={tc.ink} />
              </Pressable>
            </View>
            <View style={styles.metaLine}>
              <Text style={[styles.metaKey, { color: tc.textMuted }]}>Version</Text>
              <Text style={[styles.metaVal, { color: tc.ink }]}>v{appVersion}</Text>
            </View>
            <View style={styles.metaLine}>
              <Text style={[styles.metaKey, { color: tc.textMuted }]}>
                {isEn ? 'Platform' : 'Plateforme'}
              </Text>
              <Text style={[styles.metaVal, { color: tc.ink }]}>{Platform.OS.toUpperCase()}</Text>
            </View>
            <Pressable
              onPress={() => {
                setAboutModalOpen(false);
                void Linking.openURL(`${WEB_BASE_URL}/${locale}/updates`);
              }}
              style={styles.sheetPrimaryBtn}
            >
              <Text style={styles.sheetPrimaryTxt}>
                {isEn ? 'View What’s New ↗' : 'Voir les Nouveautés ↗'}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingBottom: 10,
    borderBottomWidth: 1
  },
  backBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 16, fontWeight: '900' },
  toast: { backgroundColor: colors.ink, paddingVertical: 8, paddingHorizontal: 14 },
  toastTxt: { color: colors.gold, fontSize: 12, fontWeight: '800', textAlign: 'center' },
  group: { gap: 6 },
  groupTitle: { fontSize: 10.5, fontWeight: '800', letterSpacing: 0.7, paddingHorizontal: 6 },
  card: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 13, paddingVertical: 13 },
  rowIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { flex: 1, fontSize: 13.5, fontWeight: '700' },
  rowValue: { fontSize: 12, fontWeight: '600', maxWidth: 120 },
  signOutBtn: {
    marginTop: 6,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: 'center'
  },
  signOutTxt: { color: colors.alert, fontSize: 14, fontWeight: '800' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11,31,23,0.58)',
    justifyContent: 'center',
    padding: 18
  },
  sheet: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { fontSize: 16, fontWeight: '900' },
  payRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1
  },
  payTitle: { fontSize: 13.5, fontWeight: '800' },
  paySub: { fontSize: 11, fontWeight: '600', marginTop: 1 },
  payBadge: { fontSize: 11, fontWeight: '900' },
  sheetPrimaryBtn: {
    backgroundColor: colors.emerald,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center'
  },
  sheetPrimaryTxt: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  metaLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  metaKey: { fontSize: 13, fontWeight: '600' },
  metaVal: { fontSize: 13, fontWeight: '800' }
});
