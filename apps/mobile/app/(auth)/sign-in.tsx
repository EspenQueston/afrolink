import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { authErrorMessage, getAuthDictionary } from '@afrolink/i18n';
import { AuthScreen } from '../../src/components/auth-screen';
import { AuthField, AuthInput, CodeField, ErrorText, PasswordField, PrimaryButton } from '../../src/components/auth-ui';
import { mobileApiRequest } from '../../src/services/api';
import { loadProfile, type ApiError } from '../../src/services/auth';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors } from '../../src/theme';

export default function MobileSignInScreen() {
  const router = useRouter();
  const locale = useMobileUiStore((s) => s.locale);
  const t = getAuthDictionary(locale);
  const [step, setStep] = useState<'credentials' | 'mfa'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const done = async () => {
    await loadProfile();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await mobileApiRequest<ApiError & { mfaRequired?: boolean }>('/auth/session', {
        method: 'POST',
        body: { email: email.trim(), password },
        idempotencyPrefix: 'mob-signin'
      });
      if (!res.ok) return setError(authErrorMessage(t, res.data.code));
      if (res.data.mfaRequired) return setStep('mfa');
      await done();
    } catch {
      setError(t.errors.NETWORK);
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value = code) => {
    if (value.length !== 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await mobileApiRequest<ApiError>('/auth/mfa/verify', { method: 'POST', body: { code: value }, idempotencyPrefix: 'mob-mfa' });
      if (!res.ok) {
        setCode('');
        return setError(authErrorMessage(t, res.data.code));
      }
      await done();
    } catch {
      setError(t.errors.NETWORK);
    } finally {
      setBusy(false);
    }
  };

  if (step === 'mfa') {
    return (
      <AuthScreen title={t.mfa.title} subtitle={t.mfa.subtitle}>
        <View style={styles.shield}>
          <Ionicons name="shield-checkmark-outline" size={26} color={colors.emerald} />
        </View>
        <CodeField value={code} onChange={setCode} onComplete={(v) => void verify(v)} invalid={Boolean(error)} />
        <View style={{ height: 16 }} />
        <ErrorText message={error} />
        <PrimaryButton label={t.mfa.submit} onPress={() => void verify()} busy={busy} disabled={code.length !== 6} />
        <Pressable onPress={() => { setStep('credentials'); setCode(''); setError(null); }} style={styles.linkCenter}>
          <Text style={styles.muted}>{t.mfa.back}</Text>
        </Pressable>
      </AuthScreen>
    );
  }

  return (
    <AuthScreen
      title={t.signIn.title}
      subtitle={t.signIn.subtitle}
      footer={
        <Text style={styles.muted}>
          {t.signIn.noAccount}{' '}
          <Text style={styles.link} onPress={() => router.push('/(auth)/sign-up')}>
            {t.signIn.create}
          </Text>
        </Text>
      }
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          borderRadius: 12,
          borderWidth: 1,
          borderColor: 'rgba(6,78,59,0.2)',
          backgroundColor: 'rgba(6,78,59,0.06)',
          paddingHorizontal: 12,
          paddingVertical: 8,
          marginBottom: 14
        }}
      >
        <Ionicons name="checkmark-circle" size={15} color={colors.emerald} />
        <Text style={{ flex: 1, fontSize: 11, fontWeight: '700', color: colors.emerald }}>
          {locale === 'en'
            ? 'One AfroLink account · Client & Partner Studio'
            : 'Compte unique AfroLink · Client & Espace Partenaire'}
        </Text>
      </View>
      <AuthField label={t.field.email}>
        <AuthInput
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="emailAddress"
          autoComplete="email"
          placeholder="nom@exemple.com"
        />
      </AuthField>
      <AuthField
        label={t.field.password}
        aside={
          <Text style={styles.link} onPress={() => router.push('/(auth)/forgot')}>
            {t.signIn.forgot}
          </Text>
        }
      >
        <PasswordField value={password} onChangeText={setPassword} dict={t} />
      </AuthField>
      <ErrorText message={error} />
      <PrimaryButton label={t.signIn.submit} onPress={() => void signIn()} busy={busy} disabled={!email || !password} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.emerald, fontWeight: '800', fontSize: 14 },
  muted: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  linkCenter: { alignItems: 'center', paddingVertical: 16 },
  shield: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18
  }
});
