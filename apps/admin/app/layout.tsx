import React from 'react';
import Link from 'next/link';
import { cookies, headers } from 'next/headers';
import { parseThemePreference, THEME_COOKIE_NAME, THEME_INIT_SCRIPT } from '@afrolink/config';
import { AdminThemeSwitcher } from '@/components/admin-theme-switcher';
import './globals.css';

const ADMIN_NAV = [
  { href: '/dashboard', label: 'Tableau de bord' },
  { href: '/listings', label: 'Catalogue' },
  { href: '/requests', label: 'Demandes & Crédits' },
  { href: '/partners', label: 'Partenaires' },
  { href: '/campaigns', label: 'Campagnes' },
  { href: '/billing', label: 'Facturation' },
  { href: '/verifications', label: 'KYB' },
  { href: '/moderation', label: 'Modération' },
  { href: '/guides', label: 'Guides' },
  { href: '/audit', label: 'RBAC & Audit' }
] as const;

// Rendered per request so Next.js can apply the CSP nonce to its scripts.
export const dynamic = 'force-dynamic';

export default async function AdminRootLayout({ children }: { children: React.ReactNode }) {
  const [headerStore, cookieStore] = await Promise.all([headers(), cookies()]);
  const themePref = parseThemePreference(cookieStore.get(THEME_COOKIE_NAME)?.value);
  const nonce = headerStore.get('x-nonce') ?? undefined;

  return (
    <html
      lang="fr"
      className={themePref === 'dark' ? 'dark' : undefined}
      data-theme={themePref === 'dark' ? 'dark' : themePref === 'light' ? 'light' : undefined}
      data-theme-pref={themePref}
      suppressHydrationWarning
    >
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen bg-[#F3F5EE] text-[#0B1F17] antialiased dark:bg-[#07140F] dark:text-[#F3F6F1]">
        <div className="flex min-h-screen flex-col md:flex-row">
          <aside className="flex w-full flex-col justify-between border-b border-white/10 bg-[#0B1F17] p-5 text-white dark:border-[#1E352B] dark:bg-[#040D0A] md:w-60 md:border-b-0 md:border-r">
            <div>
              <div className="flex items-center justify-between md:block">
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/brand/afrolink-app-icon.png"
                    alt=""
                    width={28}
                    height={28}
                    className="h-7 w-7 rounded-lg ring-1 ring-white/20"
                  />
                  <p className="text-base font-extrabold tracking-tight text-white">AfroLink Ops</p>
                </div>
                <span className="mt-0 inline-block rounded-full bg-[#F59E0B]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#F59E0B] md:mt-2">
                  MFA AAL2
                </span>
              </div>

              <nav aria-label="Navigation Back-Office" className="mt-5 flex flex-wrap gap-1.5 md:flex-col">
                {ADMIN_NAV.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="rounded-xl px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-[#064E3B] hover:text-white sm:text-sm"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            <AdminThemeSwitcher initialPreference={themePref} />
          </aside>

          <main className="flex-1 p-5 md:p-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
