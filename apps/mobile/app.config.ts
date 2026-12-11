import type { ExpoConfig } from 'expo/config';

const EAS_PROJECT_ID = '17e4157c-9174-4b4b-90da-0bb9b8cbc381';

// Plain http:// API calls are blocked in Android release builds by default.
// Only test profiles (development/preview in eas.json) set this flag, so a laptop
// dev server such as http://172.20.10.2:3100 can be reached. Staging/production
// builds keep cleartext traffic disabled and must use an HTTPS API.
const ALLOW_CLEARTEXT_HTTP = process.env.EXPO_PUBLIC_ALLOW_CLEARTEXT_HTTP === '1';

const config: ExpoConfig = {
  name: 'AfroLink',
  slug: 'afrolink',
  owner: 'afrolink7s-team',
  scheme: 'afrolink',
  version: '0.3.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/icon.png',
  splash: {
    image: './assets/splash.png',
    resizeMode: 'contain',
    backgroundColor: '#F3F5EE'
  },
  runtimeVersion: {
    policy: 'appVersion'
  },
  updates: {
    url: `https://u.expo.dev/${EAS_PROJECT_ID}`
  },
  web: {
    bundler: 'metro',
    favicon: './assets/app-icon-small.png'
  },
  extra: {
    eas: {
      projectId: EAS_PROJECT_ID
    },
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://localhost:3100/api/v1',
    mapProvider: process.env.EXPO_PUBLIC_MAP_PROVIDER ?? 'osm_dev'
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'com.afrolink.app',
    infoPlist: {
      NSLocationWhenInUseUsageDescription:
        'AfroLink utilise ponctuellement votre position uniquement pour calculer la distance vers les marchés, hôtels et prestataires dans le Guangdong (aucun suivi continu).',
      NSPhotoLibraryUsageDescription:
        'AfroLink accède à votre galerie photo uniquement lorsque vous choisissez une photo de profil ou une pièce justificative.',
      NSCameraUsageDescription:
        'AfroLink utilise votre appareil photo uniquement lorsque vous photographiez un document KYB, un QR Code WeChat ou une photo de fiche partenaire.'
    }
  },
  android: {
    package: 'com.afrolink.app',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: '#084133'
    },
    permissions: ['ACCESS_COARSE_LOCATION', 'ACCESS_FINE_LOCATION']
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'AfroLink utilise ponctuellement votre position pour calculer la distance vers les marchés, hôtels et partenaires du Guangdong.'
      }
    ],
    [
      'expo-image-picker',
      {
        photosPermission:
          'AfroLink accède à vos photos uniquement lorsque vous sélectionnez une photo de profil ou une pièce justificative.',
        cameraPermission:
          'AfroLink utilise votre caméra uniquement lorsque vous capturez un document KYB ou un QR Code WeChat.'
      }
    ],
    [
      'expo-notifications',
      {
        icon: './assets/app-icon-small.png',
        color: '#064E3B'
      }
    ],
    [
      'expo-build-properties',
      {
        android: { usesCleartextTraffic: ALLOW_CLEARTEXT_HTTP }
      }
    ]
  ]
};

export default config;
