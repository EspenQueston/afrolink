import React, { useRef } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { designTokens } from '@afrolink/config';
import { getDictionary, type SupportedLocale } from '@afrolink/i18n';
import type { TrustLevel } from '@afrolink/schemas';

export function MobileTrustBadge({
  trustLevel,
  locale = 'fr'
}: {
  trustLevel: TrustLevel;
  locale?: SupportedLocale;
}) {
  const dict = getDictionary(locale);
  const palette = designTokens.colors.trust[trustLevel];
  return (
    <View
      accessible
      accessibilityRole="text"
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border, borderStyle: palette.borderStyle }
      ]}
    >
      {palette.check ? (
        <Text style={[styles.badgeCheck, { color: palette.check }]} accessibilityElementsHidden importantForAccessibility="no">
          ✓
        </Text>
      ) : null}
      <Text style={[styles.badgeText, { color: palette.fg }]} numberOfLines={1}>
        {dict.trust[trustLevel]}
      </Text>
    </View>
  );
}

export function MobileSponsoredPill({ locale = 'fr' }: { locale?: SupportedLocale }) {
  const dict = getDictionary(locale);
  const { bg, fg, border, borderStyle } = designTokens.colors.sponsored;
  // Dashed gold outline, never filled: sponsoring must not look like a trust level.
  return (
    <View style={[styles.badge, styles.sponsoredBadge, { backgroundColor: bg, borderColor: border, borderStyle }]}>
      <Text style={[styles.badgeText, styles.sponsoredText, { color: fg }]}>
        {dict.common.sponsoredLabel.toUpperCase()}
      </Text>
    </View>
  );
}

export function MobileOfflineBanner({
  visible,
  locale = 'fr'
}: {
  visible: boolean;
  locale?: SupportedLocale;
}) {
  if (!visible) return null;
  const dict = getDictionary(locale);
  return (
    <View accessibilityRole="alert" style={styles.offlineBanner}>
      <Text style={styles.offlineText}>{dict.common.offlineModeBanner}</Text>
    </View>
  );
}

export function MobileDriverAddressBox({
  addressZh,
  addressTranslated,
  locale = 'fr',
  onPress,
  mapAppLabel,
  dark = false
}: {
  addressZh: string;
  addressTranslated: string;
  locale?: SupportedLocale;
  onPress?: () => void;
  mapAppLabel?: string;
  dark?: boolean;
}) {
  const dict = getDictionary(locale);
  const boxStyle = [
    styles.driverBox,
    dark && {
      backgroundColor: '#0B1F17',
      borderColor: '#10B981',
      shadowColor: '#10B981'
    }
  ];
  const content = (
    <>
      <View style={styles.driverHeadRow}>
        <Text style={[styles.driverCaption, dark && { color: '#34D399' }]}>
          {dict.common.showToDriver}
        </Text>
        {onPress ? (
          <Text style={[styles.driverMapBadge, dark && { color: '#F59E0B' }]}>
            {mapAppLabel
              ? `${locale === 'en' ? 'Open in' : 'Ouvrir dans'} ${mapAppLabel} ↗`
              : locale === 'en'
                ? 'Open in Maps ↗'
                : 'Ouvrir dans Maps ↗'}
          </Text>
        ) : null}
      </View>
      <Text selectable style={[styles.driverZh, dark && { color: '#F3F6F1' }]}>
        {addressZh}
      </Text>
      <Text style={[styles.driverTranslated, dark && { color: '#C2D1C9' }]}>
        {addressTranslated}
      </Text>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${addressTranslated} — ${locale === 'en' ? 'Open in maps' : 'Ouvrir dans une application carte'}`}
        style={({ pressed }) => [...boxStyle, pressed && { opacity: 0.88 }]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={boxStyle}>{content}</View>;
}

export function MobilePrimaryButton({
  label,
  onPress,
  variant = 'emerald'
}: {
  label: string;
  onPress: () => void;
  variant?: 'emerald' | 'gold';
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const sheen = useRef(new Animated.Value(0)).current;

  const animateIn = () => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 0.965,
        useNativeDriver: true,
        speed: 35,
        bounciness: 6
      }),
      Animated.timing(sheen, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true
      })
    ]).start();
  };

  const animateOut = () => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 22,
        bounciness: 10
      }),
      Animated.timing(sheen, {
        toValue: 0,
        duration: 320,
        useNativeDriver: true
      })
    ]).start();
  };

  const isGold = variant === 'gold';

  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        onPressIn={animateIn}
        onPressOut={animateOut}
        style={[
          styles.primaryButton,
          isGold ? styles.primaryButtonGold : styles.primaryButtonEmerald
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            styles.liquidSheenOverlay,
            { opacity: sheen.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.34] }) }
          ]}
        />
        <Text style={[styles.primaryButtonLabel, isGold ? styles.primaryButtonGoldLabel : null]}>
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  // "Tampon" badges: 2px outline, small radius, check icon on verified levels.
  badge: {
    flexShrink: 1,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 2,
    borderRadius: designTokens.radii.sm,
    paddingHorizontal: 7,
    paddingVertical: 2,
    alignSelf: 'flex-start'
  },
  badgeCheck: {
    fontSize: 12,
    fontWeight: '900',
    lineHeight: 15
  },
  badgeText: {
    flexShrink: 1,
    fontSize: 11,
    fontWeight: '700'
  },
  sponsoredBadge: {
    borderWidth: 1.5,
    borderRadius: 4,
    paddingHorizontal: 6
  },
  sponsoredText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1
  },
  offlineBanner: {
    backgroundColor: '#FFFBEB',
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
    paddingHorizontal: 16,
    paddingVertical: 10
  },
  offlineText: {
    color: '#92400E',
    fontSize: 12,
    fontWeight: '600'
  },
  driverBox: {
    backgroundColor: '#F3F5EE',
    borderWidth: 2,
    borderColor: '#064E3B',
    borderRadius: designTokens.radii.md,
    padding: 14,
    shadowColor: '#064E3B',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3
  },
  driverHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  driverMapBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: designTokens.colors.brand.primary
  },
  driverCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: designTokens.colors.neutral.textSecondary,
    textTransform: 'uppercase'
  },
  driverZh: {
    marginTop: 6,
    fontSize: 17,
    fontWeight: '800',
    color: designTokens.colors.neutral.textPrimary
  },
  driverTranslated: {
    marginTop: 4,
    fontSize: 13,
    color: designTokens.colors.neutral.textSecondary
  },
  primaryButton: {
    minHeight: designTokens.touchTargetMinPx,
    borderRadius: designTokens.radii.md,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12,
    overflow: 'hidden',
    shadowColor: '#0B1F17',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4
  },
  primaryButtonEmerald: {
    backgroundColor: designTokens.colors.brand.primary,
    borderColor: '#F59E0B'
  },
  primaryButtonGold: {
    backgroundColor: '#F59E0B',
    borderColor: '#064E3B'
  },
  liquidSheenOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '52%',
    backgroundColor: '#FFFFFF'
  },
  primaryButtonLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800'
  },
  primaryButtonGoldLabel: {
    color: '#0B1F17'
  }
});
