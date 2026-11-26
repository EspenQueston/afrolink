import React from 'react';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { MAX_ALLOWED_RECIPIENTS } from '@afrolink/schemas';

export default async function QualifiedRequestPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);

  return (
    <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-extrabold text-slate-900">{dict.requests.ctaTitle}</h1>
      <p className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
        {dict.requests.maxRecipientsNotice} (Plafond technique : {MAX_ALLOWED_RECIPIENTS} partenaires)
      </p>

      <div className="mt-6 space-y-4 text-sm text-slate-700">
        <div>
          <h2 className="font-bold text-slate-900">1. Qualification métier structurée</h2>
          <p className="mt-1 text-slate-600">
            Fret (poids/CBM/destination), Sourcing (secteur/inspection), Interprétation (langues/durée),
            Bureau, Hébergement pro ou Accompagnement d’entreprise.
          </p>
        </div>
        <div>
          <h2 className="font-bold text-slate-900">2. Vérification du contact & Consentement versionné</h2>
          <p className="mt-1 text-slate-600">{dict.requests.consentCheckbox}</p>
        </div>
        <div>
          <h2 className="font-bold text-slate-900">3. Masquage avant acceptation</h2>
          <p className="mt-1 text-slate-600">
            Vos coordonnées restent masquées tant qu’un partenaire vérifié n’a pas formellement accepté la demande.
          </p>
        </div>
      </div>
    </div>
  );
}
