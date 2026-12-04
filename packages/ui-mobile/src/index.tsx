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
  mapAppLabel
}: {
  addressZh: string;
  addressTranslated: string;
  locale?: SupportedLocale;
  onPress?: () => void;
  mapAppLabel?: string;
}) {
  const dict = getDictionary(locale);
  const content = (
    <>
      <View style={styles.driverHeadRow}>
        <Text style={styles.driverCaption}>{dict.common.showToDriver}</Text>
        {onPress ? (
          <Text style={styles.driverMapBadge}>
            {mapAppLabel
              ? `${locale === 'en' ? 'Open in' : 'Ouvrir dans'} ${mapAppLabel} ↗`
              : locale === 'en'
                ? 'Open in Maps ↗'
                : 'Ouvrir dans Maps ↗'}
          </Text>
        ) : null}
      </View>
      <Text selectable style={styles.driverZh}>
        {addressZh}
      </Text>
      <Text style={styles.driverTranslated}>{addressTranslated}</Text>
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${addressTranslated} — ${locale === 'en' ? 'Open in maps' : 'Ouvrir dans une application carte'}`}
        style={({ pressed }) => [styles.driverBox, pressed && { opacity: 0.88 }]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.driverBox}>{content}</View>;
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
    borderWidth: 1,
    borderColor: designTokens.colors.neutral.border,
    borderRadius: designTokens.radii.md,
    padding: 14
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
