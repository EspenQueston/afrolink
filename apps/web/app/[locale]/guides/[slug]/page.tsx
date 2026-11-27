import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createRepositories, resolveExecutionMode } from '@afrolink/database';
import { buildGuideArticleJsonLd } from '@afrolink/domain';
import { formatLocalizedDate, getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { SponsoredBadge } from '@afrolink/ui-web';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const repos = createRepositories({ mode: resolveExecutionMode(), actor: null });
  const guide = repos.content.getPublishedGuideBySlug(slug, locale);
  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';
  if (!guide) return { title: 'AfroLink' };

  return {
    title: guide.seoTitle,
    description: guide.seoDescription,
    alternates: {
      canonical: `${baseUrl}/${locale}/guides/${guide.slug}`,
      languages: {
        fr: `${baseUrl}/fr/guides/${guide.slug}`,
        en: `${baseUrl}/en/guides/${guide.slug}`
      }
    }
  };
}

export default async function GuideDetailPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);
  const repos = createRepositories({ mode: resolveExecutionMode(), actor: null });
  const guide = repos.content.getPublishedGuideBySlug(slug, locale);
  if (!guide) notFound();

  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';
  const canonicalUrl = `${baseUrl}/${locale}/guides/${guide.slug}`;
  const jsonLd = buildGuideArticleJsonLd(guide, canonicalUrl);

  return (
    <article className="mx-auto max-w-3xl space-y-6 rounded-2xl border border-slate-200 bg-white p-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <span className="font-semibold uppercase text-emerald-800">
          {guide.cityCode ?? 'Guangzhou · Foshan'}
        </span>
        {guide.isSponsored ? <SponsoredBadge locale={locale} /> : null}
        {guide.lastCheckedAt ? (
          <span>
            {dict.common.lastCheckedPrefix} {formatLocalizedDate(guide.lastCheckedAt, locale)}
          </span>
        ) : null}
      </div>
      <h1 className="text-3xl font-extrabold text-slate-900">{guide.title}</h1>
      <p className="text-base font-medium text-slate-700">{guide.excerpt}</p>
      <div className="whitespace-pre-line border-t border-slate-100 pt-6 text-sm leading-relaxed text-slate-700">
        {guide.bodyMdx}
      </div>
    </article>
  );
}
