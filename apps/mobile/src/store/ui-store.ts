import { create } from 'zustand';
import type { PublicLocale } from '@afrolink/i18n';

export interface MobileProfile {
  email: string;
  displayName: string;
  phoneE164: string | null;
}

interface MobileUiState {
  locale: PublicLocale;
  isOfflineSimulated: boolean;
  userEmail: string | null;
  displayName: string | null;
  phoneE164: string | null;
  sessionChecked: boolean;
  setLocale: (locale: PublicLocale) => void;
  setOfflineSimulated: (offline: boolean) => void;
  setSession: (email: string, displayName: string, phoneE164?: string | null) => void;
  setProfile: (profile: MobileProfile) => void;
  setSessionChecked: (checked: boolean) => void;
  clearSession: () => void;
}

export const useMobileUiStore = create<MobileUiState>((set) => ({
  locale: 'fr',
  isOfflineSimulated: false,
  userEmail: null,
  displayName: null,
  phoneE164: null,
  sessionChecked: false,
  setLocale: (locale) => set({ locale }),
  setOfflineSimulated: (offline) => set({ isOfflineSimulated: offline }),
  setSession: (userEmail, displayName, phoneE164 = null) => set({ userEmail, displayName, phoneE164 }),
  setProfile: (p) => set({ userEmail: p.email, displayName: p.displayName, phoneE164: p.phoneE164 }),
  setSessionChecked: (sessionChecked) => set({ sessionChecked }),
  clearSession: () => set({ userEmail: null, displayName: null, phoneE164: null })
}));
