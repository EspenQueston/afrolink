import React from 'react';
import { resolvePublicLocale } from '@afrolink/i18n';
import { RequestWizard } from '@/components/request-wizard';

export default async function QualifiedRequestPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  return <RequestWizard locale={locale} />;
}
