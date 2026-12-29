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
import {
  formatCityLabel,
  type LocalizedVisitorGuidance
} from '@afrolink/config/guangdong';
import {
  getListingAlbum,
  getListingMedia,
  type AlbumCategoryKey,
  type ListingAlbumPhoto,
  type ListingDbMediaItem
} from '@afrolink/config/media';
import { buildExternalMapLinks } from '@afrolink/domain';
import { formatLocalizedDate, getDictionary } from '@afrolink/i18n';
import type {
  AccommodationProfile,
  FreightMode,
  FreightProfile,
  InterpreterMissionKey,
  InterpreterProfile,
  ListingPublicSummary,
  RestaurantProfile,
  SourcingProfile,
  SourcingServiceKey
} from '@afrolink/schemas';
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
import { ExpandableTitle } from '../../src/components/expandable-title';
import { MobileAccommodationSection } from '../../src/components/mobile-accommodation-section';
import { MobileB2BInquiryModal } from '../../src/components/mobile-b2b-inquiry-modal';
import { MobileDirectBookingModal } from '../../src/components/mobile-direct-booking-modal';
import { MobileFreightSection } from '../../src/components/mobile-freight-section';
import { MobileInterpreterSection } from '../../src/components/mobile-interpreter-section';
import { MobileOfficeAdvisorySection } from '../../src/components/mobile-office-advisory-section';
import { MobileOfficeCta } from '../../src/components/mobile-office-cta';
import { MobileRestaurantSection } from '../../src/components/mobile-restaurant-section';
import { MobileSourcingSection } from '../../src/components/mobile-sourcing-section';
import { MobileTrustExplainer } from '../../src/components/mobile-trust-explainer';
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

interface HourItem {
  dayOfWeek: number;
  opensAt: string | null;
  closesAt: string | null;
  isClosed: boolean;
}

type ListingDetail = ListingPublicSummary & {
  description?: string;
  isOpenNow?: boolean;
  hoursConfirmed?: boolean;
  hours?: HourItem[];
  media?: ListingDbMediaItem[];
  visitorGuidance?: LocalizedVisitorGuidance | null;
  accommodationProfile?: AccommodationProfile | null;
  restaurantProfile?: RestaurantProfile | null;
  freightProfile?: FreightProfile | null;
  sourcingProfile?: SourcingProfile | null;
  interpreterProfile?: InterpreterProfile | null;
  nearbyProviders?: ListingPublicSummary[];
  contacts?: Array<{ channel: string; displayValue: string; isVerified?: boolean }>;
  wechatQrUrl?: string | null;
  reviews?: ReviewItem[];
  ratingSummary?: RatingSummary;
};

const DAY_LABELS_FR = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
const DAY_LABELS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PROVIDER_CAT_FR: Record<string, string> = {
  freight: 'Fret',
  sourcing: 'Sourcing',
  interpreters: 'Interprète',
  hotels: 'Hôtel',
  offices: 'Bureau',
  business_services: 'Conseil'
};
const PROVIDER_CAT_EN: Record<string, string> = {
  freight: 'Freight',
  sourcing: 'Sourcing',
  interpreters: 'Interpreter',
  hotels: 'Hotel',
  offices: 'Office',
  business_services: 'Advisory'
};

function buildQrMatrix(seedText: string): boolean[][] {
  const size = 19;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        grid[r0 + r]![c0 + c] =
          r === 0 || r === 4 || c === 0 || c === 4 || (r === 2 && c === 2);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, size - 5);
  drawFinder(size - 5, 0);
  let h = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder = (r < 6 && c < 6) || (r < 6 && c >= size - 6) || (r >= size - 6 && c < 6);
      if (inFinder) continue;
      h ^= (r * 31 + c * 17) & 0xff;
      h = Math.imul(h, 16777619);
      grid[r]![c] = ((h >>> 0) % 10) < 5;
    }
  }
  return grid;
}

