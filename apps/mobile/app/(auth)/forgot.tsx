import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { authErrorMessage, getAuthDictionary } from '@afrolink/i18n';
import { AuthScreen } from '../../src/components/auth-screen';
import { AuthField, AuthInput, ErrorText, PrimaryButton } from '../../src/components/auth-ui';
import { mobileApiRequest } from '../../src/services/api';
import type { ApiError } from '../../src/services/auth';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors } from '../../src/theme';

/** The reset link opens the AfroLink web page, where the new password is chosen. */
export default function MobileForgotPasswordScreen() {
  const router = useRouter();
  const locale = useMobileUiStore((s) => s.locale);
  const t = getAuthDictionary(locale);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await mobileApiRequest<ApiError>('/auth/password/forgot', { method: 'POST', body: { email: email.trim(), locale }, idempotencyPrefix: 'mob-forgot' });
      if (!res.ok) return setError(authErrorMessage(t, res.data.code));
      setSent(true);
    } catch {
      setError(t.errors.NETWORK);
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <AuthScreen title={t.forgot.sentTitle} subtitle={t.forgot.sentBody}>
        <View style={styles.mail}>
          <Ionicons name="mail-outline" size={30} color={colors.emerald} />
        </View>
        <PrimaryButton label={t.forgot.back} onPress={() => router.replace('/(auth)/sign-in')} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title={t.forgot.title}
      subtitle={t.forgot.subtitle}
      footer={
        <Text style={styles.link} onPress={() => router.replace('/(auth)/sign-in')}>
          {t.forgot.back}
        </Text>
      }
    >
      <AuthField label={t.field.email}>
        <AuthInput
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          textContentType="emailAddress"
          placeholder="nom@exemple.com"
        />
      </AuthField>
      <ErrorText message={error} />
      <PrimaryButton label={t.forgot.submit} onPress={() => void submit()} busy={busy} disabled={!email.includes('@')} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.emerald, fontWeight: '800', fontSize: 14 },
  mail: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22
  }
});
