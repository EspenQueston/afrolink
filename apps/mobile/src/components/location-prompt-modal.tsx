import React, { useCallback, useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { GUANGDONG_CITIES } from '@afrolink/config/guangdong';
import {
  buildPresetMobileLocation,
  checkMobileLocationOff,
  detectMobileCurrentLocation,
  loadSavedMobileLocationPref,
  openDevicePermissionSettings,
  saveMobileLocationPref
} from '../services/location';
import { useMobileUiStore } from '../store/ui-store';
import { colors, radius, useAppTheme } from '../theme';

export function MobileLocationPromptModal() {
  const locale = useMobileUiStore((s) => s.locale);
  const userLocation = useMobileUiStore((s) => s.userLocation);
  const setUserLocation = useMobileUiStore((s) => s.setUserLocation);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [visible, setVisible] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationOff, setLocationOff] = useState(false);
  const [osBlocked, setOsBlocked] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Hydrate previous user location decision from persistent device storage on launch
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const saved = await loadSavedMobileLocationPref();
        if (cancelled) return;

        if (saved?.location) {
          setUserLocation(saved.location);
          setVisible(false);
          return;
        }

        if (saved?.choice === 'disabled') {
          setVisible(false);
          return;
        }

        const isOff = await checkMobileLocationOff();
        if (cancelled) return;
        setLocationOff(isOff);

        if (!isOff && Platform.OS !== 'web') {
          const res = await detectMobileCurrentLocation(locale);
          if (!cancelled && res.ok) {
            setUserLocation(res.location);
            await saveMobileLocationPref({
              choice: 'gps',
              location: res.location,
              updatedAt: new Date().toISOString()
            });
            setVisible(false);
            return;
          }
        }

        setTimeout(() => {
          if (!cancelled && !useMobileUiStore.getState().userLocation) {
            setVisible(true);
          }
        }, 650);
      } catch {
        // Never allow location hydration to crash app startup
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [locale, setUserLocation]);

  // Persist whenever location is updated elsewhere in the app
  useEffect(() => {
    if (!userLocation) return;
    setVisible(false);
    void saveMobileLocationPref({
      choice: userLocation.source === 'preset' ? 'preset' : 'gps',
      location: userLocation,
      updatedAt: userLocation.updatedAt
    });
  }, [userLocation]);

  const handleDismiss = useCallback(() => {
    setVisible(false);
    void saveMobileLocationPref({
      choice: 'disabled',
      location: null,
      updatedAt: new Date().toISOString()
    });
  }, []);

  const handleEnableGps = async () => {
    setLocating(true);
    setErrorMsg(null);
    try {
      const res = await detectMobileCurrentLocation(locale);
      if (res.ok) {
        setUserLocation(res.location);
        await saveMobileLocationPref({
          choice: 'gps',
          location: res.location,
          updatedAt: new Date().toISOString()
        });
        setVisible(false);
      } else {
        setOsBlocked(res.canAskAgain === false);
        setErrorMsg(res.message);
      }
    } finally {
      setLocating(false);
    }
  };

  if (!visible || userLocation) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleDismiss}>
      <View style={styles.backdrop}>
        <View
          style={[
            styles.card,
            { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: colors.gold }
          ]}
        >
          <View style={styles.headRow}>
            <View style={styles.iconBox}>
              <Ionicons name="location" size={20} color={colors.gold} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: tc.ink }]}>
                {isEn ? 'Your current location' : 'Votre localisation actuelle'}
              </Text>
              <Text style={[styles.sub, { color: tc.textSecondary }]}>
                {locationOff
                  ? isEn
                    ? 'Location is off. Enable GPS to see exact distances.'
                    : 'Localisation désactivée. Activez le GPS pour voir les distances.'
                  : isEn
                    ? 'See exact distance to all markets, hotels & services.'
                    : 'Affichez la distance exacte vers chaque marché, hôtel et lieu.'}
              </Text>
            </View>
            <Pressable onPress={handleDismiss} hitSlop={10} style={[styles.closeBtn, { backgroundColor: tc.sand }]}>
              <Ionicons name="close" size={16} color={tc.ink} />
            </Pressable>
          </View>

          <Pressable
            onPress={() => void handleEnableGps()}
            disabled={locating}
            style={styles.gpsBtn}
            accessibilityRole="button"
          >
            <Ionicons name="navigate" size={16} color={colors.gold} />
            <Text style={styles.gpsBtnText}>
              {locating
                ? isEn
                  ? 'Detecting GPS…'
                  : 'Détection GPS…'
                : isEn
                  ? 'Enable GPS location'
                  : 'Activer ma position GPS'}
            </Text>
          </Pressable>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          {osBlocked && Platform.OS !== 'web' ? (
            <Pressable
              onPress={() => void openDevicePermissionSettings()}
              style={[styles.gpsBtn, { backgroundColor: colors.gold }]}
              accessibilityRole="button"
            >
              <Ionicons name="settings-outline" size={16} color={colors.ink} />
              <Text style={[styles.gpsBtnText, { color: colors.ink }]}>
                {isEn ? 'Open phone settings' : 'Ouvrir les réglages du téléphone'}
              </Text>
            </Pressable>
          ) : null}

          <View style={[styles.citySection, { borderTopColor: tc.line }]}>
            <Text style={[styles.cityKicker, { color: tc.textMuted }]}>
              {isEn ? 'OR START FROM A GUANGDONG CITY' : 'OU CHOISIR UNE VILLE DU GUANGDONG'}
            </Text>
            <View style={styles.cityGrid}>
              {GUANGDONG_CITIES.map((city) => (
                <Pressable
                  key={city.code}
                  onPress={() => {
                    const preset = buildPresetMobileLocation(city.code);
                    if (preset) {
                      setUserLocation(preset);
                      setVisible(false);
                    }
                  }}
                  style={[styles.cityChip, { backgroundColor: tc.sand, borderColor: tc.line }]}
                >
                  <Text style={[styles.cityChipText, { color: tc.ink }]}>{city.name}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Pressable onPress={handleDismiss} style={styles.laterBtn}>
            <Text style={[styles.laterText, { color: tc.textMuted }]}>
              {isEn ? 'Later' : 'Plus tard'}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11,31,23,0.62)',
    justifyContent: 'center',
    padding: 16
  },
  card: {
    borderRadius: 24,
    borderWidth: 1,
    borderTopWidth: 3,
    padding: 18,
    gap: 14
  },
  headRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.emerald,
    alignItems: 'center',
    justifyContent: 'center'
  },
  title: { fontSize: 16, fontWeight: '900' },
  sub: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center'
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.emerald,
    borderRadius: radius.md,
    paddingVertical: 13
  },
  gpsBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  errorText: { color: '#DC2626', fontSize: 11, fontWeight: '700' },
  citySection: { borderTopWidth: 1, paddingTop: 12, gap: 8 },
  cityKicker: { fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  cityGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  cityChip: {
    width: '31%',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center'
  },
  cityChipText: { fontSize: 11, fontWeight: '800' },
  laterBtn: { paddingVertical: 4, alignItems: 'center' },
  laterText: { fontSize: 12, fontWeight: '700' }
});
