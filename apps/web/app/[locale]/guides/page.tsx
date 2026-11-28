import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { getGuideMedia } from '@afrolink/ui-web';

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
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const { items } = await repos.content.listPublishedGuides(locale);

  return (
    <div className="space-y-4 sm:space-y-6">
      <h1 className="text-lg font-extrabold text-[#0B1F17] sm:text-xl">{dict.nav.guides}</h1>

      {/* 2-column compact visual mobile feed */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-5">
        {items.map((guide) => {
          const media = getGuideMedia(guide.cityCode);
          return (
            <article
              key={guide.id}
              className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E8E0C9] bg-white transition hover:border-[#064E3B] hover:shadow-md"
            >
              <div>
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#0B1F17]">
                  <img
                    src={media.imageUrl}
                    alt={locale === 'en' ? media.altEn : media.altFr}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute bottom-2 left-2 rounded-full bg-[#0B1F17]/80 px-2 py-0.5 text-[10px] font-semibold uppercase text-white backdrop-blur-sm">
                    {guide.cityCode ?? 'GZ · FS'}
                  </span>
                </div>
                <div className="p-3 sm:p-5">
                  <h2 className="line-clamp-2 text-xs font-bold leading-snug text-[#0B1F17] group-hover:text-[#064E3B] sm:text-base">
                    <Link href={`/${locale}/guides/${guide.slug}`}>{guide.title}</Link>
                  </h2>
                </div>
              </div>
              <div className="border-t border-[#F7F2E3] px-3 py-2 sm:px-5 sm:py-3">
                <Link
                  href={`/${locale}/guides/${guide.slug}`}
                  className="inline-flex text-[11px] font-semibold text-[#064E3B] hover:underline sm:text-xs"
                >
                  {locale === 'en' ? 'Read →' : 'Lire →'}
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
