'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ThemePreference } from '@afrolink/config';
import { AdminThemeSwitcher } from '@/components/admin-theme-switcher';
import { AdminNotificationBell } from '@/components/admin-notification-bell';

interface NavItem {
  href: string;
  label: string;
  badge?: string;
  icon: 'grid' | 'map' | 'users' | 'team' | 'inbox' | 'chat' | 'building' | 'shield' | 'flag' | 'book' | 'megaphone' | 'card' | 'lock';
}

const MENU_ITEMS: readonly NavItem[] = [
  { href: '/dashboard', label: 'Dashboard', icon: 'grid' },
  { href: '/listings', label: 'Places', badge: '185', icon: 'map' },
  { href: '/bookings', label: 'Bookings', icon: 'inbox' },
  { href: '/requests', label: 'Requests', icon: 'inbox' },
  { href: '/concierge', label: 'Messaging', icon: 'chat' }
];

const MANAGEMENT_ITEMS: readonly NavItem[] = [
  { href: '/partners', label: 'Partners', icon: 'building' },
  { href: '/verifications', label: 'KYB', icon: 'shield' },
  { href: '/moderation', label: 'Moderation', icon: 'flag' },
  { href: '/users', label: 'Users', icon: 'users' },
  { href: '/team', label: 'Team', icon: 'team' }
];

const GENERAL_ITEMS: readonly NavItem[] = [
  { href: '/guides', label: 'Guides', icon: 'book' },
  { href: '/campaigns', label: 'Campaigns', icon: 'megaphone' },
  { href: '/billing', label: 'Billing', icon: 'card' },
  { href: '/audit', label: 'Audit Logs', icon: 'lock' },
  { href: '/account', label: 'My Account', icon: 'users' }
];

type NavSectionKey = 'menu' | 'management' | 'general';

function NavIcon({ name, active }: { name: NavItem['icon']; active: boolean }) {
  const cls = `h-4 w-4 shrink-0 ${active ? 'text-[#064E3B] dark:text-[#34D399]' : 'text-[#5F6E66] dark:text-[#8FA49A]'}`;
  switch (name) {
    case 'grid':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <rect x="3" y="3" width="6" height="6" rx="1.5" />
          <rect x="11" y="3" width="6" height="6" rx="1.5" />
          <rect x="3" y="11" width="6" height="6" rx="1.5" />
          <rect x="11" y="11" width="6" height="6" rx="1.5" />
        </svg>
      );
    case 'map':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <path d="M10 17s5-4.35 5-8.5a5 5 0 1 0-10 0C5 12.65 10 17 10 17Z" />
          <circle cx="10" cy="8.5" r="1.7" />
        </svg>
      );
    case 'users':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <circle cx="8" cy="7" r="3" />
          <path d="M3 16.5a5 5 0 0 1 10 0" />
          <circle cx="14.5" cy="7.5" r="2" />
          <path d="M14.5 11.5a3.5 3.5 0 0 1 3 3.5" />
        </svg>
      );
    case 'team':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <path d="M10 3 4 5.5v4.3c0 3.7 2.6 6.2 6 7.2 3.4-1 6-3.5 6-7.2V5.5L10 3Z" />
          <path d="m7.5 10 1.8 1.8 3.4-3.6" />
        </svg>
      );
    case 'inbox':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <path d="M3 11.5 5 4h10l2 7.5v4a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15.5v-4Z" />
          <path d="M3 11.5h4l1.2 2h3.6l1.2-2h4" />
        </svg>
      );
    case 'chat':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h7A2.5 2.5 0 0 1 16 5.5v5A2.5 2.5 0 0 1 13.5 13H9l-3.5 3v-3H6.5A2.5 2.5 0 0 1 4 10.5v-5Z" />
        </svg>
      );
    case 'building':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <rect x="4" y="3" width="12" height="14" rx="1.5" />
          <path d="M8 7h1M11 7h1M8 10h1M11 10h1M8 17v-3h4v3" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <path d="M10 2.5 16 5v4.5c0 4-2.5 6.8-6 8-3.5-1.2-6-4-6-8V5l6-2.5Z" />
        </svg>
      );
    case 'flag':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <path d="M4.5 17V3.5h10l-2 3.5 2 3.5h-10" />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H16v13H5.5A1.5 1.5 0 0 0 4 17.5V4.5Z" />
          <path d="M4 15.5A1.5 1.5 0 0 1 5.5 14H16" />
        </svg>
      );
    case 'megaphone':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <path d="M15 4v10l-9-3V7l9-3Z" />
          <path d="M6 11v4a1.5 1.5 0 0 0 3 0v-2" />
        </svg>
      );
    case 'card':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
          <path d="M2.5 8.5h15" />
        </svg>
      );
    case 'lock':
      return (
        <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className={cls}>
          <rect x="4.5" y="9" width="11" height="8" rx="1.5" />
          <path d="M7 9V6.5a3 3 0 0 1 6 0V9" />
        </svg>
      );
  }
}

