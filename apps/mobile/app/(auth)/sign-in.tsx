import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';

export default function MobileSignInScreen() {
  const router = useRouter();
  const setSession = useMobileUiStore((s) => s.setSession);
  const [email, setEmail] = useState('mobile.buyer@afrolink.test');
  const [displayName, setDisplayName] = useState('Acheteur Mobile');
  const [status, setStatus] = useState<string | null>(null);

  const handleSignIn = async () => {
    setStatus(null);
    try {
      const res = await mobileApiRequest<{ authenticated?: boolean; message?: string }>(
        '/auth/session',
        {
          method: 'POST',
          idempotencyPrefix: 'mob-auth',
          body: { email, displayName }
        }
      );
      if (res.ok) {
        setSession(email, displayName);
        router.replace('/(tabs)/explore');
      } else {
        setStatus(res.data.message ?? 'Échec connexion.');
      }
    } catch {
      setStatus('Impossible de joindre l’API (vérifiez EXPO_PUBLIC_API_BASE_URL).');
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Connexion AfroLink</Text>
      <Text style={styles.subtitle}>
        Aucune pièce d’identité ni passeport n’est demandé pour un compte utilisateur.
      </Text>
      {status ? <Text style={styles.error}>{status}</Text> : null}
      <TextInput
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="E-mail"
        style={styles.input}
      />
      <TextInput
        value={displayName}
        onChangeText={setDisplayName}
        placeholder="Nom d’affichage"
        style={styles.input}
      />
      <Pressable onPress={() => void handleSignIn()} style={styles.button}>
        <Text style={styles.buttonText}>Se connecter</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: '#F8FAFC', gap: 10 },
  title: { fontSize: 22, fontWeight: '900', color: '#064E3B' },
  subtitle: { fontSize: 13, color: '#475569' },
  error: { fontSize: 12, color: '#9F1239', fontWeight: '700' },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14
  },
  button: {
    backgroundColor: '#065F46',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 6
  },
  buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' }
});
