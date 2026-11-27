import React from 'react';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { AuthSignInForm } from '@/components/auth-sign-in-form';

export default async function SignInPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);

  return (
    <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <h1 className="text-lg font-extrabold text-[#0F172A] sm:text-xl">{dict.nav.signIn}</h1>
      <AuthSignInForm locale={locale} />
    </section>
  );
}
