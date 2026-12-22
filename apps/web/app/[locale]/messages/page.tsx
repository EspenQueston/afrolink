import React from 'react';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { hydrateActor, SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { resolvePublicLocale } from '@afrolink/i18n';
import { EncryptedChatWorkspace } from '@/components/chat/encrypted-chat-workspace';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  return {
    title: locale === 'en' ? 'Encrypted Messages | AfroLink' : 'Messagerie chiffrée | AfroLink'
  };
}

export default async function MessagesPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ with?: string }>;
}) {
  const [{ locale: rawLocale }, { with: withSlug }] = await Promise.all([params, searchParams]);
  const locale = resolvePublicLocale(rawLocale);

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const verified = rawToken ? await verifySignedSessionCookie(rawToken) : null;
  const actor = await hydrateActor(verified);

  if (!actor || actor.isBlocked || actor.recoveryOnly) {
    const nextPath = withSlug
      ? `/${locale}/messages?with=${encodeURIComponent(withSlug)}`
      : `/${locale}/messages`;
    redirect(`/${locale}/auth/sign-in?next=${encodeURIComponent(nextPath)}`);
  }

  const repos = createDataAccess({ mode: resolveExecutionMode(), actor });
  const catalog = await repos.catalog.searchListings({ limit: 30 }, locale);
  const quickPlaces = catalog.items.map((l) => ({
    slug: l.slug,
    title: l.commonName ?? l.title,
    cityCode: l.cityCode,
    categoryKey: l.categoryKey
  }));

  return (
    <EncryptedChatWorkspace
      locale={locale}
      initialWithSlug={withSlug ?? null}
      quickPlaces={quickPlaces}
    />
  );
}
