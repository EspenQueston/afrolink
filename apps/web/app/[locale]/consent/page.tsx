import React from 'react';
import type { Metadata } from 'next';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';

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
    <section className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-extrabold text-slate-900">{dict.legal.consentTitle}</h1>
      <p className="text-sm text-slate-700">
        Gérez vos consentements versionnés (conditions d’utilisation, confidentialité PIPL,
        transferts transfrontaliers éventuels et préférences de notifications) via{' '}
        <code>/api/v1/consents</code>.
      </p>
    </section>
  );
}
