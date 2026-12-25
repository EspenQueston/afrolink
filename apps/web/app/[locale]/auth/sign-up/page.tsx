import React from 'react';
import type { Metadata } from 'next';
import { getAuthDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { AuthFrame } from '@/components/auth/auth-frame';
import { SignUpForm } from '@/components/auth/sign-up-form';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getAuthDictionary(resolvePublicLocale(locale)).signUp.title, robots: { index: false } };
}

export default async function SignUpPage({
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
      <SignUpForm locale={locale} next={next ?? null} />
    </AuthFrame>
  );
}
