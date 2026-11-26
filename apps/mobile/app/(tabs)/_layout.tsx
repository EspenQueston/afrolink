import React from 'react';
import { Tabs } from 'expo-router';
import { getDictionary } from '@afrolink/i18n';
import { useMobileUiStore } from '../../src/store/ui-store';

export default function MainTabsLayout() {
  const locale = useMobileUiStore((s) => s.locale);
  const dict = getDictionary(locale);

  return (
    <Tabs screenOptions={{ headerShown: true }}>
      <Tabs.Screen name="explore" options={{ title: dict.nav.explore }} />
      <Tabs.Screen name="saved" options={{ title: dict.nav.saved }} />
      <Tabs.Screen name="requests" options={{ title: dict.nav.requests }} />
    </Tabs>
  );
}
