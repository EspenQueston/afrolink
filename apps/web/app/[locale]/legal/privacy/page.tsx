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
    title: `${dict.legal.privacyTitle} | AfroLink`,
    description: dict.legal.privacyTitle,
    alternates: {
      canonical: `${baseUrl}/${locale}/legal/privacy`,
      languages: { fr: `${baseUrl}/fr/legal/privacy`, en: `${baseUrl}/en/legal/privacy` }
    }
  };
}

export default async function LegalPrivacyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);

  return (
    <article className="mx-auto max-w-3xl space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-extrabold text-slate-900">{dict.legal.privacyTitle}</h1>
      <p className="text-sm text-slate-700">
        Minimisation des données personnelles (PIPL / RGPD) : AfroLink ne collecte jamais de
        passeport ni de pièce d’identité sur les profils utilisateurs. Les coordonnées vérifiées
        d’une demande sont chiffrées en AES-256-GCM et ne sont révélées qu’après consentement
        explicite versionné et acceptation d’au plus 2 partenaires qualifiés.
      </p>
      <p className="text-sm text-slate-700">
        Vous disposez à tout moment d’un droit d’export, de retrait de consentement et de
        suppression/anonymisation complète de votre compte depuis votre espace personnel.
      </p>
    </article>
  );
}
