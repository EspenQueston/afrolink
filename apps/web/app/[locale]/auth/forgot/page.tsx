import React from 'react';
import type { Metadata } from 'next';
import { getAuthDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { AuthFrame } from '@/components/auth/auth-frame';
import { ForgotPasswordForm } from '@/components/auth/forgot-form';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return { title: getAuthDictionary(resolvePublicLocale(locale)).forgot.title, robots: { index: false } };
}

export default async function ForgotPasswordPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  return (
    <AuthFrame locale={locale}>
      <ForgotPasswordForm locale={locale} />
    </AuthFrame>
  );
}
