import React from 'react';
import type { Metadata } from 'next';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { PUBLIC_LOCALES, resolvePublicLocale } from '@afrolink/i18n';
import { SeoDirectoryHub } from '@/components/seo-directory-hub';
import { SEO_CITY_CONFIGS } from '@/lib/seo-directory';

export function generateStaticParams() {
  return PUBLIC_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const config = SEO_CITY_CONFIGS.foshan;
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';

  return {
    title: config.metaTitle[locale],
    description: config.description[locale],
    alternates: {
      canonical: `${baseUrl}/${locale}/foshan`,
      languages: {
        fr: `${baseUrl}/fr/foshan`,
        en: `${baseUrl}/en/foshan`
      }
    }
  };
}

export default async function FoshanLandingPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const config = SEO_CITY_CONFIGS.foshan;
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const [listingsRes, guidesRes] = await Promise.all([
    repos.catalog.searchListings({ city: 'foshan', limit: 30, sortBy: 'recently_checked' }, locale),
    repos.content.listPublishedGuides(locale)
  ]);

  const relevantGuides = guidesRes.items.filter((g) => !g.cityCode || g.cityCode === 'foshan');

  return (
    <SeoDirectoryHub
      locale={locale}
      baseUrl={baseUrl}
      canonicalPath={`/${locale}/foshan`}
      eyebrow={config.eyebrow[locale] ?? config.eyebrow.en}
      title={config.title[locale] ?? config.title.en}
      description={config.description[locale] ?? config.description.en}
      breadcrumbName="Foshan"
      listings={listingsRes.items}
      guides={relevantGuides}
      activeCity="foshan"
      highlights={config.highlights[locale] ?? config.highlights.en}
      appFilterQuery="?city=foshan"
    />
  );
}
