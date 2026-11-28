'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { authErrorMessage, getAuthDictionary, type PublicLocale } from '@afrolink/i18n';
import { authRequest } from '@/lib/auth-client';
import { AuthHeading, Field, FormError, MailGlyph, SubmitButton, TextInput } from '@/components/auth/auth-ui';

export function ForgotPasswordForm({ locale }: { locale: PublicLocale }) {
  const t = getAuthDictionary(locale);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await authRequest('/api/v1/auth/password/forgot', { body: { email, locale } });
    setBusy(false);
    if (!res.ok) return setError(authErrorMessage(t, res.data.code));
    setSent(true);
  };

  const back = (
    <Link href={`/${locale}/auth/sign-in`} className="mt-6 block text-center text-sm font-bold text-[#064E3B] hover:underline">
      ← {t.forgot.back}
    </Link>
  );

  if (sent) {
    return (
      <div className="text-center motion-safe:animate-[afl-rise_.45s_ease-out]">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#064E3B]/10 text-[#064E3B]">
          <MailGlyph className="h-8 w-8" />
        </div>
        <h1 className="text-[24px] font-extrabold tracking-tight text-[#0B1F17]">{t.forgot.sentTitle}</h1>
        <p className="mt-2 text-[15px] text-[#5F6E66]">{t.forgot.sentBody}</p>
        {back}
      </div>
    );
  }

  return (
    <div>
      <AuthHeading title={t.forgot.title} subtitle={t.forgot.subtitle} />
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label={t.field.email}>
          {(id) => (
            <TextInput
              id={id}
              type="email"
              inputMode="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nom@exemple.com"
            />
          )}
        </Field>
        <FormError message={error} />
        <SubmitButton busy={busy} disabled={!email.includes('@')}>
          {t.forgot.submit}
        </SubmitButton>
      </form>
      {back}
    </div>
  );
}
