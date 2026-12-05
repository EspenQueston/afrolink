import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { formatCityLabel } from '@afrolink/config/guangdong';
import {
  getListingAlbum,
  type AlbumCategoryKey,
  type ListingAlbumPhoto
} from '@afrolink/config/media';
import { buildExternalMapLinks } from '@afrolink/domain';
import { getDictionary } from '@afrolink/i18n';
import type { ListingPublicSummary } from '@afrolink/schemas';
import {
  MobileDriverAddressBox,
  MobileSponsoredPill,
  MobileTrustBadge
} from '@afrolink/ui-mobile';
import {
  approximateDistanceMeters,
  buildTrackedWhatsAppUrl,
  estimateTravelLabel,
  formatDistanceLabel,
  generateTrackingReference
} from '@afrolink/utils';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import { hasStoredSession, mobileApiRequest } from '../../src/services/api';
import { detectMobileCurrentLocation } from '../../src/services/location';
import {
  getMapAppShortLabel,
  getStoredMobileMapApp,
  openAddressInPreferredMap,
  setStoredMobileMapApp
} from '../../src/services/maps';
import { openSafeExternalUrl } from '../../src/services/safe-links';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

interface ReviewItem {
  id: string;
  authorLabel?: string;
  overallRating: number | null;
  comment: string;
  partnerReply?: string | null;
  createdAt: string;
}

interface RatingSummary {
  averageScore: number | null;
  reviewCount: number;
}

type ListingDetail = ListingPublicSummary & {
  description?: string;
  contacts?: Array<{ channel: string; displayValue: string }>;
  reviews?: ReviewItem[];
  ratingSummary?: RatingSummary;
};

