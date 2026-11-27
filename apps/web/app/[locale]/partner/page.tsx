import React from 'react';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { PartnerHubInteractive } from '@/components/partner-hub-interactive';

export default async function PartnerHubPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-7">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          {dict.nav.partnerPortal}
        </h1>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">
          Gérez vos demandes qualifiées reçues (acceptation avec débit atomique et idempotent, refus
          sans débit), votre portefeuille de crédits et vos indicateurs commerciaux.
        </p>
      </div>
      <PartnerHubInteractive locale={locale} />
    </section>
  );
}
