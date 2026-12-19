import React, { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { mobileApiRequest } from '../../src/services/api';
import { signOut } from '../../src/services/auth';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

export default function MobilePrivacySettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const userEmail = useMobileUiStore((s) => s.userEmail);
  const sessionChecked = useMobileUiStore((s) => s.sessionChecked);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (sessionChecked && !userEmail) return <Redirect href="/(auth)/sign-in" />;

  const exportMyData = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await mobileApiRequest<Record<string, unknown>>('/me/export');
      if (!res.ok) {
        setNotice(isEn ? 'Sign in to export your data.' : 'Connectez-vous pour exporter vos données.');
        return;
      }
      await Share.share({
        title: 'AfroLink Data Export',
        message: JSON.stringify(res.data, null, 2)
      });
      setNotice(isEn ? 'Personal data export ready ✓' : 'Export de vos données prêt ✓');
    } finally {
      setBusy(false);
    }
  };

  const signOutEverywhere = async () => {
    setBusy(true);
    try {
      await signOut(true);
      router.replace('/(tabs)/me');
    } finally {
      setBusy(false);
    }
  };

  const deleteAccount = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await mobileApiRequest<{ message?: string }>('/me/delete', {
        method: 'POST',
        idempotencyPrefix: 'mob-me-del',
        body: { confirm: true }
      });
      if (!res.ok) {
        setNotice(res.data.message ?? (isEn ? 'Deletion failed.' : 'Suppression refusée.'));
        return;
      }
      await signOut(true);
      router.replace('/(tabs)/home');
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
          {isEn ? 'Privacy & PIPL Rights' : 'Confidentialité & Droits'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}>
        {notice ? (
          <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>{notice}</Text>
        ) : null}

        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
          <Text style={[styles.cardTitle, { color: tc.ink }]}>
            {isEn ? 'Export my personal data (JSON)' : 'Exporter mes données personnelles (JSON)'}
          </Text>
          <Text style={[styles.body, { color: tc.textSecondary }]}>
            {isEn
              ? 'Download your profile, consents, favorites, sourcing trips, quotes, and reviews.'
              : 'Téléchargez votre profil, consentements, favoris, parcours, devis et avis.'}
          </Text>
          <Pressable
            disabled={busy}
            onPress={() => void exportMyData()}
            style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
          >
            <Text style={styles.primaryText}>{isEn ? 'Export JSON' : 'Exporter en JSON'}</Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
          <Text style={[styles.cardTitle, { color: tc.ink }]}>
            {isEn ? 'Sessions & Legal Policy' : 'Sessions & Politique PIPL'}
          </Text>
          <Pressable
            disabled={busy}
            onPress={() => void signOutEverywhere()}
            style={[styles.outlineBtn, { borderColor: tc.line }]}
          >
            <Text style={{ color: tc.ink, fontSize: 13, fontWeight: '800' }}>
              {isEn ? 'Sign out all devices' : 'Déconnecter tous les appareils'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/legal/mentions')}
            style={[styles.outlineBtn, { borderColor: tc.line }]}
          >
            <Text style={{ color: tc.emerald, fontSize: 13, fontWeight: '800' }}>
              {isEn ? 'Legal Notice →' : 'Mentions légales →'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/legal/terms')}
            style={[styles.outlineBtn, { borderColor: tc.line }]}
          >
            <Text style={{ color: tc.emerald, fontSize: 13, fontWeight: '800' }}>
              {isEn ? 'Terms of Use →' : 'Conditions générales (CGU) →'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/legal/privacy')}
            style={[styles.outlineBtn, { borderColor: tc.line }]}
          >
            <Text style={{ color: tc.emerald, fontSize: 13, fontWeight: '800' }}>
              {isEn ? 'Privacy Policy →' : 'Politique de confidentialité →'}
            </Text>
          </Pressable>
        </View>

        <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
          <Text style={[styles.cardTitle, { color: tc.ink }]}>
            {isEn ? 'Delete account' : 'Supprimer mon compte'}
          </Text>
          {!confirmDelete ? (
            <Pressable onPress={() => setConfirmDelete(true)} style={[styles.outlineBtn, { borderColor: tc.alert }]}>
              <Text style={{ color: tc.alert, fontSize: 13, fontWeight: '800' }}>
                {isEn ? 'Request account deletion' : 'Demander la suppression du compte'}
              </Text>
            </Pressable>
          ) : (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable
                disabled={busy}
                onPress={() => void deleteAccount()}
                style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.ink }]}
              >
                <Text style={[styles.primaryText, { color: colors.gold }]}>
                  {isEn ? 'Confirm deletion' : 'Confirmer'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setConfirmDelete(false)}
                style={[styles.outlineBtn, { borderColor: tc.line, paddingHorizontal: 14 }]}
              >
                <Text style={{ color: tc.ink, fontWeight: '700' }}>{isEn ? 'Cancel' : 'Annuler'}</Text>
              </Pressable>
            </View>
          )}
        </View>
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
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '900' },
  body: { fontSize: 12, lineHeight: 18 },
  notice: { fontSize: 12, fontWeight: '700', padding: 10, borderRadius: 10 },
  primaryBtn: { borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  outlineBtn: { borderWidth: 1, borderRadius: 10, paddingVertical: 11, alignItems: 'center' }
});
