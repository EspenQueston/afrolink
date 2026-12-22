import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StatusBar, Text, View } from 'react-native';

// Hermes (Android/iOS) does not define globalThis.crypto.getRandomValues by default.
// Ensure a safe polyfill is present at module boot for any UI / tracking / SDK call.
if (typeof globalThis.crypto === 'undefined') {
  (globalThis as unknown as { crypto: { getRandomValues: <T extends ArrayBufferView>(arr: T) => T } }).crypto = {
    getRandomValues<T extends ArrayBufferView>(arr: T): T {
      const view = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
      for (let i = 0; i < view.length; i++) {
        view[i] = Math.floor(Math.random() * 256);
      }
      return arr;
    }
  };
} else if (typeof globalThis.crypto.getRandomValues !== 'function') {
  (globalThis.crypto as unknown as { getRandomValues: <T extends ArrayBufferView>(arr: T) => T }).getRandomValues =
    function getRandomValues<T extends ArrayBufferView>(arr: T): T {
      const view = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
      for (let i = 0; i < view.length; i++) {
        view[i] = Math.floor(Math.random() * 256);
      }
      return arr;
    };
}
import { Stack, useRouter, type ErrorBoundaryProps } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MobileLocationPromptModal } from '../src/components/location-prompt-modal';
import { MobileNotificationPromptModal } from '../src/components/mobile-notification-prompt';
import { WebPhoneFrame } from '../src/components/web-phone-frame';
import { useLiveForegroundSync } from '../src/hooks/use-live-sync';
import { restoreSession } from '../src/services/auth';
import { registerForPushNotificationsAsync, resolveNotificationTargetRoute } from '../src/services/push';
import { useMobileUiStore } from '../src/store/ui-store';
import { useAppTheme } from '../src/theme';

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: '#F3F5EE',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        gap: 14
      }}
    >
      <Text style={{ fontSize: 18, fontWeight: '900', color: '#0B1F17', textAlign: 'center' }}>
        AfroLink
      </Text>
      <Text style={{ fontSize: 13, color: '#4B5B53', textAlign: 'center' }}>
        {error?.message || 'Une erreur temporaire est survenue.'}
      </Text>
      <Pressable
        onPress={retry}
        style={{
          backgroundColor: '#064E3B',
          paddingHorizontal: 22,
          paddingVertical: 12,
          borderRadius: 999
        }}
      >
        <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>Réessayer / Retry</Text>
      </Pressable>
    </View>
  );
}

export default function MobileRootLayout() {
  const router = useRouter();
  const { isDark, colors: themeColors } = useAppTheme();
  const hydrateThemePreference = useMobileUiStore((s) => s.hydrateThemePreference);
  const hydrateUserLocation = useMobileUiStore((s) => s.hydrateUserLocation);
  const userEmail = useMobileUiStore((s) => s.userEmail);
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60_000,
            gcTime: 1000 * 60 * 60 * 24 // Conservation 24h pour consultation hors ligne limitée
          }
        }
      })
  );

  // Keep people signed in and restore saved theme & location preferences at launch.
  useEffect(() => {
    void restoreSession();
    void hydrateThemePreference();
    void hydrateUserLocation();
  }, [hydrateThemePreference, hydrateUserLocation]);

  // Re-sync session & profile whenever returning from Web or background.
  useLiveForegroundSync(restoreSession);

  // Register push token automatically once signed in.
  useEffect(() => {
    if (!userEmail) return;
    void registerForPushNotificationsAsync();
  }, [userEmail]);

  // Deep-link to native screen when the user taps a push notification.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    try {
      const sub = Notifications.addNotificationResponseReceivedListener((response) => {
        try {
          const target = resolveNotificationTargetRoute(
            response.notification.request.content.data as Record<string, unknown> | undefined
          );
          if (target) {
            router.push(target as never);
          }
        } catch {
          // ignore malformed deep-link payload
        }
      });
      return () => {
        try {
          sub.remove();
        } catch {
          // ignore
        }
      };
    } catch {
      return undefined;
    }
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={themeColors.sand}
      />
      <WebPhoneFrame>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: themeColors.sand }
          }}
        />
        <MobileLocationPromptModal />
        <MobileNotificationPromptModal />
      </WebPhoneFrame>
    </QueryClientProvider>
  );
}
