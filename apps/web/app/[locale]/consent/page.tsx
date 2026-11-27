import React from 'react';
import type { Metadata } from 'next';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { ConsentManagerInteractive } from '@/components/consent-manager-interactive';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';
  return {
    title: `${dict.legal.consentTitle} | AfroLink`,
    description: dict.legal.consentTitle,
    alternates: {
      canonical: `${baseUrl}/${locale}/consent`,
      languages: { fr: `${baseUrl}/fr/consent`, en: `${baseUrl}/en/consent` }
    }
  };
}

export default async function ConsentManagementPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);

  return (
    <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          {dict.legal.consentTitle}
        </h1>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">
          Gérez vos consentements versionnés (conditions, PIPL, transferts transfrontaliers et
          notifications) enregistrés en direct sur <code>/api/v1/consents</code>.
        </p>
      </div>
      <ConsentManagerInteractive locale={locale} />
    </section>
  );
}
