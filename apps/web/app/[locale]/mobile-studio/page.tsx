import React from 'react';
import {
  createRepositories,
  getSupabaseConnectionSummary,
  resolveExecutionMode
} from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { MobilePhoneStudio } from '@/components/mobile-phone-studio';

export default async function MobileStudioPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const repos = createRepositories({ mode: resolveExecutionMode(), actor: null });
  const searchResult = repos.catalog.searchListings({}, locale);
  const supabase = getSupabaseConnectionSummary();

  return (
    <MobilePhoneStudio
      initialLocale={locale}
      initialItems={searchResult.items}
      initialClusters={searchResult.clusters}
      supabaseProjectRef={supabase.projectRef}
    />
  );
}
