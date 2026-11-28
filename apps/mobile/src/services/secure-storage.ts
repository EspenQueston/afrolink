import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { SupportedStorage } from '@afrolink/auth';

/**
 * Session storage: the encrypted keystore (Android Keystore / iOS Keychain) on devices.
 * The web preview of the app (expo start --web, development only) has no keystore and
 * falls back to localStorage.
 */
const webStorage: SupportedStorage = {
  getItem: async (key: string) => {
    try {
      return globalThis.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  },
  setItem: async (key: string, value: string) => {
    try {
      globalThis.localStorage?.setItem(key, value);
    } catch {
      // Storage blocked: the session lasts for this page only.
    }
  },
  removeItem: async (key: string) => {
    try {
      globalThis.localStorage?.removeItem(key);
    } catch {
      // ignore
    }
  }
};

export const expoSecureSessionStorage: SupportedStorage =
  Platform.OS === 'web'
    ? webStorage
    : {
        getItem: (key: string) => SecureStore.getItemAsync(key),
        setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
        removeItem: (key: string) => SecureStore.deleteItemAsync(key)
      };
