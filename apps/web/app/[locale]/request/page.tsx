import React from 'react';
import { resolvePublicLocale } from '@afrolink/i18n';
import { RequestWizard } from '@/components/request-wizard';

export default async function QualifiedRequestPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale: rawLocale } = await params;
  const rawQuery = await searchParams;
  const locale = resolvePublicLocale(rawLocale);
  return (
    <RequestWizard
      locale={locale}
      initialCity={typeof rawQuery.city === 'string' ? rawQuery.city : undefined}
      initialType={typeof rawQuery.type === 'string' ? rawQuery.type : undefined}
      initialPlace={typeof rawQuery.place === 'string' ? rawQuery.place : undefined}
    />
  );
}
