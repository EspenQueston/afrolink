'use client';

import { isPreferredMapApp, type PreferredMapApp } from '@afrolink/domain';

const STORAGE_KEY = 'afl_preferred_map_app';

export function getStoredPreferredMapApp(): PreferredMapApp | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return isPreferredMapApp(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function setStoredPreferredMapApp(app: PreferredMapApp): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, app);
  } catch {
    // Ignore storage quota / private mode errors
  }
}
