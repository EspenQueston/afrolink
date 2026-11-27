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
    title: `${dict.legal.mentionsTitle} | AfroLink`,
    description: dict.legal.mentionsTitle,
    alternates: {
      canonical: `${baseUrl}/${locale}/legal/mentions`,
      languages: { fr: `${baseUrl}/fr/legal/mentions`, en: `${baseUrl}/en/legal/mentions` }
    }
  };
}

export default async function LegalMentionsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);

  return (
    <article className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-extrabold text-slate-900">{dict.legal.mentionsTitle}</h1>
      <p className="text-sm text-slate-700">
        AfroLink opère comme annuaire éditorial spécialisé et plateforme de mise en relation B2B
        qualifiée pour le corridor Guangzhou–Foshan. AfroLink n’est ni établissement de paiement, ni
        banque, ni cabinet juridique, ni agence d’immigration.
      </p>
      <p className="text-sm text-slate-700">
        Les badges de vérification indiquent des contrôles documentaires ou terrain horodatés et
        demeurent strictement indépendants de toute offre commerciale ou campagne sponsorisée.
      </p>
    </article>
  );
}
