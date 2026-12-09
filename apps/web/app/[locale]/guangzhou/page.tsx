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
  const config = SEO_CITY_CONFIGS.guangzhou;
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';

  return {
    title: config.metaTitle[locale],
    description: config.description[locale],
    alternates: {
      canonical: `${baseUrl}/${locale}/guangzhou`,
      languages: {
        fr: `${baseUrl}/fr/guangzhou`,
        en: `${baseUrl}/en/guangzhou`
      }
    }
  };
}

export default async function GuangzhouLandingPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const config = SEO_CITY_CONFIGS.guangzhou;
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const [listingsRes, guidesRes] = await Promise.all([
    repos.catalog.searchListings({ city: 'guangzhou', limit: 30, sortBy: 'recently_checked' }, locale),
    repos.content.listPublishedGuides(locale)
  ]);

  const relevantGuides = guidesRes.items.filter((g) => !g.cityCode || g.cityCode === 'guangzhou');

  return (
    <SeoDirectoryHub
      locale={locale}
      baseUrl={baseUrl}
      canonicalPath={`/${locale}/guangzhou`}
      eyebrow={config.eyebrow[locale] ?? config.eyebrow.en}
      title={config.title[locale] ?? config.title.en}
      description={config.description[locale] ?? config.description.en}
      breadcrumbName="Guangzhou"
      listings={listingsRes.items}
      guides={relevantGuides}
      activeCity="guangzhou"
      highlights={config.highlights[locale] ?? config.highlights.en}
      appFilterQuery="?city=guangzhou"
    />
  );
}
