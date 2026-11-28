import React from 'react';
import { Tabs } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getDictionary } from '@afrolink/i18n';
import { useMobileUiStore } from '../../src/store/ui-store';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function tabIcon(active: IconName, inactive: IconName) {
  return ({ color, size, focused }: { color: string; size: number; focused: boolean }) => (
    <Ionicons name={focused ? active : inactive} size={size} color={color} />
  );
}

export default function MainTabsLayout() {
  const locale = useMobileUiStore((s) => s.locale);
  const dict = getDictionary(locale);

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        tabBarActiveTintColor: '#064E3B',
        tabBarInactiveTintColor: '#64748B'
      }}
    >
      <Tabs.Screen
        name="explore"
        options={{ title: dict.nav.explore, tabBarIcon: tabIcon('compass', 'compass-outline') }}
      />
      <Tabs.Screen
        name="saved"
        options={{ title: dict.nav.saved, tabBarIcon: tabIcon('heart', 'heart-outline') }}
      />
      <Tabs.Screen
        name="requests"
        options={{
          title: dict.nav.requests,
          tabBarIcon: tabIcon('document-text', 'document-text-outline')
        }}
      />
    </Tabs>
  );
}
