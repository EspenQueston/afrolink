import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import Ionicons from '@expo/vector-icons/Ionicons';
import { registerForPushNotificationsAsync } from '../services/push';
import { expoSecureSessionStorage } from '../services/secure-storage';
import { useMobileUiStore } from '../store/ui-store';
import { colors, radius, tactile, useAppTheme } from '../theme';

interface NativePromptState {
  dismissCount: number;
  nextAskAt: number;
  resolved?: 'granted' | 'denied';
}

const STORAGE_KEY = 'afrolink_mobile_push_prompt_v1';
const BASE_BACKOFF_MS = 24 * 60 * 60 * 1000; // 24h
const MAX_BACKOFF_MS = 14 * 24 * 60 * 60 * 1000; // 14d

function computeBackoffMs(dismissCount: number): number {
  const exp = Math.max(0, dismissCount - 1);
  return Math.min(BASE_BACKOFF_MS * Math.pow(2, exp), MAX_BACKOFF_MS);
}

async function readState(): Promise<NativePromptState> {
  try {
    const raw = await expoSecureSessionStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as NativePromptState;
  } catch {
    // ignore
  }
  return { dismissCount: 0, nextAskAt: 0 };
}

async function writeState(state: NativePromptState): Promise<void> {
  try {
    await expoSecureSessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

/**
 * Native-only (iOS & Android) Notification Permission Prompt:
 * - Never renders on Web/PWA (WebNotificationCenter handles Web/PWA).
 * - Waits briefly after app launch so it never collides with MobileLocationPromptModal.
 * - Uses the same exponential backoff (24h -> 48h -> 96h -> 14d max) on dismiss.
 * - Closes in 0ms on activation and triggers OS push permission + token sync.
 */
export function MobileNotificationPromptModal() {
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    void (async () => {
      try {
        const perm = await Notifications.getPermissionsAsync();
        if (cancelled) return;
        if (perm.status === 'granted') {
          await writeState({ dismissCount: 0, nextAskAt: Number.MAX_SAFE_INTEGER, resolved: 'granted' });
          return;
        }
        const saved = await readState();
        if (cancelled) return;
        if (saved.resolved === 'granted' || saved.resolved === 'denied' || Date.now() < saved.nextAskAt) {
          return;
        }
        // Delay 7s so location onboarding finishes first without overlapping modals
        timer = setTimeout(() => {
          if (!cancelled) setVisible(true);
        }, 7000);
      } catch {
        // Never crash app startup on devices without push services
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const handleDismiss = useCallback(() => {
    setVisible(false);
    void (async () => {
      const prev = await readState();
      const nextCount = prev.dismissCount + 1;
      await writeState({
        dismissCount: nextCount,
        nextAskAt: Date.now() + computeBackoffMs(nextCount)
      });
    })();
  }, []);

  const handleActivate = useCallback(() => {
    setVisible(false);
    void (async () => {
      const res = await registerForPushNotificationsAsync();
      await writeState({
        dismissCount: 0,
        nextAskAt: Number.MAX_SAFE_INTEGER,
        resolved: res.status === 'registered' || res.status === 'unauthenticated' ? 'granted' : 'denied'
      });
    })();
  }, []);

  if (Platform.OS === 'web' || !visible) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleDismiss}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: colors.emerald }
          ]}
        >
          <View style={styles.headRow}>
            <View style={styles.iconBox}>
              <Ionicons name="notifications" size={20} color={colors.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: tc.ink }]}>
                {isEn ? 'Stay updated in real time' : 'Alertes en temps réel'}
              </Text>
              <Text style={[styles.sub, { color: tc.textSecondary }]}>
                {isEn
                  ? 'Receive instant quote replies, encrypted messages, and platform updates.'
                  : 'Recevez vos réponses devis, messages chiffrés et nouveautés.'}
              </Text>
            </View>
            <Pressable onPress={handleDismiss} hitSlop={10} style={[styles.closeBtn, { backgroundColor: tc.sand }]}>
              <Ionicons name="close" size={16} color={tc.ink} />
            </Pressable>
          </View>

          <View style={styles.actions}>
            <Pressable
              onPress={handleActivate}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primaryBtn, pressed && tactile.buttonPressed]}
            >
              <Ionicons name="notifications-outline" size={16} color={colors.gold} />
              <Text style={styles.primaryBtnText}>
                {isEn ? 'Enable notifications' : 'Activer les notifications'}
              </Text>
            </Pressable>
            <Pressable
              onPress={handleDismiss}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.laterBtn,
                { borderColor: tc.line },
                pressed && tactile.cardPressed
              ]}
            >
              <Text style={[styles.laterText, { color: tc.textMuted }]}>
                {isEn ? 'Later' : 'Plus tard'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11,31,23,0.58)',
    justifyContent: 'flex-end',
    padding: 16,
    paddingBottom: 28
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    borderTopWidth: 3,
    padding: 16,
    gap: 14
  },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.emerald,
    alignItems: 'center',
    justifyContent: 'center'
  },
  title: { fontSize: 15.5, fontWeight: '900' },
  sub: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center'
  },
  actions: { flexDirection: 'row', gap: 8 },
  primaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.emerald,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  laterBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  laterText: { fontSize: 12.5, fontWeight: '700' }
});
