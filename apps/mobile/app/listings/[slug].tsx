import React, { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { formatCityLabel } from '@afrolink/config/guangdong';
import { getListingMedia } from '@afrolink/config/media';
import { buildExternalMapLinks } from '@afrolink/domain';
import { getDictionary } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';
import {
  MobileDriverAddressBox,
  MobilePrimaryButton,
  MobileSponsoredPill,
  MobileTrustBadge
} from '@afrolink/ui-mobile';
import { buildTrackedWhatsAppUrl, generateTrackingReference } from '@afrolink/utils';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import { mobileApiRequest } from '../../src/services/api';
import {
  getMapAppShortLabel,
  getStoredMobileMapApp,
  openAddressInPreferredMap,
  setStoredMobileMapApp
} from '../../src/services/maps';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

type ListingDetail = ListingPublicSummary & {
  description?: string;
  contacts?: Array<{ channel: string; displayValue: string }>;
};

export default function MobileListingDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const dict = getDictionary(locale);

  const snapshotItem = useMemo<ListingDetail | null>(
    () => PILOT_LISTINGS_SNAPSHOT[locale === 'en' ? 'en' : 'fr'].find((l) => l.slug === slug) ?? null,
    [slug, locale]
  );
  const [listing, setListing] = useState<ListingDetail | null>(snapshotItem);
  const [isLive, setIsLive] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [preferredMap, setPreferredMap] = useState<'amap' | 'baidu' | 'apple' | 'google' | null>(null);

  useEffect(() => {
    void getStoredMobileMapApp().then(setPreferredMap);
  }, []);

  useEffect(() => {
    setListing(snapshotItem);
    setIsLive(false);
    if (!slug) return;
    void mobileApiRequest<{ item?: ListingDetail }>(
      `/catalog/listings/${encodeURIComponent(slug)}?locale=${locale}`
    )
      .then((res) => {
        if (res.ok && res.data.item) {
          setListing(res.data.item);
          setIsLive(true);
        }
      })
      .catch(() => {});
  }, [slug, locale, snapshotItem]);

  const trackingRef = useMemo(() => generateTrackingReference('AFL'), [slug]);

  if (!listing) {
    return (
      <View style={[styles.unavailable, { backgroundColor: tc.sand }]}>
        <Text style={[styles.title, { color: tc.ink }]}>
          {locale === 'fr' ? 'Fiche indisponible' : 'Listing unavailable'}
        </Text>
        <Text style={[styles.desc, { color: tc.textSecondary }]}>
          {locale === 'fr'
            ? 'Cette fiche n’est pas enregistrée sur l’appareil. Reconnectez-vous à Internet pour l’afficher.'
            : 'This listing is not saved on this device. Reconnect to the Internet to view it.'}
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={[styles.secondaryBtn, { borderColor: tc.line, backgroundColor: tc.white, flex: 0, paddingHorizontal: 16 }]}
          accessibilityRole="button"
        >
          <Text style={[styles.secondaryText, { color: tc.ink }]}>{locale === 'fr' ? '← Retour' : '← Back'}</Text>
        </Pressable>
      </View>
    );
  }

  const media = getListingMedia(listing.categoryKey);
  const mapLinks = buildExternalMapLinks({
    name: listing.officialName,
    addressZh: listing.addressZh,
    wgs84: listing.coordinatesWgs84,
    gcj02: listing.coordinatesGcj02 ?? undefined
  });
  const waNumber = listing.contacts?.find((c) => c.channel === 'whatsapp')?.displayValue ?? null;

  const handleSaveFavorite = async () => {
    try {
      const res = await mobileApiRequest('/favorites', {
        method: 'POST',
        idempotencyPrefix: 'mob-fav',
        body: { listingId: listing.id, collectionName: 'Mobile' }
      });
      setSavedMsg(
        res.ok
          ? locale === 'en'
            ? 'Saved to your favorites.'
            : 'Enregistré dans vos favoris.'
          : res.status === 401
            ? locale === 'en'
              ? 'Sign in first in Account.'
              : 'Connectez-vous d’abord dans Compte.'
            : locale === 'en'
              ? 'Could not save.'
              : 'Erreur enregistrement.'
      );
    } catch {
      setSavedMsg(locale === 'en' ? 'Offline — retry when connected.' : 'Hors ligne — réessayez avec connexion.');
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <ScrollView contentContainerStyle={[styles.container, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.hero}>
          <Image
            source={{ uri: media.imageUrl }}
            style={styles.heroImage}
            resizeMode="cover"
            accessibilityLabel={locale === 'fr' ? media.altFr : media.altEn}
          />
          <Pressable
            onPress={() => router.back()}
            style={styles.backBtn}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={locale === 'en' ? 'Back' : 'Retour'}
          >
            <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.heroLabel}>{dict.categories[listing.categoryKey]}</Text>
        </View>

        <View style={[styles.infoCard, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
          <View style={styles.badgeRow}>
            <MobileTrustBadge trustLevel={listing.trustLevel} locale={locale} />
            {listing.isSponsoredPlacement ? <MobileSponsoredPill locale={locale} /> : null}
          </View>
          <Text style={[styles.title, { color: tc.ink }]}>{listing.title}</Text>
          <Text style={[styles.meta, { color: tc.textMuted }]}>
            {formatCityLabel(listing.cityCode)} · {listing.districtName}
            {listing.nearestMetroOrLandmark ? ` · ${listing.nearestMetroOrLandmark}` : ''}
          </Text>
          {listing.lastCheckedAt ? (
            <Text style={[styles.lastChecked, { color: tc.emerald }]}>
              {locale === 'fr' ? 'Dernier contrôle : ' : 'Last checked: '}
              {new Date(listing.lastCheckedAt).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB')}
            </Text>
          ) : null}
          <Text style={[styles.desc, { color: tc.textSecondary }]}>{listing.description ?? listing.summary}</Text>
        </View>

        <MobileDriverAddressBox
          addressZh={listing.addressZh}
          addressTranslated={listing.addressTranslated}
          locale={locale}
          mapAppLabel={getMapAppShortLabel(preferredMap)}
          onPress={() =>
            void openAddressInPreferredMap(
              {
                name: listing.officialName,
                addressZh: listing.addressZh,
                wgs84: listing.coordinatesWgs84,
                gcj02: listing.coordinatesGcj02
              },
              locale,
              { onPreferredChange: setPreferredMap }
            )
          }
        />

        {savedMsg ? (
          <Text style={[styles.toast, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>{savedMsg}</Text>
        ) : null}

        {waNumber ? (
          <MobilePrimaryButton
            label={`WhatsApp (${trackingRef})`}
            onPress={() => {
              void mobileApiRequest('/analytics/events', {
                method: 'POST',
                idempotencyPrefix: 'mob-evt',
                body: {
                  name: 'contact_action_clicked',
                  listingId: listing.id,
                  properties: { channel: 'whatsapp', eventSource: 'mobile_click', trackingRef }
                }
              }).catch(() => {});
              void Linking.openURL(
                buildTrackedWhatsAppUrl(
                  waNumber,
                  trackingRef,
                  `Bonjour, contact AfroLink concernant ${listing.title}`
                )
              );
            }}
          />
        ) : (
          <Text style={[styles.contactNote, { backgroundColor: tc.white, borderColor: tc.line, color: tc.textSecondary }]}>
            {isLive
              ? locale === 'fr'
                ? 'Aucun contact WhatsApp public pour cette fiche. Utilisez « Demander un devis ».'
                : 'No public WhatsApp contact for this listing. Use “Request a quote”.'
              : locale === 'fr'
                ? 'Coordonnées affichées une fois connecté à Internet.'
                : 'Contact details appear once you are online.'}
          </Text>
        )}

        <View style={styles.actionRow}>
          <Pressable
            onPress={() => {
              setPreferredMap('amap');
              void setStoredMobileMapApp('amap');
              void Linking.openURL(mapLinks.amapGaodeUrl);
            }}
            style={[styles.secondaryBtn, { backgroundColor: tc.white, borderColor: preferredMap === 'amap' ? tc.emerald : tc.line }]}
            accessibilityRole="button"
          >
            <Text style={[styles.secondaryText, { color: tc.ink }]}>Amap</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setPreferredMap('baidu');
              void setStoredMobileMapApp('baidu');
              void Linking.openURL(mapLinks.baiduMapsUrl);
            }}
            style={[styles.secondaryBtn, { backgroundColor: tc.white, borderColor: preferredMap === 'baidu' ? tc.emerald : tc.line }]}
            accessibilityRole="button"
          >
            <Text style={[styles.secondaryText, { color: tc.ink }]}>Baidu</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setPreferredMap('apple');
              void setStoredMobileMapApp('apple');
              void Linking.openURL(mapLinks.appleMapsUrl);
            }}
            style={[styles.secondaryBtn, { backgroundColor: tc.white, borderColor: preferredMap === 'apple' ? tc.emerald : tc.line }]}
            accessibilityRole="button"
          >
            <Text style={[styles.secondaryText, { color: tc.ink }]}>Apple</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              setPreferredMap('google');
              void setStoredMobileMapApp('google');
              void Linking.openURL(mapLinks.googleMapsUrl);
            }}
            style={[styles.secondaryBtn, { backgroundColor: tc.white, borderColor: preferredMap === 'google' ? tc.emerald : tc.line }]}
            accessibilityRole="button"
          >
            <Text style={[styles.secondaryText, { color: tc.ink }]}>Google</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={() => void handleSaveFavorite()}
          style={[styles.secondaryBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
          accessibilityRole="button"
        >
          <Ionicons name="heart-outline" size={15} color={tc.emerald} />
          <Text style={[styles.secondaryText, { color: tc.ink }]}>
            {locale === 'en' ? 'Save to Favorites' : 'Enregistrer dans mes Favoris'}
          </Text>
        </Pressable>

        <Pressable
          onPress={() =>
            router.push({
              pathname: '/requests/new',
              params: { city: listing.cityCode }
            })
          }
          style={styles.ctaQuote}
          accessibilityRole="button"
        >
          <Text style={styles.ctaQuoteText}>
            {locale === 'fr' ? 'Demander un devis (max 2 partenaires)' : 'Request a quote (max 2 partners)'}
          </Text>
        </Pressable>

        {/* Native Trust & Trip Actions */}
        <View style={styles.actionRow}>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/trips/new',
                params: { listingId: listing.id, listingTitle: listing.title }
              })
            }
            style={[styles.secondaryBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
            accessibilityRole="button"
          >
            <Ionicons name="map-outline" size={14} color={tc.emerald} />
            <Text style={[styles.secondaryText, { color: tc.ink }]}>
              {locale === 'en' ? 'Add to Trip' : 'Sourcing Trip'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/reviews/new',
                params: { slug: listing.slug, listingId: listing.id, title: listing.title }
              })
            }
            style={[styles.secondaryBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
            accessibilityRole="button"
          >
            <Ionicons name="star-outline" size={14} color={colors.gold} />
            <Text style={[styles.secondaryText, { color: tc.ink }]}>
              {locale === 'en' ? 'Write review' : 'Laisser un avis'}
            </Text>
          </Pressable>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/report/new',
                params: { targetType: 'listing', targetId: listing.id, title: listing.title }
              })
            }
            style={[styles.secondaryBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
            accessibilityRole="button"
          >
            <Ionicons name="flag-outline" size={14} color={tc.alert} />
            <Text style={[styles.secondaryText, { color: tc.alert }]}>
              {locale === 'en' ? 'Report' : 'Signaler'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { paddingHorizontal: 14, gap: 12, flexGrow: 1 },
  unavailable: { flex: 1, padding: 24, gap: 12, justifyContent: 'center' },
  hero: { height: 200, borderRadius: 16, overflow: 'hidden', backgroundColor: '#0B1F17' },
  heroImage: { width: '100%', height: '100%' },
  backBtn: {
    position: 'absolute',
    top: 12,
    left: 12,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(11,31,23,0.6)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  heroLabel: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    backgroundColor: 'rgba(6,78,59,0.9)',
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden'
  },
  infoCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderTopWidth: 3,
    padding: 14,
    gap: 8
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  title: { fontSize: 19, fontWeight: '800' },
  meta: { fontSize: 12, fontWeight: '600' },
  lastChecked: { fontSize: 12, fontWeight: '700' },
  desc: { fontSize: 13, lineHeight: 19 },
  contactNote: {
    fontSize: 12,
    borderWidth: 1,
    padding: 10,
    borderRadius: 10
  },
  toast: {
    fontSize: 12,
    fontWeight: '700',
    padding: 10,
    borderRadius: 10
  },
  actionRow: { flexDirection: 'row', gap: 8 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 6
  },
  secondaryText: { fontSize: 12, fontWeight: '700' },
  ctaQuote: {
    backgroundColor: '#F59E0B',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center'
  },
  ctaQuoteText: { fontSize: 13, fontWeight: '800', color: '#0B1F17' }
});
