import React from 'react';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';

export default async function SignInPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);

  return (
    <section className="mx-auto max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-extrabold text-slate-900">{dict.nav.signIn}</h1>
      <p className="text-sm text-slate-600">
        Connectez-vous par e-mail (lien magique / code à usage unique) pour enregistrer vos favoris,
        parcours Sourcing Trip et demandes qualifiées. Aucune pièce d’identité n’est demandée.
      </p>
    </section>
  );
}
