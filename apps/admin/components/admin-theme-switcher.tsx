'use client';

import React, { useEffect, useState } from 'react';
import {
  parseThemePreference,
  resolveThemePreference,
  THEME_COOKIE_NAME,
  THEME_STORAGE_KEY,
  type ThemePreference
} from '@afrolink/config';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function applyDocumentTheme(preference: ThemePreference, systemDark: boolean) {
  const resolved = resolveThemePreference(preference, systemDark);
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.dataset.theme = resolved;
  root.dataset.themePref = preference;
  root.style.colorScheme = resolved;
}

function Glyph({ mode }: { mode: ThemePreference }) {
  const base = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'h-3.5 w-3.5',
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

export function AdminThemeSwitcher({
  initialPreference = 'system',
  compact = false,
  variant = 'panel'
}: {
  initialPreference?: ThemePreference;
  compact?: boolean;
  variant?: 'panel' | 'icon';
}) {
  const [preference, setPreference] = useState<ThemePreference>(initialPreference);

  useEffect(() => {
    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    let activePref = initialPreference;
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (stored && initialPreference === 'system') {
        activePref = parseThemePreference(stored);
        setPreference(activePref);
      }
    } catch {
      // ignore storage errors
    }

    applyDocumentTheme(activePref, Boolean(mq?.matches));

    if (!mq) return;
    const onMediaChange = (event: MediaQueryListEvent) => {
      setPreference((curr) => {
        applyDocumentTheme(curr, event.matches);
        return curr;
      });
    };
    mq.addEventListener('change', onMediaChange);
    return () => mq.removeEventListener('change', onMediaChange);
  }, [initialPreference]);

  const select = (next: ThemePreference) => {
    setPreference(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
    try {
      document.cookie = `${THEME_COOKIE_NAME}=${next}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
    } catch {
      // ignore
    }
    const systemDark =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyDocumentTheme(next, systemDark);
  };

  const options: Array<{ id: ThemePreference; label: string }> = [
    { id: 'light', label: 'Light' },
    { id: 'system', label: 'System' },
    { id: 'dark', label: 'Dark' }
  ];

  const cycleTheme = () => {
    const order: ThemePreference[] = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(preference) + 1) % order.length]!;
    select(next);
  };

  if (variant === 'icon') {
    const currentLabel = options.find((o) => o.id === preference)?.label ?? 'System';
    return (
      <button
        type="button"
        onClick={cycleTheme}
        aria-label={`Theme: ${currentLabel}`}
        title={`Theme: ${currentLabel} (click to switch)`}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E7DC] bg-[#F3F5EE]/70 text-[#0B1F17] transition hover:border-[#064E3B] hover:text-[#064E3B] dark:border-[#223D32] dark:bg-[#12271F] dark:text-[#F59E0B] dark:hover:border-[#34D399]"
      >
        <Glyph mode={preference} />
      </button>
    );
  }

  return (
    <div className={compact ? 'border-t border-[#E2E7DC] pt-3 dark:border-white/10' : 'mt-6 border-t border-white/10 pt-4'}>
      {compact ? null : (
        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Apparence
        </p>
      )}
      <div
        role="group"
        aria-label="Thème Back-Office"
        className={`grid gap-1 rounded-xl bg-white/5 p-1 ring-1 ring-white/10 ${compact ? 'grid-cols-1' : 'grid-cols-3'}`}
      >
        {options.map((opt) => {
          const active = preference === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => select(opt.id)}
              aria-pressed={active}
              aria-label={opt.label}
              title={opt.label}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-1.5 text-[10px] font-semibold transition ${
                active
                  ? 'bg-[#064E3B] text-white shadow-sm'
                  : 'text-slate-400 hover:bg-white/10 hover:text-[#064E3B] dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <Glyph mode={opt.id} />
              {compact ? null : <span>{opt.label}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
