import React from 'react';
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
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const listing = await repos.catalog.getBySlug(slug, locale);
  if (!listing) notFound();

  return (
    <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          {locale === 'en' ? 'Claim this organization profile' : 'Revendiquer cette fiche'}
        </h1>
        <p className="mt-1 text-sm font-bold text-emerald-900">{listing.title}</p>
        <p className="mt-1 text-xs text-slate-600">
          Les justificatifs KYB sont chiffrés et stockés dans un espace privé accessible uniquement
          aux vérificateurs AfroLink habilités via URL signée éphémère (≤ 120 s).
        </p>
      </div>
      <ClaimFormInteractive locale={locale} listingId={listing.id} />
    </section>
  );
}
