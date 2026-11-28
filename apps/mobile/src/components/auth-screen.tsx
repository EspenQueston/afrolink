import React from 'react';
import {
  Image,
  ImageBackground,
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
import { colors } from '../theme';

const HERO = require('../../assets/images/auth-guangzhou.jpg');
const ICON = require('../../assets/app-icon-small.png');

/** Photo banner + white sheet that overlaps it (the Ctrip-style auth frame). */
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
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <ImageBackground source={HERO} style={[styles.hero, { paddingTop: insets.top + 8 }]} resizeMode="cover">
          <View style={styles.heroShade} />
          <View style={styles.heroBar}>
            {router.canGoBack() ? (
              <Pressable onPress={() => router.back()} hitSlop={12} style={styles.back} accessibilityRole="button" accessibilityLabel="Retour">
                <Ionicons name="chevron-back" size={22} color={colors.white} />
              </Pressable>
            ) : (
              <View style={{ width: 36 }} />
            )}
            <Image source={ICON} style={styles.icon} />
            <View style={{ width: 36 }} />
          </View>
        </ImageBackground>
        <View style={styles.sheet}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
          <View style={{ marginTop: 22 }}>{children}</View>
          {footer ? <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>{footer}</View> : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.white },
  hero: { height: 210, justifyContent: 'flex-start' },
  heroShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(6,78,59,0.55)' },
  heroBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14 },
  back: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  icon: { width: 40, height: 40, borderRadius: 11, borderWidth: 1, borderColor: 'rgba(255,255,255,0.3)' },
  sheet: {
    flex: 1,
    marginTop: -36,
    backgroundColor: colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 22,
    paddingTop: 28
  },
  title: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5, color: colors.ink },
  subtitle: { marginTop: 4, fontSize: 15, color: colors.textMuted },
  footer: { marginTop: 'auto', paddingTop: 22, alignItems: 'center' }
});
