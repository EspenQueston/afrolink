import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { authErrorMessage, getAuthDictionary } from '@afrolink/i18n';
import { AuthScreen } from '../../src/components/auth-screen';
import {
  AuthField,
  AuthInput,
  ErrorText,
  passwordChecks,
  PasswordField,
  PasswordRules,
  PhoneField,
  PrimaryButton
} from '../../src/components/auth-ui';
import { mobileApiRequest } from '../../src/services/api';
import { firstFieldErrors, loadProfile, WEB_BASE_URL, type ApiError } from '../../src/services/auth';
import { openSafeExternalUrl } from '../../src/services/safe-links';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors } from '../../src/theme';

const RESEND_COOLDOWN = 60;

export default function MobileSignUpScreen() {
  const router = useRouter();
  const locale = useMobileUiStore((s) => s.locale);
  const t = getAuthDictionary(locale);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [country, setCountry] = useState('CN');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sentTo, setSentTo] = useState<string | null>(null);

  const strong = Object.values(passwordChecks(password)).every(Boolean);
  const ready = displayName.trim().length >= 2 && email.includes('@') && phone.replace(/\D/g, '').length >= 6 && strong && accept;

  const submit = async () => {
    setBusy(true);
    setError(null);
    setErrors({});
    try {
      const res = await mobileApiRequest<ApiError & { needsConfirmation?: boolean }>('/auth/sign-up', {
        method: 'POST',
        body: { displayName, email: email.trim(), password, phone: { country, number: phone }, acceptTerms: accept, locale },
        idempotencyPrefix: 'mob-signup'
      });
      if (!res.ok) {
        const fe = firstFieldErrors(res.data);
        const mapped: Record<string, string> = {};
        for (const [k, v] of Object.entries(fe)) mapped[k] = authErrorMessage(t, v);
        setErrors(mapped);
        if (!Object.keys(mapped).length) setError(authErrorMessage(t, res.data.code));
        return;
      }
      if (res.data.needsConfirmation) return setSentTo(email.trim());
      await loadProfile();
      if (router.canGoBack()) router.back();
      else router.replace('/');
    } catch {
      setError(t.errors.NETWORK);
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) return <CheckEmailScreen email={sentTo} />;

  return (
    <AuthScreen
      title={t.signUp.title}
      subtitle={t.signUp.subtitle}
      footer={
        <Text style={styles.muted}>
          {t.signUp.have}{' '}
          <Text style={styles.link} onPress={() => router.replace('/(auth)/sign-in')}>
            {t.signUp.signIn}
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
        <Text style={{ flex: 1, fontSize: 11, fontWeight: '700', color: colors.emerald }}>
          {locale === 'en'
            ? '✓ One AfroLink account · Client & Partner Studio'
            : '✓ Compte unique AfroLink · Client & Espace Partenaire'}
        </Text>
      </View>
      <AuthField label={t.field.name} error={errors.displayName}>
        <AuthInput value={displayName} onChangeText={setDisplayName} textContentType="name" autoComplete="name" invalid={Boolean(errors.displayName)} />
      </AuthField>
      <AuthField label={t.field.email} error={errors.email}>
        <AuthInput
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          textContentType="emailAddress"
          autoComplete="email"
          placeholder="nom@exemple.com"
          invalid={Boolean(errors.email)}
        />
      </AuthField>
      <AuthField label={t.field.phone} error={errors.phone} aside={<Text style={styles.hint}>{t.signUp.phoneHint}</Text>}>
        <PhoneField locale={locale} country={country} number={phone} onCountry={setCountry} onNumber={setPhone} invalid={Boolean(errors.phone)} />
      </AuthField>
      <AuthField label={t.field.password} error={errors.password}>
        <PasswordField value={password} onChangeText={setPassword} dict={t} newPassword invalid={Boolean(errors.password)} />
        <PasswordRules value={password} dict={t} />
      </AuthField>

      <Pressable onPress={() => setAccept((v) => !v)} style={styles.terms} accessibilityRole="checkbox" accessibilityState={{ checked: accept }}>
        <View style={[styles.box, accept && styles.boxOn]}>{accept ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}</View>
        <Text style={styles.termsText}>
          {t.signUp.acceptPrefix}{' '}
          <Text style={styles.link} onPress={() => void openSafeExternalUrl(`${WEB_BASE_URL}/${locale}/legal/terms`)}>
            {t.signUp.terms}
          </Text>{' '}
          {t.signUp.and}{' '}
          <Text style={styles.link} onPress={() => void openSafeExternalUrl(`${WEB_BASE_URL}/${locale}/legal/privacy`)}>
            {t.signUp.privacy}
          </Text>
          .
        </Text>
      </Pressable>

      <ErrorText message={error} />
      <PrimaryButton label={t.signUp.submit} onPress={() => void submit()} busy={busy} disabled={!ready} />
    </AuthScreen>
  );
}

function CheckEmailScreen({ email }: { email: string }) {
  const locale = useMobileUiStore((s) => s.locale);
  const t = getAuthDictionary(locale);
  const router = useRouter();
  const [left, setLeft] = useState(RESEND_COOLDOWN);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const resend = async () => {
    setBusy(true);
    try {
      const res = await mobileApiRequest<ApiError>('/auth/confirm/resend', { method: 'POST', body: { email, locale }, idempotencyPrefix: 'mob-resend' });
      setStatus(res.ok ? t.checkEmail.sent : authErrorMessage(t, res.data.code));
    } catch {
      setStatus(t.errors.NETWORK);
    } finally {
      setBusy(false);
      setLeft(RESEND_COOLDOWN);
    }
  };

  return (
    <AuthScreen title={t.checkEmail.title}>
      <View style={styles.mail}>
        <Ionicons name="mail-unread-outline" size={30} color={colors.emerald} />
      </View>
      <Text style={styles.body}>{t.checkEmail.body}</Text>
      <Text style={styles.email}>{email}</Text>
      <View style={{ height: 22 }} />
      <PrimaryButton
        variant="ghost"
        label={left > 0 ? `${t.checkEmail.resendIn} ${left} s` : t.checkEmail.resend}
        onPress={() => void resend()}
        busy={busy}
        disabled={left > 0}
      />
      {status ? <Text style={[styles.hint, { textAlign: 'center', marginTop: 12 }]}>{status}</Text> : null}
      <View style={{ height: 12 }} />
      <PrimaryButton label={t.signUp.signIn} onPress={() => router.replace('/(auth)/sign-in')} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  link: { color: colors.emerald, fontWeight: '800' },
  muted: { color: colors.textMuted, fontSize: 14, fontWeight: '600' },
  hint: { fontSize: 12, color: colors.placeholder, fontWeight: '600' },
  terms: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 18 },
  termsText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  box: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1
  },
  boxOn: { backgroundColor: colors.emerald, borderColor: colors.emerald },
  mail: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: colors.emeraldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18
  },
  body: { fontSize: 15, color: colors.textMuted },
  email: { marginTop: 4, fontSize: 16, fontWeight: '800', color: colors.ink }
});
