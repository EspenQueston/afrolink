import * as SecureStore from 'expo-secure-store';
import type { SupportedStorage } from '@afrolink/auth';

export const expoSecureSessionStorage: SupportedStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key)
};
