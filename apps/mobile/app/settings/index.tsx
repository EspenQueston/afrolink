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
import { signOut, WEB_BASE_URL } from '../../src/services/auth';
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
  const { preference: themePref, setPreference: setThemePref, colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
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
    await expoSecureSessionStorage.removeItem('afrolink_mobile_push_prompt_v1');
    showToast(isEn ? 'Local cache cleared.' : 'Cache local vidé.');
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
              onPress={() => router.push(email ? '/(tabs)/me' : '/(auth)/sign-in')}
              tc={tc}
            />
            <SettingRow
              icon="shield-checkmark-outline"
              label={isEn ? 'Security & Connected Devices' : 'Sécurité & Appareils'}
              onPress={() => router.push('/account/security')}
              tc={tc}
            />
            <SettingRow
              icon="card-outline"
              label={isEn ? 'Payment methods' : 'Moyens de paiement'}
              value="WeChat · Alipay"
              onPress={() => setPaymentModalOpen(true)}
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
              onPress={() => router.push('/(tabs)/home')}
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

      {/* Payment Methods Modal */}
      <Modal
        visible={paymentModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPaymentModalOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setPaymentModalOpen(false)}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.sheet, { backgroundColor: tc.white, borderColor: tc.line }]}
          >
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: tc.ink }]}>
                {isEn ? 'Payment methods' : 'Moyens de paiement'}
              </Text>
              <Pressable onPress={() => setPaymentModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={20} color={tc.ink} />
              </Pressable>
            </View>
            <View style={[styles.payRow, { backgroundColor: tc.sand, borderColor: tc.line }]}>
              <Ionicons name="qr-code-outline" size={20} color={colors.emerald} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.payTitle, { color: tc.ink }]}>WeChat Pay QR</Text>
                <Text style={[styles.paySub, { color: tc.textMuted }]}>
                  {isEn ? 'Partner plans & verification' : 'Plans partenaires & vérification'}
                </Text>
              </View>
              <Text style={[styles.payBadge, { color: colors.emerald }]}>Actif</Text>
            </View>
            <View style={[styles.payRow, { backgroundColor: tc.sand, borderColor: tc.line }]}>
              <Ionicons name="qr-code-outline" size={20} color={colors.emerald} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.payTitle, { color: tc.ink }]}>Alipay QR</Text>
                <Text style={[styles.paySub, { color: tc.textMuted }]}>
                  {isEn ? 'Partner plans & credits' : 'Plans partenaires & crédits'}
                </Text>
              </View>
              <Text style={[styles.payBadge, { color: colors.emerald }]}>Actif</Text>
            </View>
            <Pressable
              onPress={() => {
                setPaymentModalOpen(false);
                router.push('/partner/dashboard');
              }}
              style={styles.sheetPrimaryBtn}
            >
              <Text style={styles.sheetPrimaryTxt}>
                {isEn ? 'Manage partner billing →' : 'Gérer mes paiements partenaire →'}
              </Text>
            </Pressable>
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
