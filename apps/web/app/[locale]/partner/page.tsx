import React from 'react';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';

export default async function PartnerHubPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);

  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">{dict.nav.partnerPortal}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Gérez vos demandes qualifiées reçues (acceptation avec débit atomique et idempotent, refus
          sans débit), suivez votre solde de crédits et vos indicateurs commerciaux.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Leads qualifiés</p>
          <p className="mt-1 text-sm text-slate-700">Coordonnées masquées avant acceptation</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Portefeuille crédits</p>
          <p className="mt-1 text-sm text-slate-700">Registre immuable audité</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Statut de confiance</p>
          <p className="mt-1 text-sm text-slate-700">Indépendant du sponsoring</p>
        </div>
      </div>
    </section>
  );
}
