import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createRepositories, resolveExecutionMode } from '@afrolink/database';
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
    title: `${dict.nav.guides} | AfroLink`,
    description: dict.common.corridorTagline,
    alternates: {
      canonical: `${baseUrl}/${locale}/guides`,
      languages: { fr: `${baseUrl}/fr/guides`, en: `${baseUrl}/en/guides` }
    }
  };
}

export default async function GuidesIndexPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);
  const repos = createRepositories({ mode: resolveExecutionMode(), actor: null });
  const { items } = repos.content.listPublishedGuides(locale);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">{dict.nav.guides}</h1>
      <div className="grid gap-5 md:grid-cols-2">
        {items.map((guide) => (
          <article key={guide.id} className="rounded-2xl border border-slate-200 bg-white p-6">
            <p className="text-xs font-semibold uppercase text-emerald-800">
              {guide.cityCode ?? 'Guangzhou · Foshan'}
            </p>
            <h2 className="mt-2 text-lg font-bold text-slate-900">
              <Link href={`/${locale}/guides/${guide.slug}`} className="hover:underline">
                {guide.title}
              </Link>
            </h2>
            <p className="mt-2 text-sm text-slate-600">{guide.excerpt}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
