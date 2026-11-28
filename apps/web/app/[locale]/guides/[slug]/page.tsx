import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { buildGuideArticleJsonLd } from '@afrolink/domain';
import { formatLocalizedDate, getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { getGuideMedia, MediaPreviewBanner, SponsoredBadge } from '@afrolink/ui-web';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const guide = await repos.content.getPublishedGuideBySlug(slug, locale);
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
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const guide = await repos.content.getPublishedGuideBySlug(slug, locale);
  if (!guide) notFound();

  const baseUrl = process.env.NEXT_PUBLIC_WEB_URL ?? 'http://localhost:3000';
  const canonicalUrl = `${baseUrl}/${locale}/guides/${guide.slug}`;
  const jsonLd = buildGuideArticleJsonLd(guide, canonicalUrl);

  const media = getGuideMedia(guide.cityCode);

  return (
    <article className="mx-auto max-w-3xl space-y-5 rounded-2xl border border-[#E4E7E4] bg-white p-5 sm:p-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <MediaPreviewBanner
        imageUrl={media.imageUrl}
        videoUrl={media.videoUrl}
        alt={locale === 'en' ? media.altEn : media.altFr}
        badge={guide.cityCode ?? 'Guangzhou · Foshan'}
        heightClass="h-44 sm:h-60"
      />
      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
        <span className="font-semibold uppercase text-[#064E3B]">
          {guide.cityCode ?? 'Guangzhou · Foshan'}
        </span>
        {guide.isSponsored ? <SponsoredBadge locale={locale} /> : null}
        {guide.lastCheckedAt ? (
          <span>
            {dict.common.lastCheckedPrefix} {formatLocalizedDate(guide.lastCheckedAt, locale)}
          </span>
        ) : null}
      </div>
      <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl">{guide.title}</h1>
      <p className="text-sm font-medium text-slate-600 sm:text-base">{guide.excerpt}</p>
      <div className="whitespace-pre-line border-t border-[#F5F6F4] pt-5 text-sm leading-relaxed text-slate-700">
        {guide.bodyMdx}
      </div>
    </article>
  );
}
