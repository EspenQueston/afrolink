import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getAppDictionary } from '../../src/i18n';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, shadow, useAppTheme } from '../../src/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_ICONS: Record<string, [IconName, IconName]> = {
  home: ['home', 'home-outline'],
  explore: ['compass', 'compass-outline'],
  requests: ['add', 'add'],
  planner: ['map', 'map-outline'],
  me: ['person', 'person-outline']
};

const VISIBLE = ['home', 'explore', 'requests', 'planner', 'me'];

/** Bottom bar: four tabs + a raised centre "Quote" button (1:1 parity with PWA). */
function AfroLinkTabBar({ state, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const isEn = locale === 'en';
  const { colors: themeColors } = useAppTheme();
  const t = getAppDictionary(locale).tabs;
  const labels: Record<string, string> = {
    home: t.home,
    explore: isEn ? 'Explore' : 'Explorer',
    requests: t.quote,
    planner: isEn ? 'Planner' : 'Itinéraire',
    me: t.me
  };

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: themeColors.white,
          borderTopColor: themeColors.line,
          paddingBottom: Math.max(insets.bottom, 8)
        }
      ]}
    >
      {state.routes
        .filter((r) => VISIBLE.includes(r.name))
        .sort((a, b) => VISIBLE.indexOf(a.name) - VISIBLE.indexOf(b.name))
        .map((route) => {
          const focused = state.routes[state.index]?.key === route.key;
          const [active, inactive] = TAB_ICONS[route.name] ?? ['ellipse', 'ellipse-outline'];
          const onPress = () => {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          };
          if (route.name === 'requests') {
            return (
              <Pressable key={route.key} onPress={onPress} style={styles.item} accessibilityRole="button" accessibilityLabel={labels[route.name]}>
                <View
                  style={[
                    styles.centre,
                    shadow.float,
                    { borderColor: themeColors.white },
                    focused && { backgroundColor: colors.emeraldDeep }
                  ]}
                >
                  <Ionicons name="add" size={28} color="#FFFFFF" />
                </View>
                <Text
                  style={[
                    styles.label,
                    styles.centreLabel,
                    { color: focused ? themeColors.emerald : themeColors.textMuted },
                    focused && styles.labelActive
                  ]}
                >
                  {labels[route.name]}
                </Text>
              </Pressable>
            );
          }
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={styles.item}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={labels[route.name]}
            >
              <Ionicons name={focused ? active : inactive} size={24} color={focused ? themeColors.emerald : themeColors.textMuted} />
              <Text
                style={[
                  styles.label,
                  { color: focused ? themeColors.emerald : themeColors.textMuted },
                  focused && styles.labelActive
                ]}
              >
                {labels[route.name]}
              </Text>
            </Pressable>
          );
        })}
    </View>
  );
}

export default function MainTabsLayout() {
  return (
    <Tabs tabBar={(props) => <AfroLinkTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="explore" />
      <Tabs.Screen name="requests" />
      <Tabs.Screen name="planner" />
      <Tabs.Screen name="me" />
      <Tabs.Screen name="guides" options={{ href: null }} />
      <Tabs.Screen name="saved" options={{ href: null }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingTop: 6,
    ...Platform.select({
      ios: { shadowColor: '#0B1F17', shadowOpacity: 0.06, shadowRadius: 10, shadowOffset: { width: 0, height: -4 } },
      android: { elevation: 12 }
    })
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 2 },
  label: { fontSize: 11, fontWeight: '600', color: colors.textMuted },
  labelActive: { color: colors.emerald, fontWeight: '800' },
  centre: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.emerald,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
    borderWidth: 4,
    borderColor: colors.white
  },
  centreLabel: { marginTop: 0 }
});
