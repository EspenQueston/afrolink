import React from 'react';
import { resolvePublicLocale } from '@afrolink/i18n';

export default async function TripOwnerDetailPage({
  params
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: rawLocale, id } = await params;
  const locale = resolvePublicLocale(rawLocale);

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-extrabold text-slate-900">
        {locale === 'en' ? 'Sourcing Trip Planner' : 'Parcours Sourcing Trip'}
      </h1>
      <p className="font-mono text-xs text-slate-500">Trip ID: {id}</p>
      <p className="text-sm text-slate-600">
        Réordonnez vos étapes, ajoutez vos notes privées (jamais exposées dans le lien partagé) et
        téléchargez votre paquet hors connexion.
      </p>
    </section>
  );
}
