import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export default function MobileSignInScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>Connexion AfroLink (Lien magique / OTP)</Text>
      <Text style={styles.subtitle}>
        Aucune pièce d’identité ni passeport n’est demandé pour un compte utilisateur.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: '#F8FAFC' },
  title: { fontSize: 20, fontWeight: '800', color: '#0F172A' },
  subtitle: { marginTop: 8, fontSize: 14, color: '#475569' }
});
