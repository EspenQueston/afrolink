import React from 'react';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { PlatformUpdatesFeed } from '@/components/platform-updates-feed';

export const dynamic = 'force-dynamic';

export default async function UpdatesPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const repos = createDataAccess({ actor: null, mode: resolveExecutionMode() });
  const initialFeed = await repos.announcements.listFeed({ days: 7, category: 'all' });

  return (
    <div className="mx-auto max-w-6xl px-2.5 py-4 sm:px-4 sm:py-6">
      <PlatformUpdatesFeed locale={locale} initialItems={initialFeed.items} />
    </div>
  );
}
