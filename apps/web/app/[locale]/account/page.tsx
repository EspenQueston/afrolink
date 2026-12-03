import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { AccountInteractivePanel } from '@/components/account-interactive-panel';
import { AccountSecurityPanel } from '@/components/auth/account-security-panel';
import { ThemeSwitcher } from '@/components/theme-switcher';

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

  if (!actor || actor.isBlocked || actor.recoveryOnly) {
    redirect(`/${locale}/auth/sign-in?next=${encodeURIComponent(`/${locale}/account`)}`);
  }

  let profile;
  try {
    const repos = createDataAccess({ mode: resolveExecutionMode(), actor });
    profile = await repos.account.getProfile();
  } catch {
    redirect(`/${locale}/auth/sign-in`);
  }

  return (
    <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{dict.nav.account}</h1>
        <div className="mt-3 rounded-xl bg-slate-50 p-3.5 text-xs text-slate-800 sm:text-sm">
          <p className="font-bold">{profile.displayName}</p>
          <p className="text-slate-600">{profile.email}</p>
        </div>
      </div>

      <AccountInteractivePanel
        locale={locale}
        initialProfile={{
          displayName: profile.displayName,
          email: profile.email,
          preferredLocale: profile.preferredLocale,
          preferredChannel: profile.preferredChannel,
          countryCode: profile.countryCode
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-4 dark:border-[#223D32] dark:bg-[#0D1F18]">
        <div>
          <p className="text-sm font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
            {locale === 'en' ? 'Appearance' : 'Apparence'}
          </p>
          <p className="text-xs text-[#5F6E66] dark:text-[#8FA49A]">
            {locale === 'en'
              ? 'Follow your device automatically or pick Light / Dark.'
              : 'Suit automatiquement votre appareil (Système) ou choisissez Clair / Sombre.'}
          </p>
        </div>
        <ThemeSwitcher locale={locale} variant="labeled" />
      </div>

      <div className="border-t border-[#E2E7DC] pt-6">
        <AccountSecurityPanel
          locale={locale}
          phoneE164={profile.phoneE164 ?? null}
          isStaff={actor.staffRoles.length > 0}
        />
      </div>
    </section>
  );
}
