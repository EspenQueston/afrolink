import { create } from 'zustand';
import {
  parseThemePreference,
  THEME_STORAGE_KEY,
  type ThemePreference
} from '@afrolink/config';
import type { PublicLocale } from '@afrolink/i18n';
import type { MobileUserLocation } from '../services/location';
import { expoSecureSessionStorage } from '../services/secure-storage';

export interface MobileProfile {
  email: string;
  displayName: string;
  phoneE164: string | null;
}

interface MobileUiState {
  locale: PublicLocale;
  themePreference: ThemePreference;
  isOfflineSimulated: boolean;
  userEmail: string | null;
  displayName: string | null;
  phoneE164: string | null;
  sessionChecked: boolean;
  userLocation: MobileUserLocation | null;
  setLocale: (locale: PublicLocale) => void;
  setThemePreference: (pref: ThemePreference) => void;
  hydrateThemePreference: () => Promise<void>;
  setOfflineSimulated: (offline: boolean) => void;
  setSession: (email: string, displayName: string, phoneE164?: string | null) => void;
  setProfile: (profile: MobileProfile) => void;
  setSessionChecked: (checked: boolean) => void;
  setUserLocation: (loc: MobileUserLocation | null) => void;
  clearSession: () => void;
}

export const useMobileUiStore = create<MobileUiState>((set) => ({
  locale: 'fr',
  themePreference: 'system',
  isOfflineSimulated: false,
  userEmail: null,
  displayName: null,
  phoneE164: null,
  sessionChecked: false,
  userLocation: null,
  setLocale: (locale) => set({ locale }),
  setThemePreference: (pref) => {
    const normalized = parseThemePreference(pref);
    set({ themePreference: normalized });
    void expoSecureSessionStorage.setItem(THEME_STORAGE_KEY, normalized);
  },
  hydrateThemePreference: async () => {
    try {
      const saved = await expoSecureSessionStorage.getItem(THEME_STORAGE_KEY);
      if (saved) {
        set({ themePreference: parseThemePreference(saved) });
      }
    } catch {
      // Fallback to system preference.
    }
  },
  setOfflineSimulated: (offline) => set({ isOfflineSimulated: offline }),
  setSession: (userEmail, displayName, phoneE164 = null) => set({ userEmail, displayName, phoneE164 }),
  setProfile: (p) => set({ userEmail: p.email, displayName: p.displayName, phoneE164: p.phoneE164 }),
  setSessionChecked: (sessionChecked) => set({ sessionChecked }),
  setUserLocation: (userLocation) => set({ userLocation }),
  clearSession: () => set({ userEmail: null, displayName: null, phoneE164: null })
}));
