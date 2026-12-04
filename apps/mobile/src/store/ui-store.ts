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
  countryCode?: string | null;
  avatarUrl?: string | null;
  preferredChannel?: 'whatsapp' | 'wechat' | 'phone' | 'email';
}

const LOCATION_STORAGE_KEY = 'afrolink_mobile_user_location_v1';

interface MobileUiState {
  locale: PublicLocale;
  themePreference: ThemePreference;
  isOfflineSimulated: boolean;
  userEmail: string | null;
  displayName: string | null;
  phoneE164: string | null;
  countryCode: string | null;
  avatarUrl: string | null;
  preferredChannel: 'whatsapp' | 'wechat' | 'phone' | 'email';
  sessionChecked: boolean;
  userLocation: MobileUserLocation | null;
  setLocale: (locale: PublicLocale) => void;
  setThemePreference: (pref: ThemePreference) => void;
  hydrateThemePreference: () => Promise<void>;
  hydrateUserLocation: () => Promise<void>;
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
  countryCode: null,
  avatarUrl: null,
  preferredChannel: 'whatsapp',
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
  hydrateUserLocation: async () => {
    try {
      const raw = await expoSecureSessionStorage.getItem(LOCATION_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<MobileUserLocation>;
      if (
        typeof parsed.lat === 'number' &&
        typeof parsed.lng === 'number' &&
        typeof parsed.label === 'string'
      ) {
        set({
          userLocation: {
            lat: parsed.lat,
            lng: parsed.lng,
            accuracyMeters: parsed.accuracyMeters ?? null,
            label: parsed.label,
            source: parsed.source === 'gps' ? 'gps' : 'preset',
            updatedAt: parsed.updatedAt ?? new Date().toISOString()
          }
        });
      }
    } catch {
      // Ignore malformed stored location
    }
  },
  setOfflineSimulated: (offline) => set({ isOfflineSimulated: offline }),
  setSession: (userEmail, displayName, phoneE164 = null) => set({ userEmail, displayName, phoneE164 }),
  setProfile: (p) =>
    set((prev) => ({
      userEmail: p.email,
      displayName: p.displayName,
      phoneE164: p.phoneE164,
      countryCode: p.countryCode !== undefined ? p.countryCode : prev.countryCode,
      avatarUrl: p.avatarUrl !== undefined ? p.avatarUrl : prev.avatarUrl,
      preferredChannel: p.preferredChannel ?? prev.preferredChannel
    })),
  setSessionChecked: (sessionChecked) => set({ sessionChecked }),
  setUserLocation: (userLocation) => {
    set({ userLocation });
    if (userLocation) {
      void expoSecureSessionStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(userLocation));
    } else {
      void expoSecureSessionStorage.removeItem(LOCATION_STORAGE_KEY);
    }
  },
  clearSession: () =>
    set({
      userEmail: null,
      displayName: null,
      phoneE164: null,
      countryCode: null,
      avatarUrl: null,
      preferredChannel: 'whatsapp'
    })
}));
