'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authErrorMessage, getAuthDictionary, type PublicLocale } from '@afrolink/i18n';
import { authRequest, safeNext } from '@/lib/auth-client';
import {
  AuthHeading,
  CodeInput,
  Field,
  FormError,
  PasswordInput,
  ShieldGlyph,
  SubmitButton,
  TextInput
} from '@/components/auth/auth-ui';

const DEMO_PARTNER_ORG = '44444444-4444-4444-8444-444444444401';

export function AuthSignInForm({
  locale,
  next,
  demo = false
}: {
  locale: PublicLocale;
  next?: string | null;
  demo?: boolean;
}) {
  const t = getAuthDictionary(locale);
  const router = useRouter();
  const destination = safeNext(next, `/${locale}/app`);
  const [step, setStep] = useState<'credentials' | 'mfa'>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(0);

  const fail = (codeName: string | undefined) => {
    setError(authErrorMessage(t, codeName));
    setShake((n) => n + 1);
  };

  const finish = (to = destination) => {
    router.replace(to);
    router.refresh();
  };

  const submitCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await authRequest<{ mfaRequired?: boolean; phoneMissing?: boolean }>('/api/v1/auth/session', { body: { email, password } });
    setBusy(false);
    if (!res.ok) return fail(res.data.code);
    if (res.data.mfaRequired) {
      setStep('mfa');
      return;
    }
    finish(res.data.phoneMissing ? `/${locale}/account#security` : destination);
  };

  const submitCode = async (value = code) => {
    if (value.length !== 6) return;
    setBusy(true);
    setError(null);
    const res = await authRequest<{ phoneMissing?: boolean }>('/api/v1/auth/mfa/verify', { body: { code: value } });
    setBusy(false);
    if (!res.ok) {
      setCode('');
      return fail(res.data.code);
    }
    finish(res.data.phoneMissing ? `/${locale}/account#security` : destination);
  };

  const demoSignIn = async (asPartner: boolean) => {
    setBusy(true);
    setError(null);
    const res = await authRequest('/api/v1/auth/session', {
      body: {
        email: asPartner ? 'partenaire@afrolink.example' : 'acheteur@afrolink.example',
        displayName: asPartner ? 'Sahel Pearl Cargo' : 'Moussa Diallo',
        orgMemberships: asPartner ? [{ organizationId: DEMO_PARTNER_ORG, role: 'owner' }] : []
      }
    });
    setBusy(false);
    if (!res.ok) return fail(res.data.code);
    finish(asPartner ? `/${locale}/partner` : destination);
  };

  if (step === 'mfa') {
    return (
      <div key={`mfa-${shake}`} className={shake ? 'motion-safe:animate-[afl-shake_.4s]' : undefined}>
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#064E3B]/10 text-[#064E3B]">
          <ShieldGlyph />
        </div>
        <AuthHeading title={t.mfa.title} subtitle={t.mfa.subtitle} />
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submitCode();
          }}
        >
          <CodeInput label={t.field.code} value={code} onChange={setCode} onComplete={(v) => void submitCode(v)} invalid={Boolean(error)} />
          <FormError message={error} />
          <SubmitButton busy={busy} disabled={code.length !== 6}>
            {t.mfa.submit}
          </SubmitButton>
          <button
            type="button"
            onClick={() => {
              setStep('credentials');
              setCode('');
              setError(null);
            }}
            className="w-full text-center text-sm font-semibold text-[#5F6E66] hover:text-[#064E3B]"
          >
            {t.mfa.back}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div key={`cred-${shake}`} className={shake ? 'motion-safe:animate-[afl-shake_.4s]' : undefined}>
      <AuthHeading title={t.signIn.title} subtitle={t.signIn.subtitle} />
      <form onSubmit={submitCredentials} className="space-y-4" noValidate>
        <Field label={t.field.email}>
          {(id) => (
            <TextInput
              id={id}
              type="email"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nom@exemple.com"
            />
          )}
        </Field>
        <Field
          label={t.field.password}
          aside={
            <Link href={`/${locale}/auth/forgot`} className="text-[13px] font-semibold text-[#064E3B] hover:underline">
              {t.signIn.forgot}
            </Link>
          }
        >
          {(id) => (
            <PasswordInput
              id={id}
              dict={t}
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
        <FormError message={error} />
        <SubmitButton busy={busy} disabled={!email || !password}>
          {t.signIn.submit}
        </SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm text-[#5F6E66]">
        {t.signIn.noAccount}{' '}
        <Link
          href={`/${locale}/auth/sign-up${next ? `?next=${encodeURIComponent(next)}` : ''}`}
          className="font-bold text-[#064E3B] hover:underline"
        >
          {t.signIn.create}
        </Link>
      </p>

      {demo ? (
        <div className="mt-6 border-t border-dashed border-[#E2E7DC] pt-4">
          <p className="mb-2 text-center text-[11px] font-bold uppercase tracking-[0.14em] text-[#B45309]">{t.signIn.demo}</p>
          <div className="grid grid-cols-2 gap-2">
            <SubmitButton type="button" variant="ghost" busy={false} disabled={busy} onClick={() => void demoSignIn(false)}>
              {locale === 'en' ? 'Buyer' : 'Acheteur'}
            </SubmitButton>
            <SubmitButton type="button" variant="ghost" busy={false} disabled={busy} onClick={() => void demoSignIn(true)}>
              {locale === 'en' ? 'Partner' : 'Partenaire'}
            </SubmitButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
