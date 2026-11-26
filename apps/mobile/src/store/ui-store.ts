import { create } from 'zustand';
import type { PublicLocale } from '@afrolink/i18n';

interface MobileUiState {
  locale: PublicLocale;
  isOfflineSimulated: boolean;
  setLocale: (locale: PublicLocale) => void;
  setOfflineSimulated: (offline: boolean) => void;
}

export const useMobileUiStore = create<MobileUiState>((set) => ({
  locale: 'fr',
  isOfflineSimulated: false,
  setLocale: (locale) => set({ locale }),
  setOfflineSimulated: (isOfflineSimulated) => set({ isOfflineSimulated })
}));
