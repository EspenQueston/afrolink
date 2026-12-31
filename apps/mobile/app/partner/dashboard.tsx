import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import * as SecureStore from 'expo-secure-store';
import { formatCityLabel } from '@afrolink/config/guangdong';
import {
  AFRICA_FREIGHT_COUNTRIES,
  FREIGHT_PRODUCT_PRESETS,
  FREIGHT_TRANSIT_PRESETS,
  findAfricaFreightCountry
} from '@afrolink/config/tariff-presets';
import type { FreightCurrency, FreightMode, FreightProfile, FreightTariffItem, FreightUnit } from '@afrolink/schemas';
import { MobilePartnerCampaignsPanel } from '../../src/components/mobile-partner-campaigns-panel';
import { useLiveForegroundSync } from '../../src/hooks/use-live-sync';
import {
  mobileApiRequest,
  mobileUploadPartnerFile,
  mobileUploadPaymentProof,
  resolveMobileAssetUrl
} from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

type PartnerTab = 'dashboard' | 'messages' | 'services' | 'campaigns' | 'account';

interface PartnerAssignment {
  id?: string;
  assignmentId?: string;
  requestId: string;
  referenceCode?: string;
  requestType?: string;
  city?: string;
  summaryNeed?: string;
  status: string;
  creditCost?: number;
  contactUnlocked?: boolean;
  requesterContact?: string | null;
  requesterContactDisplay?: string | null;
}

interface PartnerCredits {
  balance?: number;
  wallet?: { balanceCredits?: number };
}

interface PartnerMetrics {
  leadsReceived?: number;
  leadsAccepted?: number;
  quotesSent?: number;
  dealsWon?: number;
  creditsSpent?: number;
  currentBalance?: number;
  assignedLeads?: number;
  profileViews?: number;
  contactClicks?: number;
  directBookingsCount?: number;
  kybStatus?: 'not_submitted' | 'pending' | 'approved' | 'rejected';
  kybReviewNote?: string | null;
}

interface PartnerQrResponse {
  title: string;
  checkInUrl: string;
  expiresAt: string;
  message?: string;
}

interface PartnerListingSummary {
  id: string;
  slug: string;
  categoryKey?: string;
  officialName?: string;
  commonName?: string | null;
  summaryFr?: string;
  servicesTagsFr?: string[];
  mediaUrls?: string[];
  wechatQrUrl?: string | null;
  freightProfile?: FreightProfile | null;
}

interface PartnerDirectBooking {
  id: string;
  referenceCode: string;
  bookingType: string;
  listingName: string;
  guestName: string;
  phoneOrWhatsapp: string;
  unitName?: string | null;
  status: string;
}

interface PartnerProfile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  phoneE164: string | null;
  preferredChannel?: string;
  preferredLocale?: string;
  countryCode?: string | null;
}

interface ChatConversationItem {
  id: string;
  counterpartName: string;
  lastMessagePreview: string;
  lastMessageAt: string;
  unreadCount: number;
}

interface PartnerReviewItem {
  id: string;
  listingName: string;
  authorLabel: string;
  overallRating: number | null;
  comment: string;
  partnerReply: string | null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return (name.trim().slice(0, 2) || 'PT').toUpperCase();
}

