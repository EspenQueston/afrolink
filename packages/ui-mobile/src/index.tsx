import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
        { backgroundColor: palette.bg, borderColor: palette.border }
      ]}
    >
      <Text style={[styles.badgeText, { color: palette.fg }]}>
        {dict.trust[trustLevel]}
      </Text>
    </View>
  );
}

export function MobileSponsoredPill({ locale = 'fr' }: { locale?: SupportedLocale }) {
  const dict = getDictionary(locale);
  const { bg, fg, border } = designTokens.colors.sponsored;
  return (
    <View style={[styles.badge, { backgroundColor: bg, borderColor: border }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{dict.common.sponsoredLabel}</Text>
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
  locale = 'fr'
}: {
  addressZh: string;
  addressTranslated: string;
  locale?: SupportedLocale;
}) {
  const dict = getDictionary(locale);
  return (
    <View style={styles.driverBox}>
      <Text style={styles.driverCaption}>{dict.common.showToDriver}</Text>
      <Text selectable style={styles.driverZh}>
        {addressZh}
      </Text>
      <Text style={styles.driverTranslated}>{addressTranslated}</Text>
    </View>
  );
}

export function MobilePrimaryButton({
  label,
  onPress
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={styles.primaryButton}
    >
      <Text style={styles.primaryButtonLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  badge: {
    borderWidth: 1,
    borderRadius: designTokens.radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: 'flex-start'
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600'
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
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: designTokens.colors.neutral.border,
    borderRadius: designTokens.radii.md,
    padding: 14
  },
  driverCaption: {
    fontSize: 11,
    fontWeight: '700',
    color: designTokens.colors.neutral.textSecondary,
    textTransform: 'uppercase'
  },
  driverZh: {
    marginTop: 6,
    fontSize: 20,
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
    backgroundColor: designTokens.colors.brand.primary,
    borderRadius: designTokens.radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    paddingVertical: 12
  },
  primaryButtonLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700'
  }
});
