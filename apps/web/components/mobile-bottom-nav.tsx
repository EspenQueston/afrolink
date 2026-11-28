'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon, type IconName } from '@afrolink/ui-web';

export function MobileBottomNav({ locale }: { locale: SupportedLocale }) {
  const appHome = `/${locale}/app`;
  const pathname = usePathname() ?? appHome;
  const tabs: Array<{ href: string; label: string; icon: IconName; accent?: boolean }> = [
    { href: appHome, label: locale === 'en' ? 'Explore' : 'Explorer', icon: 'compass' },
    { href: `/${locale}/guides`, label: 'Guides', icon: 'book' },
    { href: `/${locale}/request`, label: locale === 'en' ? 'Quote' : 'Devis', icon: 'plus', accent: true },
    { href: `/${locale}/saved`, label: locale === 'en' ? 'Saved' : 'Favoris', icon: 'heart' },
    { href: `/${locale}/account`, label: locale === 'en' ? 'Account' : 'Compte', icon: 'user' }
  ];

  return (
    <nav
      aria-label={locale === 'en' ? 'Mobile quick navigation' : 'Navigation rapide mobile'}
      className="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-xl border-t border-[#E4E7E4] bg-white/95 px-2 pb-[env(safe-area-inset-bottom)] pt-1.5 backdrop-blur-md"
    >
      <ul className="grid grid-cols-5 gap-1">
        {tabs.map((tab) => {
          const active =
            tab.href === appHome
              ? pathname === appHome || pathname.startsWith(`/${locale}/places/`)
              : pathname.startsWith(tab.href);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={`flex flex-col items-center justify-center rounded-xl py-1.5 text-[10px] font-semibold transition ${
                  tab.accent
                    ? 'bg-[#064E3B] text-[#F59E0B]'
                    : active
                      ? 'bg-[#ECFDF5] text-[#064E3B]'
                      : 'text-slate-500 hover:text-[#0F172A]'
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
