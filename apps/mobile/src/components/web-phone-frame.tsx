import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { colors } from '../theme';

type DeviceKey = 'iphone15' | 'se' | 'pixel' | 'full';

const DEVICES: Record<DeviceKey, { label: string; width: number; height: number }> = {
  iphone15: { label: 'iPhone 15', width: 390, height: 812 },
  se: { label: 'SE', width: 360, height: 700 },
  pixel: { label: 'Pixel', width: 412, height: 840 },
  full: { label: 'Full', width: 0, height: 0 }
};

/**
 * On native iOS/Android or narrow mobile browsers, renders children untouched.
 * On desktop web previews (expo start --web), displays the live Expo app inside
 * an interactive smartphone frame with instant Metro Fast Refresh.
 */
export function WebPhoneFrame({ children }: { children: React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  const [device, setDevice] = useState<DeviceKey>('iphone15');

  if (Platform.OS !== 'web' || width < 520 || device === 'full') {
    return (
      <View style={styles.nativeRoot}>
        {Platform.OS === 'web' && width >= 520 ? (
          <View style={styles.fullExitBar}>
            <Pressable onPress={() => setDevice('iphone15')} style={styles.chipActive}>
              <Text style={styles.chipActiveText}>Phone Frame</Text>
            </Pressable>
          </View>
        ) : null}
        {children}
      </View>
    );
  }

  const spec = DEVICES[device];
  const frameHeight = Math.min(spec.height, Math.max(580, height - 86));

  return (
    <View style={styles.stage}>
      <View style={styles.toolbar}>
        <View style={styles.brandPill}>
          <View style={styles.liveDot} />
          <Text style={styles.brandText}>AfroLink Expo · Live Fast Refresh (v0.3.0)</Text>
        </View>
        <View style={styles.chipRow}>
          {(Object.keys(DEVICES) as DeviceKey[]).map((key) => {
            const active = device === key;
            return (
              <Pressable
                key={key}
                onPress={() => setDevice(key)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipActiveText]}>
                  {DEVICES[key].label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={[styles.bezel, { width: spec.width + 20, height: frameHeight + 20 }]}>
        <View style={[styles.screen, { width: spec.width, height: frameHeight }]}>
          <View style={styles.statusBar}>
            <Text style={styles.statusTime}>09:41</Text>
            <View style={styles.notch} />
            <Text style={styles.statusSignal}>5G</Text>
          </View>
          <View style={styles.appViewport}>{children}</View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  nativeRoot: { flex: 1 },
  fullExitBar: {
    position: 'absolute',
    top: 8,
    right: 8,
    zIndex: 999
  },
  stage: {
    flex: 1,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10
  },
  brandPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: 'rgba(6,78,59,0.55)',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.35)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.gold
  },
  brandText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '800'
  },
  chipRow: {
    flexDirection: 'row',
    gap: 6
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    backgroundColor: 'rgba(255,255,255,0.06)'
  },
  chipActive: {
    backgroundColor: colors.gold,
    borderColor: colors.gold,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999
  },
  chipText: {
    color: 'rgba(255,255,255,0.82)',
    fontSize: 11,
    fontWeight: '700'
  },
  chipActiveText: {
    color: colors.ink,
    fontSize: 11,
    fontWeight: '900'
  },
  bezel: {
    borderRadius: 44,
    backgroundColor: '#050F0B',
    padding: 10,
    borderWidth: 2,
    borderColor: 'rgba(245,158,11,0.28)',
    shadowColor: '#000000',
    shadowOpacity: 0.45,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 14 }
  },
  statusBar: {
    height: 32,
    backgroundColor: '#053A2C',
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  statusTime: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '800'
  },
  statusSignal: {
    color: colors.gold,
    fontSize: 11,
    fontWeight: '800'
  },
  notch: {
    width: 84,
    height: 16,
    borderRadius: 9,
    backgroundColor: '#050F0B'
  },
  appViewport: {
    flex: 1,
    overflow: 'hidden'
  },
  screen: {
    borderRadius: 34,
    overflow: 'hidden',
    backgroundColor: colors.sand
  }
});
