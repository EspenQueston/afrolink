import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMobileUiStore } from '../store/ui-store';
import { colors, useAppTheme } from '../theme';

const ICON = require('../../assets/app-icon-small.png');

/**
 * Pure-emerald animated Auth screen matching the AfroLink PWA 1:1:
 * - Animated emerald gradient backdrop (zero gold/yellow)
 * - Minimal top bar: Back arrow to main app + Theme switcher button only
 * - Clean elevated card with generous padding
 */
export function AuthScreen({
  title,
  subtitle,
  children,
  footer
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { isDark, colors: tc } = useAppTheme();
  const themePreference = useMobileUiStore((s) => s.themePreference);
  const setThemePreference = useMobileUiStore((s) => s.setThemePreference);

  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 6000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 6000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: false
        })
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const bgColor = pulse.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: isDark
      ? ['#031912', '#064E3B', '#042F24']
      : ['#ECFDF5', '#D1FAE5', '#E6F4EF']
  });

  const orbScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12]
  });

  const goHome = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/home');
  };

  const toggleTheme = () => {
    setThemePreference(themePreference === 'dark' || (themePreference === 'system' && isDark) ? 'light' : 'dark');
  };

  return (
    <Animated.View style={[styles.root, { backgroundColor: bgColor }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.orbTop,
          {
            backgroundColor: isDark ? 'rgba(16,185,129,0.22)' : 'rgba(6,78,59,0.12)',
            transform: [{ scale: orbScale }]
          }
        ]}
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.orbBottom,
          {
            backgroundColor: isDark ? 'rgba(5,150,105,0.20)' : 'rgba(16,185,129,0.16)',
            transform: [{ scale: orbScale }]
          }
        ]}
      />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
          <Pressable
            onPress={goHome}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Retour"
            style={[
              styles.topPill,
              {
                backgroundColor: isDark ? 'rgba(7,32,23,0.78)' : 'rgba(255,255,255,0.86)',
                borderColor: isDark ? 'rgba(52,211,153,0.25)' : 'rgba(6,78,59,0.18)'
              }
            ]}
          >
            <Ionicons name="chevron-back" size={20} color={isDark ? '#A7F3D0' : colors.emerald} />
          </Pressable>

          <Pressable
            onPress={toggleTheme}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Theme"
            style={[
              styles.topPill,
              {
                backgroundColor: isDark ? 'rgba(7,32,23,0.78)' : 'rgba(255,255,255,0.86)',
                borderColor: isDark ? 'rgba(52,211,153,0.25)' : 'rgba(6,78,59,0.18)'
              }
            ]}
          >
            <Ionicons
              name={isDark ? 'sunny-outline' : 'moon-outline'}
              size={18}
              color={isDark ? '#A7F3D0' : colors.emerald}
            />
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + 24 }
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.card,
              {
                backgroundColor: isDark ? 'rgba(8,31,23,0.92)' : 'rgba(255,255,255,0.96)',
                borderColor: isDark ? 'rgba(52,211,153,0.22)' : 'rgba(6,78,59,0.14)'
              }
            ]}
          >
            <View style={styles.brandRow}>
              <Image source={ICON} style={styles.icon} />
            </View>
            <Text style={[styles.title, { color: tc.ink }]}>{title}</Text>
            {subtitle ? <Text style={[styles.subtitle, { color: tc.textSecondary }]}>{subtitle}</Text> : null}
            <View style={{ marginTop: 20 }}>{children}</View>
            {footer ? <View style={styles.footer}>{footer}</View> : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  orbTop: {
    position: 'absolute',
    top: -80,
    left: -80,
    width: 240,
    height: 240,
    borderRadius: 120
  },
  orbBottom: {
    position: 'absolute',
    bottom: -90,
    right: -70,
    width: 280,
    height: 280,
    borderRadius: 140
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8
  },
  topPill: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingTop: 8
  },
  card: {
    borderRadius: 26,
    borderWidth: 1,
    paddingHorizontal: 20,
    paddingVertical: 24,
    shadowColor: '#042F24',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.22,
    shadowRadius: 24,
    elevation: 6
  },
  brandRow: { marginBottom: 14 },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(16,185,129,0.28)'
  },
  title: { fontSize: 25, fontWeight: '800', letterSpacing: -0.4 },
  subtitle: { marginTop: 4, fontSize: 14 },
  footer: { marginTop: 22, alignItems: 'center' }
});
