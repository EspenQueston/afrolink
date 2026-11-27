import React, { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { buildExternalMapLinks } from '@afrolink/domain';
import type { ListingPublicSummary } from '@afrolink/schemas';
import {
  MobileDriverAddressBox,
  MobilePrimaryButton,
  MobileTrustBadge
} from '@afrolink/ui-mobile';
import { buildTrackedWhatsAppUrl, generateTrackingReference } from '@afrolink/utils';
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
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    void mobileApiRequest<{ item?: ListingDetail }>(
      `/catalog/listings/${encodeURIComponent(slug)}?locale=${locale}`
    )
      .then((res) => {
        if (res.ok && res.data.item) setListing(res.data.item);
      })
      .catch(() => {});
  }, [slug, locale]);

  const addressZh = listing?.addressZh ?? '广州市白云区石井大道货运中心B栋108号';
  const addressTranslated =
    listing?.addressTranslated ?? 'Bâtiment B-108, Centre de Fret Shijing, Baiyun, Guangzhou';
  const title = listing?.title ?? String(slug ?? 'AfroLink');
  const mapLinks = buildExternalMapLinks({
    name: listing?.officialName ?? title,
    addressZh,
    wgs84: listing?.coordinatesWgs84 ?? { lat: 23.2015, lng: 113.2412 },
    gcj02: listing?.coordinatesGcj02 ?? undefined
  });

  const trackingRef = generateTrackingReference('AFL');
  const waNumber =
    listing?.contacts?.find((c) => c.channel === 'whatsapp')?.displayValue ?? '+8613800138001';
  const waUrl = buildTrackedWhatsAppUrl(
    waNumber,
    trackingRef,
    `Bonjour, contact AfroLink concernant ${title}`
  );

  const handleSaveFavorite = async () => {
    if (!listing?.id) return;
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
      <MobileTrustBadge trustLevel={listing?.trustLevel ?? 'performance_observed'} locale={locale} />
      <Text style={styles.title}>{title}</Text>
      {listing?.description ? <Text style={styles.desc}>{listing.description}</Text> : null}

      <MobileDriverAddressBox
        addressZh={addressZh}
        addressTranslated={addressTranslated}
        locale={locale}
      />

      {savedMsg ? <Text style={styles.toast}>{savedMsg}</Text> : null}

      <MobilePrimaryButton
        label={`WhatsApp (${trackingRef})`}
        onPress={() => {
          if (listing?.id) {
            void mobileApiRequest('/analytics/events', {
              method: 'POST',
              idempotencyPrefix: 'mob-evt',
              body: {
                name: 'contact_action_clicked',
                listingId: listing.id,
                properties: { channel: 'whatsapp', eventSource: 'mobile_click', trackingRef }
              }
            }).catch(() => {});
          }
          void Linking.openURL(waUrl);
        }}
      />

      <View style={styles.actionRow}>
        <Pressable
          onPress={() => void Linking.openURL(mapLinks.amapGaodeUrl)}
          style={styles.secondaryBtn}
        >
          <Text style={styles.secondaryText}>Amap (高德)</Text>
        </Pressable>
        <Pressable
          onPress={() => void Linking.openURL(mapLinks.googleMapsUrl)}
          style={styles.secondaryBtn}
        >
          <Text style={styles.secondaryText}>Google Maps</Text>
        </Pressable>
        <Pressable onPress={() => void handleSaveFavorite()} style={styles.secondaryBtn}>
          <Text style={styles.secondaryText}>♡ Favori</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => router.push('/(tabs)/requests')}
        style={styles.ctaQuote}
      >
        <Text style={styles.ctaQuoteText}>
          {locale === 'fr' ? 'Demander un devis (max 2 partenaires)' : 'Request qualified quote'}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: '#FFFFFF', flexGrow: 1 },
  title: { fontSize: 19, fontWeight: '800', color: '#0F172A' },
  desc: { fontSize: 13, color: '#475569', lineHeight: 19 },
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
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center'
  },
  secondaryText: { fontSize: 12, fontWeight: '700', color: '#1E293B' },
  ctaQuote: {
    backgroundColor: '#FBBF24',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center'
  },
  ctaQuoteText: { fontSize: 13, fontWeight: '800', color: '#0F172A' }
});
