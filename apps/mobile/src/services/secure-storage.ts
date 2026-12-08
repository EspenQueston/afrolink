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

const memoryFallback = new Map<string, string>();

export const expoSecureSessionStorage: SupportedStorage =
  Platform.OS === 'web'
    ? webStorage
    : {
        getItem: async (key: string) => {
          try {
            const val = await SecureStore.getItemAsync(key);
            return val ?? memoryFallback.get(key) ?? null;
          } catch {
            return memoryFallback.get(key) ?? null;
          }
        },
        setItem: async (key: string, value: string) => {
          memoryFallback.set(key, value);
          try {
            await SecureStore.setItemAsync(key, value);
          } catch {
            // Android Keystore can fail on some devices/restores; keep in-memory fallback without crashing.
          }
        },
        removeItem: async (key: string) => {
          memoryFallback.delete(key);
          try {
            await SecureStore.deleteItemAsync(key);
          } catch {
            // ignore
          }
        }
      };
