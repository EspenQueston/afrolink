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
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{dict.nav.guides}</h1>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">
          Guides terrain vérifiés pour sécuriser vos achats, contrôles qualité et expéditions entre
          Guangzhou et Foshan.
        </p>
      </div>

      {/* 2-column compact mobile feed */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-5">
        {items.map((guide) => (
          <article
            key={guide.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:border-emerald-600 sm:p-6"
          >
            <div>
              <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800 sm:text-xs">
                {guide.cityCode ?? 'Guangzhou · Foshan'}
              </span>
              <h2 className="mt-2 line-clamp-3 text-xs font-extrabold leading-snug text-slate-900 sm:text-lg">
                <Link href={`/${locale}/guides/${guide.slug}`} className="hover:text-emerald-800">
                  {guide.title}
                </Link>
              </h2>
              <p className="mt-1.5 line-clamp-3 text-[11px] text-slate-600 sm:mt-2 sm:text-sm">
                {guide.excerpt}
              </p>
            </div>
            <Link
              href={`/${locale}/guides/${guide.slug}`}
              className="mt-3 inline-flex text-[11px] font-bold text-emerald-800 hover:underline sm:text-xs"
            >
              {locale === 'en' ? 'Read guide →' : 'Lire le guide →'}
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
