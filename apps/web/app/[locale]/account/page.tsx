import React from 'react';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { hydrateActor, SESSION_COOKIE_NAME, verifySignedSessionCookie } from '@afrolink/auth';
import { createDataAccess, resolveExecutionMode } from '@afrolink/database';
import { getDictionary, resolvePublicLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';
import { AccountInteractivePanel } from '@/components/account-interactive-panel';
import { AccountKybClaimsPanel } from '@/components/account-kyb-claims-panel';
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
  const rawActor = rawToken ? await verifySignedSessionCookie(rawToken) : null;
  const actor = rawActor ? await hydrateActor(rawActor) : null;

  if (!actor || actor.isBlocked || actor.recoveryOnly) {
    redirect(`/${locale}/auth/sign-in?next=${encodeURIComponent(`/${locale}/account`)}`);
  }
  const isPartner = actor.orgMemberships.length > 0;

  let profile;
  let favoritesCount = 0;
  let tripsCount = 0;
  let guidesCount = 0;
  try {
    const repos = createDataAccess({ mode: resolveExecutionMode(), actor });
    profile = await repos.account.getProfile();
    const [favs, trips, guides] = await Promise.all([
      repos.account.listFavorites().catch(() => []),
      repos.account.listTrips().catch(() => []),
      repos.content.listPublishedGuides(locale).catch(() => ({ items: [], guides: [] }))
    ]);
    favoritesCount = favs.length;
    tripsCount = trips.length;
    guidesCount = guides.items.length;
  } catch {
    redirect(`/${locale}/auth/sign-in`);
  }

  const isEn = locale === 'en';

  return (
    <section className="mx-auto max-w-2xl space-y-5 rounded-2xl border border-[#E2E7DC] border-t-[3px] border-t-[#064E3B] bg-white p-5 shadow-sm dark:border-[#223D32] dark:border-t-[#10B981] dark:bg-[#0D2119] sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-black tracking-tight text-[#0B1F17] dark:text-white sm:text-2xl">
          {dict.nav.account}
        </h1>
        <div className="flex items-center gap-2">
          <Link
            href={`/${locale}/messages`}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#064E3B] px-3.5 py-1.5 text-xs font-extrabold text-white transition hover:bg-[#053F30]"
          >
            <span>🔒</span>
            <span>{isEn ? 'Messages' : 'Messagerie'}</span>
          </Link>
          <Link
            href={`/${locale}/account/settings`}
            aria-label={isEn ? 'Settings' : 'Paramètres'}
            title={isEn ? 'Settings' : 'Paramètres'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </Link>
        </div>
      </div>

      {/* 1-Click Partner Studio Welcome Strip (shown automatically once KYB approved) */}
      {isPartner ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#064E3B]/25 bg-gradient-to-r from-[#0B1F17] to-[#064E3B] px-4 py-3.5 text-white shadow-sm">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F59E0B] text-sm font-black text-[#0B1F17]">
              ✓
            </span>
            <div>
              <p className="text-xs font-black">
                {isEn ? 'Partner Studio Active' : 'Espace Partenaire actif'}
              </p>
              <p className="text-[11px] font-medium text-white/75">
                {isEn
                  ? 'Manage your listing, leads & credits.'
                  : 'Gérez votre fiche, vos leads et vos crédits.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/${locale}/partner`}
              className="rounded-xl bg-[#F59E0B] px-3.5 py-2 text-xs font-black text-[#0B1F17] transition hover:bg-[#FBBF24]"
            >
              {isEn ? 'Open Partner Studio →' : 'Ouvrir mon Espace Partenaire →'}
            </Link>
            <Link
              href={`/${locale}/partner/join`}
              className="rounded-xl border border-white/25 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/20"
            >
              {isEn ? 'Plans' : 'Plans'}
            </Link>
          </div>
        </div>
      ) : null}

      {/* Dianping-style Personal Shortcuts (Favorites · Planner · Quotes · Guides) */}
      <div className="grid grid-cols-4 gap-2">
        <Link
          href={`/${locale}/saved`}
          className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2 py-3 text-center transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:hover:border-[#34D399]"
        >
          <Icon name="heart" className="h-5 w-5 text-[#064E3B] dark:text-[#34D399]" />
          <span className="text-sm font-black text-[#0B1F17] dark:text-white">{favoritesCount}</span>
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#9EB3A9]">
            {isEn ? 'Favorites' : 'Favoris'}
          </span>
        </Link>
        <Link
          href={`/${locale}/planner`}
          className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2 py-3 text-center transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:hover:border-[#34D399]"
        >
          <Icon name="map" className="h-5 w-5 text-[#064E3B] dark:text-[#34D399]" />
          <span className="text-sm font-black text-[#0B1F17] dark:text-white">{tripsCount}</span>
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#9EB3A9]">
            {isEn ? 'Planner' : 'Itinéraires'}
          </span>
        </Link>
        <Link
          href={`/${locale}/request`}
          className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2 py-3 text-center transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:hover:border-[#34D399]"
        >
          <Icon name="plus" className="h-5 w-5 text-[#064E3B] dark:text-[#34D399]" />
          <span className="text-sm font-black text-[#0B1F17] dark:text-white">B2B</span>
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#9EB3A9]">
            {isEn ? 'Quotes' : 'Devis'}
          </span>
        </Link>
        <Link
          href={`/${locale}/guides`}
          className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2 py-3 text-center transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:hover:border-[#34D399]"
        >
          <Icon name="book" className="h-5 w-5 text-[#064E3B] dark:text-[#34D399]" />
          <span className="text-sm font-black text-[#0B1F17] dark:text-white">{guidesCount}</span>
          <span className="text-[11px] font-bold text-[#5F6E66] dark:text-[#9EB3A9]">Guides</span>
        </Link>
      </div>

      <AccountKybClaimsPanel locale={locale} />

      <AccountInteractivePanel
        locale={locale}
        initialProfile={{
          displayName: profile.displayName,
          email: profile.email,
          preferredLocale: profile.preferredLocale,
          preferredChannel: profile.preferredChannel,
          countryCode: profile.countryCode,
          avatarUrl: profile.avatarUrl ?? null,
          notificationPreferences: {
            transactional: Boolean(profile.notificationPreferences?.transactional ?? true),
            request_updates: Boolean(profile.notificationPreferences?.request_updates ?? true),
            sponsored_campaigns: Boolean(profile.notificationPreferences?.sponsored_campaigns ?? false)
          }
        }}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-4 dark:border-[#223D32] dark:bg-[#0D1F18]">
        <p className="text-sm font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
          {locale === 'en' ? 'Appearance' : 'Apparence'}
        </p>
        <ThemeSwitcher locale={locale} variant="labeled" />
      </div>

      <div id="security" className="border-t border-[#E2E7DC] pt-6">
        <AccountSecurityPanel
          locale={locale}
          phoneE164={profile.phoneE164 ?? null}
          isStaff={actor.staffRoles.length > 0}
        />
      </div>
    </section>
  );
}
