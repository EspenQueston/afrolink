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
    title: `${dict.legal.termsTitle} | AfroLink`,
    description: dict.legal.termsTitle,
    alternates: {
      canonical: `${baseUrl}/${locale}/legal/terms`,
      languages: { fr: `${baseUrl}/fr/legal/terms`, en: `${baseUrl}/en/legal/terms` }
    }
  };
}

export default async function LegalTermsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);

  return (
    <article className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-extrabold text-slate-900">{dict.legal.termsTitle}</h1>
      <p className="text-sm text-slate-700">
        L’utilisation d’AfroLink implique le respect des règles de transparence commerciale,
        l’interdiction de transmission massive de prospects et la soumission d’avis exclusivement
        adossés à une interaction traçable.
      </p>
    </article>
  );
}
