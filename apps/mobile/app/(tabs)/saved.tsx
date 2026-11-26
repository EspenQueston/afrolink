import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getDictionary } from '@afrolink/i18n';
import { useMobileUiStore } from '../../src/store/ui-store';

export default function MobileSavedTripsScreen() {
  const locale = useMobileUiStore((s) => s.locale);
  const dict = getDictionary(locale);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{dict.nav.saved}</Text>
      <Text style={styles.body}>
        Constituez vos parcours « Sourcing Trip » (Guangzhou ↔ Foshan) avec adresses en chinois
        accessibles hors connexion lors de vos déplacements dans les marchés.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 16, gap: 8 },
  title: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  body: { fontSize: 14, color: '#475569', lineHeight: 20 }
});
