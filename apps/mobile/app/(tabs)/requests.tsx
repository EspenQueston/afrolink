import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getDictionary } from '@afrolink/i18n';
import { useMobileUiStore } from '../../src/store/ui-store';

export default function MobileRequestsScreen() {
  const locale = useMobileUiStore((s) => s.locale);
  const dict = getDictionary(locale);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>{dict.requests.ctaTitle}</Text>
      <Text style={styles.notice}>{dict.requests.maxRecipientsNotice}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC', padding: 16, gap: 10 },
  title: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  notice: {
    fontSize: 13,
    color: '#065F46',
    backgroundColor: '#ECFDF5',
    padding: 12,
    borderRadius: 10
  }
});
