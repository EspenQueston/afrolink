import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'AfroLink',
  slug: 'afrolink',
  scheme: 'afrolink',
  version: '0.2.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  runtimeVersion: {
    policy: 'appVersion'
  },
  extra: {
    supabaseUrl:
      process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://ydrdrbovovvhigbbxwqt.supabase.co',
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:3000/api/v1',
    mapProvider: process.env.EXPO_PUBLIC_MAP_PROVIDER ?? 'osm_dev'
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.afrolink.app',
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        'AfroLink utilise ponctuellement votre position uniquement pour afficher la distance approximative vers les marchés et prestataires à Guangzhou et Foshan (aucun suivi continu).'
    }
  },
  android: {
    package: 'com.afrolink.app',
    permissions: ['ACCESS_COARSE_LOCATION']
  },
  plugins: ['expo-router', 'expo-secure-store']
};

export default config;
