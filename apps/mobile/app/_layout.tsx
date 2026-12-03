import React, { useEffect, useState } from 'react';
import { StatusBar } from 'react-native';
import { Stack } from 'expo-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { restoreSession } from '../src/services/auth';
import { useMobileUiStore } from '../src/store/ui-store';
import { useAppTheme } from '../src/theme';

export default function MobileRootLayout() {
  const { isDark, colors: themeColors } = useAppTheme();
  const hydrateThemePreference = useMobileUiStore((s) => s.hydrateThemePreference);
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

  // Keep people signed in and restore saved theme preference (Light / Dark / System) at launch.
  useEffect(() => {
    void restoreSession();
    void hydrateThemePreference();
  }, [hydrateThemePreference]);

  return (
    <QueryClientProvider client={queryClient}>
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={themeColors.sand}
      />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: themeColors.sand }
        }}
      />
    </QueryClientProvider>
  );
}
