import React, { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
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
import { useMobileUiStore } from '../../src/store/ui-store';

type ListingDetail = ListingPublicSummary & {
  description?: string;
  contacts?: Array<{ channel: string; displayValue: string }>;
};

export default function MobileListingDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const locale = useMobileUiStore((s) => s.locale);
  const dict = getDictionary(locale);

  // Offline: start from the pilot snapshot for this slug (never from another listing).
  const snapshotItem = useMemo<ListingDetail | null>(
    () => PILOT_LISTINGS_SNAPSHOT[locale === 'en' ? 'en' : 'fr'].find((l) => l.slug === slug) ?? null,
    [slug, locale]
  );
  const [listing, setListing] = useState<ListingDetail | null>(snapshotItem);
  const [isLive, setIsLive] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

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
      <View style={styles.unavailable}>
        <Text style={styles.title}>
          {locale === 'fr' ? 'Fiche indisponible' : 'Listing unavailable'}
        </Text>
        <Text style={styles.desc}>
          {locale === 'fr'
            ? 'Cette fiche n’est pas enregistrée sur l’appareil. Reconnectez-vous à Internet pour l’afficher.'
            : 'This listing is not saved on this device. Reconnect to the Internet to view it.'}
        </Text>
        <Pressable onPress={() => router.back()} style={styles.secondaryBtn} accessibilityRole="button">
          <Text style={styles.secondaryText}>{locale === 'fr' ? '← Retour' : '← Back'}</Text>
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
  // Only real, published WhatsApp contacts from the API; never a placeholder number.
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
          ? 'Enregistré dans vos favoris ♥'
          : res.status === 401
            ? 'Connectez-vous d’abord dans Compte.'
            : 'Erreur enregistrement.'
      );
    } catch {
      setSavedMsg('Hors ligne — réessayez avec connexion.');
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.hero}>
        <Image
          source={{ uri: media.imageUrl }}
          style={styles.heroImage}
          resizeMode="cover"
          accessibilityLabel={locale === 'fr' ? media.altFr : media.altEn}
        />
        <Text style={styles.heroLabel}>{dict.categories[listing.categoryKey]}</Text>
      </View>

      <View style={styles.badgeRow}>
        <MobileTrustBadge trustLevel={listing.trustLevel} locale={locale} />
        {listing.isSponsoredPlacement ? <MobileSponsoredPill locale={locale} /> : null}
      </View>
      <Text style={styles.title}>{listing.title}</Text>
      <Text style={styles.meta}>
        {listing.cityCode === 'guangzhou' ? 'Guangzhou' : 'Foshan'} · {listing.districtName}
        {listing.nearestMetroOrLandmark ? ` · ${listing.nearestMetroOrLandmark}` : ''}
      </Text>
      {listing.lastCheckedAt ? (
        <Text style={styles.lastChecked}>
          {locale === 'fr' ? 'Dernier contrôle : ' : 'Last checked: '}
          {new Date(listing.lastCheckedAt).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB')}
        </Text>
      ) : null}
      <Text style={styles.desc}>{listing.description ?? listing.summary}</Text>

      <MobileDriverAddressBox
        addressZh={listing.addressZh}
        addressTranslated={listing.addressTranslated}
        locale={locale}
      />

      {savedMsg ? <Text style={styles.toast}>{savedMsg}</Text> : null}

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
        <Text style={styles.contactNote}>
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
          onPress={() => void Linking.openURL(mapLinks.amapGaodeUrl)}
          style={styles.secondaryBtn}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>Amap (高德)</Text>
        </Pressable>
        <Pressable
          onPress={() => void Linking.openURL(mapLinks.googleMapsUrl)}
          style={styles.secondaryBtn}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>Google Maps</Text>
        </Pressable>
        <Pressable
          onPress={() => void handleSaveFavorite()}
          style={styles.secondaryBtn}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>♡ Favori</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => router.push('/(tabs)/requests')}
        style={styles.ctaQuote}
        accessibilityRole="button"
      >
        <Text style={styles.ctaQuoteText}>
          {locale === 'fr' ? 'Demander un devis (max 2 partenaires)' : 'Request a quote (max 2 partners)'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: '#FFFFFF', flexGrow: 1 },
  unavailable: { flex: 1, padding: 24, gap: 12, justifyContent: 'center', backgroundColor: '#FFFFFF' },
  hero: { height: 180, borderRadius: 14, overflow: 'hidden', backgroundColor: '#0B1F17' },
  heroImage: { width: '100%', height: '100%' },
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
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  title: { fontSize: 19, fontWeight: '800', color: '#0B1F17' },
  meta: { fontSize: 12, fontWeight: '600', color: '#5F6E66' },
  lastChecked: { fontSize: 12, fontWeight: '700', color: '#047857' },
  desc: { fontSize: 13, color: '#4B5B53', lineHeight: 19 },
  contactNote: {
    fontSize: 12,
    color: '#4B5B53',
    backgroundColor: '#F1F5F9',
    padding: 10,
    borderRadius: 10
  },
  toast: {
    fontSize: 12,
    fontWeight: '700',
    color: '#065F46',
    backgroundColor: '#ECFDF5',
    padding: 8,
    borderRadius: 8
  },
  actionRow: { flexDirection: 'row', gap: 8 },
  secondaryBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#D3CDB8',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center'
  },
  secondaryText: { fontSize: 12, fontWeight: '700', color: '#1E2E26' },
  ctaQuote: {
    backgroundColor: '#FBBF24',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center'
  },
  ctaQuoteText: { fontSize: 13, fontWeight: '800', color: '#0B1F17' }
});
