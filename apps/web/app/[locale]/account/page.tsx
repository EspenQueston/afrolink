import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createRepositories, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';

export default async function AccountPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = resolvePublicLocale(rawLocale);
  const dict = getDictionary(locale);

  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const actor = rawToken ? await verifySignedSessionCookie(rawToken) : null;

  if (!actor || actor.isBlocked) {
    redirect(`/${locale}/auth/sign-in`);
  }

  let profile;
  try {
    const repos = createRepositories({ mode: resolveExecutionMode(), actor });
    profile = repos.account.getProfile();
  } catch {
    redirect(`/${locale}/auth/sign-in`);
  }

  return (
    <section className="mx-auto max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-8">
      <h1 className="text-2xl font-extrabold text-slate-900">{dict.nav.account}</h1>
      <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-800">
        <p className="font-semibold">{profile.displayName}</p>
        <p className="text-slate-600">{profile.email}</p>
        <p className="text-xs text-slate-500">
          Canal préféré : {profile.preferredChannel} · Langue : {profile.preferredLocale}
        </p>
      </div>
      <p className="text-sm text-slate-600">
        Gérez vos préférences de langue, votre canal préféré (WhatsApp, WeChat, téléphone, e-mail),
        vos consentements versionnés ou demandez la suppression et l’anonymisation de votre compte.
      </p>
    </section>
  );
}
