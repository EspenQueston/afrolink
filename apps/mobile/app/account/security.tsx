import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { authErrorMessage, getAuthDictionary } from '@afrolink/i18n';
import { PHONE_COUNTRIES } from '@afrolink/schemas';
import {
  AuthField,
  CodeField,
  ErrorText,
  passwordChecks,
  PasswordField,
  PasswordRules,
  PhoneField,
  PrimaryButton
} from '../../src/components/auth-ui';
import { mobileApiRequest } from '../../src/services/api';
import { loadProfile, signOut, type ApiError } from '../../src/services/auth';
import { openSafeExternalUrl } from '../../src/services/safe-links';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, radius, tactile, useAppTheme, type ThemeColors } from '../../src/theme';

interface ActiveDeviceSession {
  sid: string;
  clientType: 'web' | 'pwa' | 'mobile' | 'admin';
  deviceLabel: string;
  ipHint: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

function formatSessionTime(iso: string, isEn: boolean): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return isEn ? 'Active now' : 'À l’instant';
  if (diffMin < 60) return isEn ? `${diffMin}m ago` : `Il y a ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isEn ? `${diffHr}h ago` : `Il y a ${diffHr} h`;
  return new Date(ts).toLocaleDateString(isEn ? 'en-US' : 'fr-FR', {
    day: '2-digit',
    month: 'short'
  });
}

function splitPhone(e164: string | null): { country: string; number: string } {
  if (!e164) return { country: 'CN', number: '' };
  const match = [...PHONE_COUNTRIES].sort((a, b) => b.dial.length - a.dial.length).find((c) => e164.startsWith(`+${c.dial}`));
  return match ? { country: match.iso, number: e164.slice(match.dial.length + 1) } : { country: 'CN', number: '' };
}

function Card({ title, right, tc, children }: { title: string; right?: React.ReactNode; tc: ThemeColors; children: React.ReactNode }) {
  return (
    <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderWidth: 1 }]}>
      <View style={styles.cardHead}>
        <Text style={[styles.cardTitle, { color: tc.ink }]}>{title}</Text>
        {right}
      </View>
      {children}
    </View>
  );
}

export default function SecurityScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const email = useMobileUiStore((s) => s.userEmail);
  const sessionChecked = useMobileUiStore((s) => s.sessionChecked);
  const phoneE164 = useMobileUiStore((s) => s.phoneE164);
  const { colors: tc } = useAppTheme();
  const t = getAuthDictionary(locale);

  const initial = splitPhone(phoneE164);
  const [country, setCountry] = useState(initial.country);
  const [number, setNumber] = useState(initial.number);
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneMsg, setPhoneMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [mfa, setMfa] = useState<{ enabled: boolean; factors: Array<{ id: string }> } | null>(null);
  const [enroll, setEnroll] = useState<{ factorId: string; secret: string; uri: string } | null>(null);
  const [secretVisible, setSecretVisible] = useState(false);
  const [code, setCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [sessions, setSessions] = useState<ActiveDeviceSession[] | null>(null);
  const [revokingSid, setRevokingSid] = useState<string | null>(null);
  const isEn = locale === 'en';

  useEffect(() => {
    if (!email) return;
    void (async () => {
      const [mfaRes, sessRes] = await Promise.all([
        mobileApiRequest<{ enabled?: boolean; factors?: Array<{ id: string }> }>('/auth/mfa').catch(() => null),
        mobileApiRequest<{ sessions?: ActiveDeviceSession[] }>('/auth/sessions').catch(() => null)
      ]);
      setMfa(mfaRes?.ok ? { enabled: Boolean(mfaRes.data.enabled), factors: mfaRes.data.factors ?? [] } : { enabled: false, factors: [] });
      setSessions(sessRes?.ok && Array.isArray(sessRes.data.sessions) ? sessRes.data.sessions : []);
    })();
  }, [email]);

  const revokeDevice = async (sid: string, isCurrent: boolean) => {
    setRevokingSid(sid);
    try {
      const res = await mobileApiRequest<{ revoked?: boolean; isCurrent?: boolean }>(
        `/auth/sessions/${encodeURIComponent(sid)}`,
        { method: 'DELETE', body: {}, idempotencyPrefix: 'mob-sess-revoke' }
      );
      if (res.ok) {
        if (isCurrent || res.data.isCurrent) {
          await signOut(false);
          router.replace('/(tabs)/me');
          return;
        }
        setSessions((prev) => (prev ? prev.filter((s) => s.sid !== sid) : prev));
      }
    } finally {
      setRevokingSid(null);
    }
  };

  if (sessionChecked && !email) return <Redirect href="/(auth)/sign-in" />;

  const savePhone = async () => {
    setPhoneBusy(true);
    setPhoneMsg(null);
    try {
      const res = await mobileApiRequest<ApiError>('/me/phone', { method: 'PATCH', body: { phone: { country, number } }, idempotencyPrefix: 'mob-phone' });
      if (res.ok) await loadProfile();
      setPhoneMsg(res.ok ? { ok: true, text: t.security.saved } : { ok: false, text: authErrorMessage(t, res.status === 422 ? 'PHONE_INVALID' : res.data.code) });
    } catch {
      setPhoneMsg({ ok: false, text: t.errors.NETWORK });
    } finally {
      setPhoneBusy(false);
    }
  };

  const startEnroll = async () => {
    setMfaBusy(true);
    setMfaError(null);
    try {
      const res = await mobileApiRequest<ApiError & { factorId: string; secret: string; uri: string }>('/auth/mfa/enroll', { method: 'POST', body: {}, idempotencyPrefix: 'mob-mfa-enroll' });
      if (!res.ok) return setMfaError(authErrorMessage(t, res.data.code));
      setCode('');
      setEnroll({ factorId: res.data.factorId, secret: res.data.secret, uri: res.data.uri });
    } catch {
      setMfaError(t.errors.NETWORK);
    } finally {
      setMfaBusy(false);
    }
  };

  const confirmEnroll = async (value = code) => {
    if (!enroll || value.length !== 6) return;
    setMfaBusy(true);
    setMfaError(null);
    try {
      const res = await mobileApiRequest<ApiError>('/auth/mfa/enroll/verify', { method: 'POST', body: { factorId: enroll.factorId, code: value }, idempotencyPrefix: 'mob-mfa-verify' });
      if (!res.ok) {
        setCode('');
        return setMfaError(authErrorMessage(t, res.data.code));
      }
      setMfa({ enabled: true, factors: [{ id: enroll.factorId }] });
      setEnroll(null);
    } catch {
      setMfaError(t.errors.NETWORK);
    } finally {
      setMfaBusy(false);
    }
  };

  const disable = async () => {
    const factor = mfa?.factors[0];
    if (!factor) return;
    setMfaBusy(true);
    setMfaError(null);
    try {
      const res = await mobileApiRequest<ApiError>('/auth/mfa', { method: 'DELETE', body: { factorId: factor.id }, idempotencyPrefix: 'mob-mfa-off' });
      if (!res.ok) return setMfaError(authErrorMessage(t, res.data.code));
      setMfa({ enabled: false, factors: [] });
    } catch {
      setMfaError(t.errors.NETWORK);
    } finally {
      setMfaBusy(false);
    }
  };

  const changePassword = async () => {
    setPwBusy(true);
    setPwMsg(null);
    try {
      const res = await mobileApiRequest<ApiError>('/auth/password', { method: 'POST', body: { currentPassword: current, newPassword: next }, idempotencyPrefix: 'mob-pw' });
      if (res.ok) {
        setCurrent('');
        setNext('');
      }
      setPwMsg(res.ok ? { ok: true, text: t.confirm.saved } : { ok: false, text: authErrorMessage(t, res.data.code) });
    } catch {
      setPwMsg({ ok: false, text: t.errors.NETWORK });
    } finally {
      setPwBusy(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.top, { paddingTop: insets.top + 6, backgroundColor: tc.white, borderBottomColor: tc.line, borderBottomWidth: 1 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel="Retour">
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>{t.security.title}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 40, gap: 12 }} keyboardShouldPersistTaps="handled">
        <Card
          title={t.security.mfaTitle}
          tc={tc}
          right={
            mfa ? (
              <View style={[styles.badge, { borderColor: mfa.enabled ? tc.emerald : tc.line }]}>
                <Text style={[styles.badgeText, { color: mfa.enabled ? tc.emerald : tc.textMuted }]}>{mfa.enabled ? t.security.mfaOn : t.security.mfaOff}</Text>
              </View>
            ) : null
          }
        >
          {enroll ? (
            <View style={{ gap: 12 }}>
              <Text style={[styles.body, { color: tc.textSecondary }]}>{t.security.scan}</Text>
              <PrimaryButton variant="gold" label={t.security.openApp} onPress={() => void openSafeExternalUrl(enroll.uri)} />
              <View style={[styles.secret, { backgroundColor: tc.sand }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={[styles.secretLabel, { color: tc.textMuted }]}>{t.security.manual}</Text>
                  <Pressable onPress={() => setSecretVisible((v) => !v)} hitSlop={8}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: tc.emerald }}>
                      {secretVisible
                        ? locale === 'en'
                          ? 'Hide'
                          : 'Masquer'
                        : locale === 'en'
                          ? 'Reveal'
                          : 'Afficher'}
                    </Text>
                  </Pressable>
                </View>
                <Text selectable={secretVisible} style={[styles.secretValue, { color: tc.ink }]}>
                  {secretVisible ? enroll.secret : '•••• •••• •••• ••••'}
                </Text>
              </View>
              <CodeField value={code} onChange={setCode} onComplete={(v) => void confirmEnroll(v)} invalid={Boolean(mfaError)} />
              <ErrorText message={mfaError} />
              <PrimaryButton label={t.security.activate} onPress={() => void confirmEnroll()} busy={mfaBusy} disabled={code.length !== 6} />
              <Pressable onPress={() => setEnroll(null)} style={{ alignItems: 'center', padding: 8 }}>
                <Text style={[styles.muted, { color: tc.textMuted }]}>{t.security.cancel}</Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <ErrorText message={mfaError} />
              {mfa?.enabled ? (
                <PrimaryButton variant="ghost" label={t.security.disable} onPress={() => void disable()} busy={mfaBusy} />
              ) : (
                <PrimaryButton label={t.security.enable} onPress={() => void startEnroll()} busy={mfaBusy} disabled={!mfa} />
              )}
            </View>
          )}
        </Card>

        <Card title={t.security.phone} tc={tc}>
          <PhoneField locale={locale} country={country} number={number} onCountry={setCountry} onNumber={setNumber} invalid={phoneMsg?.ok === false} />
          {phoneMsg ? <Text style={[styles.msg, { color: phoneMsg.ok ? tc.emerald : tc.alert }]}>{phoneMsg.text}</Text> : null}
          <View style={{ height: 12 }} />
          <PrimaryButton label={t.security.phoneSave} onPress={() => void savePhone()} busy={phoneBusy} disabled={number.replace(/\D/g, '').length < 6} />
        </Card>

        <Card title={t.security.password} tc={tc}>
          <AuthField label={t.field.currentPassword}>
            <PasswordField value={current} onChangeText={setCurrent} dict={t} />
          </AuthField>
          <AuthField label={t.field.newPassword}>
            <PasswordField value={next} onChangeText={setNext} dict={t} newPassword />
            {next ? <PasswordRules value={next} dict={t} /> : null}
          </AuthField>
          {pwMsg ? <Text style={[styles.msg, { color: pwMsg.ok ? tc.emerald : tc.alert, marginBottom: 10 }]}>{pwMsg.text}</Text> : null}
          <PrimaryButton
            label={t.security.passwordSave}
            onPress={() => void changePassword()}
            busy={pwBusy}
            disabled={!current || !Object.values(passwordChecks(next)).every(Boolean)}
          />
        </Card>

        <Card
          title={isEn ? 'Connected devices' : 'Appareils connectés'}
          tc={tc}
          right={
            sessions && sessions.length > 0 ? (
              <Pressable
                onPress={() => {
                  void signOut(true).then(() => router.replace('/(tabs)/me'));
                }}
                hitSlop={8}
              >
                <Text style={{ fontSize: 12, fontWeight: '800', color: tc.alert }}>
                  {isEn ? 'Sign out all' : 'Tout déconnecter'}
                </Text>
              </Pressable>
            ) : null
          }
        >
          {sessions === null ? (
            <Text style={[styles.muted, { color: tc.textMuted }]}>{isEn ? 'Loading…' : 'Chargement…'}</Text>
          ) : sessions.length === 0 ? (
            <Text style={[styles.muted, { color: tc.textMuted }]}>
              {isEn ? 'No active sessions.' : 'Aucune session active.'}
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {sessions.map((s) => {
                const isPhone = s.clientType === 'mobile' || s.clientType === 'pwa';
                return (
                  <View
                    key={s.sid}
                    style={[
                      styles.sessionRow,
                      { backgroundColor: tc.sand, borderColor: tc.line }
                    ]}
                  >
                    <View
                      style={[
                        styles.sessionIcon,
                        {
                          backgroundColor: s.isCurrent ? colors.emerald : tc.white,
                          borderColor: s.isCurrent ? colors.emerald : tc.line
                        }
                      ]}
                    >
                      <Ionicons
                        name={isPhone ? 'phone-portrait-outline' : 'laptop-outline'}
                        size={17}
                        color={s.isCurrent ? colors.gold : tc.emerald}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={[styles.sessionDevice, { color: tc.ink }]} numberOfLines={1}>
                          {s.deviceLabel}
                        </Text>
                        {s.isCurrent ? (
                          <View style={styles.currentPill}>
                            <Text style={styles.currentPillText}>
                              {isEn ? 'This device' : 'Cet appareil'}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text style={[styles.sessionMeta, { color: tc.textMuted }]} numberOfLines={1}>
                        {formatSessionTime(s.lastSeenAt, isEn)}
                        {s.ipHint ? ` · ${s.ipHint}` : ''}
                      </Text>
                    </View>
                    <Pressable
                      disabled={revokingSid === s.sid}
                      onPress={() => void revokeDevice(s.sid, s.isCurrent)}
                      style={({ pressed }) => [
                        styles.revokeBtn,
                        { backgroundColor: tc.white, borderColor: tc.line },
                        pressed && tactile.buttonPressed
                      ]}
                    >
                      <Text style={[styles.revokeBtnText, { color: tc.ink }]}>
                        {revokingSid === s.sid ? '…' : isEn ? 'Revoke' : 'Déconnecter'}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          )}
        </Card>

        <Pressable
          onPress={() => {
            void signOut(true).then(() => router.replace('/(tabs)/me'));
          }}
          style={{ alignItems: 'center', padding: 14 }}
        >
          <Text style={[styles.danger, { color: tc.alert }]}>{t.security.signOutAll}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.sand },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingBottom: 10, backgroundColor: colors.white },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 17, fontWeight: '900', color: colors.ink },
  card: { backgroundColor: colors.white, borderRadius: radius.lg, padding: 16 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  cardTitle: { fontSize: 16, fontWeight: '900', color: colors.ink },
  badge: { borderWidth: 2, borderColor: colors.line, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  badgeOn: { borderColor: colors.emerald },
  badgeText: { fontSize: 11, fontWeight: '800', color: colors.textMuted },
  body: { fontSize: 14, color: colors.textSecondary, lineHeight: 20 },
  secret: { backgroundColor: colors.sand, borderRadius: radius.md, padding: 12, gap: 4 },
  secretLabel: { fontSize: 11, fontWeight: '800', color: colors.textMuted, letterSpacing: 1 },
  secretValue: { fontSize: 15, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  muted: { color: colors.textMuted, fontWeight: '700' },
  msg: { marginTop: 8, fontSize: 13, fontWeight: '700' },
  danger: { color: colors.alert, fontWeight: '800', fontSize: 15 },
  sessionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1
  },
  sessionIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  sessionDevice: { fontSize: 13, fontWeight: '800', flexShrink: 1 },
  sessionMeta: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  currentPill: {
    backgroundColor: colors.emerald,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.pill
  },
  currentPillText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  revokeBtn: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  revokeBtnText: { fontSize: 11, fontWeight: '800' }
});
