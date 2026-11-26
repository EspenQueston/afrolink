import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'AfroLink',
  slug: 'afrolink',
  scheme: 'afrolink',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  runtimeVersion: {
    policy: 'appVersion'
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
