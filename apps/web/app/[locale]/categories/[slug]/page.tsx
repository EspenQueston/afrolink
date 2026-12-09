import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, PUBLIC_LOCALES, resolvePublicLocale } from '@afrolink/i18n';
import { CategoryExperienceHub } from '@/components/category-experience-hub';
import {
  buildDirectoryJsonLd,
  isSeoCategoryKey,
  SEO_CATEGORY_CONFIGS,
  SEO_CATEGORY_KEYS
} from '@/lib/seo-directory';

export function generateStaticParams() {
  return PUBLIC_LOCALES.flatMap((locale) =>
    SEO_CATEGORY_KEYS.map((slug) => ({ locale, slug }))
  );
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = resolvePublicLocale(rawLocale);
  if (!isSeoCategoryKey(slug)) {
    return { title: 'AfroLink' };
  }
  const config = SEO_CATEGORY_CONFIGS[slug];
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';

  return {
    title: config.metaTitle[locale],
    description: config.description[locale],
    alternates: {
      canonical: `${baseUrl}/${locale}/categories/${slug}`,
      languages: {
        fr: `${baseUrl}/fr/categories/${slug}`,
        en: `${baseUrl}/en/categories/${slug}`
      }
    }
  };
}

export default async function CategoryLandingPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolvePublicLocale(rawLocale);
  if (!isSeoCategoryKey(slug)) {
    notFound();
  }

  const dict = getDictionary(locale);
  const config = SEO_CATEGORY_CONFIGS[slug];
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3100';

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const listingsRes = await repos.catalog.searchListings(
    { category: slug, limit: 50, sortBy: 'recently_checked' },
    locale
  );

  const jsonLd = buildDirectoryJsonLd({
    baseUrl,
    locale,
    pageUrl: `${baseUrl}/${locale}/categories/${slug}`,
    pageName: config.title[locale] ?? config.title.en,
    pageDescription: config.description[locale] ?? config.description.en,
    breadcrumbName: dict.categories[slug],
    listings: listingsRes.items
  });

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CategoryExperienceHub
        locale={locale}
        categoryKey={slug}
        title={config.title[locale] ?? config.title.en}
        initialListings={listingsRes.items}
      />
    </>
  );
}
