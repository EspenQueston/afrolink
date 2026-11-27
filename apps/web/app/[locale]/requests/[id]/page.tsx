import React from 'react';
import { resolvePublicLocale } from '@afrolink/i18n';
import { RequestTimelineInteractive } from '@/components/request-timeline-interactive';

export default async function RequestTimelinePage({
  params
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale: rawLocale, id } = await params;
  const locale = resolvePublicLocale(rawLocale);

  return (
    <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
          {locale === 'en' ? 'Qualified Request Tracking' : 'Suivi de demande qualifiée'}
        </h1>
        <p className="font-mono text-[11px] text-slate-400">ID: {id}</p>
      </div>
      <RequestTimelineInteractive locale={locale} requestId={id} />
    </section>
  );
}
