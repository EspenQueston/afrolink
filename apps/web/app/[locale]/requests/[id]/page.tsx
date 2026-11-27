import React from 'react';
import { resolvePublicLocale } from '@afrolink/i18n';

export default async function RequestTimelinePage({
  params
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: rawLocale, id } = await params;
  const locale = resolvePublicLocale(rawLocale);

  return (
    <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-extrabold text-slate-900">
        {locale === 'en' ? 'Qualified Request Tracking' : 'Suivi de demande qualifiée'}
      </h1>
      <p className="font-mono text-xs text-slate-500">ID: {id}</p>
      <p className="text-sm text-slate-600">
        Suivi complet sur 10 états : Brouillon → Coordonnées vérifiées → Consentement enregistré →
        Qualifiée → Partenaires sollicités (max 2) → Acceptée → Contact établi → Devis envoyé →
        Gagné/Perdu → Retour d’expérience.
      </p>
    </section>
  );
}
