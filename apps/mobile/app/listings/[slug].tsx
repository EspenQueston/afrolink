import React from 'react';
import { Linking, ScrollView, StyleSheet, Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { buildExternalMapLinks } from '@afrolink/domain';
import {
  MobileDriverAddressBox,
  MobilePrimaryButton,
  MobileTrustBadge
} from '@afrolink/ui-mobile';
import { useMobileUiStore } from '../../src/store/ui-store';

export default function MobileListingDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const locale = useMobileUiStore((s) => s.locale);

  const addressZh = '广州市白云区石井大道货运中心B栋108号';
  const mapLinks = buildExternalMapLinks({
    name: slug ?? 'AfroLink Place',
    addressZh,
    wgs84: { lat: 23.2015, lng: 113.2412 }
  });

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <MobileTrustBadge trustLevel="performance_observed" locale={locale} />
      <Text style={styles.title}>{slug}</Text>
      <MobileDriverAddressBox
        addressZh={addressZh}
        addressTranslated="Bâtiment B-108, Centre de Fret Shijing, Baiyun, Guangzhou"
        locale={locale}
      />
      <MobilePrimaryButton
        label="Ouvrir dans Amap (高德地图)"
        onPress={() => {
          void Linking.openURL(mapLinks.amapGaodeUrl);
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 14, backgroundColor: '#FFFFFF', flexGrow: 1 },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A' }
});
