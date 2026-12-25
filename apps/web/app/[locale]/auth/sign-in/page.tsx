import React from 'react';
import type { Metadata } from 'next';
import { isDemoAuthAllowed } from '@afrolink/auth';
import { getAuthDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { AuthSignInForm } from '@/components/auth-sign-in-form';
import { AuthFrame } from '@/components/auth/auth-frame';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getAuthDictionary(resolvePublicLocale(locale)).signIn.title, robots: { index: false } };
}

export default async function SignInPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string; intent?: string }>;
}) {
  const { locale: rawLocale } = await params;
  const { next, intent } = await searchParams;
  const locale = resolvePublicLocale(rawLocale);
  return (
    <AuthFrame locale={locale} intent={intent ?? null}>
      <AuthSignInForm locale={locale} next={next ?? null} demo={isDemoAuthAllowed()} />
    </AuthFrame>
  );
}
