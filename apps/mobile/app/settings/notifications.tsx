import React, { useEffect, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { mobileApiRequest } from '../../src/services/api';
import { openDevicePermissionSettings } from '../../src/services/location';
import { registerForPushNotificationsAsync } from '../../src/services/push';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

export default function MobileNotificationSettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const userEmail = useMobileUiStore((s) => s.userEmail);
  const sessionChecked = useMobileUiStore((s) => s.sessionChecked);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [prefs, setPrefs] = useState({
    transactional: true,
    request_updates: true,
    sponsored_campaigns: false
  });
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [osDenied, setOsDenied] = useState(false);

  useEffect(() => {
    if (!userEmail) return;
    void mobileApiRequest<{ notificationPreferences?: Record<string, boolean> }>('/me')
      .then((res) => {
        if (res.ok && res.data.notificationPreferences) {
          const p = res.data.notificationPreferences;
          setPrefs({
            transactional: Boolean(p.transactional ?? true),
            request_updates: Boolean(p.request_updates ?? true),
            sponsored_campaigns: Boolean(p.sponsored_campaigns ?? false)
          });
        }
      })
      .catch(() => {});
  }, [userEmail]);

  if (sessionChecked && !userEmail) return <Redirect href="/(auth)/sign-in" />;

  const savePrefs = async (next: typeof prefs) => {
    setPrefs(next);
    setSaving(true);
    setNotice(null);
    try {
      const res = await mobileApiRequest('/me', {
        method: 'PATCH',
        idempotencyPrefix: 'mob-notif-prefs',
        body: { notificationPreferences: next }
      });
      setNotice(
        res.ok
          ? isEn
            ? 'Notification preferences saved ✓'
            : 'Préférences enregistrées ✓'
          : isEn
            ? 'Sign in to sync preferences.'
            : 'Connectez-vous pour synchroniser.'
      );
    } finally {
      setSaving(false);
    }
  };

  const rows: Array<{ key: keyof typeof prefs; title: string; sub: string }> = [
    {
      key: 'transactional',
      title: isEn ? 'Account & Security' : 'Compte & Sécurité',
      sub: isEn ? 'Login alerts, MFA & critical account notices' : 'Alertes connexion, MFA et sécurité'
    },
    {
      key: 'request_updates',
      title: isEn ? 'B2B Quote Updates' : 'Suivi des devis B2B',
      sub: isEn ? 'Partner acceptance, quotes & status changes' : 'Acceptation partenaire, devis et statuts'
    },
    {
      key: 'sponsored_campaigns',
      title: isEn ? 'Partner Offers (Opt-in)' : 'Offres Partenaires (Optionnel)',
      sub: isEn ? 'Seasonal Canton Fair & verified supplier deals' : 'Foire de Canton et offres partenaires vérifiés'
    }
  ];

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>
          {isEn ? 'Notifications' : 'Notifications'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}>
        {notice ? (
          <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>{notice}</Text>
        ) : null}

        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
          {rows.map((row, idx) => (
            <View
              key={row.key}
              style={[
                styles.row,
                idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tc.line, paddingTop: 12 }
              ]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 14, fontWeight: '800', color: tc.ink }}>{row.title}</Text>
                <Text style={{ fontSize: 12, color: tc.textMuted }}>{row.sub}</Text>
              </View>
              <Switch
                disabled={saving}
                value={prefs[row.key]}
                onValueChange={(val) => void savePrefs({ ...prefs, [row.key]: val })}
                trackColor={{ false: tc.line, true: colors.emerald }}
                thumbColor="#FFFFFF"
              />
            </View>
          ))}
        </View>

        <Pressable
          onPress={() =>
            void registerForPushNotificationsAsync().then((res) => {
              setOsDenied(res.status === 'denied');
              setNotice(
                res.status === 'registered'
                  ? isEn
                    ? 'Push token registered ✓'
                    : 'Notifications activées sur cet appareil ✓'
                  : res.status === 'denied'
                    ? isEn
                      ? 'Notifications blocked by phone settings.'
                      : 'Notifications bloquées dans les réglages du téléphone.'
                    : isEn
                      ? 'Push sync available on physical device'
                      : 'Disponible sur appareil physique'
              );
            })
          }
          style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
        >
          <Text style={styles.primaryText}>
            {isEn ? 'Sync device push token' : 'Synchroniser les notifications push'}
          </Text>
        </Pressable>

        {osDenied && Platform.OS !== 'web' ? (
          <Pressable
            onPress={() => void openDevicePermissionSettings()}
            style={[styles.primaryBtn, { backgroundColor: colors.gold }]}
          >
            <Text style={[styles.primaryText, { color: colors.ink }]}>
              {isEn ? 'Open phone settings' : 'Ouvrir les réglages du téléphone'}
            </Text>
          </Pressable>
        ) : null}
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
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  notice: { fontSize: 12, fontWeight: '700', padding: 10, borderRadius: 10 },
  primaryBtn: { borderRadius: 12, paddingVertical: 13, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' }
});
