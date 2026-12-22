import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { WebSettingsClient } from '@/components/web-settings-client';

export default async function AccountSettingsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const actor = rawToken ? await verifySignedSessionCookie(rawToken) : null;

  if (!actor || actor.isBlocked || actor.recoveryOnly) {
    redirect(`/${locale}/auth/sign-in?next=${encodeURIComponent(`/${locale}/account/settings`)}`);
  }

  let displayName = actor.email?.split('@')[0] ?? 'AfroLink';
  try {
    const repos = createDataAccess({ mode: resolveExecutionMode(), actor });
    const profile = await repos.account.getProfile();
    if (profile.displayName?.trim()) displayName = profile.displayName.trim();
  } catch {
    // keep fallback
  }

  return (
    <WebSettingsClient
      locale={locale}
      email={actor.email ?? ''}
      displayName={displayName}
    />
  );
}
