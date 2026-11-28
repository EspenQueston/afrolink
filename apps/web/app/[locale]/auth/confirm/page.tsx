import React from 'react';
import type { Metadata } from 'next';
import { resolvePublicLocale } from '@afrolink/i18n';
import { AuthFrame } from '@/components/auth/auth-frame';
import { ConfirmView } from '@/components/auth/confirm-view';

export const metadata: Metadata = { title: 'AfroLink', robots: { index: false }, referrer: 'no-referrer' };

export default async function ConfirmPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token_hash?: string; type?: string }>;
}) {
  const { locale: rawLocale } = await params;
  const { token_hash: tokenHash, type } = await searchParams;
  const locale = resolvePublicLocale(rawLocale);
  return (
    <AuthFrame locale={locale}>
      <ConfirmView locale={locale} tokenHash={tokenHash ?? null} type={type ?? null} />
    </AuthFrame>
  );
}
