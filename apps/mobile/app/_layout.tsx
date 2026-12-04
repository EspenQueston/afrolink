import React, { useEffect, useState } from 'react';
import { Platform, StatusBar } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MobileLocationPromptModal } from '../src/components/location-prompt-modal';
import { WebPhoneFrame } from '../src/components/web-phone-frame';
import { useLiveForegroundSync } from '../src/hooks/use-live-sync';
import { restoreSession } from '../src/services/auth';
import { registerForPushNotificationsAsync, resolveNotificationTargetRoute } from '../src/services/push';
import { useMobileUiStore } from '../src/store/ui-store';
import { useAppTheme } from '../src/theme';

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
    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const target = resolveNotificationTargetRoute(
        response.notification.request.content.data as Record<string, unknown> | undefined
      );
      if (target) {
        router.push(target as never);
      }
    });
    return () => sub.remove();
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
      </WebPhoneFrame>
    </QueryClientProvider>
  );
}
