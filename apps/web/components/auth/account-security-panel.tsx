'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authErrorMessage, getAuthDictionary, type PublicLocale } from '@afrolink/i18n';
import { PHONE_COUNTRIES } from '@afrolink/schemas';
import { authRequest } from '@/lib/auth-client';
import {
  CodeInput,
  Field,
  FormError,
  FormSuccess,
  passwordChecks,
  PasswordInput,
  PasswordRules,
  PhoneInput,
  ShieldGlyph,
  Spinner,
  SubmitButton
} from '@/components/auth/auth-ui';

function splitPhone(e164: string | null): { country: string; number: string } {
  if (!e164) return { country: 'CN', number: '' };
  const match = [...PHONE_COUNTRIES].sort((a, b) => b.dial.length - a.dial.length).find((c) => e164.startsWith(`+${c.dial}`));
  return match ? { country: match.iso, number: e164.slice(match.dial.length + 1) } : { country: 'CN', number: '' };
}

function Section({ title, aside, children }: { title: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#E2E7DC] bg-white p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="text-[15px] font-bold text-[#0B1F17]">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function AccountSecurityPanel({
  locale,
  phoneE164,
  isStaff
}: {
  locale: PublicLocale;
  phoneE164: string | null;
  isStaff: boolean;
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
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // MFA
  const [mfa, setMfa] = useState<{ enabled: boolean; factors: Array<{ id: string }> } | null>(null);
  const [enroll, setEnroll] = useState<{ factorId: string; qrCode: string | null; secret: string; uri: string } | null>(null);
  const [code, setCode] = useState('');
  const [mfaBusy, setMfaBusy] = useState(false);
  const [mfaError, setMfaError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void (async () => {
      const res = await authRequest<{ enabled: boolean; factors: Array<{ id: string }> }>('/api/v1/auth/mfa', { method: 'GET' });
      setMfa(res.ok ? { enabled: res.data.enabled, factors: res.data.factors ?? [] } : { enabled: false, factors: [] });
    })();
  }, []);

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
    await authRequest('/api/v1/auth/session', { method: 'DELETE', body: { everywhere: true } });
    router.replace(`/${locale}/auth/sign-in`);
    router.refresh();
  };

  const badge = mfa ? (
    <span
      className={`rounded-md border-2 px-2 py-0.5 text-[11px] font-bold ${
        mfa.enabled ? 'border-[#064E3B] text-[#064E3B]' : 'border-[#D3CDB8] text-[#5F6E66]'
      }`}
    >
      {mfa.enabled ? t.security.mfaOn : t.security.mfaOff}
    </span>
  ) : (
    <Spinner className="h-4 w-4 text-[#8E9A93]" />
  );

  return (
    <div id="security" className="scroll-mt-24 space-y-4">
      <h2 className="text-lg font-extrabold tracking-tight text-[#0B1F17]">{t.security.title}</h2>

      <Section title={t.security.mfaTitle} aside={badge}>
        {enroll ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:items-start">
            <div className="afl-keep-light mx-auto flex h-[180px] w-[180px] items-center justify-center rounded-2xl border border-[#E2E7DC] bg-white p-2">
              {enroll.qrCode ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={enroll.qrCode} alt="QR code" className="h-full w-full" />
              ) : (
                <ShieldGlyph className="h-12 w-12 text-[#064E3B]" />
              )}
            </div>
            <div className="min-w-0 space-y-3">
              <p className="text-sm text-[#4B5B53]">{t.security.scan}</p>
              <div className="flex items-center gap-2 rounded-xl bg-[#F3F5EE] px-3 py-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#5F6E66]">{t.security.manual}</span>
                <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-[#0B1F17]">{enroll.secret}</code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(enroll.secret);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="text-[12px] font-bold text-[#064E3B]"
                >
                  {copied ? t.security.copied : t.security.copy}
                </button>
              </div>
              {enroll.uri ? (
                <a href={enroll.uri} className="inline-block text-[13px] font-bold text-[#064E3B] sm:hidden">
                  {t.security.openApp} →
                </a>
              ) : null}
              <CodeInput label={t.field.code} value={code} onChange={setCode} onComplete={(v) => void confirmEnroll(v)} invalid={Boolean(mfaError)} />
              <FormError message={mfaError} />
              <div className="grid grid-cols-2 gap-2">
                <SubmitButton type="button" variant="ghost" onClick={() => setEnroll(null)}>
                  {t.security.cancel}
                </SubmitButton>
                <SubmitButton type="button" busy={mfaBusy} disabled={code.length !== 6} onClick={() => void confirmEnroll()}>
                  {t.security.activate}
                </SubmitButton>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[#064E3B]">
              <ShieldGlyph className="h-8 w-8" />
            </div>
            {mfa?.enabled ? (
              isStaff ? null : (
                <button
                  type="button"
                  disabled={mfaBusy}
                  onClick={() => void disable()}
                  className="h-10 rounded-xl border border-[#E2E7DC] px-4 text-sm font-bold text-[#0B1F17] hover:border-[#B91C1C] hover:text-[#B91C1C]"
                >
                  {t.security.disable}
                </button>
              )
            ) : (
              <button
                type="button"
                disabled={mfaBusy || !mfa}
                onClick={() => void startEnroll()}
                className="h-10 rounded-xl bg-[#064E3B] px-5 text-sm font-bold text-white hover:bg-[#053F30] disabled:opacity-60"
              >
                {mfaBusy ? <Spinner className="h-4 w-4" /> : t.security.enable}
              </button>
            )}
            <div className="w-full">
              <FormError message={mfaError} />
            </div>
          </div>
        )}
      </Section>

      <Section title={t.security.phone}>
        <form onSubmit={savePhone} className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <div className="flex-1">
            <PhoneInput id="security-phone" locale={locale} country={country} number={number} onCountry={setCountry} onNumber={setNumber} invalid={phoneMsg?.ok === false} />
            <div className="mt-2">{phoneMsg ? phoneMsg.ok ? <FormSuccess message={phoneMsg.text} /> : <FormError message={phoneMsg.text} /> : null}</div>
          </div>
          <div className="sm:w-40">
            <SubmitButton busy={phoneBusy} disabled={number.replace(/\D/g, '').length < 6}>
              {t.security.phoneSave}
            </SubmitButton>
          </div>
        </form>
      </Section>

      <Section title={t.security.password}>
        <form onSubmit={savePassword} className="space-y-4">
          <Field label={t.field.currentPassword}>
            {(id) => <PasswordInput id={id} dict={t} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />}
          </Field>
          <Field label={t.field.newPassword}>
            {(id) => (
              <>
                <PasswordInput id={id} dict={t} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
                {next ? <PasswordRules value={next} dict={t} /> : null}
              </>
            )}
          </Field>
          {pwMsg ? pwMsg.ok ? <FormSuccess message={pwMsg.text} /> : <FormError message={pwMsg.text} /> : null}
          <div className="sm:w-64">
            <SubmitButton busy={pwBusy} disabled={!current || !Object.values(passwordChecks(next)).every(Boolean)}>
              {t.security.passwordSave}
            </SubmitButton>
          </div>
        </form>
      </Section>

      <button
        type="button"
        onClick={() => void signOutEverywhere()}
        className="text-sm font-bold text-[#B91C1C] hover:underline"
      >
        {t.security.signOutAll}
      </button>
    </div>
  );
}