export default function MobileListingDetailScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const userLocation = useMobileUiStore((s) => s.userLocation);
  const setUserLocation = useMobileUiStore((s) => s.setUserLocation);
  const { colors: tc, isDark } = useAppTheme();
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
  const [wechatQrOpen, setWechatQrOpen] = useState(false);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  const [nearbyCat, setNearbyCat] = useState<string>('all');
  const [showAllNearby, setShowAllNearby] = useState(false);
  const [reviewCat, setReviewCat] = useState<'all' | 'good' | 'neutral' | 'bad' | 'media'>('all');
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [preferredMap, setPreferredMap] = useState<'amap' | 'baidu' | 'apple' | 'google' | null>(null);

  // Album state (Image 2 hero capsule + Image 3 fullscreen gallery modal)
  const [activeHeroCat, setActiveHeroCat] = useState<AlbumCategoryKey>('cover');
  const [albumOpen, setAlbumOpen] = useState(false);
  const [albumTab, setAlbumTab] = useState<'featured' | AlbumCategoryKey>('featured');

  // Hidden Maps dropdown & Direct Contact form state
  const [mapsOpen, setMapsOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [bookingModal, setBookingModal] = useState<{
    mode: 'hotel' | 'restaurant';
    unitId?: string;
    nights?: number;
  } | null>(null);
  const [b2bModal, setB2bModal] = useState<{
    mode: 'freight' | 'sourcing' | 'interpreter';
    destination?: string;
    freightMode?: FreightMode;
    volumeOrWeight?: string;
    estimatedUsd?: number;
    sector?: string;
    serviceKey?: SourcingServiceKey;
    budgetUsd?: number;
    missionKey?: InterpreterMissionKey;
    city?: string;
    days?: number;
    languagePair?: string;
    estimatedCny?: number;
  } | null>(null);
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
    () => getListingAlbum(listing?.categoryKey ?? 'markets', listing?.slug, listing?.media),
    [listing?.categoryKey, listing?.slug, listing?.media]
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
  const waNumber = listing.contacts?.find((c) => c.channel === 'whatsapp')?.displayValue ?? null;
  const wechatHandle = listing.contacts?.find((c) => c.channel === 'wechat')?.displayValue ?? null;
  const hours = listing.hours ?? [];
  const hoursConfirmed = listing.hoursConfirmed ?? hours.length > 0;
  const nearbyProviders = listing.nearbyProviders ?? [];
  const qrMatrix = wechatHandle ? buildQrMatrix(`weixin://dl/chat?${wechatHandle}`) : [];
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
    const shareUrl = `https://afrolink.app/${locale}/places/${listing.slug}`;
    try {
      await Share.share({
        title: listing.commonName ?? listing.title,
        url: shareUrl,
        message: `${listing.commonName ?? listing.title} — ${listing.addressZh}\n${shareUrl}`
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

        {/* 2. Compact Info Card — Unified 1:1 with PWA for Hotels/Accommodations */}
        {listing.categoryKey === 'hotels' && listing.accommodationProfile ? (() => {
          const accProfile = listing.accommodationProfile;
          const accPropertyLabel =
            accProfile.propertyType === 'serviced_apartment'
              ? isEn
                ? 'Serviced Apartment'
                : 'Appartement Meublé'
              : accProfile.propertyType === 'residence'
                ? isEn
                  ? 'Business Residence'
                  : 'Résidence Affaires'
                : isEn
                  ? 'Business Hotel'
                  : 'Hôtel d’Affaires';

          const hotelGreenPills = [
            <View
              key="property"
              style={[
                styles.hotelSolidGreenPill,
                { backgroundColor: isDark ? '#10B981' : colors.emerald }
              ]}
            >
              <Text
                style={[
                  styles.hotelSolidGreenPillText,
                  { color: isDark ? '#04140E' : '#FFFFFF' }
                ]}
              >
                {accPropertyLabel}
              </Text>
            </View>,
            accProfile.foreignGuestRegistration ? (
              <View
                key="foreign"
                style={[
                  styles.hotelOutlineGreenPill,
                  {
                    backgroundColor: isDark ? 'rgba(6,78,59,0.45)' : '#ECFDF5',
                    borderColor: isDark ? 'rgba(16,185,129,0.45)' : 'rgba(6,78,59,0.28)'
                  }
                ]}
              >
                <Text
                  style={[
                    styles.hotelOutlineGreenPillText,
                    { color: isDark ? '#34D399' : colors.emerald }
                  ]}
                >
                  ✓ {isEn ? 'Foreign Passport OK (涉外)' : 'Passeport Étranger OK (涉外)'}
                </Text>
              </View>
            ) : null,
            <MobileTrustBadge key="trust" trustLevel={listing.trustLevel} locale={locale} />,
            userLocation ? (
              (() => {
                const meters = approximateDistanceMeters(userLocation, listing.coordinatesWgs84);
                return (
                  <View key="dist" style={styles.distBadge}>
                    <Ionicons name="location-outline" size={11} color={colors.gold} />
                    <Text style={styles.distBadgeText}>{formatDistanceLabel(meters, locale)}</Text>
                  </View>
                );
              })()
            ) : (
              <Pressable
                key="dist-trigger"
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
            )
          ]
            .filter(Boolean)
            .slice(0, 4);

          return (
            <View
              style={[
                styles.infoCard,
                { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }
              ]}
            >
              <View style={styles.hotelTitleRow}>
                <ExpandableTitle
                  text={listing.commonName ?? listing.title}
                  style={[styles.placeTitle, { color: tc.ink }]}
                  containerStyle={{ flex: 1 }}
                />
                <View style={styles.hotelPriceInline}>
                  <Text style={[styles.hotelPriceVal, { color: isDark ? '#34D399' : colors.emerald }]}>
                    ¥{accProfile.startingPriceCny}
                  </Text>
                  <Text style={[styles.hotelPriceUnit, { color: tc.textMuted }]}>
                    {isEn ? '/night' : '/nuit'}
                  </Text>
                </View>
              </View>
              <View style={styles.badgeRow}>{hotelGreenPills}</View>
            </View>
          );
        })() : listing.categoryKey === 'restaurants' && listing.restaurantProfile ? (() => {
          const restProfile = listing.restaurantProfile;
          const restGreenPills = [
            restProfile.halalCertified ? (
              <View
                key="halal"
                style={[
                  styles.hotelSolidGreenPill,
                  { backgroundColor: isDark ? '#10B981' : colors.emerald }
                ]}
              >
                <Text
                  style={[
                    styles.hotelSolidGreenPillText,
                    { color: isDark ? '#04140E' : '#FFFFFF' }
                  ]}
                >
                  ✓ Halal
                </Text>
              </View>
            ) : null,
            restProfile.privateRoomAvailable ? (
              <View
                key="private-room"
                style={[
                  styles.hotelOutlineGreenPill,
                  {
                    backgroundColor: isDark ? 'rgba(6,78,59,0.45)' : '#ECFDF5',
                    borderColor: isDark ? 'rgba(16,185,129,0.45)' : 'rgba(6,78,59,0.28)'
                  }
                ]}
              >
                <Text
                  style={[
                    styles.hotelOutlineGreenPillText,
                    { color: isDark ? '#34D399' : colors.emerald }
                  ]}
                >
                  ✓ {isEn ? 'Private B2B Room' : 'Salon Privé B2B'}
                </Text>
              </View>
            ) : null,
            <MobileTrustBadge key="trust" trustLevel={listing.trustLevel} locale={locale} />,
            userLocation ? (
              (() => {
                const meters = approximateDistanceMeters(userLocation, listing.coordinatesWgs84);
                return (
                  <View key="dist" style={styles.distBadge}>
                    <Ionicons name="location-outline" size={11} color={colors.gold} />
                    <Text style={styles.distBadgeText}>{formatDistanceLabel(meters, locale)}</Text>
                  </View>
                );
              })()
            ) : (
              <Pressable
                key="dist-trigger"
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
            ),
            hoursConfirmed && listing.isOpenNow ? (
              <View
                key="open"
                style={[
                  styles.hotelOutlineGreenPill,
                  {
                    backgroundColor: isDark ? 'rgba(6,78,59,0.45)' : '#ECFDF5',
                    borderColor: isDark ? 'rgba(16,185,129,0.45)' : 'rgba(6,78,59,0.28)'
                  }
                ]}
              >
                <Text
                  style={[
                    styles.hotelOutlineGreenPillText,
                    { color: isDark ? '#34D399' : colors.emerald }
                  ]}
                >
                  • {isEn ? 'Open now' : 'Ouvert'}
                </Text>
              </View>
            ) : null
          ]
            .filter(Boolean)
            .slice(0, 4);

          return (
            <View
              style={[
                styles.infoCard,
                { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }
              ]}
            >
              <View style={styles.hotelTitleRow}>
                <ExpandableTitle
                  text={listing.commonName ?? listing.title}
                  style={[styles.placeTitle, { color: tc.ink }]}
                  containerStyle={{ flex: 1 }}
                />
                <View style={styles.hotelPriceInline}>
                  <Text style={[styles.hotelPriceVal, { color: isDark ? '#34D399' : colors.emerald }]}>
                    ¥{restProfile.avgSpendCny}
                  </Text>
                  <Text style={[styles.hotelPriceUnit, { color: tc.textMuted }]}>
                    /pers
                  </Text>
                </View>
              </View>
              <View style={styles.badgeRow}>{restGreenPills}</View>
            </View>
          );
        })() : listing.categoryKey === 'interpreters' && listing.interpreterProfile ? (() => {
          const intProfile = listing.interpreterProfile;
          const intBadges = [
            intProfile.languagePairs[0] ? (
              <View
                key="lang"
                style={[
                  styles.hotelSolidGreenPill,
                  { backgroundColor: isDark ? '#10B981' : colors.emerald }
                ]}
              >
                <Text
                  style={[
                    styles.hotelSolidGreenPillText,
                    { color: isDark ? '#04140E' : '#FFFFFF' }
                  ]}
                >
                  {intProfile.languagePairs[0]}
                </Text>
              </View>
            ) : null,
            intProfile.cantonFairExperienced ? (
              <View
                key="canton"
                style={[
                  styles.hotelOutlineGreenPill,
                  {
                    backgroundColor: isDark ? 'rgba(6,78,59,0.45)' : '#ECFDF5',
                    borderColor: isDark ? 'rgba(16,185,129,0.45)' : 'rgba(6,78,59,0.28)'
                  }
                ]}
              >
                <Text
                  style={[
                    styles.hotelOutlineGreenPillText,
                    { color: isDark ? '#34D399' : colors.emerald }
                  ]}
                >
                  ✓ Canton Fair
                </Text>
              </View>
            ) : null,
            <MobileTrustBadge key="trust" trustLevel={listing.trustLevel} locale={locale} />,
            userLocation ? (
              (() => {
                const meters = approximateDistanceMeters(userLocation, listing.coordinatesWgs84);
                return (
                  <View key="dist" style={styles.distBadge}>
                    <Ionicons name="location-outline" size={11} color={colors.gold} />
                    <Text style={styles.distBadgeText}>{formatDistanceLabel(meters, locale)}</Text>
                  </View>
                );
              })()
            ) : (
              <Pressable
                key="dist-trigger"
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
            )
          ]
            .filter(Boolean)
            .slice(0, 4);

          return (
            <View
              style={[
                styles.infoCard,
                { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }
              ]}
            >
              <View style={styles.hotelTitleRow}>
                <ExpandableTitle
                  text={listing.commonName ?? listing.title}
                  style={[styles.placeTitle, { color: tc.ink }]}
                  containerStyle={{ flex: 1 }}
                />
                <View style={styles.hotelPriceInline}>
                  <Text style={[styles.hotelPriceVal, { color: isDark ? '#34D399' : colors.emerald }]}>
                    ¥{intProfile.dailyRateCny}
                  </Text>
                  <Text style={[styles.hotelPriceUnit, { color: tc.textMuted }]}>
                    /{isEn ? 'day' : 'j'}
                  </Text>
                </View>
              </View>
              <View style={styles.badgeRow}>{intBadges}</View>
            </View>
          );
        })() : listing.categoryKey === 'sourcing' && listing.sourcingProfile ? (() => {
          const srcProfile = listing.sourcingProfile;
          const srcBadges = [
            srcProfile.factoryAuditAvailable ? (
              <View
                key="qc"
                style={[
                  styles.hotelSolidGreenPill,
                  { backgroundColor: isDark ? '#10B981' : colors.emerald }
                ]}
              >
                <Text
                  style={[
                    styles.hotelSolidGreenPillText,
                    { color: isDark ? '#04140E' : '#FFFFFF' }
                  ]}
                >
                  ✓ {isEn ? 'QC Audit' : 'Audit QC Usine'}
                </Text>
              </View>
            ) : null,
            <View
              key="moq"
              style={[
                styles.hotelOutlineGreenPill,
                {
                  backgroundColor: isDark ? 'rgba(6,78,59,0.45)' : '#ECFDF5',
                  borderColor: isDark ? 'rgba(16,185,129,0.45)' : 'rgba(6,78,59,0.28)'
                }
              ]}
            >
              <Text
                style={[
                  styles.hotelOutlineGreenPillText,
                  { color: isDark ? '#34D399' : colors.emerald }
                ]}
              >
                MOQ ${srcProfile.minOrderUsd.toLocaleString()}+
              </Text>
            </View>,
            <MobileTrustBadge key="trust" trustLevel={listing.trustLevel} locale={locale} />,
            userLocation ? (
              (() => {
                const meters = approximateDistanceMeters(userLocation, listing.coordinatesWgs84);
                return (
                  <View key="dist" style={styles.distBadge}>
                    <Ionicons name="location-outline" size={11} color={colors.gold} />
                    <Text style={styles.distBadgeText}>{formatDistanceLabel(meters, locale)}</Text>
                  </View>
                );
              })()
            ) : (
              <Pressable
                key="dist-trigger"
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
            )
          ]
            .filter(Boolean)
            .slice(0, 4);

          return (
            <View
              style={[
                styles.infoCard,
                { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }
              ]}
            >
              <View style={styles.hotelTitleRow}>
                <ExpandableTitle
                  text={listing.commonName ?? listing.title}
                  style={[styles.placeTitle, { color: tc.ink }]}
                  containerStyle={{ flex: 1 }}
                />
                <View style={styles.hotelPriceInline}>
                  <Text style={[styles.hotelPriceVal, { color: isDark ? '#34D399' : colors.emerald }]}>
                    {srcProfile.commissionPercentMin}–{srcProfile.commissionPercentMax}%
                  </Text>
                </View>
              </View>
              <View style={styles.badgeRow}>{srcBadges}</View>
            </View>
          );
        })() : listing.categoryKey === 'offices' || listing.categoryKey === 'business_services' ? (() => {
          const isOffice = listing.categoryKey === 'offices';
          const officeBadges = [
            <View
              key="type"
              style={[
                styles.hotelSolidGreenPill,
                { backgroundColor: isDark ? '#10B981' : colors.emerald }
              ]}
            >
              <Text
                style={[
                  styles.hotelSolidGreenPillText,
                  { color: isDark ? '#04140E' : '#FFFFFF' }
                ]}
              >
                {isOffice
                  ? isEn
                    ? 'Office & Coworking'
                    : 'Bureaux & Coworking'
                  : isEn
                    ? 'B2B Advisory'
                    : 'Conseil B2B'}
              </Text>
            </View>,
            <View
              key="highlight"
              style={[
                styles.hotelOutlineGreenPill,
                {
                  backgroundColor: isDark ? 'rgba(6,78,59,0.45)' : '#ECFDF5',
                  borderColor: isDark ? 'rgba(16,185,129,0.45)' : 'rgba(6,78,59,0.28)'
                }
              ]}
            >
              <Text
                style={[
                  styles.hotelOutlineGreenPillText,
                  { color: isDark ? '#34D399' : colors.emerald }
                ]}
              >
                ✓ {isOffice ? (isEn ? 'Trade Address OK' : 'Domiciliation OK') : 'FR · EN · 中文'}
              </Text>
            </View>,
            <MobileTrustBadge key="trust" trustLevel={listing.trustLevel} locale={locale} />,
            userLocation ? (
              (() => {
                const meters = approximateDistanceMeters(userLocation, listing.coordinatesWgs84);
                return (
                  <View key="dist" style={styles.distBadge}>
                    <Ionicons name="location-outline" size={11} color={colors.gold} />
                    <Text style={styles.distBadgeText}>{formatDistanceLabel(meters, locale)}</Text>
                  </View>
                );
              })()
            ) : (
              <Pressable
                key="dist-trigger"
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
            )
          ]
            .filter(Boolean)
            .slice(0, 4);

          return (
            <View
              style={[
                styles.infoCard,
                { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }
              ]}
            >
              <View style={styles.hotelTitleRow}>
                <ExpandableTitle
                  text={listing.commonName ?? listing.title}
                  style={[styles.placeTitle, { color: tc.ink }]}
                  containerStyle={{ flex: 1 }}
                />
                <View style={styles.hotelPriceInline}>
                  <Text style={[styles.hotelPriceVal, { color: isDark ? '#34D399' : colors.emerald }]}>
                    {isOffice ? '¥980' : '¥1 200'}
                  </Text>
                  <Text style={[styles.hotelPriceUnit, { color: tc.textMuted }]}>
                    {isOffice ? (isEn ? '/mo+' : '/mois+') : '+'}
                  </Text>
                </View>
              </View>
              <View style={styles.badgeRow}>{officeBadges}</View>
            </View>
          );
        })() : (
          <View style={[styles.infoCard, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
            <ExpandableTitle
              text={listing.commonName ?? listing.title}
              style={[styles.placeTitle, { color: tc.ink }]}
            />
            <View style={styles.badgeRow}>
              {[
                <MobileTrustBadge key="trust" trustLevel={listing.trustLevel} locale={locale} />,
                listing.isSponsoredPlacement ? <MobileSponsoredPill key="sponsored" locale={locale} /> : null,
                hoursConfirmed ? (
                  <View
                    key="hours"
                    style={[
                      styles.statusPill,
                      {
                        backgroundColor: listing.isOpenNow ? '#ECFDF5' : tc.sand,
                        borderColor: listing.isOpenNow ? colors.emerald : tc.line
                      }
                    ]}
                  >
                    <View
                      style={[
                        styles.statusDot,
                        { backgroundColor: listing.isOpenNow ? colors.emerald : tc.textMuted }
                      ]}
                    />
                    <Text
                      style={[
                        styles.statusPillText,
                        { color: listing.isOpenNow ? colors.emerald : tc.textSecondary }
                      ]}
                    >
                      {listing.isOpenNow ? dict.common.openNow : dict.common.closedNow}
                    </Text>
                  </View>
                ) : null,
                userLocation ? (
                  (() => {
                    const meters = approximateDistanceMeters(userLocation, listing.coordinatesWgs84);
                    const travel = estimateTravelLabel(meters, locale);
                    return (
                      <View key="dist" style={styles.distBadge}>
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
                    key="dist-trigger"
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
                ),
                ratingSummary.averageScore !== null ? (
                  <View key="score" style={styles.scoreBadge}>
                    <Text style={styles.scoreBadgeText}>
                      ★ {ratingSummary.averageScore.toFixed(1)} ({ratingSummary.reviewCount})
                    </Text>
                  </View>
                ) : null
              ]
                .filter(Boolean)
                .slice(0, 4)}
            </View>
          </View>
        )}

        {/* 3a. Dedicated Meituan Hotels / Apartments or Meituan Food Section */}
        {listing.categoryKey === 'hotels' && listing.accommodationProfile ? (
          <MobileAccommodationSection
            locale={locale}
            profile={listing.accommodationProfile}
            onBookUnit={(unit, nights) => {
              setBookingModal({ mode: 'hotel', unitId: unit.id, nights });
            }}
          />
        ) : null}

        {listing.categoryKey === 'restaurants' && listing.restaurantProfile ? (
          <MobileRestaurantSection
            locale={locale}
            profile={listing.restaurantProfile}
            onReserveTable={() => {
              setBookingModal({ mode: 'restaurant' });
            }}
          />
        ) : null}

        {listing.categoryKey === 'freight' && listing.freightProfile ? (
          <MobileFreightSection
            locale={locale}
            profile={listing.freightProfile}
            onRequestQuote={(params) => {
              setB2bModal({
                mode: 'freight',
                destination: params.destination,
                freightMode: params.mode,
                volumeOrWeight: params.volumeOrWeight,
                estimatedUsd: params.estimatedUsd
              });
            }}
          />
        ) : null}

        {listing.categoryKey === 'sourcing' && listing.sourcingProfile ? (
          <MobileSourcingSection
            locale={locale}
            profile={listing.sourcingProfile}
            onStartInquiry={(params) => {
              setB2bModal({
                mode: 'sourcing',
                sector: params.sector,
                serviceKey: params.serviceKey,
                budgetUsd: params.budgetUsd
              });
            }}
          />
        ) : null}

        {listing.categoryKey === 'interpreters' && listing.interpreterProfile ? (
          <MobileInterpreterSection
            locale={locale}
            profile={listing.interpreterProfile}
            onReserveInterpreter={(params) => {
              setB2bModal({
                mode: 'interpreter',
                missionKey: params.missionKey,
                city: params.city,
                days: params.days,
                languagePair: params.languagePair,
                estimatedCny: params.estimatedCny
              });
            }}
          />
        ) : null}

        <MobileB2BInquiryModal
          visible={b2bModal !== null}
          onClose={() => setB2bModal(null)}
          locale={locale}
          mode={b2bModal?.mode ?? 'freight'}
          listingSlug={listing.slug}
          listingName={listing.commonName ?? listing.title}
          contacts={listing.contacts ?? []}
          initialDestination={b2bModal?.destination}
          initialFreightMode={b2bModal?.freightMode}
          initialVolumeOrWeight={b2bModal?.volumeOrWeight}
          initialEstimatedUsd={b2bModal?.estimatedUsd}
          initialSector={b2bModal?.sector}
          initialSourcingService={b2bModal?.serviceKey}
          initialBudgetUsd={b2bModal?.budgetUsd}
          initialMissionType={b2bModal?.missionKey}
          initialCity={b2bModal?.city}
          initialDays={b2bModal?.days}
          initialLanguagePair={b2bModal?.languagePair}
          initialEstimatedCny={b2bModal?.estimatedCny}
          availableCities={listing.interpreterProfile?.citiesCovered}
          availableLanguagePairs={listing.interpreterProfile?.languagePairs}
          availableSectors={listing.sourcingProfile?.sectors}
        />

        <MobileDirectBookingModal
          visible={bookingModal !== null}
          onClose={() => setBookingModal(null)}
          locale={locale}
          mode={bookingModal?.mode ?? 'hotel'}
          listingSlug={listing.slug}
          listingName={listing.commonName ?? listing.title}
          contacts={listing.contacts ?? []}
          units={listing.accommodationProfile?.units ?? []}
          initialUnitId={bookingModal?.unitId}
          initialNights={bookingModal?.nights}
          checkInFrom={
            listing.accommodationProfile?.policies?.checkInFrom ??
            listing.accommodationProfile?.checkInTime ??
            '12:00'
          }
          checkOutUntil={
            listing.accommodationProfile?.policies?.checkOutUntil ??
            listing.accommodationProfile?.checkOutTime ??
            '14:00'
          }
          timeSlots={listing.restaurantProfile?.reservationTimeSlots}
        />

        {listing.categoryKey === 'offices' || listing.categoryKey === 'business_services' ? (
          <>
            <MobileOfficeAdvisorySection locale={locale} categoryKey={listing.categoryKey} />
            <MobileOfficeCta
              locale={locale}
              categoryKey={listing.categoryKey}
              listingSlug={listing.slug}
              listingName={listing.commonName ?? listing.title}
              contacts={listing.contacts ?? []}
            />
          </>
        ) : null}

        {/* 3. Clickable Chinese Driver Card -> Fullscreen Taxi Mode */}
        <MobileDriverAddressBox
          addressZh={listing.addressZh}
          addressTranslated={listing.addressTranslated}
          locale={locale}
          mapAppLabel={isEn ? 'Taxi card' : 'Mode Taxi'}
          dark={isDark}
          onPress={() => setTaxiModalOpen(true)}
        />

        {/* 3b. Compact Buyer Essentials (Visitor Guidance — zero prose bloat) */}
        {listing.visitorGuidance ? (
          <View style={[styles.guidanceCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <View style={styles.guidanceHeader}>
              <Text style={[styles.guidanceTitle, { color: tc.ink }]}>
                {isEn ? 'Buyer Essentials' : 'Repères acheteur'}
              </Text>
              <Pressable
                onPress={() => setTipsOpen((v) => !v)}
                style={[styles.tipsPill, { backgroundColor: tc.sand, borderColor: tc.line }]}
              >
                <Text style={[styles.tipsPillText, { color: tc.emerald }]}>
                  {isEn ? 'Tips' : 'Conseils'} ({listing.visitorGuidance.tips.length}) {tipsOpen ? '▴' : '▾'}
                </Text>
              </Pressable>
            </View>
            <View style={styles.specGrid}>
              {[
                { label: isEn ? 'TRADE' : 'TYPE', value: listing.visitorGuidance.tradeMode },
                { label: 'MOQ', value: listing.visitorGuidance.typicalMoq },
                { label: isEn ? 'BEST TIME' : 'CRÉNEAU', value: listing.visitorGuidance.bestVisitWindow },
                { label: isEn ? 'PAYMENT' : 'PAIEMENT', value: listing.visitorGuidance.paymentModes }
              ].map((s) => (
                <View
                  key={s.label}
                  style={[styles.specTile, { backgroundColor: tc.sand, borderColor: tc.line }]}
                >
                  <Text style={[styles.specLabel, { color: tc.textMuted }]}>{s.label}</Text>
                  <Text style={[styles.specValue, { color: tc.ink }]} numberOfLines={2}>
                    {s.value}
                  </Text>
                </View>
              ))}
            </View>
            {tipsOpen && listing.visitorGuidance.tips.length > 0 ? (
              <View style={[styles.tipsList, { borderTopColor: tc.line }]}>
                {listing.visitorGuidance.tips.map((tip) => (
                  <View key={tip} style={styles.tipRow}>
                    <View style={styles.tipDot} />
                    <Text style={[styles.tipText, { color: tc.textSecondary }]}>{tip}</Text>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* 4. Optimized Contact Hub + Collapsible Hidden Maps Dropdown */}
        <View style={[styles.contactCard, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: colors.gold }]}>
          <Text style={[styles.sectionKicker, { color: tc.emerald }]}>
            {isEn ? 'CONTACT & NAVIGATION' : 'CONTACT & ITINÉRAIRE'}
          </Text>

          {waNumber ? (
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
          ) : (
            <View style={{ gap: 4 }}>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/requests/new',
                    params: {
                      city: listing.cityCode,
                      type: listing.categoryKey === 'markets' ? 'sourcing' : listing.categoryKey
                    }
                  })
                }
                style={styles.waBtn}
                accessibilityRole="button"
              >
                <Ionicons name="briefcase-outline" size={16} color={colors.gold} />
                <Text style={styles.waBtnText}>
                  {listing.categoryKey === 'markets'
                    ? isEn
                      ? 'Request a Sourcing Agent'
                      : 'Demander un agent sourcing'
                    : isEn
                      ? 'Request a Quote'
                      : 'Demander un devis'}
                </Text>
              </Pressable>
              <Text style={[styles.noWaHint, { color: tc.textMuted }]}>
                {isEn ? 'No direct WhatsApp listed yet' : 'Aucun WhatsApp direct renseigné'}
              </Text>
            </View>
          )}

          {/* 3-Case Messaging Routing CTA (Markets -> Agent + Concierge | Unclaimed -> Concierge | Claimed -> Direct Chat) */}
          {listing.categoryKey === 'markets' ? (
            <View style={{ gap: 8 }}>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/requests/new',
                    params: { city: listing.cityCode, type: 'sourcing' }
                  })
                }
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.toggleBar,
                  { backgroundColor: tc.emeraldSoft, borderColor: colors.emerald + '55' },
                  pressed && { opacity: 0.82 }
                ]}
              >
                <View style={styles.toggleLeft}>
                  <Ionicons name="people-outline" size={16} color={tc.emerald} />
                  <Text style={[styles.toggleText, { color: tc.emerald, fontWeight: '900' }]}>
                    {isEn ? 'Verified Sourcing / Interpreter' : 'Agent Sourcing / Interprète vérifié'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={15} color={tc.emerald} />
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/messages',
                    params: { with: listing.slug }
                  })
                }
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.toggleBar,
                  { backgroundColor: tc.sand, borderColor: tc.line },
                  pressed && { opacity: 0.82 }
                ]}
              >
                <View style={styles.toggleLeft}>
                  <Ionicons name="headset-outline" size={16} color={tc.emerald} />
                  <Text style={[styles.toggleText, { color: tc.ink, fontWeight: '800' }]}>
                    {isEn ? 'AfroLink Concierge' : 'Conciergerie AfroLink'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={15} color={tc.textMuted} />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/messages',
                  params: { with: listing.slug }
                })
              }
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.toggleBar,
                {
                  backgroundColor: tc.emeraldSoft,
                  borderColor: tc.emerald + '55'
                },
                pressed && { opacity: 0.82 }
              ]}
            >
              <View style={styles.toggleLeft}>
                <Ionicons
                  name={listing.trustLevel === 'unclaimed' ? 'headset-outline' : 'chatbubbles'}
                  size={16}
                  color={tc.emerald}
                />
                <Text style={[styles.toggleText, { color: tc.emerald, fontWeight: '900' }]}>
                  {listing.trustLevel === 'unclaimed'
                    ? isEn
                      ? 'AfroLink Concierge'
                      : 'Conciergerie AfroLink'
                    : isEn
                      ? 'Direct encrypted chat'
                      : 'Messagerie directe'}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={15} color={tc.emerald} />
            </Pressable>
          )}

          {/* WeChat ID + QR Card Trigger (only when supplied) */}
          {wechatHandle || listing.wechatQrUrl ? (
            <View style={[styles.wechatBar, { backgroundColor: tc.sand, borderColor: tc.line }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.wechatLabel, { color: tc.emerald }]}>WeChat</Text>
                <Text selectable style={[styles.wechatValue, { color: tc.ink }]}>
                  {wechatHandle ?? (isEn ? 'Scan official QR' : 'Scanner le QR officiel')}
                </Text>
              </View>
              <Pressable
                onPress={() => setWechatQrOpen(true)}
                style={styles.wechatQrBtn}
                accessibilityRole="button"
              >
                <Ionicons name="qr-code-outline" size={14} color={colors.gold} />
                <Text style={styles.wechatQrBtnText}>
                  {listing.wechatQrUrl ? 'QR ✓' : 'QR'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* Collapsible Opening Hours (only when confirmed) */}
          {hoursConfirmed && hours.length > 0 ? (
            <View style={[styles.hoursBox, { backgroundColor: tc.sand, borderColor: tc.line }]}>
              <Pressable
                onPress={() => setHoursOpen((v) => !v)}
                style={styles.hoursToggle}
                accessibilityRole="button"
              >
                <View style={styles.toggleLeft}>
                  <Ionicons name="time-outline" size={15} color={tc.emerald} />
                  <Text style={[styles.toggleText, { color: tc.ink }]}>
                    {isEn ? 'Opening hours' : 'Horaires'}
                  </Text>
                </View>
                <Ionicons name={hoursOpen ? 'chevron-up' : 'chevron-down'} size={15} color={tc.emerald} />
              </Pressable>
              {hoursOpen ? (
                <View style={[styles.hoursList, { borderTopColor: tc.line }]}>
                  {hours.map((h) => (
                    <View key={h.dayOfWeek} style={styles.hourRow}>
                      <Text style={[styles.hourDay, { color: tc.textMuted }]}>
                        {(isEn ? DAY_LABELS_EN : DAY_LABELS_FR)[h.dayOfWeek]}
                      </Text>
                      <Text style={[styles.hourVal, { color: tc.ink }]}>
                        {h.isClosed ? (isEn ? 'Closed' : 'Fermé') : `${h.opensAt ?? '09:00'}–${h.closesAt ?? '18:00'}`}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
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
                {isEn ? 'Claim' : 'Gérer'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 4b. Nearby Service Providers — 1-row 2-column grid + compact horizontal category tabs */}
        {nearbyProviders.length > 0 ? (() => {
          const catMap = isEn ? PROVIDER_CAT_EN : PROVIDER_CAT_FR;
          const availCats = Array.from(new Set(nearbyProviders.map((p) => p.categoryKey)));
          const filteredNearby =
            nearbyCat === 'all'
              ? nearbyProviders
              : nearbyProviders.filter((p) => p.categoryKey === nearbyCat);
          const displayedNearby = showAllNearby ? filteredNearby : filteredNearby.slice(0, 2);
          return (
            <View style={[styles.nearbyCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <View style={styles.nearbyHeaderRow}>
                <Text style={[styles.nearbyHeading, { color: tc.ink }]} numberOfLines={1}>
                  {isEn ? 'Nearby Service Providers' : 'Prestataires à proximité'}
                </Text>
                {filteredNearby.length > 2 ? (
                  <Pressable
                    onPress={() => setShowAllNearby((v) => !v)}
                    style={[styles.seeAllPill, { backgroundColor: tc.sand, borderColor: tc.line }]}
                  >
                    <Text style={[styles.seeAllPillText, { color: tc.emerald }]}>
                      {showAllNearby
                        ? isEn
                          ? 'Show less'
                          : 'Réduire'
                        : isEn
                          ? `See all (${filteredNearby.length})`
                          : `Tout (${filteredNearby.length})`}
                    </Text>
                  </Pressable>
                ) : null}
              </View>

              {availCats.length > 1 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filterPillsRow}
                >
                  {(['all', ...availCats] as const).map((cat) => {
                    const active = nearbyCat === cat;
                    return (
                      <Pressable
                        key={cat}
                        onPress={() => {
                          setNearbyCat(cat);
                          setShowAllNearby(false);
                        }}
                        style={[
                          styles.filterPill,
                          {
                            backgroundColor: active ? colors.emerald : tc.sand,
                            borderColor: active ? colors.emerald : tc.line
                          }
                        ]}
                      >
                        <Text
                          style={[
                            styles.filterPillText,
                            { color: active ? '#FFFFFF' : tc.textSecondary }
                          ]}
                        >
                          {cat === 'all' ? (isEn ? 'All' : 'Tous') : (catMap[cat] ?? cat)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              ) : null}

              <View style={styles.nearbyGrid2Col}>
                {displayedNearby.map((p) => {
                  const pMedia = getListingMedia(p.categoryKey, p.slug);
                  const pDist =
                    typeof p.distanceMeters === 'number'
                      ? formatDistanceLabel(p.distanceMeters, locale)
                      : null;
                  const isVerified = ['identity_checked', 'location_checked', 'performance_observed'].includes(
                    p.trustLevel
                  );
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() =>
                        router.push({
                          pathname: '/listings/[slug]',
                          params: { slug: p.slug }
                        })
                      }
                      style={[styles.nearbyGridCard, { backgroundColor: tc.sand, borderColor: tc.line }]}
                    >
                      <View style={styles.nearbyGridImgWrap}>
                        <Image source={{ uri: pMedia.imageUrl }} style={styles.nearbyGridImg} resizeMode="cover" />
                        <View style={styles.nearbyCatOverlay}>
                          <Text style={styles.nearbyCatOverlayText} numberOfLines={1}>
                            {catMap[p.categoryKey] ?? p.categoryKey}
                          </Text>
                        </View>
                        {pDist ? (
                          <View style={styles.nearbyDistOverlay}>
                            <Text style={styles.nearbyDistOverlayText}>{pDist}</Text>
                          </View>
                        ) : null}
                      </View>
                      <View style={styles.nearbyGridBody}>
                        <Text style={[styles.nearbyName, { color: tc.ink }]} numberOfLines={1}>
                          {p.commonName ?? p.title}
                        </Text>
                        <View style={styles.nearbyMetaLine}>
                          <Ionicons name="checkmark-circle" size={11} color={tc.emerald} />
                          <Text style={[styles.nearbyVerifiedText, { color: tc.emerald }]} numberOfLines={1}>
                            {isVerified ? (isEn ? 'Verified' : 'Vérifié') : isEn ? 'Listed' : 'Référencé'}
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })() : null}

        {/* 5. Score & Reviews — Category tabs + Top 1 best review by default + See all button */}
        {reviews.length > 0 ? (() => {
          const sortedRev = [...reviews].sort((a, b) => {
            const diff = (b.overallRating ?? 5) - (a.overallRating ?? 5);
            if (diff !== 0) return diff;
            return Date.parse(b.createdAt) - Date.parse(a.createdAt);
          });
          const matchCat = (r: ReviewItem, c: typeof reviewCat) => {
            const s = typeof r.overallRating === 'number' ? r.overallRating : 5;
            if (c === 'all') return true;
            if (c === 'good') return s >= 4;
            if (c === 'neutral') return s >= 2.5 && s < 4;
            if (c === 'bad') return s < 2.5;
            return /\b(photo|photos|vidéo|video|image|images)\b/i.test(r.comment);
          };
          const filteredRev = sortedRev.filter((r) => matchCat(r, reviewCat));
          const displayedRev = showAllReviews ? filteredRev : filteredRev.slice(0, 1);
          const revTabs = [
            { key: 'all' as const, label: isEn ? 'All' : 'Tous', count: sortedRev.length },
            { key: 'good' as const, label: isEn ? 'Good' : 'Positifs', count: sortedRev.filter((r) => matchCat(r, 'good')).length },
            { key: 'neutral' as const, label: isEn ? 'Neutral' : 'Neutres', count: sortedRev.filter((r) => matchCat(r, 'neutral')).length },
            { key: 'bad' as const, label: isEn ? 'Bad' : 'Négatifs', count: sortedRev.filter((r) => matchCat(r, 'bad')).length },
            { key: 'media' as const, label: isEn ? 'Photo/Video' : 'Photo/Vidéo', count: sortedRev.filter((r) => matchCat(r, 'media')).length }
          ];
          return (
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

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterPillsRow}
              >
                {revTabs.map((t) => {
                  const active = reviewCat === t.key;
                  return (
                    <Pressable
                      key={t.key}
                      onPress={() => {
                        setReviewCat(t.key);
                        setShowAllReviews(false);
                      }}
                      style={[
                        styles.filterPill,
                        {
                          backgroundColor: active ? colors.emerald : tc.sand,
                          borderColor: active ? colors.emerald : tc.line
                        }
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterPillText,
                          { color: active ? '#FFFFFF' : tc.textSecondary }
                        ]}
                      >
                        {t.label} ({t.count})
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {displayedRev.length === 0 ? (
                <Text style={[styles.reviewsSub, { color: tc.textMuted, paddingVertical: 6 }]}>
                  {isEn ? 'No reviews in this category yet.' : 'Aucun avis dans cette catégorie.'}
                </Text>
              ) : (
                displayedRev.map((rev, idx) => (
                  <View key={rev.id} style={[styles.reviewItem, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                    <View style={styles.reviewTop}>
                      <Text style={[styles.reviewAuthor, { color: tc.ink }]} numberOfLines={1}>
                        {rev.authorLabel ?? (isEn ? 'Verified Buyer' : 'Acheteur vérifié')}
                        {!showAllReviews && idx === 0 && reviewCat === 'all'
                          ? isEn
                            ? ' · Top'
                            : ' · Top'
                          : ''}
                      </Text>
                      <Text style={styles.reviewStars}>★ {(rev.overallRating ?? 5).toFixed(1)}</Text>
                    </View>
                    <Text style={[styles.reviewComment, { color: tc.textSecondary }]}>{rev.comment}</Text>
                    {rev.partnerReply ? (
                      <View
                        style={{
                          marginTop: 6,
                          borderLeftWidth: 3,
                          borderLeftColor: colors.emerald,
                          backgroundColor: tc.emeraldSoft,
                          borderRadius: 8,
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          gap: 2
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: '800',
                            color: tc.emerald,
                            textTransform: 'uppercase'
                          }}
                        >
                          {isEn ? 'Partner reply' : 'Réponse du partenaire'}
                        </Text>
                        <Text style={[styles.reviewComment, { color: tc.ink }]}>
                          {rev.partnerReply}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ))
              )}

              {filteredRev.length > 1 ? (
                <Pressable
                  onPress={() => setShowAllReviews((v) => !v)}
                  style={[styles.seeAllReviewsBtn, { backgroundColor: tc.sand, borderColor: tc.line }]}
                >
                  <Text style={[styles.seeAllReviewsText, { color: tc.emerald }]}>
                    {showAllReviews
                      ? isEn
                        ? 'Show top review only'
                        : 'Afficher le meilleur avis'
                      : isEn
                        ? `See all reviews (${filteredRev.length})`
                        : `Voir tous les avis (${filteredRev.length})`}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          );
        })() : null}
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

      {/* WeChat QR Code Modal (real uploaded QR image when available, honest ID card otherwise) */}
      {wechatHandle || listing.wechatQrUrl ? (
        <Modal
          visible={wechatQrOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setWechatQrOpen(false)}
        >
          <View style={styles.qrBackdrop}>
            <View style={[styles.qrSheet, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <View style={styles.qrHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.qrKicker}>WECHAT · 微信</Text>
                  <Text style={styles.qrTitle} numberOfLines={1}>
                    {listing.commonName ?? listing.title}
                  </Text>
                </View>
                <Pressable onPress={() => setWechatQrOpen(false)} style={styles.glassCircle}>
                  <Ionicons name="close" size={18} color="#FFFFFF" />
                </Pressable>
              </View>
              <View style={styles.qrBody}>
                {listing.wechatQrUrl ? (
                  <View style={{ alignItems: 'center', gap: 6 }}>
                    <View style={styles.qrBox}>
                      <Image
                        source={{ uri: listing.wechatQrUrl }}
                        style={{ width: 200, height: 200, borderRadius: 10 }}
                        resizeMode="contain"
                      />
                    </View>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: tc.emerald }}>
                      {isEn ? 'Official QR · Scan in WeChat' : 'QR officiel · Scannez dans WeChat'}
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.qrIdBox,
                      { backgroundColor: tc.sand, borderColor: tc.line, borderStyle: 'dashed' }
                    ]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '800', color: tc.emerald }}>
                      {isEn ? 'Add via WeChat ID' : 'Ajouter par ID WeChat'}
                    </Text>
                    <Text style={{ fontSize: 11, color: tc.textMuted, textAlign: 'center', marginTop: 2 }}>
                      {isEn
                        ? 'Copy the ID below, open WeChat → + → Add Contacts.'
                        : 'Copiez l’ID ci-dessous, ouvrez WeChat → + → Ajouter.'}
                    </Text>
                  </View>
                )}
                {wechatHandle ? (
                  <View style={[styles.qrIdBox, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                    <Text style={[styles.specLabel, { color: tc.textMuted }]}>WECHAT ID</Text>
                    <Text selectable style={[styles.qrIdText, { color: tc.ink }]}>
                      {wechatHandle}
                    </Text>
                  </View>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 8, width: '100%' }}>
                  {wechatHandle ? (
                    <Pressable
                      onPress={() => {
                        const nav = (globalThis as { navigator?: { clipboard?: { writeText?: (t: string) => Promise<void> } } }).navigator;
                        if (nav?.clipboard?.writeText) {
                          void nav.clipboard.writeText(wechatHandle);
                        } else {
                          void Share.share({ message: wechatHandle });
                        }
                        setToast(isEn ? `Copied: ${wechatHandle}` : `Copié : ${wechatHandle}`);
                      }}
                      style={[styles.sendBtn, { flex: 1 }]}
                    >
                      <Text style={styles.sendBtnText}>
                        {isEn ? 'Copy ID' : 'Copier l’ID'}
                      </Text>
                    </Pressable>
                  ) : null}
                  <Pressable
                    onPress={() => setWechatQrOpen(false)}
                    style={[
                      styles.sendBtn,
                      { flex: wechatHandle ? 0.7 : 1, backgroundColor: tc.sand, borderWidth: 1, borderColor: tc.line }
                    ]}
                  >
                    <Text style={[styles.sendBtnText, { color: tc.ink }]}>
                      {isEn ? 'Close' : 'Fermer'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: { paddingHorizontal: 10, gap: 10, flexGrow: 1 },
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
  hotelTitleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  hotelPriceInline: { flexDirection: 'row', alignItems: 'baseline', gap: 2, flexShrink: 0 },
  hotelPriceVal: { fontSize: 17, fontWeight: '900', letterSpacing: -0.3 },
  hotelPriceUnit: { fontSize: 11, fontWeight: '600' },
  hotelSolidGreenPill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  hotelSolidGreenPillText: { fontSize: 11, fontWeight: '800' },
  hotelOutlineGreenPill: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 3.5 },
  hotelOutlineGreenPillText: { fontSize: 11, fontWeight: '800' },
  placeTitle: { fontSize: 16.5, lineHeight: 22, fontWeight: '900', letterSpacing: -0.3 },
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
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3
  },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusPillText: { fontSize: 10.5, fontWeight: '700' },
  guidanceCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  guidanceHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  guidanceTitle: { fontSize: 14, fontWeight: '900' },
  tipsPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  tipsPillText: { fontSize: 11, fontWeight: '800' },
  specGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  specTile: { width: '48%', borderWidth: 1, borderRadius: 12, padding: 10, gap: 3 },
  specLabel: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.7 },
  specValue: { fontSize: 12, fontWeight: '800', lineHeight: 16 },
  tipsList: { borderTopWidth: 1, paddingTop: 10, gap: 6 },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  tipDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#F59E0B', marginTop: 6 },
  tipText: { flex: 1, fontSize: 12, lineHeight: 17, fontWeight: '600' },
  noWaHint: { fontSize: 11, fontWeight: '600', textAlign: 'center' },
  wechatBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9
  },
  wechatLabel: { fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  wechatValue: { fontSize: 13, fontWeight: '800' },
  wechatQrBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#064E3B',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6
  },
  wechatQrBtnText: { color: '#F59E0B', fontSize: 11, fontWeight: '900' },
  hoursBox: { borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  hoursToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  hoursList: { borderTopWidth: 1, paddingHorizontal: 12, paddingVertical: 8, gap: 5 },
  hourRow: { flexDirection: 'row', justifyContent: 'space-between' },
  hourDay: { fontSize: 11, fontWeight: '700' },
  hourVal: { fontSize: 11, fontWeight: '800' },
  nearbyCard: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  nearbyHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  nearbyHeading: { flex: 1, fontSize: 14, fontWeight: '900' },
  seeAllPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  seeAllPillText: { fontSize: 11, fontWeight: '800' },
  filterPillsRow: { flexDirection: 'row', gap: 6, paddingVertical: 2 },
  filterPill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  filterPillText: { fontSize: 11, fontWeight: '800' },
  nearbyGrid2Col: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  nearbyGridCard: {
    width: '48.4%',
    borderWidth: 1,
    borderRadius: 14,
    overflow: 'hidden'
  },
  nearbyGridImgWrap: { width: '100%', height: 86, backgroundColor: '#0B1F17', position: 'relative' },
  nearbyGridImg: { width: '100%', height: '100%' },
  nearbyCatOverlay: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(11,31,23,0.82)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  nearbyCatOverlayText: { color: '#FFFFFF', fontSize: 9.5, fontWeight: '800' },
  nearbyDistOverlay: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    backgroundColor: 'rgba(6,78,59,0.92)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6
  },
  nearbyDistOverlayText: { color: '#F59E0B', fontSize: 9.5, fontWeight: '800' },
  nearbyGridBody: { padding: 8, gap: 3 },
  nearbyMetaLine: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nearbyVerifiedText: { fontSize: 10, fontWeight: '800' },
  nearbyName: { fontSize: 12, fontWeight: '900' },
  seeAllReviewsBtn: {
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center'
  },
  seeAllReviewsText: { fontSize: 12, fontWeight: '800' },
  qrBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11,31,23,0.78)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20
  },
  qrSheet: {
    width: '100%',
    maxWidth: 360,
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden'
  },
  qrHeader: {
    backgroundColor: '#064E3B',
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10
  },
  qrKicker: { color: '#F59E0B', fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  qrTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  qrBody: { padding: 18, alignItems: 'center', gap: 14 },
  qrBox: {
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E7DC'
  },
  qrIdBox: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    alignItems: 'center',
    gap: 2
  },
  qrIdText: { fontSize: 16, fontWeight: '900' }
});
