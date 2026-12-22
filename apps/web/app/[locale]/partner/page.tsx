import React from 'react';
import Link from 'next/link';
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
    <section className="space-y-5 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-4 shadow-sm dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#0D2119] sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-black text-[#0B1F17] dark:text-white sm:text-xl">
          {dict.nav.partnerPortal}
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/${locale}/messages`}
            className="rounded-xl bg-[#064E3B] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
          >
            🔒 {locale === 'en' ? 'Messages' : 'Messagerie'}
          </Link>
          <Link
            href={`/${locale}/partner/join`}
            className="rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-extrabold text-[#0B1F17] transition hover:bg-[#FBBF24]"
          >
            {locale === 'en' ? 'Join as Partner / Claim →' : 'Devenir Partenaire / Revendiquer →'}
          </Link>
        </div>
      </div>
      <PartnerHubInteractive locale={locale} />
    </section>
  );
}