export default function MobilePartnerDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [activeTab, setActiveTab] = useState<PartnerTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [notPartner, setNotPartner] = useState(false);
  const [kybDismissed, setKybDismissed] = useState(false);

  const [profile, setProfile] = useState<PartnerProfile | null>(null);
  const [assignments, setAssignments] = useState<PartnerAssignment[]>([]);
  const [partnerListings, setPartnerListings] = useState<PartnerListingSummary[]>([]);
  const [directBookings, setDirectBookings] = useState<PartnerDirectBooking[]>([]);
  const [conversations, setConversations] = useState<ChatConversationItem[]>([]);
  const [partnerReviews, setPartnerReviews] = useState<PartnerReviewItem[]>([]);
  const [credits, setCredits] = useState<number>(0);
  const [metrics, setMetrics] = useState<PartnerMetrics>({});

  // Services form
  const [editListingId, setEditListingId] = useState('');
  const [editName, setEditName] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editPhotos, setEditPhotos] = useState<string[]>([]);
  const [editTariffs, setEditTariffs] = useState<FreightTariffItem[]>([]);
  const [editCurrency, setEditCurrency] = useState<FreightCurrency>('USD');
  const [pickerState, setPickerState] = useState<{
    idx: number;
    field: 'product' | 'country' | 'city' | 'transit';
    customDraft: string;
  } | null>(null);
  const [savingListing, setSavingListing] = useState(false);

  // Account form (synchronized with /me User Account)
  const [accDisplayName, setAccDisplayName] = useState('');
  const [accPhone, setAccPhone] = useState('');
  const [accPreferredChannel, setAccPreferredChannel] = useState('whatsapp');
  const [accPreferredLocale, setAccPreferredLocale] = useState('fr');
  const [accAvatarUrl, setAccAvatarUrl] = useState<string | null>(null);
  const [accWechatQr, setAccWechatQr] = useState<string | null>(null);
  const [accSaving, setAccSaving] = useState(false);
  const [syncingAcc, setSyncingAcc] = useState(false);
  const [profileFormOpen, setProfileFormOpen] = useState(true);

  // KYB form
  const [kybOpen, setKybOpen] = useState(false);
  const [kybLicenseNo, setKybLicenseNo] = useState('');
  const [kybLicenseUrl, setKybLicenseUrl] = useState('');
  const [kybOfficeUrl, setKybOfficeUrl] = useState('');
  const [kybBusy, setKybBusy] = useState(false);
  const [uploadingPurpose, setUploadingPurpose] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [insufficientCredits, setInsufficientCredits] = useState(false);
  const [billingData, setBillingData] = useState<{
    walletBalance: number;
    subscription: {
      planCode: 'starter' | 'verified' | 'growth' | 'business';
      planName: string;
      monthlyUsd: number;
      includedMonthlyCredits: number;
      featuresFr: string[];
      featuresEn: string[];
      status: string;
      startedAt: string | null;
      expiresAt: string | null;
      daysRemaining: number | null;
    };
    plans: Array<{ code: 'starter' | 'verified' | 'growth' | 'business'; rank: number; name: string; monthlyUsd: number; includedMonthlyCredits: number }>;
    topUpPacks: Array<{ code: 'topup_3' | 'topup_5' | 'topup_10' | 'topup_15'; credits: number; priceUsd: number }>;
    paymentConfig: { wechatQrUrl: string | null; alipayQrUrl: string | null; wechatAccountName: string | null; alipayAccountName: string | null };
  } | null>(null);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [selectedTopUpPack, setSelectedTopUpPack] = useState<'topup_3' | 'topup_5' | 'topup_10' | 'topup_15'>('topup_5');
  const [payMethod, setPayMethod] = useState<'wechat_pay' | 'alipay'>('wechat_pay');
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [planMode, setPlanMode] = useState<'upgrade' | 'downgrade' | null>(null);
  const [targetPlanCode, setTargetPlanCode] = useState<'starter' | 'verified' | 'growth' | 'business'>('verified');
  const [billingBusy, setBillingBusy] = useState(false);
  const [qrSlug, setQrSlug] = useState('');
  const [qrData, setQrData] = useState<PartnerQrResponse | null>(null);
  const [qrPanelOpen, setQrPanelOpen] = useState(false);
  const [qrBusy, setQrBusy] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

  const primaryListing = partnerListings[0] ?? null;
  const isVerified = metrics.kybStatus === 'approved';
  const brandName =
    primaryListing?.commonName ??
    primaryListing?.officialName ??
    profile?.displayName ??
    (isEn ? 'Partner Studio' : 'Espace Partenaire');

  useEffect(() => {
    if (!profile?.id) return;
    const key = `afl_partner_kyb_dismissed_${profile.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    if (Platform.OS === 'web') {
      try {
        const storage = (globalThis as { localStorage?: { getItem: (k: string) => string | null } })
          .localStorage;
        setKybDismissed(storage?.getItem(key) === '1');
      } catch {
        // ignore
      }
    } else {
      void SecureStore.getItemAsync(key).then((v) => setKybDismissed(v === '1')).catch(() => null);
    }
  }, [profile?.id]);

  const dismissKybBanner = () => {
    setKybDismissed(true);
    if (!profile?.id) return;
    const key = `afl_partner_kyb_dismissed_${profile.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
    if (Platform.OS === 'web') {
      try {
        const storage = (globalThis as { localStorage?: { setItem: (k: string, v: string) => void } })
          .localStorage;
        storage?.setItem(key, '1');
      } catch {
        // ignore
      }
    } else {
      void SecureStore.setItemAsync(key, '1').catch(() => null);
    }
  };

  const pickAndUpload = async (
    purpose: 'kyb_license' | 'kyb_office' | 'wechat_qr' | 'listing_photo' | 'logo',
    onUrl: (url: string) => void
  ) => {
    setUploadingPurpose(purpose);
    setNotice(null);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.78,
        allowsEditing: purpose === 'logo'
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      const up = await mobileUploadPartnerFile({
        uri: asset.uri,
        mimeType: asset.mimeType ?? 'image/jpeg',
        fileName: asset.fileName ?? `${purpose}.jpg`,
        purpose
      });
      if (up.ok && up.url) {
        onUrl(up.url);
        if (purpose === 'logo') {
          await mobileApiRequest('/me', {
            method: 'PATCH',
            idempotencyPrefix: 'mob-partner-logo',
            body: { avatarUrl: up.url }
          }).catch(() => null);
        }
        setNotice(isEn ? 'Image uploaded & synced ✓' : 'Image importée et synchronisée ✓');
      } else {
        setNotice(up.message ?? (isEn ? 'Upload failed.' : 'Échec de l’import.'));
      }
    } finally {
      setUploadingPurpose(null);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const aRes = await mobileApiRequest<{ items?: PartnerAssignment[] }>('/partner/assignments');
      if (aRes.status === 401) {
        setNeedsAuth(true);
        return;
      }
      setNeedsAuth(false);
      if (aRes.status === 403) {
        setNotPartner(true);
        return;
      }
      setNotPartner(false);

      const [cRes, mRes, lRes, rRes, meRes, chRes, bRes] = await Promise.all([
        mobileApiRequest<PartnerCredits>('/partner/credits'),
        mobileApiRequest<PartnerMetrics & { metrics?: PartnerMetrics }>('/partner/metrics'),
        mobileApiRequest<{ items?: PartnerListingSummary[]; directBookings?: PartnerDirectBooking[] }>('/partner/listings'),
        mobileApiRequest<{ items?: PartnerReviewItem[] }>('/partner/reviews'),
        mobileApiRequest<{ profile?: PartnerProfile } & Partial<PartnerProfile>>('/me'),
        mobileApiRequest<{ items?: ChatConversationItem[] }>('/chat/conversations'),
        mobileApiRequest<NonNullable<typeof billingData>>('/partner/billing')
      ]);
      if (bRes.ok && bRes.data?.subscription) {
        setBillingData(bRes.data);
      }

      setAssignments(aRes.ok && Array.isArray(aRes.data.items) ? aRes.data.items : []);
      setCredits(cRes.data.wallet?.balanceCredits ?? cRes.data.balance ?? 0);
      setMetrics(mRes.ok ? (mRes.data.metrics ?? mRes.data) : {});
      const listItems = lRes.ok && Array.isArray(lRes.data.items) ? lRes.data.items : [];
      setPartnerListings(listItems);
      setDirectBookings(lRes.ok && Array.isArray(lRes.data.directBookings) ? lRes.data.directBookings : []);
      setPartnerReviews(rRes.ok && Array.isArray(rRes.data.items) ? rRes.data.items : []);
      setConversations(chRes.ok && Array.isArray(chRes.data.items) ? chRes.data.items : []);

      if (meRes.ok) {
        const p = meRes.data.profile ?? (meRes.data.id ? (meRes.data as PartnerProfile) : null);
        if (p) {
          setProfile(p);
          setAccDisplayName(p.displayName ?? '');
          setAccPhone(p.phoneE164 ?? '');
          setAccPreferredChannel(p.preferredChannel ?? 'whatsapp');
          setAccPreferredLocale(p.preferredLocale ?? 'fr');
          setAccAvatarUrl(p.avatarUrl ?? null);
        }
      }

      if (listItems[0]) {
        const first = listItems[0];
        setQrSlug((prev) => prev || first.slug);
        setAccWechatQr(first.wechatQrUrl ?? null);
        if (!editListingId) {
          setEditListingId(first.id);
          setEditName(first.commonName ?? first.officialName ?? '');
          setEditSummary(first.summaryFr ?? '');
          setEditTags((first.servicesTagsFr ?? []).join(', '));
          setEditPhotos(first.mediaUrls ?? []);
          if (first.freightProfile) {
            setEditCurrency(first.freightProfile.currency ?? 'USD');
            setEditTariffs(first.freightProfile.tariffGrid ?? []);
          }
        }
      }
    } catch {
      setNotice(isEn ? 'Offline — pull to refresh.' : 'Hors ligne — tirez pour rafraîchir.');
    } finally {
      setLoading(false);
    }
  }, [isEn, editListingId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useLiveForegroundSync(load);

  const saveListingChanges = async () => {
    if (!editListingId) return;
    setSavingListing(true);
    setNotice(null);
    try {
      const bodyPayload: Record<string, unknown> = {
        listingId: editListingId,
        commonName: editName.trim() || undefined,
        summaryFr: editSummary.trim(),
        servicesTagsFr: editTags
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        mediaUrls: editPhotos,
        wechatQrUrl: accWechatQr || null
      };
      if (primaryListing?.categoryKey === 'freight' && primaryListing.freightProfile) {
        bodyPayload.freightProfile = {
          ...primaryListing.freightProfile,
          currency: editCurrency,
          tariffGrid: editTariffs.filter((t) => t.productCategoryFr.trim().length >= 2)
        };
      }
      const res = await mobileApiRequest<{ message?: string }>('/partner/listings', {
        method: 'PATCH',
        idempotencyPrefix: 'mob-partner-svc',
        body: bodyPayload
      });
      setNotice(
        res.ok
          ? isEn ? 'Services & portfolio saved ✓' : 'Services et portfolio enregistrés ✓'
          : res.data.message ?? (isEn ? 'Save failed.' : 'Échec de sauvegarde.')
      );
      if (res.ok) await load();
    } finally {
      setSavingListing(false);
    }
  };

  const syncFromUserAccount = async () => {
    setSyncingAcc(true);
    setNotice(null);
    try {
      const meRes = await mobileApiRequest<{ profile?: PartnerProfile } & Partial<PartnerProfile>>('/me');
      if (meRes.ok) {
        const p = meRes.data.profile ?? (meRes.data.id ? (meRes.data as PartnerProfile) : null);
        if (p) {
          setProfile(p);
          setAccDisplayName(p.displayName ?? '');
          setAccPhone(p.phoneE164 ?? '');
          setAccPreferredChannel(p.preferredChannel ?? 'whatsapp');
          setAccPreferredLocale(p.preferredLocale ?? 'fr');
          setAccAvatarUrl(p.avatarUrl ?? null);
          setNotice(isEn ? 'Synced from User Account ✓' : 'Synchronisé depuis Mon Compte ✓');
        }
      }
    } finally {
      setSyncingAcc(false);
    }
  };

  const saveAccountChanges = async () => {
    setAccSaving(true);
    setNotice(null);
    try {
      const pRes = await mobileApiRequest<{ message?: string }>('/me', {
        method: 'PATCH',
        idempotencyPrefix: 'mob-partner-acc',
        body: {
          displayName: accDisplayName.trim() || undefined,
          avatarUrl: accAvatarUrl,
          preferredChannel: accPreferredChannel,
          preferredLocale: accPreferredLocale
        }
      });
      if (!pRes.ok) {
        setNotice(pRes.data.message ?? (isEn ? 'Profile save failed.' : 'Échec sauvegarde profil.'));
        return;
      }
      if (accPhone.trim() && accPhone.trim() !== (profile?.phoneE164 ?? '')) {
        await mobileApiRequest('/me/phone', {
          method: 'PATCH',
          idempotencyPrefix: 'mob-partner-phone',
          body: { phone: { raw: accPhone.trim() } }
        }).catch(() => null);
      }
      if (primaryListing) {
        await mobileApiRequest('/partner/listings', {
          method: 'PATCH',
          idempotencyPrefix: 'mob-partner-wqr',
          body: {
            listingId: primaryListing.id,
            wechatQrUrl: accWechatQr || null
          }
        });
      }
      setNotice(isEn ? 'Partner account saved ✓' : 'Compte partenaire enregistré ✓');
      await load();
    } finally {
      setAccSaving(false);
    }
  };

  const submitKyb = async () => {
    if (!kybLicenseNo.trim() || !kybLicenseUrl.trim() || !kybOfficeUrl.trim()) {
      setNotice(isEn ? 'Complete license number and both photos.' : 'Complétez le N° licence et les 2 photos.');
      return;
    }
    setKybBusy(true);
    try {
      const res = await mobileApiRequest<{ message?: string }>('/partner/kyb', {
        method: 'POST',
        idempotencyPrefix: 'mob-kyb',
        body: {
          businessLicenseNo: kybLicenseNo.trim(),
          licenseDocUrl: kybLicenseUrl.trim(),
          officePhotoUrl: kybOfficeUrl.trim()
        }
      });
      if (res.ok) {
        setKybOpen(false);
        setNotice(isEn ? 'KYB submitted ✓' : 'Dossier KYB transmis ✓');
        await load();
      } else {
        setNotice(res.data.message ?? (isEn ? 'KYB submission failed.' : 'Échec soumission KYB.'));
      }
    } finally {
      setKybBusy(false);
    }
  };

  const submitReviewReply = async (reviewId: string) => {
    const reply = (replyDrafts[reviewId] ?? '').trim();
    if (reply.length < 3) return;
    setReplyBusyId(reviewId);
    try {
      const res = await mobileApiRequest(`/partner/reviews/${reviewId}/reply`, {
        method: 'POST',
        body: { reply }
      });
      if (res.ok) {
        setReplyDrafts((prev) => ({ ...prev, [reviewId]: '' }));
        setNotice(isEn ? 'Reply published ✓' : 'Réponse publiée ✓');
        void load();
      }
    } finally {
      setReplyBusyId(null);
    }
  };

  const generateCounterQr = async () => {
    const slug = qrSlug.trim() || primaryListing?.slug || '';
    if (!slug) return;
    setQrBusy(true);
    try {
      const res = await mobileApiRequest<PartnerQrResponse>(
        `/partner/qr/${encodeURIComponent(slug)}?locale=${isEn ? 'en' : 'fr'}`
      );
      if (res.ok && res.data.checkInUrl) {
        setQrData(res.data);
        setQrPanelOpen(true);
      } else {
        setNotice(res.data.message ?? (isEn ? 'Unable to generate QR.' : 'Impossible de générer le QR.'));
      }
    } finally {
      setQrBusy(false);
    }
  };

  const actOnAssignment = async (id: string, action: 'accept' | 'decline') => {
    setBusyId(id);
    try {
      const res = await mobileApiRequest<{ error?: string; code?: string; message?: string }>(
        `/partner/assignments/${id}/${action}`,
        {
          method: 'POST',
          idempotencyPrefix: `mob-partner-${action}`,
          body: action === 'decline' ? { reason: 'capacity_full' } : {}
        }
      );
      if (
        !res.ok &&
        (res.status === 402 || res.data.error === 'INSUFFICIENT_CREDITS' || res.data.code === 'INSUFFICIENT_CREDITS')
      ) {
        setInsufficientCredits(true);
        setNotice(
          isEn
            ? 'Not enough credits (1 credit required).'
            : 'Crédits insuffisants (1 crédit requis).'
        );
        return;
      }
      setInsufficientCredits(false);
      setNotice(
        res.ok
          ? action === 'accept'
            ? isEn ? 'Lead accepted (-1 credit) ✓' : 'Lead accepté (-1 crédit) ✓'
            : isEn ? 'Lead declined.' : 'Lead refusé.'
          : res.data.message ?? (isEn ? 'Action failed.' : 'Échec.')
      );
      if (res.ok) await load();
    } finally {
      setBusyId(null);
    }
  };

  const pickPaymentProof = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.78
    });
    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];
    setBillingBusy(true);
    try {
      const up = await mobileUploadPaymentProof({
        uri: asset.uri,
        mimeType: asset.mimeType ?? 'image/jpeg',
        fileName: asset.fileName ?? 'payment-proof.jpg'
      });
      if (up.ok && up.url) {
        setProofUrl(up.url);
        setNotice(isEn ? 'Payment proof uploaded ✓' : 'Preuve importée ✓');
      } else {
        setNotice(up.message ?? (isEn ? 'Upload failed.' : 'Échec import preuve.'));
      }
    } finally {
      setBillingBusy(false);
    }
  };

  const submitTopUp = async () => {
    if (!proofUrl) {
      setNotice(isEn ? 'Upload WeChat/Alipay proof first.' : 'Importez votre preuve WeChat/Alipay.');
      return;
    }
    setBillingBusy(true);
    try {
      const res = await mobileApiRequest<{ message?: string }>('/partner/credits/topup', {
        method: 'POST',
        body: { packCode: selectedTopUpPack, paymentMethod: payMethod, paymentProofUrl: proofUrl }
      });
      setNotice(res.data.message ?? (res.ok ? 'Top-Up envoyé ✓' : 'Échec Top-Up.'));
      if (res.ok) {
        setProofUrl(null);
        setTopUpOpen(false);
        await load();
      }
    } finally {
      setBillingBusy(false);
    }
  };

  const submitPlanChange = async () => {
    if (targetPlanCode !== 'starter' && !proofUrl) {
      setNotice(isEn ? 'Upload payment proof first.' : 'Importez votre preuve de paiement.');
      return;
    }
    setBillingBusy(true);
    try {
      const res = await mobileApiRequest<{ message?: string }>('/partner/billing/change-plan', {
        method: 'POST',
        body: {
          targetPlanCode,
          paymentMethod: targetPlanCode === 'starter' ? 'free' : payMethod,
          ...(targetPlanCode !== 'starter' && proofUrl ? { paymentProofUrl: proofUrl } : {})
        }
      });
      setNotice(res.data.message ?? (res.ok ? 'Demande envoyée ✓' : 'Échec.'));
      if (res.ok) {
        setProofUrl(null);
        setPlanMode(null);
        await load();
      }
    } finally {
      setBillingBusy(false);
    }
  };

  const avatarSrc = resolveMobileAssetUrl(accAvatarUrl);
  const qrSrc = resolveMobileAssetUrl(accWechatQr);
  const viewsVal = metrics.profileViews ?? 0;
  const clicksVal = metrics.contactClicks ?? 0;
  const leadsVal = metrics.leadsReceived ?? assignments.length;
  const wonVal = metrics.dealsWon ?? 0;
  const chartBars = [0.45, 0.65, 0.52, 0.85, 0.72, 0.62, 1.0];
  const dayLabels = isEn ? ['M', 'T', 'W', 'T', 'F', 'S', 'T'] : ['L', 'M', 'M', 'J', 'V', 'S', 'A'];

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      {/* Deep Forest-Obsidian #0B1F17 Partner Studio Header */}
      <View style={[styles.studioHeader, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </Pressable>
        <View style={styles.headerCenter}>
          <View
            style={[
              styles.headerAvatar,
              avatarSrc
                ? { backgroundColor: 'transparent', borderWidth: 0, borderRadius: 999 }
                : undefined
            ]}
          >
            {avatarSrc ? (
              <Image source={{ uri: avatarSrc }} style={styles.headerAvatarImg} resizeMode="contain" />
            ) : (
              <Text style={styles.headerAvatarText}>{getInitials(brandName)}</Text>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text numberOfLines={1} style={styles.headerTitle}>
                {brandName}
              </Text>
              {isVerified ? (
                <View style={styles.verifiedPill}>
                  <Text style={styles.verifiedPillText}>✓ {isEn ? 'Verified' : 'Vérifié'}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.headerSub}>
              {metrics.currentBalance ?? credits} {isEn ? 'credits' : 'crédits'}
            </Text>
          </View>
        </View>
        <Pressable onPress={() => router.push('/partner/onboarding')} style={styles.planPill}>
          <Text style={styles.planPillText}>{isEn ? 'Plans' : 'Plans'}</Text>
        </Pressable>
      </View>

      {/* 4-Tab Partner Studio Switcher */}
      {!needsAuth && !notPartner ? (
        <View style={[styles.tabStrip, { backgroundColor: tc.white, borderBottomColor: tc.line }]}>
          {(
            [
              { key: 'dashboard', label: isEn ? 'Dashboard' : 'Tableau', icon: 'grid-outline' },
              { key: 'messages', label: isEn ? 'Messages' : 'Messages', icon: 'chatbubble-ellipses-outline' },
              { key: 'services', label: isEn ? 'Services' : 'Services', icon: 'briefcase-outline' },
              { key: 'campaigns', label: isEn ? 'Ads' : 'Sponsor', icon: 'megaphone-outline' },
              { key: 'account', label: isEn ? 'Account' : 'Compte', icon: 'person-outline' }
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[styles.tabBtn, active && { backgroundColor: colors.emerald }]}
              >
                <Ionicons
                  name={tab.icon}
                  size={15}
                  color={active ? colors.gold : tc.textMuted}
                />
                <Text style={[styles.tabLabel, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={colors.emerald} />}
      >
        {notice ? (
          <View style={styles.toastBar}>
            <Text style={styles.toastText}>{notice}</Text>
            <Pressable onPress={() => setNotice(null)} hitSlop={8}>
              <Ionicons name="close" size={16} color="#FFFFFF" />
            </Pressable>
          </View>
        ) : null}

        {loading && !needsAuth && !notPartner && partnerListings.length === 0 ? (
          <ActivityIndicator color={colors.emerald} style={{ marginTop: 40 }} />
        ) : needsAuth ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Text style={[styles.body, { color: tc.textSecondary }]}>
              {isEn ? 'Sign in to access Partner Studio.' : 'Connectez-vous pour accéder à votre Espace Partenaire.'}
            </Text>
            <Pressable onPress={() => router.push('/(auth)/sign-in')} style={styles.primaryBtn}>
              <Text style={styles.primaryText}>{isEn ? 'Sign in →' : 'Se connecter →'}</Text>
            </Pressable>
          </View>
        ) : notPartner ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Ionicons name="storefront-outline" size={28} color={colors.emerald} />
            <Text style={[styles.cardTitle, { color: tc.ink }]}>
              {isEn ? 'Activate Partner Studio' : 'Activer votre Espace Partenaire'}
            </Text>
            <Text style={[styles.body, { color: tc.textSecondary }]}>
              {isEn ? 'Claim your business listing to unlock leads & messaging.' : 'Revendiquez votre fiche pour accéder aux leads et à la messagerie.'}
            </Text>
            <Pressable onPress={() => router.push('/partner/onboarding')} style={styles.primaryBtn}>
              <Text style={styles.primaryText}>{isEn ? 'Claim my business →' : 'Revendiquer ma fiche →'}</Text>
            </Pressable>
          </View>
        ) : null}

        {/* ════════════════════ 1. DASHBOARD TAB ════════════════════ */}
        {!needsAuth && !notPartner && activeTab === 'dashboard' ? (
          <>
            {/* Dismissible KYB Verified Banner */}
            {isVerified && !kybDismissed ? (
              <View style={styles.kybBanner}>
                <View style={styles.kybBannerIcon}>
                  <Text style={{ fontSize: 15, fontWeight: '900', color: '#0B1F17' }}>✓</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.kybBannerTitle}>
                    {isEn ? 'KYB Verification · Verified' : 'Vérification KYB · Vérifié'}
                  </Text>
                  <Text style={styles.kybBannerSub}>
                    {isEn ? 'Badge active on your profile.' : 'Badge vérifié actif sur votre compte.'}
                  </Text>
                </View>
                <Pressable onPress={dismissKybBanner} hitSlop={10} style={styles.kybCloseBtn}>
                  <Ionicons name="close" size={16} color="#FFFFFF" />
                </Pressable>
              </View>
            ) : !isVerified ? (
              <View style={[styles.card, { backgroundColor: tc.white, borderColor: colors.gold }]}>
                <View style={styles.rowBetween}>
                  <Text style={[styles.cardTitle, { color: tc.ink }]}>
                    {isEn ? 'KYB Verification' : 'Vérification KYB'}
                  </Text>
                  <Pressable onPress={() => setKybOpen((v) => !v)} style={styles.smallEmeraldBtn}>
                    <Text style={styles.smallEmeraldText}>
                      {kybOpen ? (isEn ? 'Close' : 'Fermer') : isEn ? 'Submit' : 'Déposer'}
                    </Text>
                  </Pressable>
                </View>
                {kybOpen ? (
                  <View style={{ gap: 8, marginTop: 6 }}>
                    <TextInput
                      value={kybLicenseNo}
                      onChangeText={setKybLicenseNo}
                      placeholder={isEn ? 'Business License No.' : 'N° Licence commerciale'}
                      placeholderTextColor={tc.placeholder}
                      style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />
                    <View style={styles.rowGap}>
                      <Pressable
                        onPress={() => void pickAndUpload('kyb_license', setKybLicenseUrl)}
                        style={[styles.outlineBtn, { flex: 1, borderColor: tc.line }]}
                      >
                        <Text style={[styles.outlineBtnText, { color: tc.ink }]}>
                          {kybLicenseUrl ? '✓ Licence' : uploadingPurpose === 'kyb_license' ? '…' : '+ Licence'}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void pickAndUpload('kyb_office', setKybOfficeUrl)}
                        style={[styles.outlineBtn, { flex: 1, borderColor: tc.line }]}
                      >
                        <Text style={[styles.outlineBtnText, { color: tc.ink }]}>
                          {kybOfficeUrl ? '✓ Bureau' : uploadingPurpose === 'kyb_office' ? '…' : '+ Bureau'}
                        </Text>
                      </Pressable>
                    </View>
                    <Pressable onPress={() => void submitKyb()} disabled={kybBusy} style={styles.primaryBtn}>
                      <Text style={styles.primaryText}>{kybBusy ? '…' : isEn ? 'Submit KYB' : 'Envoyer KYB'}</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* 2x2 KPI Grid */}
            <View style={styles.kpiGrid}>
              <View style={[styles.kpiCard, styles.kpiCardPrimary]}>
                <Text style={styles.kpiLabelLight}>{isEn ? 'Credits' : 'Crédits'}</Text>
                <Text style={styles.kpiValueLight}>{metrics.currentBalance ?? credits}</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.kpiLabel, { color: tc.textMuted }]}>{isEn ? 'Views' : 'Vues fiche'}</Text>
                <Text style={[styles.kpiValue, { color: tc.ink }]}>{viewsVal}</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.kpiLabel, { color: tc.textMuted }]}>{isEn ? 'Leads' : 'Leads reçus'}</Text>
                <Text style={[styles.kpiValue, { color: tc.ink }]}>{leadsVal}</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.kpiLabel, { color: tc.textMuted }]}>{isEn ? 'Direct' : 'Demandes'}</Text>
                <Text style={[styles.kpiValue, { color: colors.gold }]}>
                  {metrics.directBookingsCount ?? directBookings.length}
                </Text>
              </View>
            </View>

            {/* Simplified 7-Day Activity Bar Visual */}
            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.cardTitle, { color: tc.ink, fontSize: 14 }]}>
                  {isEn ? '7-Day Activity' : 'Activité 7 jours'}
                </Text>
                <Text style={[styles.meta, { color: colors.emerald }]}>
                  {viewsVal} {isEn ? 'views' : 'vues'} · {clicksVal} {isEn ? 'clicks' : 'clics'}
                </Text>
              </View>
              <View style={styles.chartRow}>
                {chartBars.map((ratio, idx) => {
                  const barH = Math.max(10, Math.round((viewsVal > 0 ? ratio : 0.18) * 52));
                  const isToday = idx === chartBars.length - 1;
                  return (
                    <View key={idx} style={styles.chartCol}>
                      <View style={[styles.chartTrack, { height: 52 }]}>
                        <View
                          style={[
                            styles.chartBar,
                            {
                              height: barH,
                              backgroundColor: isToday ? colors.gold : colors.emerald
                            }
                          ]}
                        />
                      </View>
                      <Text style={[styles.chartDay, { color: tc.textMuted }]}>{dayLabels[idx]}</Text>
                    </View>
                  );
                })}
              </View>
            </View>

            {/* Leads Inbox */}
            <Text style={[styles.sectionTitle, { color: tc.ink }]}>
              {isEn ? `B2B Leads (${assignments.length})` : `Prospects B2B (${assignments.length})`}
            </Text>
            {insufficientCredits ? (
              <View style={[styles.card, { backgroundColor: '#FEF3C7', borderColor: colors.gold }]}>
                <Text style={[styles.cardTitle, { color: '#0B1F17', fontSize: 13 }]}>
                  {isEn ? 'Not enough credits to accept' : 'Crédits insuffisants pour accepter'}
                </Text>
                <View style={styles.rowGap}>
                  <Pressable
                    onPress={() => {
                      setTopUpOpen(true);
                      setPlanMode(null);
                      setActiveTab('account');
                    }}
                    style={[styles.smallEmeraldBtn, { flex: 1 }]}
                  >
                    <Text style={styles.smallEmeraldText}>
                      + {isEn ? 'Top-Up Credits' : 'Recharger (Top-Up)'}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setPlanMode('upgrade');
                      setTopUpOpen(false);
                      setActiveTab('account');
                    }}
                    style={[styles.planPill, { flex: 1, alignItems: 'center' }]}
                  >
                    <Text style={styles.planPillText}>
                      ↑ {isEn ? 'Upgrade Plan' : 'Plan supérieur'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
            {assignments.length === 0 ? (
              <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.body, { color: tc.textMuted, textAlign: 'center' }]}>
                  {isEn ? 'No B2B leads assigned yet.' : 'Aucune demande assignée pour le moment.'}
                </Text>
              </View>
            ) : (
              assignments.map((a) => {
                const aid = a.assignmentId ?? a.id ?? a.requestId;
                const contactLabel = a.requesterContactDisplay ?? a.requesterContact;
                return (
                  <Pressable
                    key={aid}
                    onPress={() => router.push(`/partner/requests/${aid}`)}
                    style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={[styles.ref, { color: colors.emerald }]}>
                        {a.referenceCode ?? a.requestId.slice(0, 8)}
                      </Text>
                      <View style={[styles.badge, { backgroundColor: tc.emeraldSoft }]}>
                        <Text style={[styles.badgeText, { color: colors.emerald }]}>{a.status}</Text>
                      </View>
                    </View>
                    <Text style={[styles.meta, { color: tc.textMuted }]}>
                      {(a.requestType ?? 'B2B').toUpperCase()} · {formatCityLabel(a.city ?? 'guangzhou')}
                    </Text>
                    {a.summaryNeed ? <Text style={[styles.body, { color: tc.ink }]}>{a.summaryNeed}</Text> : null}
                    {contactLabel ? (
                      <Text style={[styles.contactUnlocked, { backgroundColor: tc.emeraldSoft, color: colors.emerald }]}>
                        {contactLabel}
                      </Text>
                    ) : null}
                    {a.status === 'proposed' || a.status === 'offered' ? (
                      <View style={styles.rowGap}>
                        <Pressable
                          onPress={() => void actOnAssignment(aid, 'accept')}
                          disabled={busyId === aid}
                          style={[styles.primaryBtn, { flex: 1 }]}
                        >
                          <Text style={styles.primaryText}>{isEn ? 'Accept' : 'Accepter'}</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => void actOnAssignment(aid, 'decline')}
                          disabled={busyId === aid}
                          style={[styles.outlineBtn, { borderColor: tc.line }]}
                        >
                          <Text style={[styles.outlineBtnText, { color: tc.alert }]}>{isEn ? 'Decline' : 'Refuser'}</Text>
                        </Pressable>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })
            )}
          </>
        ) : null}

        {/* ════════════════════ 2. MESSAGERIE TAB ════════════════════ */}
        {!needsAuth && !notPartner && activeTab === 'messages' ? (
          <View style={{ gap: 10 }}>
            <Pressable onPress={() => router.push('/messages')} style={styles.primaryBtn}>
              <Text style={styles.primaryText}>
                {isEn ? 'Open Full Encrypted Inbox →' : 'Ouvrir la Messagerie complète →'}
              </Text>
            </Pressable>
            {conversations.length === 0 ? (
              <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.body, { color: tc.textMuted, textAlign: 'center' }]}>
                  {isEn ? 'No buyer messages yet.' : 'Aucun message reçu pour le moment.'}
                </Text>
              </View>
            ) : (
              conversations.map((c) => (
                <Pressable
                  key={c.id}
                  onPress={() => router.push('/messages')}
                  style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}
                >
                  <View style={styles.rowBetween}>
                    <Text style={[styles.cardTitle, { color: tc.ink, fontSize: 14 }]}>{c.counterpartName}</Text>
                    {c.unreadCount > 0 ? (
                      <View style={styles.unreadPill}>
                        <Text style={styles.unreadPillText}>{c.unreadCount}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text numberOfLines={2} style={[styles.body, { color: tc.textSecondary }]}>
                    {c.lastMessagePreview}
                  </Text>
                </Pressable>
              ))
            )}
          </View>
        ) : null}

        {/* ════════════════════ 3b. SPONSORISATION TAB ════════════════════ */}
        {!needsAuth && !notPartner && activeTab === 'campaigns' ? (
          <MobilePartnerCampaignsPanel locale={locale} listings={partnerListings} />
        ) : null}

        {/* ════════════════════ 3. SERVICES TAB ════════════════════ */}
        {!needsAuth && !notPartner && activeTab === 'services' ? (
          <>
            {directBookings.length > 0 ? (
              <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.cardTitle, { color: tc.ink }]}>
                  {isEn ? `Direct Bookings (${directBookings.length})` : `Réservations (${directBookings.length})`}
                </Text>
                {directBookings.map((b) => (
                  <View key={b.id} style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: tc.line, gap: 2 }}>
                    <Text style={[styles.meta, { color: colors.emerald }]}>
                      {b.referenceCode} · {b.guestName} ({b.phoneOrWhatsapp})
                    </Text>
                    <Text style={[styles.body, { color: tc.textSecondary }]}>{b.unitName ?? b.bookingType}</Text>
                  </View>
                ))}
              </View>
            ) : null}

            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <Text style={[styles.cardTitle, { color: tc.ink }]}>
                {isEn ? 'Services & Portfolio' : 'Services & Portfolio'}
              </Text>
              <TextInput
                value={editName}
                onChangeText={setEditName}
                placeholder={isEn ? 'Display name' : 'Nom commercial'}
                placeholderTextColor={tc.placeholder}
                style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />
              <TextInput
                value={editTags}
                onChangeText={setEditTags}
                placeholder={isEn ? 'Service tags (comma-separated)' : 'Services clés (virgules)'}
                placeholderTextColor={tc.placeholder}
                style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />
              <TextInput
                value={editSummary}
                onChangeText={setEditSummary}
                multiline
                placeholder={isEn ? 'Short description' : 'Présentation courte'}
                placeholderTextColor={tc.placeholder}
                style={[styles.input, { minHeight: 68, backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />

              {/* Freight Tariff Grid with Common Dropdown Pickers + "+ Autre" */}
              {primaryListing?.categoryKey === 'freight' ? (
                <View style={{ gap: 8, paddingTop: 4 }}>
                  <View style={styles.rowBetween}>
                    <Text style={[styles.meta, { color: colors.emerald }]}>
                      {isEn ? `Tariff Grid (${editTariffs.length})` : `Grille Tarifaire (${editTariffs.length})`} · {editCurrency}
                    </Text>
                    <Pressable
                      onPress={() => {
                        const iso = primaryListing.freightProfile?.corridors?.[0]?.countryCode ?? 'CD';
                        const c = findAfricaFreightCountry(iso);
                        const p0 = FREIGHT_PRODUCT_PRESETS[0]!;
                        setEditTariffs((prev) => [
                          ...prev,
                          {
                            id: `mpt-${Date.now()}`,
                            countryCode: iso,
                            city: c?.cities[0] ?? 'Kinshasa',
                            productCategoryFr: p0.fr,
                            productCategoryEn: p0.en,
                            mode: 'air_cargo' as FreightMode,
                            unit: 'kg' as FreightUnit,
                            price: editCurrency === 'XAF' || editCurrency === 'XOF' ? 10500 : 15,
                            currency: editCurrency,
                            transitDays: '10–14 jours'
                          }
                        ]);
                      }}
                      style={styles.smallEmeraldBtn}
                    >
                      <Text style={styles.smallEmeraldText}>+ {isEn ? 'Tariff' : 'Tarif'}</Text>
                    </Pressable>
                  </View>

                  {editTariffs.map((t, idx) => {
                    const country = findAfricaFreightCountry(t.countryCode ?? 'CD');
                    const patchRow = (patch: Partial<FreightTariffItem>) =>
                      setEditTariffs((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
                    return (
                      <View
                        key={t.id}
                        style={{
                          borderWidth: 1,
                          borderColor: tc.line,
                          backgroundColor: tc.sand,
                          borderRadius: 12,
                          padding: 10,
                          gap: 8
                        }}
                      >
                        <View style={styles.rowGap}>
                          <Pressable
                            onPress={() => setPickerState({ idx, field: 'country', customDraft: '' })}
                            style={[styles.dropdownChip, { flex: 1, backgroundColor: tc.white, borderColor: tc.line }]}
                          >
                            <Text numberOfLines={1} style={[styles.meta, { color: tc.ink }]}>
                              {country ? (isEn ? country.nameEn : country.nameFr) : t.countryCode ?? 'Pays'} ▾
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => setPickerState({ idx, field: 'city', customDraft: t.city ?? '' })}
                            style={[styles.dropdownChip, { flex: 1, backgroundColor: tc.white, borderColor: tc.line }]}
                          >
                            <Text numberOfLines={1} style={[styles.meta, { color: tc.ink }]}>
                              {t.city || (isEn ? 'City' : 'Ville')} ▾
                            </Text>
                          </Pressable>
                        </View>

                        <Pressable
                          onPress={() =>
                            setPickerState({ idx, field: 'product', customDraft: t.productCategoryFr })
                          }
                          style={[styles.dropdownChip, { backgroundColor: tc.white, borderColor: tc.line }]}
                        >
                          <Text numberOfLines={1} style={[styles.meta, { color: colors.emerald }]}>
                            {t.productCategoryFr} ▾
                          </Text>
                        </Pressable>

                        <View style={styles.rowGap}>
                          <Pressable
                            onPress={() => {
                              const order: FreightMode[] = ['air_cargo', 'express', 'sea_lcl'];
                              const next = order[(order.indexOf(t.mode) + 1) % order.length]!;
                              patchRow({ mode: next });
                            }}
                            style={[styles.dropdownChip, { flex: 1, backgroundColor: tc.white, borderColor: tc.line }]}
                          >
                            <Text style={[styles.meta, { color: tc.ink }]}>
                              {t.mode === 'air_cargo' ? 'Avion' : t.mode === 'express' ? 'Express' : 'Bateau'} ▾
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => {
                              const order: FreightUnit[] = ['kg', 'cbm', 'piece', 'carton'];
                              const next = order[(order.indexOf(t.unit) + 1) % order.length]!;
                              patchRow({ unit: next });
                            }}
                            style={[styles.dropdownChip, { backgroundColor: tc.white, borderColor: tc.line }]}
                          >
                            <Text style={[styles.meta, { color: tc.ink }]}>/{t.unit} ▾</Text>
                          </Pressable>
                          <TextInput
                            value={String(t.price)}
                            keyboardType="numeric"
                            onChangeText={(v) => patchRow({ price: Number(v) || 0 })}
                            style={[
                              styles.input,
                              { width: 76, paddingVertical: 6, backgroundColor: tc.white, borderColor: tc.line, color: tc.ink }
                            ]}
                          />
                          <Pressable
                            onPress={() => setPickerState({ idx, field: 'transit', customDraft: t.transitDays })}
                            style={[styles.dropdownChip, { flex: 1, backgroundColor: tc.white, borderColor: tc.line }]}
                          >
                            <Text numberOfLines={1} style={[styles.meta, { color: tc.ink }]}>
                              {t.transitDays} ▾
                            </Text>
                          </Pressable>
                          <Pressable onPress={() => setEditTariffs((prev) => prev.filter((_, i) => i !== idx))}>
                            <Text style={{ color: '#DC2626', fontWeight: '900', paddingHorizontal: 4 }}>✕</Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {/* Portfolio Photos Upload + ★ Cover */}
              <View style={styles.rowBetween}>
                <Text style={[styles.meta, { color: tc.ink }]}>
                  {isEn ? `Photos (${editPhotos.length}/12)` : `Photos (${editPhotos.length}/12)`}
                </Text>
                <Pressable
                  onPress={() =>
                    void pickAndUpload('listing_photo', (url) =>
                      setEditPhotos((prev) => Array.from(new Set([...prev, url])).slice(0, 12))
                    )
                  }
                  style={styles.smallEmeraldBtn}
                >
                  <Text style={styles.smallEmeraldText}>
                    {uploadingPurpose === 'listing_photo' ? '…' : isEn ? '+ Add Photo' : '+ Photo'}
                  </Text>
                </Pressable>
              </View>

              {editPhotos.length > 0 ? (
                <View style={styles.photoGrid}>
                  {editPhotos.map((u, idx) => {
                    const resolved = resolveMobileAssetUrl(u);
                    return (
                      <View
                        key={`${u}-${idx}`}
                        style={[
                          styles.photoTile,
                          { borderColor: idx === 0 ? colors.gold : tc.line }
                        ]}
                      >
                        {resolved ? <Image source={{ uri: resolved }} style={styles.photoImg} /> : null}
                        <View style={styles.photoActions}>
                          <Pressable
                            onPress={() => {
                              if (idx === 0) return;
                              setEditPhotos((prev) => {
                                const next = [...prev];
                                const [picked] = next.splice(idx, 1);
                                return picked ? [picked, ...next] : prev;
                              });
                            }}
                          >
                            <Text style={{ fontSize: 10, fontWeight: '800', color: idx === 0 ? colors.gold : colors.emerald }}>
                              {idx === 0 ? '★ Cover' : '★'}
                            </Text>
                          </Pressable>
                          <Pressable onPress={() => setEditPhotos((prev) => prev.filter((_, i) => i !== idx))}>
                            <Text style={{ fontSize: 11, fontWeight: '800', color: '#DC2626' }}>✕</Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : null}

              <Pressable onPress={() => void saveListingChanges()} disabled={savingListing} style={styles.primaryBtn}>
                <Text style={styles.primaryText}>
                  {savingListing ? '…' : isEn ? 'Save Services & Photos' : 'Enregistrer services & photos'}
                </Text>
              </Pressable>
            </View>

            {/* Client Reviews */}
            {partnerReviews.length > 0 ? (
              <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.cardTitle, { color: tc.ink }]}>
                  {isEn ? `Client Reviews (${partnerReviews.length})` : `Avis clients (${partnerReviews.length})`}
                </Text>
                {partnerReviews.map((rv) => (
                  <View key={rv.id} style={{ paddingTop: 8, borderTopWidth: 1, borderTopColor: tc.line, gap: 6 }}>
                    <View style={styles.rowBetween}>
                      <Text style={[styles.meta, { color: tc.ink }]}>{rv.authorLabel}</Text>
                      {rv.overallRating ? <Text style={[styles.meta, { color: colors.gold }]}>★ {rv.overallRating}</Text> : null}
                    </View>
                    <Text style={[styles.body, { color: tc.textSecondary }]}>{rv.comment}</Text>
                    <View style={styles.rowGap}>
                      <TextInput
                        value={replyDrafts[rv.id] ?? ''}
                        onChangeText={(t) => setReplyDrafts((prev) => ({ ...prev, [rv.id]: t }))}
                        placeholder={isEn ? 'Reply…' : 'Répondre…'}
                        placeholderTextColor={tc.placeholder}
                        style={[styles.input, { flex: 1, backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                      />
                      <Pressable
                        onPress={() => void submitReviewReply(rv.id)}
                        disabled={replyBusyId === rv.id}
                        style={styles.smallEmeraldBtn}
                      >
                        <Text style={styles.smallEmeraldText}>{replyBusyId === rv.id ? '…' : 'OK'}</Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
          </>
        ) : null}

        {/* ════════════════════ 4. COMPTE TAB (Synced with User Account + Security) ════════════════════ */}
        {!needsAuth && !notPartner && activeTab === 'account' ? (
          <>
            {/* Linked Business Summary + Sync Button */}
            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.meta, { color: tc.textMuted }]}>
                    {isEn ? 'Linked Business' : 'Structure partenaire'}
                  </Text>
                  <Text style={[styles.cardTitle, { color: tc.ink }]}>{brandName}</Text>
                  <Text style={[styles.meta, { color: colors.emerald }]}>
                    {primaryListing ? `${formatCityLabel(primaryListing.slug.includes('foshan') ? 'foshan' : 'guangzhou')} · ${(primaryListing.categoryKey ?? 'B2B').toUpperCase()}` : 'Guangdong · B2B'}
                  </Text>
                </View>
                <Pressable
                  onPress={() => void syncFromUserAccount()}
                  disabled={syncingAcc}
                  style={[styles.outlineBtn, { borderColor: colors.emerald, paddingVertical: 7, paddingHorizontal: 10 }]}
                >
                  <Text style={[styles.outlineBtnText, { color: colors.emerald, fontSize: 11 }]}>
                    {syncingAcc ? '…' : isEn ? '↻ Sync Account' : '↻ Synchroniser'}
                  </Text>
                </Pressable>
              </View>
            </View>

            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View
                  style={[
                    styles.accountAvatar,
                    avatarSrc
                      ? { backgroundColor: 'transparent', borderWidth: 0, borderRadius: 999 }
                      : undefined
                  ]}
                >
                  {avatarSrc ? (
                    <Image source={{ uri: avatarSrc }} style={styles.headerAvatarImg} resizeMode="contain" />
                  ) : (
                    <Text style={{ fontSize: 18, fontWeight: '900', color: colors.gold }}>
                      {getInitials(accDisplayName || brandName)}
                    </Text>
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Text style={[styles.cardTitle, { color: tc.ink }]}>{accDisplayName || brandName}</Text>
                    {isVerified ? (
                      <View style={[styles.verifiedPill, { backgroundColor: colors.emerald }]}>
                        <Text style={styles.verifiedPillText}>✓ {isEn ? 'Verified' : 'Vérifié'}</Text>
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.meta, { color: tc.textMuted }]}>{profile?.email ?? '—'}</Text>
                </View>
                <Pressable
                  onPress={() => void pickAndUpload('logo', (url) => setAccAvatarUrl(url))}
                  style={styles.smallEmeraldBtn}
                >
                  <Text style={styles.smallEmeraldText}>
                    {uploadingPurpose === 'logo' ? '…' : 'Logo'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setProfileFormOpen((v) => !v)}
                  style={[styles.outlineBtn, { borderColor: tc.line, paddingVertical: 6, paddingHorizontal: 8 }]}
                >
                  <Ionicons name={profileFormOpen ? 'chevron-up' : 'chevron-down'} size={16} color={tc.ink} />
                </Pressable>
              </View>

              {profileFormOpen ? (
                <View style={{ gap: 6 }}>
                  <Text style={[styles.fieldLabel, { color: tc.textMuted }]}>{isEn ? 'Name' : 'Nom'}</Text>
                  <TextInput
                    value={accDisplayName}
                    onChangeText={setAccDisplayName}
                    style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />

                  <Text style={[styles.fieldLabel, { color: tc.textMuted }]}>{isEn ? 'Email' : 'E-mail'}</Text>
                  <TextInput
                    value={profile?.email ?? ''}
                    editable={false}
                    style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.textMuted }]}
                  />

                  <Text style={[styles.fieldLabel, { color: tc.textMuted }]}>{isEn ? 'Phone / WhatsApp' : 'Téléphone / WhatsApp'}</Text>
                  <TextInput
                    value={accPhone}
                    onChangeText={setAccPhone}
                    placeholder="+86 138 0000 0000"
                    placeholderTextColor={tc.placeholder}
                    style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />

                  <Text style={[styles.fieldLabel, { color: tc.textMuted }]}>
                    {isEn ? 'Preferred Channel' : 'Canal préféré'}
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {(
                      [
                        { key: 'whatsapp', label: 'WhatsApp' },
                        { key: 'wechat', label: 'WeChat' },
                        { key: 'phone', label: isEn ? 'Phone' : 'Téléphone' },
                        { key: 'email', label: 'E-mail' }
                      ] as const
                    ).map((ch) => {
                      const active = accPreferredChannel === ch.key;
                      return (
                        <Pressable
                          key={ch.key}
                          onPress={() => setAccPreferredChannel(ch.key)}
                          style={[
                            styles.outlineBtn,
                            {
                              paddingVertical: 6,
                              paddingHorizontal: 10,
                              borderColor: active ? colors.emerald : tc.line,
                              backgroundColor: active ? colors.emerald : tc.sand
                            }
                          ]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#FFFFFF' : tc.ink }}>
                            {ch.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>

            {/* Quick Actions Bar: 2 QR Buttons Horizontal + Top-Up right underneath */}
            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, gap: 8 }]}>
              <View style={styles.rowGap}>
                <Pressable
                  onPress={() => void pickAndUpload('wechat_qr', (url) => setAccWechatQr(url))}
                  style={[styles.smallEmeraldBtn, { flex: 1, paddingVertical: 10 }]}
                >
                  <Text style={styles.smallEmeraldText}>
                    {uploadingPurpose === 'wechat_qr'
                      ? '…'
                      : accWechatQr
                        ? isEn ? 'WeChat QR ✓' : 'QR WeChat ✓'
                        : isEn ? 'Upload QR' : 'Importer QR'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (qrData && !qrPanelOpen) setQrPanelOpen(true);
                    else void generateCounterQr();
                  }}
                  disabled={qrBusy}
                  style={[styles.outlineBtn, { flex: 1, borderColor: colors.emerald, paddingVertical: 10 }]}
                >
                  <Text style={[styles.outlineBtnText, { color: colors.emerald }]}>
                    {qrBusy
                      ? '…'
                      : qrData && !qrPanelOpen
                        ? isEn ? 'Open QR' : 'Afficher QR'
                        : isEn ? 'Generate QR' : 'Générer QR'}
                  </Text>
                </Pressable>
              </View>
              <Pressable
                onPress={() => {
                  setTopUpOpen(true);
                  setPlanMode(null);
                }}
                style={[styles.planPill, { paddingVertical: 10, alignItems: 'center' }]}
              >
                <Text style={styles.planPillText}>
                  ⚡ {isEn ? `Top-Up (${metrics.currentBalance ?? credits} cr.)` : `Top-Up (${metrics.currentBalance ?? credits} cr.)`}
                </Text>
              </Pressable>

              {qrSrc ? (
                <View style={styles.rowBetween}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Image source={{ uri: qrSrc }} style={{ width: 36, height: 36, borderRadius: 6 }} resizeMode="contain" />
                    <Text style={[styles.meta, { color: tc.ink }]}>
                      {isEn ? 'WeChat QR active' : 'QR WeChat actif'}
                    </Text>
                  </View>
                </View>
              ) : null}

              {qrData && qrPanelOpen ? (
                <View
                  style={{
                    borderWidth: 1,
                    borderColor: tc.line,
                    backgroundColor: tc.sand,
                    borderRadius: 12,
                    padding: 10,
                    gap: 8
                  }}
                >
                  <View style={styles.rowBetween}>
                    <Text style={[styles.meta, { color: tc.ink }]} numberOfLines={1}>
                      {qrData.title}
                    </Text>
                    <Pressable onPress={() => setQrPanelOpen(false)} hitSlop={8}>
                      <Ionicons name="close-circle" size={20} color={tc.textMuted} />
                    </Pressable>
                  </View>
                  <Text style={[styles.meta, { color: colors.emerald }]} numberOfLines={1}>
                    {qrData.checkInUrl}
                  </Text>
                  <Pressable
                    onPress={() => void Share.share({ message: qrData.checkInUrl })}
                    style={[styles.outlineBtn, { borderColor: tc.line, backgroundColor: tc.white }]}
                  >
                    <Text style={[styles.outlineBtnText, { color: tc.ink }]}>
                      {isEn ? 'Share QR Link' : 'Partager le lien QR'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {/* Billing, Subscription & Credit Top-Up (3, 5, 10, 15) */}
            {billingData ? (
              <View style={[styles.card, { backgroundColor: tc.white, borderColor: colors.emerald }]}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={[styles.meta, { color: tc.textMuted }]}>
                      {isEn ? 'Billing & Plan' : 'Facturation & Abonnement'}
                    </Text>
                    <Text style={[styles.cardTitle, { color: tc.ink }]}>
                      {billingData.subscription.planName} ·{' '}
                      {billingData.subscription.monthlyUsd === 0
                        ? isEn ? 'Free' : 'Gratuit'
                        : `$${billingData.subscription.monthlyUsd}/m`}
                    </Text>
                  </View>
                  <Text style={[styles.meta, { color: colors.gold, fontWeight: '900' }]}>
                    {billingData.subscription.daysRemaining !== null
                      ? `${billingData.subscription.daysRemaining}j`
                      : isEn ? 'Pay as you go' : 'À la carte'}
                  </Text>
                </View>

                <Text style={[styles.meta, { color: tc.textSecondary }]}>
                  {billingData.subscription.startedAt ? `${isEn ? 'From' : 'Du'} ${billingData.subscription.startedAt.slice(0, 10)}` : ''}
                  {billingData.subscription.expiresAt ? ` · ${isEn ? 'To' : 'Au'} ${billingData.subscription.expiresAt.slice(0, 10)}` : ''}
                </Text>

                {(isEn ? billingData.subscription.featuresEn : billingData.subscription.featuresFr).map((f) => (
                  <Text key={f} style={[styles.meta, { color: tc.ink }]}>
                    ✓ {f}
                  </Text>
                ))}

                <View style={styles.rowGap}>
                  <Pressable
                    onPress={() => {
                      setTopUpOpen((v) => !v);
                      setPlanMode(null);
                    }}
                    style={[styles.smallEmeraldBtn, { flex: 1 }]}
                  >
                    <Text style={styles.smallEmeraldText}>+ {isEn ? 'Top-Up' : 'Recharger'}</Text>
                  </Pressable>
                  {billingData.subscription.planCode !== 'business' ? (
                    <Pressable
                      onPress={() => {
                        const curRank = billingData.plans.find((p) => p.code === billingData.subscription.planCode)?.rank ?? 0;
                        const next = billingData.plans.find((p) => p.rank > curRank);
                        if (next) setTargetPlanCode(next.code);
                        setPlanMode((m) => (m === 'upgrade' ? null : 'upgrade'));
                        setTopUpOpen(false);
                      }}
                      style={[styles.planPill, { flex: 1, alignItems: 'center' }]}
                    >
                      <Text style={styles.planPillText}>↑ Upgrade</Text>
                    </Pressable>
                  ) : null}
                  {billingData.subscription.planCode !== 'starter' ? (
                    <Pressable
                      onPress={() => {
                        setTargetPlanCode('starter');
                        setPlanMode((m) => (m === 'downgrade' ? null : 'downgrade'));
                        setTopUpOpen(false);
                      }}
                      style={[styles.outlineBtn, { borderColor: tc.line, paddingVertical: 7 }]}
                    >
                      <Text style={[styles.outlineBtnText, { color: tc.ink, fontSize: 11 }]}>↓</Text>
                    </Pressable>
                  ) : null}
                </View>

                {topUpOpen ? (
                  <View style={{ gap: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: tc.line }}>
                    <Text style={[styles.meta, { color: tc.ink }]}>
                      {isEn ? 'Choose Pack (1 credit = $1 = 1 request)' : 'Pack Crédits (1 crédit = $1 = 1 demande)'}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {billingData.topUpPacks.map((pk) => {
                        const active = selectedTopUpPack === pk.code;
                        return (
                          <Pressable
                            key={pk.code}
                            onPress={() => setSelectedTopUpPack(pk.code)}
                            style={[
                              styles.outlineBtn,
                              {
                                flex: 1,
                                paddingHorizontal: 4,
                                borderColor: active ? colors.emerald : tc.line,
                                backgroundColor: active ? colors.emerald : tc.sand
                              }
                            ]}
                          >
                            <Text style={{ fontSize: 12, fontWeight: '900', color: active ? '#FFFFFF' : tc.ink }}>
                              +{pk.credits}
                            </Text>
                            <Text style={{ fontSize: 10, fontWeight: '800', color: active ? colors.gold : tc.textMuted }}>
                              ${pk.priceUsd}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <View style={styles.rowGap}>
                      <Pressable
                        onPress={() => setPayMethod('wechat_pay')}
                        style={[
                          styles.outlineBtn,
                          { flex: 1, borderColor: payMethod === 'wechat_pay' ? colors.emerald : tc.line }
                        ]}
                      >
                        <Text style={[styles.outlineBtnText, { color: tc.ink, fontSize: 11 }]}>WeChat Pay</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setPayMethod('alipay')}
                        style={[
                          styles.outlineBtn,
                          { flex: 1, borderColor: payMethod === 'alipay' ? colors.emerald : tc.line }
                        ]}
                      >
                        <Text style={[styles.outlineBtnText, { color: tc.ink, fontSize: 11 }]}>Alipay</Text>
                      </Pressable>
                    </View>
                    {resolveMobileAssetUrl(
                      (payMethod === 'alipay'
                        ? billingData.paymentConfig.alipayQrUrl
                        : billingData.paymentConfig.wechatQrUrl) || '/images/payment-qr-default.jpg'
                    ) ? (
                      <View style={{ alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: tc.line }}>
                        <Image
                          source={{
                            uri: resolveMobileAssetUrl(
                              (payMethod === 'alipay'
                                ? billingData.paymentConfig.alipayQrUrl
                                : billingData.paymentConfig.wechatQrUrl) || '/images/payment-qr-default.jpg'
                            )!
                          }}
                          style={{ width: 164, height: 164, borderRadius: 10 }}
                          resizeMode="contain"
                        />
                        <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B1F17' }}>
                          {(payMethod === 'alipay'
                            ? billingData.paymentConfig.alipayAccountName
                            : billingData.paymentConfig.wechatAccountName) || 'Zeke Zikey 孟德'}
                        </Text>
                        <Text style={{ fontSize: 10, fontWeight: '600', color: '#5F6E66' }}>
                          {isEn ? 'Scan QR with WeChat / Alipay' : 'Scannez avec WeChat / Alipay'}
                        </Text>
                      </View>
                    ) : null}
                    <Pressable onPress={() => void pickPaymentProof()} style={[styles.outlineBtn, { borderColor: colors.emerald }]}>
                      <Text style={[styles.outlineBtnText, { color: colors.emerald }]}>
                        {proofUrl ? '✓ Preuve importée' : isEn ? 'Upload Payment Proof *' : 'Importer preuve de paiement *'}
                      </Text>
                    </Pressable>
                    <Pressable onPress={() => void submitTopUp()} disabled={billingBusy || !proofUrl} style={styles.primaryBtn}>
                      <Text style={styles.primaryText}>
                        {billingBusy ? '…' : isEn ? 'Submit Top-Up' : 'Envoyer le rechargement'}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}

                {planMode ? (
                  <View style={{ gap: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: tc.line }}>
                    <Text style={[styles.meta, { color: tc.ink }]}>
                      {planMode === 'upgrade' ? 'Upgrade' : 'Downgrade'} → {targetPlanCode.toUpperCase()}
                    </Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {billingData.plans
                        .filter((p) => {
                          const curRank = billingData.plans.find((x) => x.code === billingData.subscription.planCode)?.rank ?? 0;
                          return planMode === 'upgrade' ? p.rank > curRank : p.rank < curRank;
                        })
                        .map((p) => (
                          <Pressable
                            key={p.code}
                            onPress={() => setTargetPlanCode(p.code)}
                            style={[
                              styles.outlineBtn,
                              {
                                borderColor: targetPlanCode === p.code ? colors.emerald : tc.line,
                                backgroundColor: targetPlanCode === p.code ? colors.emerald : tc.sand
                              }
                            ]}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '800', color: targetPlanCode === p.code ? '#FFFFFF' : tc.ink }}>
                              {p.name} (${p.monthlyUsd})
                            </Text>
                          </Pressable>
                        ))}
                    </View>
                    {targetPlanCode !== 'starter' ? (
                      <>
                        <View style={styles.rowGap}>
                          <Pressable
                            onPress={() => setPayMethod('wechat_pay')}
                            style={[
                              styles.outlineBtn,
                              { flex: 1, borderColor: payMethod === 'wechat_pay' ? colors.emerald : tc.line }
                            ]}
                          >
                            <Text style={[styles.outlineBtnText, { color: tc.ink, fontSize: 11 }]}>WeChat Pay</Text>
                          </Pressable>
                          <Pressable
                            onPress={() => setPayMethod('alipay')}
                            style={[
                              styles.outlineBtn,
                              { flex: 1, borderColor: payMethod === 'alipay' ? colors.emerald : tc.line }
                            ]}
                          >
                            <Text style={[styles.outlineBtnText, { color: tc.ink, fontSize: 11 }]}>Alipay</Text>
                          </Pressable>
                        </View>
                        {resolveMobileAssetUrl(
                          (payMethod === 'alipay'
                            ? billingData.paymentConfig.alipayQrUrl
                            : billingData.paymentConfig.wechatQrUrl) || '/images/payment-qr-default.jpg'
                        ) ? (
                          <View style={{ alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: tc.line }}>
                            <Image
                              source={{
                                uri: resolveMobileAssetUrl(
                                  (payMethod === 'alipay'
                                    ? billingData.paymentConfig.alipayQrUrl
                                    : billingData.paymentConfig.wechatQrUrl) || '/images/payment-qr-default.jpg'
                                )!
                              }}
                              style={{ width: 164, height: 164, borderRadius: 10 }}
                              resizeMode="contain"
                            />
                            <Text style={{ fontSize: 12, fontWeight: '900', color: '#0B1F17' }}>
                              {(payMethod === 'alipay'
                                ? billingData.paymentConfig.alipayAccountName
                                : billingData.paymentConfig.wechatAccountName) || 'Zeke Zikey 孟德'}
                            </Text>
                          </View>
                        ) : null}
                        <Pressable onPress={() => void pickPaymentProof()} style={[styles.outlineBtn, { borderColor: colors.emerald }]}>
                          <Text style={[styles.outlineBtnText, { color: colors.emerald }]}>
                            {proofUrl ? '✓ Preuve importée' : isEn ? 'Upload Payment Proof *' : 'Importer preuve WeChat/Alipay *'}
                          </Text>
                        </Pressable>
                      </>
                    ) : null}
                    <Pressable onPress={() => void submitPlanChange()} disabled={billingBusy} style={styles.primaryBtn}>
                      <Text style={styles.primaryText}>
                        {billingBusy ? '…' : isEn ? 'Confirm Plan Change' : 'Confirmer'}
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}

            {/* Synchronized Security Card (2FA, Password, Connected Devices) */}
            <Pressable
              onPress={() => router.push('/account/security')}
              style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}
            >
              <View style={styles.rowBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <Ionicons name="shield-checkmark-outline" size={22} color={colors.emerald} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.cardTitle, { color: tc.ink, fontSize: 14 }]}>
                      {isEn ? 'Security' : 'Sécurité'}
                    </Text>
                    <Text style={[styles.meta, { color: tc.textMuted }]}>
                      {isEn
                        ? '2FA, password & connected devices'
                        : '2FA, mot de passe & appareils connectés'}
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={tc.textMuted} />
              </View>
            </Pressable>

            <Pressable onPress={() => void saveAccountChanges()} disabled={accSaving} style={styles.primaryBtn}>
              <Text style={styles.primaryText}>
                {accSaving ? '…' : isEn ? 'Save Account' : 'Enregistrer le compte'}
              </Text>
            </Pressable>
          </>
        ) : null}
      </ScrollView>

      {/* Shared Preset Picker Modal (Country / City / Product Type / Transit + Custom Name) */}
      <Modal
        visible={Boolean(pickerState)}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerState(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { backgroundColor: tc.white, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.rowBetween}>
              <Text style={[styles.cardTitle, { color: tc.ink }]}>
                {pickerState?.field === 'country'
                  ? isEn ? 'Select Country' : 'Choisir un pays'
                  : pickerState?.field === 'city'
                    ? isEn ? 'Select City' : 'Choisir une ville'
                    : pickerState?.field === 'transit'
                      ? isEn ? 'Transit Time' : 'Délai de transit'
                      : isEn ? 'Product Type' : 'Type de produit'}
              </Text>
              <Pressable onPress={() => setPickerState(null)} hitSlop={10}>
                <Ionicons name="close" size={22} color={tc.ink} />
              </Pressable>
            </View>

            <ScrollView style={{ maxHeight: 300 }}>
              {pickerState?.field === 'country'
                ? AFRICA_FREIGHT_COUNTRIES.map((c) => (
                    <Pressable
                      key={c.iso}
                      onPress={() => {
                        setEditTariffs((prev) =>
                          prev.map((row, i) =>
                            i === pickerState.idx
                              ? { ...row, countryCode: c.iso, city: c.cities[0], currency: c.currency }
                              : row
                          )
                        );
                        setPickerState(null);
                      }}
                      style={[styles.modalOption, { borderBottomColor: tc.line }]}
                    >
                      <Text style={[styles.body, { color: tc.ink, fontWeight: '700' }]}>
                        {isEn ? c.nameEn : c.nameFr} ({c.iso})
                      </Text>
                    </Pressable>
                  ))
                : pickerState?.field === 'city'
                  ? (
                      findAfricaFreightCountry(editTariffs[pickerState.idx]?.countryCode ?? 'CD')?.cities ?? [
                        'Kinshasa',
                        'Lubumbashi',
                        'Goma'
                      ]
                    ).map((cityName) => (
                      <Pressable
                        key={cityName}
                        onPress={() => {
                          setEditTariffs((prev) =>
                            prev.map((row, i) => (i === pickerState.idx ? { ...row, city: cityName } : row))
                          );
                          setPickerState(null);
                        }}
                        style={[styles.modalOption, { borderBottomColor: tc.line }]}
                      >
                        <Text style={[styles.body, { color: tc.ink, fontWeight: '700' }]}>{cityName}</Text>
                      </Pressable>
                    ))
                  : pickerState?.field === 'transit'
                    ? FREIGHT_TRANSIT_PRESETS.map((tr) => (
                        <Pressable
                          key={tr}
                          onPress={() => {
                            setEditTariffs((prev) =>
                              prev.map((row, i) => (i === pickerState.idx ? { ...row, transitDays: tr } : row))
                            );
                            setPickerState(null);
                          }}
                          style={[styles.modalOption, { borderBottomColor: tc.line }]}
                        >
                          <Text style={[styles.body, { color: tc.ink, fontWeight: '700' }]}>{tr}</Text>
                        </Pressable>
                      ))
                    : FREIGHT_PRODUCT_PRESETS.map((p) => (
                        <Pressable
                          key={p.fr}
                          onPress={() => {
                            if (!pickerState) return;
                            setEditTariffs((prev) =>
                              prev.map((row, i) =>
                                i === pickerState.idx
                                  ? { ...row, productCategoryFr: p.fr, productCategoryEn: p.en }
                                  : row
                              )
                            );
                            setPickerState(null);
                          }}
                          style={[styles.modalOption, { borderBottomColor: tc.line }]}
                        >
                          <Text style={[styles.body, { color: tc.ink, fontWeight: '700' }]}>
                            {isEn ? p.en : p.fr}
                          </Text>
                        </Pressable>
                      ))}
            </ScrollView>

            {/* "+ Autre (ajouter un nom personnalisé)" */}
            {pickerState && pickerState.field !== 'country' ? (
              <View style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: tc.line }}>
                <Text style={[styles.meta, { color: colors.emerald }]}>
                  {isEn ? '+ Not in list? Add custom name:' : '+ Absent de la liste ? Ajouter un nom :'}
                </Text>
                <View style={styles.rowGap}>
                  <TextInput
                    value={pickerState.customDraft}
                    onChangeText={(val) => setPickerState((p) => (p ? { ...p, customDraft: val } : null))}
                    placeholder={isEn ? 'Enter custom name…' : 'Saisir un nom…'}
                    placeholderTextColor={tc.placeholder}
                    style={[styles.input, { flex: 1, backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />
                  <Pressable
                    onPress={() => {
                      const val = pickerState.customDraft.trim();
                      if (!val) return;
                      setEditTariffs((prev) =>
                        prev.map((row, i) => {
                          if (i !== pickerState.idx) return row;
                          if (pickerState.field === 'city') return { ...row, city: val };
                          if (pickerState.field === 'transit') return { ...row, transitDays: val };
                          return { ...row, productCategoryFr: val, productCategoryEn: val };
                        })
                      );
                      setPickerState(null);
                    }}
                    style={styles.smallEmeraldBtn}
                  >
                    <Text style={styles.smallEmeraldText}>{isEn ? 'Apply' : 'Valider'}</Text>
                  </Pressable>
                </View>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  studioHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0B1F17',
    paddingHorizontal: 12,
    paddingBottom: 12
  },
  iconBtn: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  headerCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#064E3B',
    borderWidth: 1,
    borderColor: 'rgba(245,158,11,0.45)',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center'
  },
  headerAvatarImg: { width: '100%', height: '100%' },
  headerAvatarText: { color: '#F59E0B', fontSize: 13, fontWeight: '900' },
  headerTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '900', flexShrink: 1 },
  headerSub: { color: 'rgba(255,255,255,0.68)', fontSize: 11, fontWeight: '600', marginTop: 1 },
  verifiedPill: {
    backgroundColor: 'rgba(245,158,11,0.2)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999
  },
  verifiedPillText: { color: '#F59E0B', fontSize: 10, fontWeight: '900' },
  planPill: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10
  },
  planPillText: { color: '#0B1F17', fontSize: 11, fontWeight: '900' },
  tabStrip: {
    flexDirection: 'row',
    padding: 6,
    gap: 6,
    borderBottomWidth: 1
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 10
  },
  tabLabel: { fontSize: 11, fontWeight: '800' },
  container: { padding: 14, gap: 12 },
  toastBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#0B1F17',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  toastText: { color: '#F59E0B', fontSize: 12, fontWeight: '800', flex: 1 },
  kybBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#064E3B',
    borderRadius: 16,
    padding: 12
  },
  kybBannerIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center'
  },
  kybBannerTitle: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  kybBannerSub: { color: 'rgba(255,255,255,0.78)', fontSize: 11, marginTop: 1 },
  kybCloseBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center'
  },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kpiCard: { width: '48%', borderRadius: 14, borderWidth: 1, padding: 13, gap: 4 },
  kpiCardPrimary: { backgroundColor: '#064E3B', borderColor: '#064E3B' },
  kpiLabelLight: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '700' },
  kpiValueLight: { color: '#FFFFFF', fontSize: 24, fontWeight: '900' },
  kpiLabel: { fontSize: 11, fontWeight: '700' },
  kpiValue: { fontSize: 24, fontWeight: '900' },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 86,
    paddingTop: 6
  },
  chartCol: { flex: 1, alignItems: 'center', gap: 4 },
  chartTrack: { height: 64, justifyContent: 'flex-end' },
  chartBar: { width: 16, borderRadius: 6 },
  chartDay: { fontSize: 10, fontWeight: '700' },
  sectionTitle: { fontSize: 14, fontWeight: '900', marginTop: 2 },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 10 },
  cardTitle: { fontSize: 15, fontWeight: '900' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ref: { fontSize: 13, fontWeight: '900' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  meta: { fontSize: 11, fontWeight: '700' },
  body: { fontSize: 13, lineHeight: 19 },
  contactUnlocked: { fontSize: 12, fontWeight: '800', padding: 8, borderRadius: 10 },
  primaryBtn: {
    backgroundColor: '#064E3B',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center'
  },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  smallEmeraldBtn: {
    backgroundColor: '#064E3B',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignItems: 'center'
  },
  smallEmeraldText: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  outlineBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    alignItems: 'center'
  },
  outlineBtnText: { fontSize: 12, fontWeight: '800' },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13
  },
  fieldLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase' },
  unreadPill: {
    backgroundColor: '#F59E0B',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  unreadPillText: { color: '#0B1F17', fontSize: 11, fontWeight: '900' },
  photoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  photoTile: {
    width: '31%',
    borderRadius: 10,
    borderWidth: 1.5,
    overflow: 'hidden'
  },
  photoImg: { width: '100%', height: 74 },
  photoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 4
  },
  accountAvatar: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: '#0B1F17',
    borderWidth: 2,
    borderColor: '#064E3B',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center'
  },
  qrThumb: {
    width: 60,
    height: 60,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden'
  },
  dropdownChip: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: 'center'
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11,31,23,0.55)',
    justifyContent: 'flex-end'
  },
  modalSheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 16,
    gap: 10
  },
  modalOption: {
    paddingVertical: 11,
    borderBottomWidth: 1
  }
});
