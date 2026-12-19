'use client';

import React from 'react';
import type { ThemePreference } from '@afrolink/config';
import type { PublicLocale } from '@afrolink/i18n';
import { useTheme } from '@/components/theme-provider';

function ThemeGlyph({ mode, className = 'h-3.5 w-3.5' }: { mode: ThemePreference; className?: string }) {
  const base = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true as const
  };

  if (mode === 'light') {
    return (
      <svg {...base}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    );
  }
  if (mode === 'dark') {
    return (
      <svg {...base}>
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    );
  }
  return (
    <svg {...base}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  );
}

/**
 * Three-way AfroLink appearance selector: Light / System / Dark.
 * Supports a compact header pill and a labeled panel variant (drawer, footer, account).
 */
export function ThemeSwitcher({
  locale = 'fr',
  variant = 'compact',
  tone = 'surface'
}: {
  locale?: PublicLocale;
  variant?: 'compact' | 'labeled' | 'icon';
  tone?: 'surface' | 'darkFooter';
}) {
  const { preference, resolvedTheme, setPreference } = useTheme();

  const labels: Record<ThemePreference, string> =
    locale === 'en'
      ? { light: 'Light', system: 'System', dark: 'Dark' }
      : { light: 'Clair', system: 'Système', dark: 'Sombre' };

  const groupLabel = locale === 'en' ? 'Appearance theme' : 'Thème d’affichage';
  const options: ThemePreference[] = ['light', 'system', 'dark'];

  if (variant === 'icon') {
    const nextMode: ThemePreference = resolvedTheme === 'dark' ? 'light' : 'dark';
    const tooltipText =
      locale === 'en'
        ? nextMode === 'dark'
          ? 'Dark mode'
          : 'Light mode'
        : nextMode === 'dark'
          ? 'Mode sombre'
          : 'Mode clair';

    return (
      <div className="group relative inline-flex">
        <button
          type="button"
          onClick={() => setPreference(nextMode)}
          aria-label={tooltipText}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] text-[#064E3B] transition hover:border-[#064E3B] hover:bg-white dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F59E0B] dark:hover:border-[#34D399]"
        >
          <ThemeGlyph mode={resolvedTheme === 'dark' ? 'dark' : 'light'} className="h-4 w-4" />
        </button>
        <span
          role="tooltip"
          className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-lg bg-[#0B1F17] px-2.5 py-1 text-[11px] font-bold text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 dark:border dark:border-[#223D32] dark:bg-[#12271F]"
        >
          {tooltipText}
        </span>
      </div>
    );
  }

  const containerClass =
    tone === 'darkFooter'
      ? 'inline-flex items-center rounded-lg border border-white/15 bg-white/5 p-0.5'
      : 'inline-flex items-center rounded-lg border border-[#E2E7DC] bg-[#F3F5EE] p-0.5 dark:border-[#223D32] dark:bg-[#0D1F18]';

  return (
    <div role="group" aria-label={groupLabel} className={containerClass}>
      {options.map((mode) => {
        const active = preference === mode;
        const activeClass =
          tone === 'darkFooter'
            ? 'bg-[#064E3B] text-white shadow-sm'
            : 'bg-white text-[#064E3B] shadow-sm dark:bg-[#064E3B] dark:text-white';
        const idleClass =
          tone === 'darkFooter'
            ? 'text-slate-300 hover:text-white'
            : 'text-[#5F6E66] hover:text-[#0B1F17] dark:text-[#8FA49A] dark:hover:text-[#F3F6F1]';

        return (
          <button
            key={mode}
            type="button"
            onClick={() => setPreference(mode)}
            aria-pressed={active}
            aria-label={labels[mode]}
            title={labels[mode]}
            className={`inline-flex items-center justify-center gap-1.5 rounded-md font-semibold transition ${
              variant === 'labeled' ? 'px-2.5 py-1.5 text-xs' : 'h-7 w-7 text-xs'
            } ${active ? activeClass : idleClass}`}
          >
            <ThemeGlyph mode={mode} />
            {variant === 'labeled' ? <span>{labels[mode]}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
