'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon, type IconName } from '@afrolink/ui-web';

export function MobileBottomNav({
  locale,
  isAuthenticated = false
}: {
  locale: SupportedLocale;
  isAuthenticated?: boolean;
}) {
  const appHome = `/${locale}/app`;
  const pathname = usePathname() ?? appHome;
  const accountHref = isAuthenticated ? `/${locale}/account` : `/${locale}/auth/sign-in`;
  const accountLabel = isAuthenticated
    ? locale === 'en'
      ? 'Account'
      : 'Compte'
    : locale === 'en'
      ? 'Sign in'
      : 'Connexion';

  const tabs: Array<{ href: string; label: string; icon: IconName; accent?: boolean }> = [
    { href: appHome, label: locale === 'en' ? 'Explore' : 'Explorer', icon: 'compass' },
    { href: `/${locale}/guides`, label: 'Guides', icon: 'book' },
    { href: `/${locale}/request`, label: locale === 'en' ? 'Quote' : 'Devis', icon: 'plus', accent: true },
    { href: `/${locale}/saved`, label: locale === 'en' ? 'Saved' : 'Favoris', icon: 'heart' },
    { href: accountHref, label: accountLabel, icon: 'user' }
  ];

  return (
    <nav
      aria-label={locale === 'en' ? 'Mobile quick navigation' : 'Navigation rapide mobile'}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E7DC] bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-md dark:border-[#223D32] dark:bg-[#0B1D16]/95 md:hidden"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-5 gap-1">
        {tabs.map((tab) => {
          const active =
            tab.href === appHome
              ? pathname === appHome || pathname.startsWith(`/${locale}/places/`)
              : tab.href === accountHref
                ? pathname.startsWith(`/${locale}/account`) || pathname.startsWith(`/${locale}/auth/`)
                : pathname.startsWith(tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[10px] font-semibold transition ${
                  tab.accent
                    ? 'bg-[#064E3B] text-[#F59E0B]'
                    : active
                      ? 'bg-[#ECFDF5] text-[#064E3B] dark:bg-[#064E3B]/40 dark:text-[#34D399]'
                      : 'text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:text-[#F3F6F1]'
                }`}
              >
                <Icon name={tab.icon} className="h-4 w-4" />
                <span className="mt-0.5 truncate">{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
