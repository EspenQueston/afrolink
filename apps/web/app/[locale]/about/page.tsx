import React from 'react';
import type { Metadata } from 'next';
import { resolvePublicLocale } from '@afrolink/i18n';
import { AboutPageInteractive } from '@/components/about-page-interactive';
import { webBaseUrl } from '@/lib/app-links';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const baseUrl = webBaseUrl();
  const isEn = locale === 'en';

  return {
    title: isEn ? 'About AfroLink — Guangdong B2B Directory' : 'À propos d’AfroLink — Annuaire B2B Guangdong',
    description: isEn
      ? 'Discover how AfroLink helps African entrepreneurs, travelers, residents, and verified providers connect across Guangdong Province, China.'
      : 'Découvrez comment AfroLink relie entrepreneurs africains, voyageurs d’affaires, résidents et prestataires vérifiés dans la province du Guangdong.',
    alternates: {
      canonical: `${baseUrl}/${locale}/about`,
      languages: {
        fr: `${baseUrl}/fr/about`,
        en: `${baseUrl}/en/about`
      }
    }
  };
}

export default async function AboutPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);

  return <AboutPageInteractive locale={locale} />;
}
