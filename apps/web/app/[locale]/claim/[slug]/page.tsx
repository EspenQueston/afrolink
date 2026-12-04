import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { ClaimFormInteractive } from '@/components/claim-form-interactive';

export default async function ClaimListingPage({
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

      <div className="space-y-5 rounded-3xl border border-[#E2E7DC] border-t-[3px] border-t-[#F59E0B] bg-white p-5 shadow-sm dark:border-[#223D32] dark:bg-[#12271F] sm:p-8">
        <div>
          <span className="inline-flex rounded-full bg-[#FEF3C7] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#92400E] dark:bg-[#F59E0B]/20 dark:text-[#F59E0B]">
            KYB · AfroLink
          </span>
          <h1 className="mt-2 text-xl font-black text-[#0B1F17] dark:text-white sm:text-2xl">
            {isEn ? 'Claim this listing' : 'Revendiquer cette fiche'}
          </h1>
          <p className="mt-1 text-sm font-bold text-[#064E3B] dark:text-[#34D399]">
            {listing.commonName ?? listing.title}
          </p>
        </div>
        <ClaimFormInteractive locale={locale} listingId={listing.id} />
      </div>
    </section>
  );
}
