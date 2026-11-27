import React from 'react';
import { notFound } from 'next/navigation';
import { createRepositories, resolveExecutionMode } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';

export default async function ClaimListingPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: rawLocale, slug } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const repos = createRepositories({ mode: resolveExecutionMode(), actor: null });
  const listing = repos.catalog.getBySlug(slug, locale);
  if (!listing) notFound();

  return (
    <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-extrabold text-slate-900">
        {locale === 'en' ? 'Claim this organization profile' : 'Revendiquer cette fiche'}
      </h1>
      <p className="text-sm font-semibold text-emerald-900">{listing.title}</p>
      <p className="text-sm text-slate-600">
        Les justificatifs KYB sont chiffrés et stockés dans un espace privé accessible uniquement
        aux vérificateurs AfroLink habilités via URL signée éphémère.
      </p>
    </section>
  );
}
