import React from 'react';
import {
  createDataAccess,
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
  const repos = createDataAccess({ mode: resolveExecutionMode(), actor: null });
  const searchResult = await repos.catalog.searchListings({}, locale);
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
