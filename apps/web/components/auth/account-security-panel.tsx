'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authErrorMessage, getAuthDictionary, type PublicLocale } from '@afrolink/i18n';
import { PHONE_COUNTRIES } from '@afrolink/schemas';
import { authRequest } from '@/lib/auth-client';
import {
  CodeInput,
  FormError,
  FormSuccess,
  passwordChecks,
  PasswordRules,
  ShieldGlyph,
  Spinner
} from '@/components/auth/auth-ui';

function splitPhone(e164: string | null): { country: string; number: string } {
  if (!e164) return { country: 'CN', number: '' };
  const match = [...PHONE_COUNTRIES].sort((a, b) => b.dial.length - a.dial.length).find((c) => e164.startsWith(`+${c.dial}`));
  return match ? { country: match.iso, number: e164.slice(match.dial.length + 1) } : { country: 'CN', number: '' };
}

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/50 p-3.5 dark:border-[#223D32] dark:bg-[#091812]">
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold text-[#0B1F17] dark:text-white">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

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

function formatSessionTime(iso: string, locale: PublicLocale): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return locale === 'en' ? 'Active now' : 'À l’instant';
  if (diffMin < 60) return locale === 'en' ? `${diffMin}m ago` : `Il y a ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return locale === 'en' ? `${diffHr}h ago` : `Il y a ${diffHr} h`;
  return new Date(ts).toLocaleDateString(locale === 'en' ? 'en-US' : 'fr-FR', {
    day: '2-digit',
    month: 'short'
  });
}

export function AccountSecurityPanel({
  locale,
  phoneE164,
  isStaff,
  hideTitle = false
}: {
  locale: PublicLocale;
  phoneE164: string | null;
  isStaff: boolean;
  hideTitle?: boolean;
}) {
  const t = getAuthDictionary(locale);
  const router = useRouter();

  // Phone
  const initial = splitPhone(phoneE164);
  const [country, setCountry] = useState(initial.country);
  const [number, setNumber] = useState(initial.number);
  const [phoneBusy, setPhoneBusy] = useState(false);
  const [phoneMsg, setPhoneMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Password
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNextPw, setShowNextPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // MFA
  const [mfa, setMfa] = useState<{ enabled: boolean; factors: Array<{ id: string }> } | null>(null);
  const [enroll, setEnroll] = useState<{ factorId: string; qrCode: string | null; secret: string; uri: string } | null>(null);
  const [code, setCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Connected Devices / Active Sessions
  const [sessions, setSessions] = useState<ActiveDeviceSession[] | null>(null);
  const [revokingSid, setRevokingSid] = useState<string | null>(null);
  const [signingOutAll, setSigningOutAll] = useState(false);

  useEffect(() => {
    void (async () => {
      const [mfaRes, sessRes] = await Promise.all([
        authRequest<{ enabled: boolean; factors: Array<{ id: string }> }>('/api/v1/auth/mfa', { method: 'GET' }),
        authRequest<{ sessions?: ActiveDeviceSession[] }>('/api/v1/auth/sessions', { method: 'GET' })
      ]);
      setMfa(mfaRes.ok ? { enabled: mfaRes.data.enabled, factors: mfaRes.data.factors ?? [] } : { enabled: false, factors: [] });
      setSessions(sessRes.ok && Array.isArray(sessRes.data.sessions) ? sessRes.data.sessions : []);
    })();
  }, []);

  const revokeDevice = async (sid: string, isCurrent: boolean) => {
    setRevokingSid(sid);
    try {
      const res = await authRequest<{ revoked?: boolean; isCurrent?: boolean }>(
        `/api/v1/auth/sessions/${encodeURIComponent(sid)}`,
        { method: 'DELETE', body: {} }
      );
      if (res.status === 401 || isCurrent || (res.ok && res.data.isCurrent)) {
        // Ensure cookies are cleared and force a clean reload so the header updates immediately
        await fetch('/api/v1/auth/session', { method: 'DELETE' }).catch(() => {});
        window.location.assign(`/${locale}/auth/sign-in`);
        return;
      }
      if (res.ok) {
        setSessions((prev) => (prev ? prev.filter((s) => s.sid !== sid) : prev));
      }
    } finally {
      setRevokingSid(null);
    }
  };

  const savePhone = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneBusy(true);
    setPhoneMsg(null);
    const res = await authRequest('/api/v1/me/phone', { method: 'PATCH', body: { phone: { country, number } } });
    setPhoneBusy(false);
    setPhoneMsg(res.ok ? { ok: true, text: t.security.saved } : { ok: false, text: authErrorMessage(t, res.status === 422 ? 'PHONE_INVALID' : res.data.code) });
  };

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwBusy(true);
    setPwMsg(null);
    const res = await authRequest('/api/v1/auth/password', { body: { currentPassword: current, newPassword: next } });
    setPwBusy(false);
    if (res.ok) {
      setCurrent('');
      setNext('');
      setPwMsg({ ok: true, text: t.confirm.saved });
    } else {
      setPwMsg({ ok: false, text: authErrorMessage(t, res.data.code === 'INVALID_CREDENTIALS' ? 'INVALID_CREDENTIALS' : res.data.code) });
    }
  };

  const startEnroll = async () => {
    setMfaBusy(true);
    setMfaError(null);
    const res = await authRequest<{ factorId: string; qrCode: string | null; secret: string; uri: string }>('/api/v1/auth/mfa/enroll', { body: {} });
    setMfaBusy(false);
    if (!res.ok) return setMfaError(authErrorMessage(t, res.data.code));
    setCode('');
    setEnroll(res.data);
  };

  const confirmEnroll = async (value = code) => {
    if (!enroll || value.length !== 6) return;
    setMfaBusy(true);
    setMfaError(null);
    const res = await authRequest('/api/v1/auth/mfa/enroll/verify', { body: { factorId: enroll.factorId, code: value } });
    setMfaBusy(false);
    if (!res.ok) {
      setCode('');
      return setMfaError(authErrorMessage(t, res.data.code));
    }
    setEnroll(null);
    setMfa({ enabled: true, factors: [{ id: enroll.factorId }] });
    router.refresh();
  };

  const disable = async () => {
    const factor = mfa?.factors[0];
    if (!factor) return;
    setMfaBusy(true);
    setMfaError(null);
    const res = await authRequest('/api/v1/auth/mfa', { method: 'DELETE', body: { factorId: factor.id } });
    setMfaBusy(false);
    if (!res.ok) return setMfaError(authErrorMessage(t, res.data.code));
    setMfa({ enabled: false, factors: [] });
  };

  const signOutEverywhere = async () => {
    if (signingOutAll) return;
    setSigningOutAll(true);
    try {
      await authRequest('/api/v1/auth/session', { method: 'DELETE', body: { everywhere: true } }).catch(() => {});
      window.location.assign(`/${locale}/auth/sign-in`);
    } finally {
      setSigningOutAll(false);
    }
  };

  const badge = mfa ? (
    <span
      className={`rounded-full border px-2 py-0.5 text-[10px] font-extrabold ${
        mfa.enabled
          ? 'border-[#064E3B] bg-[#064E3B]/10 text-[#064E3B] dark:text-[#34D399]'
          : 'border-[#E2E7DC] bg-white text-[#5F6E66] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#9EB3A9]'
      }`}
    >
      {mfa.enabled ? t.security.mfaOn : t.security.mfaOff}
    </span>
  ) : (
    <Spinner className="h-3.5 w-3.5 text-[#8E9A93]" />
  );

  return (
    <div id="security" className="scroll-mt-24 space-y-3 text-xs">
      {!hideTitle ? (
        <h2 className="text-sm font-black tracking-tight text-[#0B1F17] dark:text-white">
          {t.security.title}
        </h2>
      ) : null}

      <Section title={t.security.mfaTitle} aside={badge}>
        {enroll ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[150px_minmax(0,1fr)] sm:items-start">
            <div className="afl-keep-light mx-auto flex h-[150px] w-[150px] items-center justify-center rounded-xl border border-[#E2E7DC] bg-white p-2">
              {enroll.qrCode ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={enroll.qrCode} alt="QR code" className="h-full w-full" />
              ) : (
                <ShieldGlyph className="h-8 w-8 text-[#064E3B]" />
              )}
            </div>
            <div className="min-w-0 space-y-2.5">
              <p className="text-xs text-[#4B5B53] dark:text-[#C2D1C9]">{t.security.scan}</p>
              <div className="flex items-center gap-2 rounded-xl border border-[#E2E7DC] bg-white px-3 py-1.5 dark:border-[#223D32] dark:bg-[#0D2119]">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#5F6E66]">{t.security.manual}</span>
                <code className="min-w-0 flex-1 truncate font-mono text-xs text-[#0B1F17] dark:text-white">{enroll.secret}</code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(enroll.secret);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="text-[11px] font-extrabold text-[#064E3B] dark:text-[#34D399]"
                >
                  {copied ? t.security.copied : t.security.copy}
                </button>
              </div>
              {enroll.uri ? (
                <a href={enroll.uri} className="inline-block text-xs font-bold text-[#064E3B] sm:hidden">
                  {t.security.openApp} →
                </a>
              ) : null}
              <CodeInput label={t.field.code} value={code} onChange={setCode} onComplete={(v) => void confirmEnroll(v)} invalid={Boolean(mfaError)} />
              <FormError message={mfaError} />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEnroll(null)}
                  className="rounded-xl border border-[#E2E7DC] bg-white py-2 text-xs font-bold text-[#4B5B53] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                >
                  {t.security.cancel}
                </button>
                <button
                  type="button"
                  disabled={mfaBusy || code.length !== 6}
                  onClick={() => void confirmEnroll()}
                  className="rounded-xl bg-[#064E3B] py-2 text-xs font-extrabold text-white hover:bg-[#053F30] disabled:opacity-50"
                >
                  {mfaBusy ? '…' : t.security.activate}
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-[#064E3B] dark:text-[#34D399]">
              <ShieldGlyph className="h-5 w-5" />
              <span className="text-[11px] font-medium text-[#5F6E66] dark:text-[#9EB3A9]">
                {locale === 'en' ? 'Authenticator app (TOTP)' : 'Application d’authentification (TOTP)'}
              </span>
            </div>
            {mfa?.enabled ? (
              isStaff ? null : (
                <button
                  type="button"
                  disabled={mfaBusy}
                  onClick={() => void disable()}
                  className="rounded-xl border border-[#E2E7DC] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#0B1F17] hover:border-[#B91C1C] hover:text-[#B91C1C] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                >
                  {t.security.disable}
                </button>
              )
            ) : (
              <button
                type="button"
                disabled={mfaBusy || !mfa}
                onClick={() => void startEnroll()}
                className="rounded-xl bg-[#064E3B] px-3.5 py-1.5 text-xs font-extrabold text-white hover:bg-[#053F30] disabled:opacity-60"
              >
                {mfaBusy ? <Spinner className="h-3.5 w-3.5" /> : t.security.enable}
              </button>
            )}
            {mfaError ? (
              <div className="w-full">
                <FormError message={mfaError} />
              </div>
            ) : null}
          </div>
        )}
      </Section>

      <Section title={t.security.phone}>
        <form onSubmit={savePhone} className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex flex-1 overflow-hidden rounded-xl border border-[#E2E7DC] bg-white focus-within:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119]">
            <select
              aria-label="Country code"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="border-r border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-2 text-xs font-bold text-[#0B1F17] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            >
              {PHONE_COUNTRIES.map((c) => (
                <option key={c.iso} value={c.iso}>
                  {c.iso} +{c.dial}
                </option>
              ))}
            </select>
            <input
              id="security-phone"
              type="tel"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="138 1234 5678"
              className="min-w-0 flex-1 bg-transparent px-3 py-2 font-mono text-xs text-[#0B1F17] placeholder:text-[#8E9A93] focus:outline-none dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={phoneBusy || number.replace(/\D/g, '').length < 6}
            className="shrink-0 rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
          >
            {phoneBusy ? '…' : t.security.phoneSave}
          </button>
        </form>
        {phoneMsg ? (
          <div className="mt-2">
            {phoneMsg.ok ? <FormSuccess message={phoneMsg.text} /> : <FormError message={phoneMsg.text} />}
          </div>
        ) : null}
      </Section>

      <Section title={t.security.password}>
        <form onSubmit={savePassword} className="space-y-2.5">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="space-y-1">
              <span className="block text-[11px] font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                {t.field.currentPassword}
              </span>
              <div className="relative">
                <input
                  type={showCurrentPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={current}
                  onChange={(e) => setCurrent(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E7DC] bg-white py-2 pl-3 pr-9 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#5F6E66] hover:text-[#064E3B]"
                  aria-label="Toggle password visibility"
                >
                  {showCurrentPw ? '🙈' : '👁'}
                </button>
              </div>
            </label>

            <label className="space-y-1">
              <span className="block text-[11px] font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                {t.field.newPassword}
              </span>
              <div className="relative">
                <input
                  type={showNextPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={next}
                  onChange={(e) => setNext(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E7DC] bg-white py-2 pl-3 pr-9 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowNextPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#5F6E66] hover:text-[#064E3B]"
                  aria-label="Toggle password visibility"
                >
                  {showNextPw ? '🙈' : '👁'}
                </button>
              </div>
            </label>
          </div>
          {next ? <PasswordRules value={next} dict={t} /> : null}
          {pwMsg ? pwMsg.ok ? <FormSuccess message={pwMsg.text} /> : <FormError message={pwMsg.text} /> : null}
          <div>
            <button
              type="submit"
              disabled={pwBusy || !current || !Object.values(passwordChecks(next)).every(Boolean)}
              className="rounded-xl bg-[#064E3B] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
            >
              {pwBusy ? '…' : t.security.passwordSave}
            </button>
          </div>
        </form>
      </Section>

      <Section
        title={locale === 'en' ? 'Connected devices' : 'Appareils connectés'}
        aside={
          sessions && sessions.length > 0 ? (
            <button
              type="button"
              onClick={() => void signOutEverywhere()}
              className="text-xs font-extrabold text-[#B91C1C] hover:underline"
            >
              {locale === 'en' ? 'Sign out all' : 'Tout déconnecter'}
            </button>
          ) : null
        }
      >
        {sessions === null ? (
          <div className="flex items-center justify-center py-4">
            <Spinner className="h-4 w-4 text-[#064E3B]" />
          </div>
        ) : sessions.length === 0 ? (
          <p className="text-xs font-medium text-[#5F6E66] dark:text-[#9EB3A9]">
            {locale === 'en' ? 'No active sessions.' : 'Aucune session active.'}
          </p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => {
              const isPhone = s.clientType === 'mobile' || s.clientType === 'pwa';
              return (
                <div
                  key={s.sid}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3.5 py-2.5 dark:border-[#223D32] dark:bg-[#091812]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                        s.isCurrent
                          ? 'bg-[#064E3B] text-[#F59E0B]'
                          : 'bg-white text-[#064E3B] border border-[#E2E7DC] dark:bg-[#12271F] dark:border-[#223D32] dark:text-[#34D399]'
                      }`}
                    >
                      {isPhone ? 'APP' : 'WEB'}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-extrabold text-[#0B1F17] dark:text-white">
                          {s.deviceLabel}
                        </p>
                        {s.isCurrent ? (
                          <span className="shrink-0 rounded-full bg-[#064E3B] px-2 py-0.5 text-[10px] font-extrabold text-white">
                            {locale === 'en' ? 'This device' : 'Cet appareil'}
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-[11px] font-semibold text-[#5F6E66] dark:text-[#9EB3A9]">
                        {formatSessionTime(s.lastSeenAt, locale)}
                        {s.ipHint ? ` · ${s.ipHint}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={revokingSid === s.sid}
                    onClick={() => void revokeDevice(s.sid, s.isCurrent)}
                    className="shrink-0 rounded-full border border-[#E2E7DC] bg-white px-3 py-1.5 text-[11px] font-extrabold text-[#0B1F17] hover:border-[#B91C1C] hover:text-[#B91C1C] disabled:opacity-50 dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                  >
                    {revokingSid === s.sid
                      ? '…'
                      : locale === 'en'
                        ? 'Revoke'
                        : 'Déconnecter'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </Section>

      <button
        type="button"
        disabled={signingOutAll}
        onClick={() => void signOutEverywhere()}
        className="text-xs font-extrabold text-[#B91C1C] hover:underline disabled:opacity-50"
      >
        {signingOutAll ? '…' : t.security.signOutAll}
      </button>
    </div>
  );
}
