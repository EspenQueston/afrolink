import React from 'react';
import type { Metadata } from 'next';
import { resolvePublicLocale } from '@afrolink/i18n';
import { LegalDocLayout } from '@/components/legal-doc-layout';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const isEn = resolvePublicLocale(raw) === 'en';
  return {
    title: isEn ? 'Privacy Policy — AfroLink' : 'Politique de confidentialité — AfroLink'
  };
}

export default async function LegalPrivacyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = resolvePublicLocale(raw);
  return <LegalDocLayout locale={locale} docKey="privacy" />;
}