export function AdminShell({
  themePref,
  webUrl,
  children
}: {
  themePref: ThemePreference;
  webUrl: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? '/';
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [quickSearch, setQuickSearch] = useState('');
  const [openSections, setOpenSections] = useState<Record<NavSectionKey, boolean>>({
    menu: true,
    management: true,
    general: true
  });

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem('afl-admin-sidebar') === 'collapsed');
      const saved = window.localStorage.getItem('afl-admin-nav-sections');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<Record<NavSectionKey, boolean>>;
        setOpenSections((prev) => ({
          menu: typeof parsed.menu === 'boolean' ? parsed.menu : prev.menu,
          management: typeof parsed.management === 'boolean' ? parsed.management : prev.management,
          general: typeof parsed.general === 'boolean' ? parsed.general : prev.general
        }));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleSection = (key: NavSectionKey) => {
    setOpenSections((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        window.localStorage.setItem('afl-admin-nav-sections', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('afl-admin-sidebar', next ? 'collapsed' : 'expanded');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Icons-only rail applies on desktop; the mobile drawer always shows labels
  const rail = collapsed && !mobileMenuOpen;

  if (pathname.startsWith('/auth') || pathname.startsWith('/invite')) {
    return (
      <div className="afl-auth-bg flex min-h-screen flex-col">
        <header className="relative z-20 mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
          <a
            href={webUrl}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-[#064E3B]/20 bg-white/80 px-3.5 text-sm font-bold text-[#064E3B] shadow-sm backdrop-blur-md transition hover:bg-white dark:border-emerald-400/25 dark:bg-[#072017]/75 dark:text-emerald-200 dark:hover:bg-[#0A2D21]"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M12.5 4.5 7 10l5.5 5.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>AfroLink</span>
          </a>
          <AdminThemeSwitcher initialPreference={themePref} />
        </header>
        <main className="relative z-10 flex flex-1 items-center justify-center px-4 pb-10">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>
    );
  }

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSearch.trim();
    router.push(q ? `/listings?q=${encodeURIComponent(q)}` : '/listings');
  };

  const renderNavSection = (key: NavSectionKey, title: string, items: readonly NavItem[]) => {
    const isOpen = rail ? true : openSections[key];
    return (
      <div className="space-y-1">
        {rail ? (
          <div className="mx-auto h-px w-6 bg-[#E2E7DC] dark:bg-[#1E352B]" aria-hidden />
        ) : (
          <button
            type="button"
            onClick={() => toggleSection(key)}
            aria-expanded={isOpen}
            className="flex w-full items-center justify-between rounded-lg px-3 py-1 text-left text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#5F6E66] transition hover:bg-[#F3F5EE]/70 hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:bg-[#12271F]/60 dark:hover:text-white"
          >
            <span>{title}</span>
            <svg
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className={`h-3.5 w-3.5 transition-transform duration-200 ${isOpen ? 'rotate-0' : '-rotate-90'}`}
              aria-hidden
            >
              <path d="m6 8 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
        {isOpen
          ? items.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={rail ? item.label : undefined}
                  aria-label={rail ? item.label : undefined}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`group relative flex items-center rounded-xl py-2 text-[13px] font-bold transition ${
                    rail ? 'justify-center px-0' : 'justify-between px-3'
                  } ${
                    active
                      ? 'bg-[#F3F5EE] text-[#0B1F17] dark:bg-[#12271F] dark:text-white'
                      : 'text-[#4B5B53] hover:bg-[#F3F5EE]/70 hover:text-[#0B1F17] dark:text-[#9BB0A5] dark:hover:bg-[#12271F]/60 dark:hover:text-white'
                  }`}
                >
                  {active ? (
                    <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-[#064E3B] dark:bg-[#F59E0B]" />
                  ) : null}
                  <span className="flex items-center gap-2.5">
                    <NavIcon name={item.icon} active={active} />
                    {rail ? null : <span>{item.label}</span>}
                  </span>
                  {item.badge && !rail ? (
                    <span className="rounded-full bg-[#064E3B] px-2 py-0.5 text-[10px] font-extrabold text-white">
                      {item.badge}
                    </span>
                  ) : null}
                  {item.badge && rail ? (
                    <span className="absolute right-2 top-1.5 h-1.5 w-1.5 rounded-full bg-[#F59E0B]" aria-hidden />
                  ) : null}
                </Link>
              );
            })
          : null}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F3F5EE] text-[#0B1F17] dark:bg-[#07140F] dark:text-[#F3F6F1]">
      <div className="mx-auto flex min-h-screen max-w-[1600px] gap-4 p-3 md:p-4">
        {/* Fernly-style Crisp Sidebar Rail */}
        <aside
          className={`${
            mobileMenuOpen ? 'fixed inset-y-3 left-3 z-50 flex w-64 shadow-2xl' : 'hidden'
          } flex-col justify-between rounded-3xl border border-[#E2E7DC] bg-white dark:border-[#1E352B] dark:bg-[#0B1F17] md:sticky md:top-4 md:flex md:h-[calc(100vh-2rem)] md:shrink-0 md:transition-[width] md:duration-300 md:ease-out ${
            rail ? 'p-2.5 md:w-[68px]' : 'p-4 md:w-60'
          }`}
        >
          <div className="space-y-5 overflow-y-auto overflow-x-hidden pr-0.5">
            <div className={`flex items-center ${rail ? 'flex-col gap-2' : 'justify-between px-1'}`}>
              <Link href="/dashboard" className="flex items-center gap-2.5" title="AfroLink Ops">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/afrolink-app-icon.png"
                  alt=""
                  width={32}
                  height={32}
                  className="h-8 w-8 rounded-xl ring-1 ring-[#064E3B]/15"
                />
                {rail ? null : (
                  <div>
                    <p className="text-sm font-black tracking-tight text-[#0B1F17] dark:text-white">
                      AfroLink
                    </p>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#F59E0B]">
                      Ops · AAL2
                    </p>
                  </div>
                )}
              </Link>
              <button
                type="button"
                onClick={toggleCollapsed}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden h-7 w-7 items-center justify-center rounded-lg border border-[#E2E7DC] text-[#4B5B53] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:text-[#9BB0A5] dark:hover:text-[#F59E0B] md:inline-flex"
              >
                <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-4 w-4" aria-hidden>
                  <rect x="3" y="3.5" width="14" height="13" rx="2" />
                  <path d="M8 3.5v13" />
                  <path d={collapsed ? 'm11 8 2 2-2 2' : 'm13 8-2 2 2 2'} />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1 text-xs font-bold text-[#5F6E66] md:hidden"
              >
                ✕
              </button>
            </div>

            <nav aria-label="Admin Navigation" className="space-y-4">
              {renderNavSection('menu', 'MENU', MENU_ITEMS)}
              {renderNavSection('management', 'MANAGEMENT', MANAGEMENT_ITEMS)}
              {renderNavSection('general', 'GENERAL', GENERAL_ITEMS)}
            </nav>
          </div>

          <div className="mt-4 space-y-3">
            <a
              href={`${webUrl}/en`}
              target="_blank"
              rel="noopener noreferrer"
              title="Open public web"
              aria-label="Open public web"
              className={`flex items-center rounded-xl bg-[#064E3B] text-[11px] font-extrabold text-white transition hover:bg-[#053F30] ${
                rail ? 'h-9 justify-center' : 'justify-between px-3 py-2'
              }`}
            >
              {rail ? null : <span>Open public web</span>}
              <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden>
                <path d="M8 4H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-3" />
                <path d="M11 4h5v5M16 4l-7 7" />
              </svg>
            </a>
          </div>
        </aside>

        {mobileMenuOpen ? (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
            className="fixed inset-0 z-40 bg-[#0B1F17]/50 backdrop-blur-sm md:hidden"
          />
        ) : null}

        {/* Right Main Column: Top Bar + Rounded Workspace Canvas */}
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#E2E7DC] bg-white px-4 py-3 dark:border-[#1E352B] dark:bg-[#0B1F17]">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E7DC] text-sm font-black text-[#0B1F17] dark:border-[#223D32] dark:text-white md:hidden"
                aria-label="Open menu"
              >
                ☰
              </button>
              <form onSubmit={handleGlobalSearch} className="relative w-full max-w-md">
                <input
                  value={quickSearch}
                  onChange={(e) => setQuickSearch(e.target.value)}
                  placeholder="Search places, cities, categories..."
                  className="w-full rounded-full border border-[#E2E7DC] bg-[#F3F5EE]/80 py-2 pl-4 pr-10 text-xs font-medium text-[#0B1F17] placeholder:text-[#5F6E66] focus:border-[#064E3B] focus:bg-white focus:outline-none dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                />
                <button
                  type="submit"
                  aria-label="Search"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-full bg-[#064E3B] px-2.5 py-1 text-[10px] font-extrabold text-white"
                >
                  Go
                </button>
              </form>
            </div>

            <div className="flex items-center gap-2">
              <AdminThemeSwitcher initialPreference={themePref} variant="icon" />
              <AdminNotificationBell />
              <Link
                href="/account"
                title="My Admin Account"
                className="flex items-center gap-2.5 rounded-full border border-[#E2E7DC] bg-[#F3F5EE]/60 py-1 pl-1.5 pr-3.5 transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F]"
              >
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#064E3B] text-[11px] font-black text-[#F59E0B]">
                  AL
                </span>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-extrabold leading-tight text-[#0B1F17] dark:text-white">
                    AfroLink Admin
                  </p>
                  <p className="text-[10px] font-medium leading-tight text-[#5F6E66] dark:text-[#8FA49A]">
                    MFA AAL2 · Verified
                  </p>
                </div>
              </Link>
            </div>
          </header>

          <main className="min-w-0 flex-1 rounded-3xl border border-[#E2E7DC] bg-white/80 p-4 dark:border-[#1E352B] dark:bg-[#0B1F17]/80 md:p-6">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
