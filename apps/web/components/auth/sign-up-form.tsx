'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authErrorMessage, getAuthDictionary, type PublicLocale } from '@afrolink/i18n';
import { authRequest, fieldErrors, safeNext } from '@/lib/auth-client';
import {
  AuthHeading,
  Field,
  FormError,
  FormSuccess,
  MailGlyph,
  passwordChecks,
  PasswordInput,
  PasswordRules,
  PhoneInput,
  SubmitButton,
  TextInput
} from '@/components/auth/auth-ui';

const RESEND_COOLDOWN = 60;

export function SignUpForm({ locale, next }: { locale: PublicLocale; next?: string | null }) {
  const t = getAuthDictionary(locale);
  const router = useRouter();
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

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setErrors({});
    const res = await authRequest<{ needsConfirmation?: boolean }>('/api/v1/auth/sign-up', {
      body: { displayName, email, password, phone: { country, number: phone }, acceptTerms: accept, locale }
    });
    setBusy(false);
    if (!res.ok) {
      const fe = fieldErrors(res);
      const mapped: Record<string, string> = {};
      for (const [k, v] of Object.entries(fe)) mapped[k] = authErrorMessage(t, v);
      setErrors(mapped);
      setError(Object.keys(mapped).length ? null : authErrorMessage(t, res.data.code));
      return;
    }
    if (res.data.needsConfirmation) {
      setSentTo(email);
      return;
    }
    router.replace(safeNext(next, `/${locale}/app`));
    router.refresh();
  };

  if (sentTo) return <CheckEmail locale={locale} email={sentTo} />;

  return (
    <div>
      <AuthHeading title={t.signUp.title} subtitle={t.signUp.subtitle} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label={t.field.name} error={errors.displayName}>
          {(id, invalid) => (
            <TextInput id={id} invalid={invalid} autoComplete="name" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          )}
        </Field>
        <Field label={t.field.email} error={errors.email}>
          {(id, invalid) => (
            <TextInput
              id={id}
              invalid={invalid}
              type="email"
              inputMode="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nom@exemple.com"
            />
          )}
        </Field>
        <Field
          label={t.field.phone}
          error={errors.phone}
          aside={<span className="text-[12px] text-[#8E9A93]">{t.signUp.phoneHint}</span>}
        >
          {(id, invalid) => (
            <PhoneInput
              id={id}
              invalid={invalid}
              locale={locale}
              country={country}
              number={phone}
              onCountry={setCountry}
              onNumber={setPhone}
            />
          )}
        </Field>
        <Field label={t.field.password} error={errors.password}>
          {(id, invalid) => (
            <>
              <PasswordInput
                id={id}
                invalid={invalid}
                dict={t}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <PasswordRules value={password} dict={t} />
            </>
          )}
        </Field>

        <label className="flex cursor-pointer items-start gap-3 pt-1 text-[13px] leading-snug text-[#4B5B53]">
          <input
            type="checkbox"
            checked={accept}
            onChange={(e) => setAccept(e.target.checked)}
            className="mt-0.5 h-[18px] w-[18px] shrink-0 cursor-pointer rounded accent-[#064E3B]"
          />
          <span>
            {t.signUp.acceptPrefix}{' '}
            <Link href={`/${locale}/legal/terms`} target="_blank" className="font-semibold text-[#064E3B] underline-offset-2 hover:underline">
              {t.signUp.terms}
            </Link>{' '}
            {t.signUp.and}{' '}
            <Link href={`/${locale}/legal/privacy`} target="_blank" className="font-semibold text-[#064E3B] underline-offset-2 hover:underline">
              {t.signUp.privacy}
            </Link>
            .
          </span>
        </label>

        <FormError message={error} />
        <SubmitButton busy={busy} disabled={!ready}>
          {t.signUp.submit}
        </SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-[#5F6E66]">
        {t.signUp.have}{' '}
        <Link
          href={`/${locale}/auth/sign-in${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          className="font-bold text-[#064E3B] hover:underline"
        >
          {t.signUp.signIn}
        </Link>
      </p>
    </div>
  );
}

export function CheckEmail({ locale, email }: { locale: PublicLocale; email: string }) {
  const t = getAuthDictionary(locale);
  const [left, setLeft] = useState(RESEND_COOLDOWN);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (left <= 0) return;
    const timer = setTimeout(() => setLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  const resend = async () => {
    setBusy(true);
    setStatus(null);
    const res = await authRequest('/api/v1/auth/confirm/resend', { body: { email, locale } });
    setBusy(false);
    setStatus(res.ok ? { ok: true, msg: t.checkEmail.sent } : { ok: false, msg: authErrorMessage(t, res.data.code) });
    setLeft(RESEND_COOLDOWN);
  };

  return (
    <div className="text-center motion-safe:animate-[afl-rise_.45s_ease-out]">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#064E3B]/10 text-[#064E3B]">
        <MailGlyph className="h-8 w-8" />
      </div>
      <h1 className="text-[24px] font-extrabold tracking-tight text-[#0B1F17]">{t.checkEmail.title}</h1>
      <p className="mt-2 text-[15px] text-[#5F6E66]">
        {t.checkEmail.body}
        <br />
        <span className="font-semibold text-[#0B1F17]">{email}</span>
      </p>
      <div className="mt-6">
        <SubmitButton type="button" variant="ghost" busy={busy} disabled={left > 0} onClick={() => void resend()}>
          {left > 0 ? `${t.checkEmail.resendIn} ${left} s` : t.checkEmail.resend}
        </SubmitButton>
      </div>
      <div className="mt-3 flex justify-center">
        {status ? status.ok ? <FormSuccess message={status.msg} /> : <FormError message={status.msg} /> : null}
      </div>
    </div>
  );
}