export default function MobileListingDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const userLocation = useMobileUiStore((s) => s.userLocation);
  const setUserLocation = useMobileUiStore((s) => s.setUserLocation);
  const { colors: tc } = useAppTheme();
  const [locating, setLocating] = useState(false);
  const dict = getDictionary(locale);
  const isEn = locale === 'en';

  const snapshotItem = useMemo<ListingDetail | null>(
    () => PILOT_LISTINGS_SNAPSHOT[isEn ? 'en' : 'fr'].find((l) => l.slug === slug) ?? null,
    [slug, isEn]
  );

  const [listing, setListing] = useState<ListingDetail | null>(snapshotItem);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [saved, setSaved] = useState(false);
  const [favBusy, setFavBusy] = useState(false);
  const [taxiModalOpen, setTaxiModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [preferredMap, setPreferredMap] = useState<'amap' | 'baidu' | 'apple' | 'google' | null>(null);

  // Album state (Image 2 hero capsule + Image 3 fullscreen gallery modal)
  const [activeHeroCat, setActiveHeroCat] = useState<AlbumCategoryKey>('cover');
  const [albumOpen, setAlbumOpen] = useState(false);
  const [albumTab, setAlbumTab] = useState<'featured' | AlbumCategoryKey>('featured');

  // Hidden Maps dropdown & Direct Contact form state
  const [mapsOpen, setMapsOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [senderName, setSenderName] = useState('');
  const [contactValue, setContactValue] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [sending, setSending] = useState(false);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  };

  useEffect(() => {
    void getStoredMobileMapApp().then(setPreferredMap);
    void hasStoredSession().then(setIsAuthenticated);
  }, []);

  useEffect(() => {
    setListing(snapshotItem);
    if (!slug) return;
    void mobileApiRequest<{ item?: ListingDetail }>(
      `/catalog/listings/${encodeURIComponent(slug)}?locale=${locale}`
    )
      .then((res) => {
        if (res.ok && res.data.item) {
          setListing(res.data.item);
        }
      })
      .catch(() => {});
  }, [slug, locale, snapshotItem]);

  // Hydrate initial favorite state from backend so the heart reflects live saved status.
  useEffect(() => {
    const targetId = listing?.id;
    if (!targetId) return;
    void mobileApiRequest<{ items?: Array<{ listingId: string }> }>(`/favorites?locale=${locale}`)
      .then((res) => {
        if (res.ok && Array.isArray(res.data.items)) {
          setIsAuthenticated(true);
          setSaved(res.data.items.some((f) => f.listingId === targetId));
        }
      })
      .catch(() => {});
  }, [listing?.id, locale]);

  const trackingRef = useMemo(() => generateTrackingReference('AFL'), [slug]);

  const album = useMemo(
    () => getListingAlbum(listing?.categoryKey ?? 'markets', listing?.slug),
    [listing?.categoryKey, listing?.slug]
  );

  const heroTabs = useMemo(
    () =>
      album.tabs.filter(
        (t): t is { key: AlbumCategoryKey; labelFr: string; labelEn: string; count: number } =>
          t.key !== 'featured'
      ),
    [album.tabs]
  );

  const heroPhoto: ListingAlbumPhoto = useMemo(
    () => album.photos.find((p) => p.category === activeHeroCat) ?? album.photos[0]!,
    [album.photos, activeHeroCat]
  );

  const filteredAlbumPhotos = useMemo(
    () => (albumTab === 'featured' ? album.photos : album.photos.filter((p) => p.category === albumTab)),
    [album.photos, albumTab]
  );

  if (!listing) {
    return (
      <View style={[styles.unavailable, { backgroundColor: tc.sand }]}>
        <Text style={[styles.emptyTitle, { color: tc.ink }]}>
          {isEn ? 'Listing unavailable' : 'Fiche indisponible'}
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={[styles.secondaryBtn, { borderColor: tc.line, backgroundColor: tc.white, flex: 0, paddingHorizontal: 16 }]}
          accessibilityRole="button"
        >
          <Text style={[styles.secondaryText, { color: tc.ink }]}>{isEn ? '← Back' : '← Retour'}</Text>
        </Pressable>
      </View>
    );
  }

  const mapLinks = buildExternalMapLinks({
    name: listing.officialName,
    addressZh: listing.addressZh,
    wgs84: listing.coordinatesWgs84,
    gcj02: listing.coordinatesGcj02 ?? undefined
  });
  const waNumber = listing.contacts?.find((c) => c.channel === 'whatsapp')?.displayValue ?? '+8613800138000';
  const reviews = listing.reviews ?? [];
  const ratingSummary = listing.ratingSummary ?? { averageScore: null, reviewCount: 0 };

  const handleSaveFavorite = async () => {
    if (favBusy) return;
    setFavBusy(true);
    try {
      if (saved) {
        const res = await mobileApiRequest(
          `/favorites?listingId=${encodeURIComponent(listing.id)}`,
          {
            method: 'DELETE',
            idempotencyPrefix: 'mob-fav-del'
          }
        );
        if (res.ok) {
          setSaved(false);
          notify(isEn ? 'Removed from favorites' : 'Retiré de vos favoris');
        } else if (res.status === 401) {
          notify(isEn ? 'Sign in first in Account.' : 'Connectez-vous d’abord dans Compte.');
        } else {
          notify(isEn ? 'Could not remove.' : 'Impossible de retirer.');
        }
        return;
      }
      const res = await mobileApiRequest('/favorites', {
        method: 'POST',
        idempotencyPrefix: 'mob-fav',
        body: { listingId: listing.id, collectionName: 'default' }
      });
      if (res.ok) {
        setSaved(true);
        notify(isEn ? 'Saved to favorites' : 'Enregistré dans vos favoris');
      } else if (res.status === 401) {
        notify(isEn ? 'Sign in first in Account.' : 'Connectez-vous d’abord dans Compte.');
      } else {
        notify(isEn ? 'Could not save.' : 'Erreur enregistrement.');
      }
    } catch {
      notify(isEn ? 'Offline — retry when connected.' : 'Hors ligne — réessayez avec connexion.');
    } finally {
      setFavBusy(false);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${listing.commonName ?? listing.title} — ${listing.addressZh}`
      });
    } catch {
      // cancelled
    }
  };

  const handleDirectMessage = async () => {
    if (senderName.trim().length < 2 || contactValue.trim().length < 3 || contactMsg.trim().length < 8) {
      notify(isEn ? 'Fill all fields (message 8+ chars).' : 'Complétez tous les champs (message 8+ car.).');
      return;
    }
    setSending(true);
    try {
      const res = await mobileApiRequest<{ trackingRef?: string }>(
        `/listings/${encodeURIComponent(listing.slug)}/contact`,
        {
          method: 'POST',
          idempotencyPrefix: 'mob-inq',
          body: {
            senderName: senderName.trim(),
            contactChannel: 'whatsapp',
            contactValue: contactValue.trim(),
            message: contactMsg.trim()
          }
        }
      );
      if (res.ok) {
        setContactMsg('');
        setContactOpen(false);
        notify(
          isEn
            ? `Inquiry sent (${res.data.trackingRef ?? trackingRef})`
            : `Message envoyé (${res.data.trackingRef ?? trackingRef})`
        );
      } else {
        notify(isEn ? 'Could not send inquiry.' : 'Envoi impossible.');
      }
    } catch {
      notify(isEn ? 'Offline — retry when connected.' : 'Hors ligne.');
    } finally {
      setSending(false);
    }
  };

  // Build editorial 1 + 2 rows for Image 3 Album Modal
  const albumRows: Array<{ type: 'single'; photo: ListingAlbumPhoto } | { type: 'pair'; photos: ListingAlbumPhoto[] }> = [];
  for (let i = 0; i < filteredAlbumPhotos.length; ) {
    albumRows.push({ type: 'single', photo: filteredAlbumPhotos[i]! });
    i += 1;
    if (i < filteredAlbumPhotos.length) {
      albumRows.push({
        type: 'pair',
        photos: filteredAlbumPhotos.slice(i, i + 2)
      });
      i += 2;
    }
  }

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 36 }
        ]}
      >
        {/* 1. Meituan-Style Album Hero (Image 2) */}
        <View style={styles.hero}>
          <Pressable
            onPress={() => {
              setAlbumTab('featured');
              setAlbumOpen(true);
            }}
            style={styles.heroImageWrap}
          >
            <Image
              source={{ uri: heroPhoto.url }}
              style={styles.heroImage}
              resizeMode="cover"
              accessibilityLabel={isEn ? heroPhoto.labelEn : heroPhoto.labelFr}
            />
          </Pressable>

          {/* Top Floating Controls: Back + Location | Favorite + Share */}
          <View style={styles.heroTopRow}>
            <View style={styles.heroTopLeft}>
              <Pressable
                onPress={() => router.back()}
                style={styles.glassCircle}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={isEn ? 'Back' : 'Retour'}
              >
                <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
              </Pressable>
              <View style={styles.locationPill}>
                <Ionicons name="location" size={12} color={colors.gold} />
                <Text style={styles.locationPillText} numberOfLines={1}>
                  {formatCityLabel(listing.cityCode)} · {listing.districtName}
                </Text>
              </View>
            </View>
            <View style={styles.heroTopRight}>
              <Pressable
                onPress={() => void handleSaveFavorite()}
                style={[styles.glassCircle, saved ? { backgroundColor: colors.gold } : null]}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Ionicons
                  name={saved ? 'heart' : 'heart-outline'}
                  size={18}
                  color={saved ? colors.ink : '#FFFFFF'}
                />
              </Pressable>
              <Pressable
                onPress={() => void handleShare()}
                style={styles.glassCircle}
                hitSlop={8}
                accessibilityRole="button"
              >
                <Ionicons name="share-outline" size={18} color="#FFFFFF" />
              </Pressable>
            </View>
          </View>

          {/* Bottom Frosted Capsule: Category Pills | Album > */}
          <View style={styles.albumCapsuleWrap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.albumCapsule}
            >
              {heroTabs.map((t) => {
                const active = activeHeroCat === t.key;
                return (
                  <Pressable
                    key={t.key}
                    onPress={() => setActiveHeroCat(t.key)}
                    style={[styles.capsuleTab, active ? styles.capsuleTabActive : null]}
                  >
                    <Text style={[styles.capsuleTabText, active ? styles.capsuleTabTextActive : null]}>
                      {isEn ? t.labelEn : t.labelFr}
                    </Text>
                  </Pressable>
                );
              })}
              <View style={styles.capsuleDivider} />
              <Pressable
                onPress={() => {
                  setAlbumTab('featured');
                  setAlbumOpen(true);
                }}
                style={styles.capsuleTab}
              >
                <Text style={styles.capsuleAlbumText}>
                  Album ({album.photos.length}) ›
                </Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>

        {toast ? (
          <View style={[styles.toastBox, { backgroundColor: colors.ink }]}>
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        ) : null}

        {/* 2. Compact Info Card (bold place name only — no grey subtitle or EN-FR-ZH chip) */}
        <View style={[styles.infoCard, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
          <Text style={[styles.placeTitle, { color: tc.ink }]}>
            {listing.commonName ?? listing.title}
          </Text>
          <View style={styles.badgeRow}>
            <MobileTrustBadge trustLevel={listing.trustLevel} locale={locale} />
            {listing.isSponsoredPlacement ? <MobileSponsoredPill locale={locale} /> : null}
            {ratingSummary.averageScore !== null ? (
              <View style={styles.scoreBadge}>
                <Text style={styles.scoreBadgeText}>
                  ★ {ratingSummary.averageScore.toFixed(1)} / 5 ({ratingSummary.reviewCount})
                </Text>
              </View>
            ) : null}
            {userLocation ? (
              (() => {
                const meters = approximateDistanceMeters(userLocation, listing.coordinatesWgs84);
                const travel = estimateTravelLabel(meters, locale);
                return (
                  <View style={styles.distBadge}>
                    <Ionicons name="navigate" size={10} color={colors.gold} />
                    <Text style={styles.distBadgeText}>
                      {formatDistanceLabel(meters, locale)}
                      {travel ? ` · ${travel}` : ''}
                    </Text>
                  </View>
                );
              })()
            ) : (
              <Pressable
                disabled={locating}
                onPress={() => {
                  setLocating(true);
                  void detectMobileCurrentLocation(locale)
                    .then((res) => {
                      if (res.ok) setUserLocation(res.location);
                      else notify(res.message);
                    })
                    .finally(() => setLocating(false));
                }}
                style={[styles.distTriggerPill, { backgroundColor: tc.emeraldSoft, borderColor: tc.emerald }]}
              >
                <Ionicons name="navigate" size={10} color={colors.gold} />
                <Text style={[styles.distTriggerText, { color: tc.emerald }]}>
                  {locating ? 'GPS…' : isEn ? 'My distance' : 'Ma distance'}
                </Text>
              </Pressable>
            )}
          </View>

          {listing.servicesTags.length > 0 ? (
            <View style={styles.tagsRow}>
              {listing.servicesTags.slice(0, 4).map((tag) => (
                <View key={tag} style={[styles.tagChip, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                  <Text style={[styles.tagText, { color: tc.textSecondary }]}>{tag}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <Text style={[styles.desc, { color: tc.textSecondary }]}>
            {listing.description ?? listing.summary}
          </Text>
        </View>

        {/* 3. Clickable Chinese Driver Card -> Fullscreen Taxi Mode */}
        <MobileDriverAddressBox
          addressZh={listing.addressZh}
          addressTranslated={listing.addressTranslated}
          locale={locale}
          mapAppLabel={isEn ? 'Taxi card' : 'Mode Taxi'}
          onPress={() => setTaxiModalOpen(true)}
        />

        {/* 4. Optimized Contact Hub + Collapsible Hidden Maps Dropdown */}
        <View style={[styles.contactCard, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: colors.gold }]}>
          <Text style={[styles.sectionKicker, { color: tc.emerald }]}>
            {isEn ? 'CONTACT & NAVIGATION' : 'CONTACT & ITINÉRAIRE'}
          </Text>

          <View style={styles.actionRow}>
            <Pressable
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
                void openSafeExternalUrl(
                  buildTrackedWhatsAppUrl(
                    waNumber,
                    trackingRef,
                    `Bonjour, contact AfroLink concernant ${listing.commonName ?? listing.title}`
                  )
                );
              }}
              style={styles.waBtn}
              accessibilityRole="button"
            >
              <Ionicons name="logo-whatsapp" size={16} color={colors.gold} />
              <Text style={styles.waBtnText}>WhatsApp</Text>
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
              <Text style={styles.ctaQuoteText}>{isEn ? 'Get quote' : 'Devis'}</Text>
            </Pressable>
          </View>

          {/* Direct Message Toggle */}
          <Pressable
            onPress={() => setContactOpen((v) => !v)}
            style={[styles.toggleBar, { backgroundColor: tc.sand, borderColor: tc.line }]}
          >
            <View style={styles.toggleLeft}>
              <Ionicons name="chatbubble-ellipses-outline" size={15} color={tc.emerald} />
              <Text style={[styles.toggleText, { color: tc.ink }]}>
                {isEn ? 'Send a direct message' : 'Envoyer un message direct'}
              </Text>
            </View>
            <Ionicons name={contactOpen ? 'chevron-up' : 'chevron-down'} size={15} color={tc.emerald} />
          </Pressable>

          {contactOpen ? (
            <View style={[styles.inquiryBox, { backgroundColor: tc.sand, borderColor: tc.line }]}>
              <TextInput
                value={senderName}
                onChangeText={setSenderName}
                placeholder={isEn ? 'Your name / company' : 'Votre nom / société'}
                placeholderTextColor={tc.textMuted}
                style={[styles.input, { backgroundColor: tc.white, borderColor: tc.line, color: tc.ink }]}
              />
              <TextInput
                value={contactValue}
                onChangeText={setContactValue}
                placeholder="WhatsApp / WeChat / Email"
                placeholderTextColor={tc.textMuted}
                style={[styles.input, { backgroundColor: tc.white, borderColor: tc.line, color: tc.ink }]}
              />
              <TextInput
                value={contactMsg}
                onChangeText={setContactMsg}
                placeholder={isEn ? 'Products, quantities, visit date…' : 'Produits, quantités, date de visite…'}
                placeholderTextColor={tc.textMuted}
                multiline
                numberOfLines={3}
                style={[styles.input, styles.textArea, { backgroundColor: tc.white, borderColor: tc.line, color: tc.ink }]}
              />
              <Pressable
                onPress={() => void handleDirectMessage()}
                disabled={sending}
                style={styles.sendBtn}
              >
                <Text style={styles.sendBtnText}>
                  {sending ? '…' : isEn ? 'Send inquiry' : 'Envoyer'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* Hidden Maps Toggle Dropdown + Add to Trip */}
          <View style={styles.actionRow}>
            <Pressable
              onPress={() => setMapsOpen((v) => !v)}
              style={[styles.secondaryBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
              accessibilityRole="button"
            >
              <Ionicons name="navigate-outline" size={15} color={colors.gold} />
              <Text style={[styles.secondaryText, { color: tc.ink }]}>
                {preferredMap ? getMapAppShortLabel(preferredMap) : isEn ? 'Maps' : 'Itinéraire'}
              </Text>
              <Ionicons name={mapsOpen ? 'chevron-up' : 'chevron-down'} size={13} color={tc.textMuted} />
            </Pressable>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/trips/new',
                  params: { listingId: listing.id, listingTitle: listing.commonName ?? listing.title }
                })
              }
              style={[styles.secondaryBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
              accessibilityRole="button"
            >
              <Ionicons name="briefcase-outline" size={14} color={tc.emerald} />
              <Text style={[styles.secondaryText, { color: tc.ink }]}>Sourcing Trip</Text>
            </Pressable>
          </View>

          {/* Collapsible Maps Menu (All 4 maps cleanly hidden until toggled) */}
          {mapsOpen ? (
            <View style={[styles.mapsDropdown, { backgroundColor: tc.sand, borderColor: tc.line }]}>
              {(
                [
                  { id: 'amap' as const, label: 'Amap (高德地图)', href: mapLinks.amapGaodeUrl },
                  { id: 'baidu' as const, label: 'Baidu Maps (百度地图)', href: mapLinks.baiduMapsUrl },
                  { id: 'apple' as const, label: isEn ? 'Apple Maps' : 'Apple Plans', href: mapLinks.appleMapsUrl },
                  { id: 'google' as const, label: 'Google Maps', href: mapLinks.googleMapsUrl }
                ] as const
              ).map((m) => (
                <Pressable
                  key={m.id}
                  onPress={() => {
                    setPreferredMap(m.id);
                    setMapsOpen(false);
                    void setStoredMobileMapApp(m.id);
                    void openSafeExternalUrl(m.href);
                  }}
                  style={[
                    styles.mapOptionRow,
                    { backgroundColor: preferredMap === m.id ? tc.emeraldSoft : tc.white, borderColor: tc.line }
                  ]}
                >
                  <Text style={[styles.mapOptionText, { color: preferredMap === m.id ? tc.emerald : tc.ink }]}>
                    {m.label}
                  </Text>
                  <Ionicons name="open-outline" size={14} color={tc.textMuted} />
                </Pressable>
              ))}
            </View>
          ) : null}

          {/* Structured Trust Actions: Publish Review (connected only), Report, Claim */}
          <View style={[styles.trustRow, { borderTopColor: tc.line }]}>
            {isAuthenticated ? (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/reviews/new',
                    params: { slug: listing.slug, listingId: listing.id, title: listing.commonName ?? listing.title }
                  })
                }
                style={[styles.trustTile, { backgroundColor: tc.emeraldSoft, borderColor: tc.emerald }]}
              >
                <Ionicons name="star" size={15} color={colors.gold} />
                <Text style={[styles.trustTileText, { color: tc.emerald }]} numberOfLines={1}>
                  {isEn ? 'Review' : 'Avis'}
                </Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/report/new',
                  params: { targetType: 'listing', targetId: listing.id, title: listing.commonName ?? listing.title }
                })
              }
              style={[styles.trustTile, { backgroundColor: tc.sand, borderColor: tc.line }]}
            >
              <Ionicons name="flag-outline" size={15} color={tc.textSecondary} />
              <Text style={[styles.trustTileText, { color: tc.textSecondary }]} numberOfLines={1}>
                {isEn ? 'Report' : 'Signaler'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/claim/[slug]',
                  params: { slug: listing.slug, listingId: listing.id, title: listing.commonName ?? listing.title }
                })
              }
              style={[styles.trustTile, { backgroundColor: '#FEF3C7', borderColor: colors.gold }]}
            >
              <Ionicons name="shield-checkmark-outline" size={15} color="#92400E" />
              <Text style={[styles.trustTileText, { color: '#92400E' }]} numberOfLines={1}>
                {isEn ? 'Claim' : 'Revendiquer'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 5. Score & Comments Section (shown when there is at least 1 comment) */}
        {reviews.length > 0 ? (
          <View style={[styles.reviewsCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <View style={styles.reviewsHeader}>
              {ratingSummary.averageScore !== null ? (
                <View style={styles.bigScoreBox}>
                  <Text style={styles.bigScoreNum}>{ratingSummary.averageScore.toFixed(1)}</Text>
                  <Text style={styles.bigScoreMax}>/ 5</Text>
                </View>
              ) : null}
              <View style={{ flex: 1 }}>
                <Text style={[styles.reviewsHeading, { color: tc.ink }]}>
                  {isEn ? 'Buyer Reviews' : 'Avis & Note'}
                </Text>
                <Text style={[styles.reviewsSub, { color: tc.textMuted }]}>
                  {reviews.length} {isEn ? 'verified reviews' : 'avis vérifiés'}
                </Text>
              </View>
            </View>

            {reviews.map((rev) => (
              <View key={rev.id} style={[styles.reviewItem, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                <View style={styles.reviewTop}>
                  <Text style={[styles.reviewAuthor, { color: tc.ink }]}>
                    {rev.authorLabel ?? (isEn ? 'Verified Buyer' : 'Acheteur vérifié')}
                  </Text>
                  <Text style={styles.reviewStars}>★ {(rev.overallRating ?? 5).toFixed(1)}</Text>
                </View>
                <Text style={[styles.reviewComment, { color: tc.textSecondary }]}>{rev.comment}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>

      {/* Full-Screen Editorial Album Modal (Image 3: Category Tabs with counts + 1+2 photo grid) */}
      <Modal visible={albumOpen} animationType="slide" onRequestClose={() => setAlbumOpen(false)}>
        <View style={[styles.albumRoot, { backgroundColor: tc.white, paddingTop: insets.top }]}>
          <View style={[styles.albumHeader, { borderBottomColor: tc.line }]}>
            <Pressable onPress={() => setAlbumOpen(false)} style={styles.albumBackBtn} hitSlop={10}>
              <Ionicons name="chevron-back" size={22} color={tc.ink} />
            </Pressable>
            <Text style={[styles.albumTitle, { color: tc.ink }]}>Album</Text>
            <View style={{ width: 36 }} />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.albumTabsRow}
            style={{ flexGrow: 0 }}
          >
            {album.tabs.map((tab) => {
              const active = albumTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setAlbumTab(tab.key)}
                  style={[
                    styles.albumFilterPill,
                    {
                      backgroundColor: active ? tc.emeraldSoft : tc.sand,
                      borderColor: active ? tc.emerald : tc.line
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.albumFilterText,
                      { color: active ? tc.emerald : tc.textSecondary }
                    ]}
                  >
                    {isEn ? tab.labelEn : tab.labelFr} {tab.count}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <ScrollView contentContainerStyle={[styles.albumGrid, { paddingBottom: insets.bottom + 24 }]}>
            {albumRows.map((row, idx) =>
              row.type === 'single' ? (
                <View key={`row-${idx}`} style={styles.albumWideCard}>
                  <Image source={{ uri: row.photo.url }} style={styles.albumImg} resizeMode="cover" />
                  <Text style={styles.albumImgBadge}>
                    {isEn ? row.photo.labelEn : row.photo.labelFr}
                  </Text>
                </View>
              ) : (
                <View key={`row-${idx}`} style={styles.albumPairRow}>
                  {row.photos.map((photo) => (
                    <View key={photo.id} style={styles.albumHalfCard}>
                      <Image source={{ uri: photo.url }} style={styles.albumImg} resizeMode="cover" />
                      <Text style={styles.albumImgBadge}>
                        {isEn ? photo.labelEn : photo.labelFr}
                      </Text>
                    </View>
                  ))}
                </View>
              )
            )}
          </ScrollView>
        </View>
      </Modal>

      {/* Fullscreen Taxi Driver Chinese Address Modal */}
      <Modal
        visible={taxiModalOpen}
        animationType="fade"
        onRequestClose={() => setTaxiModalOpen(false)}
      >
        <View
          style={[
            styles.taxiFullRoot,
            { paddingTop: insets.top + 18, paddingBottom: insets.bottom + 24 }
          ]}
        >
          <View style={styles.taxiFullHeader}>
            <Text style={styles.taxiFullKicker}>请带我去这个地址 · TAXI CARD</Text>
            <Pressable
              onPress={() => setTaxiModalOpen(false)}
              style={styles.glassCircle}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={isEn ? 'Close' : 'Fermer'}
            >
              <Ionicons name="close" size={20} color="#FFFFFF" />
            </Pressable>
          </View>
          <View style={styles.taxiFullCenter}>
            <Text style={styles.taxiFullTitle}>{listing.commonName ?? listing.title}</Text>
            <Text selectable style={styles.taxiFullZh}>
              {listing.addressZh}
            </Text>
            <Text style={styles.taxiFullSub}>{listing.addressTranslated}</Text>
            {listing.nearestMetroOrLandmark ? (
              <View style={styles.taxiFullMetro}>
                <Ionicons name="subway-outline" size={15} color={colors.gold} />
                <Text style={styles.taxiFullMetroText}>{listing.nearestMetroOrLandmark}</Text>
              </View>
            ) : null}
          </View>
          <View style={styles.taxiFullActions}>
            <Pressable
              onPress={() => {
                setTaxiModalOpen(false);
                void openAddressInPreferredMap(
                  {
                    name: listing.officialName,
                    addressZh: listing.addressZh,
                    wgs84: listing.coordinatesWgs84,
                    gcj02: listing.coordinatesGcj02
                  },
                  locale,
                  { onPreferredChange: setPreferredMap }
                );
              }}
              style={[styles.taxiFullBtn, { flex: 1, backgroundColor: colors.emerald }]}
            >
              <Text style={styles.taxiFullBtnText}>
                {isEn ? `Open in ${getMapAppShortLabel(preferredMap)}` : `Ouvrir dans ${getMapAppShortLabel(preferredMap)}`}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setTaxiModalOpen(false)}
              style={[styles.taxiFullBtn, { flex: 0.7, backgroundColor: colors.gold }]}
            >
              <Text style={[styles.taxiFullBtnText, { color: colors.ink }]}>
                {isEn ? 'Close' : 'Fermer'}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { paddingHorizontal: 14, gap: 12, flexGrow: 1 },
  unavailable: { flex: 1, padding: 24, gap: 12, justifyContent: 'center', alignItems: 'center' },
  taxiFullRoot: {
    flex: 1,
    backgroundColor: '#0B1F17',
    paddingHorizontal: 22,
    justifyContent: 'space-between'
  },
  taxiFullHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  taxiFullKicker: {
    color: colors.gold,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2
  },
  taxiFullCenter: { gap: 14 },
  taxiFullTitle: { color: 'rgba(255,255,255,0.8)', fontSize: 15, fontWeight: '700' },
  taxiFullZh: {
    color: '#FFFFFF',
    fontSize: 30,
    lineHeight: 40,
    fontWeight: '900'
  },
  taxiFullSub: { color: 'rgba(255,255,255,0.75)', fontSize: 14, lineHeight: 20 },
  taxiFullMetro: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(6,78,59,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12
  },
  taxiFullMetroText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', flex: 1 },
  taxiFullActions: { flexDirection: 'row', gap: 10 },
  taxiFullBtn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', justifyContent: 'center' },
  taxiFullBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  emptyTitle: { fontSize: 18, fontWeight: '800' },
  hero: { height: 240, borderRadius: 20, overflow: 'hidden', backgroundColor: '#0B1F17' },
  heroImageWrap: { width: '100%', height: '100%' },
  heroImage: { width: '100%', height: '100%' },
  heroTopRow: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  heroTopLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  heroTopRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  glassCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(11,31,23,0.62)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(11,31,23,0.62)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    maxWidth: 180
  },
  locationPillText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  albumCapsuleWrap: { position: 'absolute', left: 8, right: 8, bottom: 10 },
  albumCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(11,31,23,0.78)',
    borderRadius: 999,
    padding: 3,
    gap: 2
  },
  capsuleTab: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 999 },
  capsuleTabActive: { backgroundColor: '#FFFFFF' },
  capsuleTabText: { color: '#FFFFFF', fontSize: 10.5, fontWeight: '700' },
  capsuleTabTextActive: { color: '#0B1F17' },
  capsuleDivider: { width: 1, height: 14, backgroundColor: 'rgba(255,255,255,0.3)', marginHorizontal: 2 },
  capsuleAlbumText: { color: '#F59E0B', fontSize: 10.5, fontWeight: '800' },
  toastBox: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  toastText: { color: '#F59E0B', fontSize: 12, fontWeight: '700' },
  infoCard: { borderRadius: 18, borderWidth: 1, borderTopWidth: 3, padding: 14, gap: 10 },
  placeTitle: { fontSize: 19, fontWeight: '900', letterSpacing: -0.3 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  scoreBadge: { backgroundColor: '#FEF3C7', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  scoreBadgeText: { color: '#92400E', fontSize: 11, fontWeight: '800' },
  distBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#064E3B',
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 999
  },
  distBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  distTriggerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999
  },
  distTriggerText: { fontSize: 11, fontWeight: '800' },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tagChip: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  tagText: { fontSize: 11, fontWeight: '600' },
  desc: { fontSize: 13, lineHeight: 19 },
  contactCard: { borderRadius: 18, borderWidth: 1, borderTopWidth: 3, padding: 14, gap: 10 },
  sectionKicker: { fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  actionRow: { flexDirection: 'row', gap: 8 },
  waBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#064E3B',
    borderRadius: 12,
    paddingVertical: 13
  },
  waBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  ctaQuote: {
    flex: 1,
    backgroundColor: '#F59E0B',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center'
  },
  ctaQuoteText: { fontSize: 13, fontWeight: '800', color: '#0B1F17' },
  toggleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11
  },
  toggleLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggleText: { fontSize: 12, fontWeight: '700' },
  inquiryBox: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 8 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9, fontSize: 12 },
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  sendBtn: { backgroundColor: '#064E3B', borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  sendBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 8
  },
  secondaryText: { fontSize: 12, fontWeight: '700' },
  mapsDropdown: { borderWidth: 1, borderRadius: 12, padding: 8, gap: 6 },
  mapOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  mapOptionText: { fontSize: 12, fontWeight: '700' },
  trustRow: { flexDirection: 'row', gap: 8, borderTopWidth: 1, paddingTop: 10 },
  trustTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 6
  },
  trustTileText: { fontSize: 11, fontWeight: '800' },
  reviewsCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  reviewsHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  bigScoreBox: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: '#064E3B',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    gap: 2
  },
  bigScoreNum: { color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  bigScoreMax: { color: '#F59E0B', fontSize: 11, fontWeight: '800' },
  reviewsHeading: { fontSize: 15, fontWeight: '900' },
  reviewsSub: { fontSize: 11, fontWeight: '600' },
  reviewItem: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 4 },
  reviewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reviewAuthor: { fontSize: 12, fontWeight: '800' },
  reviewStars: { fontSize: 11, fontWeight: '900', color: '#B45309' },
  reviewComment: { fontSize: 12, lineHeight: 18 },
  albumRoot: { flex: 1 },
  albumHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1
  },
  albumBackBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  albumTitle: { fontSize: 16, fontWeight: '900' },
  albumTabsRow: { paddingHorizontal: 12, paddingVertical: 10, gap: 8 },
  albumFilterPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  albumFilterText: { fontSize: 12, fontWeight: '700' },
  albumGrid: { paddingHorizontal: 12, gap: 8 },
  albumWideCard: { width: '100%', height: 210, borderRadius: 14, overflow: 'hidden', backgroundColor: '#0B1F17' },
  albumPairRow: { flexDirection: 'row', gap: 8 },
  albumHalfCard: { flex: 1, height: 140, borderRadius: 14, overflow: 'hidden', backgroundColor: '#0B1F17' },
  albumImg: { width: '100%', height: '100%' },
  albumImgBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(11,31,23,0.65)',
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden'
  }
});
