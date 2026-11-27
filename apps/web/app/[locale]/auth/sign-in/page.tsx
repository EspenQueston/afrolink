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
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{dict.nav.signIn}</h1>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">
          Connectez-vous pour enregistrer vos favoris, vos parcours Sourcing Trip et suivre vos
          demandes qualifiées. Aucune pièce d’identité n’est demandée.
        </p>
      </div>
      <AuthSignInForm locale={locale} />
    </section>
  );
}
