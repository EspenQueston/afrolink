import { create } from 'zustand';
import type { PublicLocale } from '@afrolink/i18n';

interface MobileUiState {
  locale: PublicLocale;
  isOfflineSimulated: boolean;
  userEmail: string | null;
  displayName: string | null;
  setLocale: (locale: PublicLocale) => void;
  setOfflineSimulated: (offline: boolean) => void;
  setSession: (email: string, displayName: string) => void;
  clearSession: () => void;
}

export const useMobileUiStore = create<MobileUiState>((set) => ({
  locale: 'fr',
  isOfflineSimulated: false,
  userEmail: null,
  displayName: null,
  setLocale: (locale) => set({ locale }),
  setOfflineSimulated: (offline) => set({ isOfflineSimulated: offline }),
  setSession: (userEmail, displayName) => set({ userEmail, displayName }),
  clearSession: () => set({ userEmail: null, displayName: null })
}));
