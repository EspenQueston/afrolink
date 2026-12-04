import React from 'react';
import { resolvePublicLocale } from '@afrolink/i18n';
import { PartnerJoinFlow } from '@/components/partner-join-flow';

export default async function PartnerJoinPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  return <PartnerJoinFlow locale={locale} />;
}
