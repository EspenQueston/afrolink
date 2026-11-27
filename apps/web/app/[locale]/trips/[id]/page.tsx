import React from 'react';
import { resolvePublicLocale } from '@afrolink/i18n';
import { TripDetailInteractive } from '@/components/trip-detail-interactive';

export default async function TripOwnerDetailPage({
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
          {locale === 'en' ? 'Sourcing Trip Planner' : 'Parcours Sourcing Trip'}
        </h1>
        <p className="font-mono text-[11px] text-slate-400">Trip ID: {id}</p>
      </div>
      <TripDetailInteractive locale={locale} tripId={id} />
    </section>
  );
}
