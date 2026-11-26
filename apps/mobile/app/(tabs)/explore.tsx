import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { getDictionary } from '@afrolink/i18n';
import {
  MobileOfflineBanner,
  MobilePrimaryButton,
  MobileSponsoredPill,
  MobileTrustBadge
} from '@afrolink/ui-mobile';
import { useMobileUiStore } from '../../src/store/ui-store';

export default function MobileExploreScreen() {
  const router = useRouter();
  const locale = useMobileUiStore((s) => s.locale);
  const isOffline = useMobileUiStore((s) => s.isOfflineSimulated);
  const dict = getDictionary(locale);

  return (
    <View style={styles.container}>
      <MobileOfflineBanner visible={isOffline} locale={locale} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <Text style={styles.heading}>{dict.common.corridorTagline}</Text>

        <View style={styles.card}>
          <View style={styles.row}>
            <MobileTrustBadge trustLevel="performance_observed" locale={locale} />
          </View>
          <Text style={styles.cardTitle}>Sahel Pearl Cargo — Baiyun</Text>
          <Text style={styles.cardSubtitle}>Guangzhou · Fret LCL/FCL & Aérien</Text>
          <View style={styles.buttonSpacer}>
            <MobilePrimaryButton
              label={locale === 'fr' ? 'Voir la fiche vérifiée' : 'View verified place'}
              onPress={() => router.push('/listings/sahel-pearl-logistics-baiyun')}
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.row}>
            <MobileTrustBadge trustLevel="identity_checked" locale={locale} />
            <MobileSponsoredPill locale={locale} />
          </View>
          <Text style={styles.cardTitle}>Kora Sourcing Foshan — Lecong</Text>
          <Text style={styles.cardSubtitle}>Foshan · Mobilier & Matériaux BTP</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollContent: { padding: 16, gap: 14 },
  heading: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', marginTop: 4 },
  cardSubtitle: { fontSize: 13, color: '#475569' },
  buttonSpacer: { marginTop: 10 }
});
