import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { PlaceReportForm } from '@/components/place-report-form';

export default async function PlaceReportPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const isEn = locale === 'en';
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const listing = await repos.catalog.getBySlug(slug, locale);
  if (!listing) notFound();

  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <Link
        href={`/${locale}/places/${listing.slug}`}
        className="inline-block text-xs font-bold text-[#064E3B] hover:underline dark:text-[#34D399]"
      >
        ← {listing.commonName ?? listing.title}
      </Link>

      <div className="space-y-5 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-7">
        <div>
          <h1 className="text-xl font-black text-[#0B1F17] dark:text-white sm:text-2xl">
            {isEn ? 'Report an issue' : 'Signaler cette fiche'}
          </h1>
          <p className="mt-1 text-xs font-bold text-[#064E3B] dark:text-[#34D399]">
            {listing.commonName ?? listing.title}
          </p>
        </div>
        <PlaceReportForm locale={locale} listingId={listing.id} slug={listing.slug} />
      </div>
    </section>
  );
}
