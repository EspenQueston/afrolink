'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authErrorMessage, getAuthDictionary, type PublicLocale } from '@afrolink/i18n';
import { authRequest } from '@/lib/auth-client';
import {
  AuthHeading,
  CheckGlyph,
  CodeInput,
  Field,
  FormError,
  passwordChecks,
  PasswordInput,
  PasswordRules,
  Spinner,
  SubmitButton
} from '@/components/auth/auth-ui';

type Phase = 'checking' | 'failed' | 'confirmed' | 'new-password' | 'saved';

/** Landing page of every email link: confirm account, reset password, change email. */
export function ConfirmView({
  locale,
  tokenHash,
  type
}: {
  locale: PublicLocale;
  tokenHash: string | null;
  type: string | null;
}) {
  const t = getAuthDictionary(locale);
  const router = useRouter();
  const started = useRef(false);
  const [phase, setPhase] = useState<Phase>(tokenHash && type ? 'checking' : 'failed');
  const [failure, setFailure] = useState<string | null>(null);
  const [needsCode, setNeedsCode] = useState(false);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current || !tokenHash || !type) return;
    started.current = true;
    void (async () => {
      const res = await authRequest<{ next?: string; mfaRequired?: boolean }>('/api/v1/auth/confirm', {
        body: { tokenHash, type }
      });
      if (!res.ok) {
        setFailure(authErrorMessage(t, res.data.code));
        setPhase('failed');
        return;
      }
      if (res.data.next === 'new-password') {
        setNeedsCode(Boolean(res.data.mfaRequired));
        setPhase('new-password');
        return;
      }
      setPhase('confirmed');
      setTimeout(() => {
        router.replace(`/${locale}/app`);
        router.refresh();
      }, 1400);
    })();
  }, [locale, router, t, tokenHash, type]);

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await authRequest('/api/v1/auth/password', {
      body: needsCode ? { password, code } : { password }
    });
    setBusy(false);
    if (!res.ok) {
      if (res.data.code === 'MFA_REQUIRED') setNeedsCode(true);
      if (res.data.code === 'INVALID_MFA_CODE') setCode('');
      return setError(authErrorMessage(t, res.data.code));
    }
    setPhase('saved');
  };

  if (phase === 'checking') {
    return (
      <div className="flex flex-col items-center py-10 text-[#064E3B]">
        <Spinner className="h-8 w-8" />
        <p className="mt-4 text-[15px] font-semibold text-[#4B5B53]">{t.confirm.checking}</p>
      </div>
    );
  }

  if (phase === 'confirmed' || phase === 'saved') {
    return (
      <div className="py-6 text-center motion-safe:animate-[afl-rise_.45s_ease-out]">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-[#064E3B] text-white">
          <CheckGlyph className="h-8 w-8" />
        </div>
        <h1 className="text-[24px] font-extrabold tracking-tight text-[#0B1F17]">
          {phase === 'saved' ? t.confirm.saved : t.confirm.confirmed}
        </h1>
        {phase === 'saved' ? (
          <div className="mt-6">
            <SubmitButton
              type="button"
              onClick={() => {
                router.replace(`/${locale}/app`);
                router.refresh();
              }}
            >
              {t.confirm.continue}
            </SubmitButton>
          </div>
        ) : null}
      </div>
    );
  }

  if (phase === 'new-password') {
    const strong = Object.values(passwordChecks(password)).every(Boolean);
    return (
      <div>
        <AuthHeading title={t.confirm.newTitle} />
        <form onSubmit={savePassword} className="space-y-4" noValidate>
          <Field label={t.field.newPassword}>
            {(id) => (
              <>
                <PasswordInput id={id} dict={t} autoComplete="new-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
                <PasswordRules value={password} dict={t} />
              </>
            )}
          </Field>
          {needsCode ? (
            <div>
              <p className="mb-1.5 text-[13px] font-semibold text-[#34443C]">{t.field.code}</p>
              <CodeInput label={t.field.code} value={code} onChange={setCode} autoFocus={false} invalid={Boolean(error) && code.length < 6} />
            </div>
          ) : null}
          <FormError message={error} />
          <SubmitButton busy={busy} disabled={!strong || (needsCode && code.length !== 6)}>
            {t.confirm.save}
          </SubmitButton>
        </form>
      </div>
    );
  }

  return (
    <div className="text-center">
      <h1 className="text-[24px] font-extrabold tracking-tight text-[#0B1F17]">{t.confirm.failed}</h1>
      {failure && failure !== t.errors.LINK_EXPIRED ? <p className="mt-2 text-[15px] text-[#5F6E66]">{failure}</p> : null}
      <Link
        href={`/${locale}/auth/forgot`}
        className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-xl bg-[#064E3B] text-[15px] font-bold text-white hover:bg-[#053F30]"
      >
        {t.confirm.retry}
      </Link>
    </div>
  );
}
