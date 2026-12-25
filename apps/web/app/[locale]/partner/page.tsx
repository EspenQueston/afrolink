import React from 'react';
import { resolvePublicLocale } from '@afrolink/i18n';
import { PartnerHubInteractive } from '@/components/partner-hub-interactive';

export default async function PartnerHubPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);

  return <PartnerHubInteractive locale={locale} />;
}
