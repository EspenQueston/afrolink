'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  parseThemePreference,
  resolveThemePreference,
  THEME_COOKIE_NAME,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference
} from '@afrolink/config';

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setPreference: (next: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function readSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyThemeToDocument(preference: ThemePreference, resolved: ResolvedTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = resolved === 'dark';
  root.classList.toggle('dark', isDark);
  root.dataset.theme = resolved;
  root.dataset.themePref = preference;
  root.style.colorScheme = resolved;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', isDark ? '#07140F' : '#064E3B');
  }
}

function persistThemePreference(preference: ThemePreference) {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Private browsing or storage blocked; cookie still persists preference.
  }
  try {
    document.cookie = `${THEME_COOKIE_NAME}=${preference}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
  } catch {
    // Ignore cookie write failures.
  }
}

export function ThemeProvider({
  initialPreference = 'system',
  children
}: {
  initialPreference?: ThemePreference;
  children: React.ReactNode;
}) {
  const [preference, setPreferenceState] = useState<ThemePreference>(initialPreference);
  const [systemDark, setSystemDark] = useState<boolean>(false);

  // Sync with browser storage & OS color scheme immediately on mount and on live OS changes.
  useEffect(() => {
    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    const currentSystemDark = mq ? mq.matches : false;
    setSystemDark(currentSystemDark);

    // Honor localStorage if no explicit server cookie was set yet.
    let activePref = initialPreference;
    try {
      const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (stored && initialPreference === 'system') {
        const parsed = parseThemePreference(stored);
        if (parsed !== activePref) {
          activePref = parsed;
          setPreferenceState(parsed);
        }
      }
    } catch {
      // Ignore storage access errors.
    }

    applyThemeToDocument(activePref, resolveThemePreference(activePref, currentSystemDark));

    if (!mq) return;
    const onMediaChange = (event: MediaQueryListEvent) => {
      setSystemDark(event.matches);
    };
    mq.addEventListener('change', onMediaChange);

    const onStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) {
        setPreferenceState(parseThemePreference(event.newValue));
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      mq.removeEventListener('change', onMediaChange);
      window.removeEventListener('storage', onStorage);
    };
  }, [initialPreference]);

  const resolvedTheme = resolveThemePreference(preference, systemDark);

  useEffect(() => {
    applyThemeToDocument(preference, resolvedTheme);
  }, [preference, resolvedTheme]);

  const setPreference = useCallback((next: ThemePreference) => {
    const normalized = parseThemePreference(next);
    setPreferenceState(normalized);
    persistThemePreference(normalized);
    applyThemeToDocument(normalized, resolveThemePreference(normalized, readSystemDark()));
  }, []);

  const value = useMemo(
    () => ({ preference, resolvedTheme, setPreference }),
    [preference, resolvedTheme, setPreference]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      preference: 'system',
      resolvedTheme: 'light',
      setPreference: () => {}
    };
  }
  return ctx;
}
