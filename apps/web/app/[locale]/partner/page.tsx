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
      <h1 className="text-lg font-extrabold text-[#0F172A] sm:text-xl">
        {dict.nav.partnerPortal}
      </h1>
      <PartnerHubInteractive locale={locale} />
    </section>
  );
}
