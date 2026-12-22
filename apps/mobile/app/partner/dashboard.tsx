import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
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
import { formatCityLabel } from '@afrolink/config/guangdong';
import { useLiveForegroundSync } from '../../src/hooks/use-live-sync';
import { mobileApiRequest, mobileUploadPartnerFile } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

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
  transactions?: Array<{ id: string; deltaCredits: number; reason: string; createdAt: string }>;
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
  kybSubmittedAt?: string | null;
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
  title?: string;
  officialName?: string;
  commonName?: string | null;
  summaryFr?: string;
  servicesTagsFr?: string[];
  wechatQrUrl?: string | null;
  trustLevel?: string;
  trustStatus?: string;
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

export default function MobilePartnerDashboardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [loading, setLoading] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(false);
  const [notPartner, setNotPartner] = useState(false);
  const [assignments, setAssignments] = useState<PartnerAssignment[]>([]);
  const [partnerListings, setPartnerListings] = useState<PartnerListingSummary[]>([]);
  const [directBookings, setDirectBookings] = useState<PartnerDirectBooking[]>([]);
  const [editListingId, setEditListingId] = useState<string>('');
  const [editSummary, setEditSummary] = useState('');
  const [editTags, setEditTags] = useState('');
  const [editWechatQr, setEditWechatQr] = useState('');
  const [savingListing, setSavingListing] = useState(false);
  const [kybOpen, setKybOpen] = useState(false);
  const [kybLicenseNo, setKybLicenseNo] = useState('');
  const [kybLicenseUrl, setKybLicenseUrl] = useState('');
  const [kybOfficeUrl, setKybOfficeUrl] = useState('');
  const [kybBusy, setKybBusy] = useState(false);
  const [uploadingPurpose, setUploadingPurpose] = useState<string | null>(null);

  const pickAndUpload = async (
    purpose: 'kyb_license' | 'kyb_office' | 'wechat_qr',
    onUrl: (url: string) => void
  ) => {
    setUploadingPurpose(purpose);
    setNotice(null);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.78,
        allowsEditing: false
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
        setNotice(isEn ? 'Photo uploaded securely ✓' : 'Photo téléversée en sécurité ✓');
      } else {
        setNotice(up.message ?? (isEn ? 'Upload failed.' : 'Échec du téléversement.'));
      }
    } finally {
      setUploadingPurpose(null);
    }
  };
  const [credits, setCredits] = useState<number>(0);
  const [metrics, setMetrics] = useState<PartnerMetrics>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [qrSlug, setQrSlug] = useState('sahel-pearl-logistics-baiyun');
  const [qrData, setQrData] = useState<PartnerQrResponse | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const [partnerReviews, setPartnerReviews] = useState<
    Array<{
      id: string;
      listingName: string;
      authorLabel: string;
      overallRating: number | null;
      comment: string;
      partnerReply: string | null;
    }>
  >([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyBusyId, setReplyBusyId] = useState<string | null>(null);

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
      } else {
        setNotice(isEn ? 'Reply failed.' : 'Échec de réponse.');
      }
    } finally {
      setReplyBusyId(null);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setNotice(null);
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
      const [cRes, mRes, lRes, rRes] = await Promise.all([
        mobileApiRequest<PartnerCredits>('/partner/credits'),
        mobileApiRequest<PartnerMetrics & { metrics?: PartnerMetrics }>('/partner/metrics'),
        mobileApiRequest<{
          items?: PartnerListingSummary[];
          directBookings?: PartnerDirectBooking[];
        }>('/partner/listings'),
        mobileApiRequest<{ items?: typeof partnerReviews }>('/partner/reviews')
      ]);
      setAssignments(aRes.ok && Array.isArray(aRes.data.items) ? aRes.data.items : []);
      setCredits(cRes.data.wallet?.balanceCredits ?? cRes.data.balance ?? 0);
      setMetrics(mRes.ok ? (mRes.data.metrics ?? mRes.data) : {});
      const listItems = lRes.ok && Array.isArray(lRes.data.items) ? lRes.data.items : [];
      setPartnerListings(listItems);
      setDirectBookings(lRes.ok && Array.isArray(lRes.data.directBookings) ? lRes.data.directBookings : []);
      setPartnerReviews(rRes.ok && Array.isArray(rRes.data.items) ? rRes.data.items : []);
      if (listItems[0] && !editListingId) {
        setEditListingId(listItems[0].id);
        setEditSummary(listItems[0].summaryFr ?? '');
        setEditTags((listItems[0].servicesTagsFr ?? []).join(', '));
        setEditWechatQr(listItems[0].wechatQrUrl ?? '');
      }
    } catch {
      setNotice(isEn ? 'Offline — pull to refresh when connected.' : 'Hors ligne — tirez pour rafraîchir.');
    } finally {
      setLoading(false);
    }
  }, [isEn]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load])
  );

  useLiveForegroundSync(load);

  const generateCounterQr = async () => {
    if (!qrSlug.trim()) return;
    setQrBusy(true);
    setNotice(null);
    try {
      const res = await mobileApiRequest<PartnerQrResponse>(
        `/partner/qr/${encodeURIComponent(qrSlug.trim())}?locale=${isEn ? 'en' : 'fr'}`
      );
      if (!res.ok || !res.data.checkInUrl) {
        setNotice(
          res.data.message ??
            (isEn ? 'Could not generate counter QR.' : 'Impossible de générer le QR comptoir.')
        );
        return;
      }
      setQrData(res.data);
    } finally {
      setQrBusy(false);
    }
  };

  const actOnAssignment = async (id: string, action: 'accept' | 'decline') => {
    setBusyId(id);
    setNotice(null);
    try {
      const res = await mobileApiRequest<{ message?: string }>(`/partner/assignments/${id}/${action}`, {
        method: 'POST',
        idempotencyPrefix: `mob-partner-${action}`,
        body: action === 'decline' ? { reason: 'capacity_full' } : {}
      });
      if (!res.ok) {
        setNotice(res.data.message ?? (isEn ? 'Action failed.' : 'Échec de l’opération.'));
      } else {
        setNotice(
          action === 'accept'
            ? isEn
              ? 'Lead accepted — requester contact unlocked.'
              : 'Lead accepté — contact demandeur déverrouillé.'
            : isEn
              ? 'Lead declined.'
              : 'Lead décliné.'
        );
        await load();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn} accessibilityRole="button">
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>
          {isEn ? 'Partner Hub' : 'Espace Partenaire'}
        </Text>
        <Pressable
          onPress={() => router.push('/messages')}
          hitSlop={10}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel={isEn ? 'Encrypted Messages' : 'Messagerie chiffrée'}
        >
          <Ionicons name="chatbubble-ellipses-outline" size={20} color={colors.emerald} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load()} tintColor={tc.emerald} />}
      >
        {loading && assignments.length === 0 && !needsAuth && !notPartner ? (
          <ActivityIndicator color={tc.emerald} style={{ marginTop: 40 }} />
        ) : needsAuth ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
            <Text style={[styles.body, { color: tc.textSecondary }]}>
              {isEn
                ? 'Sign in with your partner account to manage leads and credits.'
                : 'Connectez-vous avec votre compte partenaire pour gérer vos leads et crédits.'}
            </Text>
            <Pressable
              onPress={() => router.push('/(auth)/sign-in')}
              style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
            >
              <Text style={styles.primaryText}>{isEn ? 'Sign in →' : 'Se connecter →'}</Text>
            </Pressable>
          </View>
        ) : notPartner ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
            <Ionicons name="storefront-outline" size={28} color={tc.emerald} />
            <Text style={[styles.cardTitle, { color: tc.ink }]}>
              {isEn ? 'Become a KYB-verified partner' : 'Devenez partenaire vérifié KYB'}
            </Text>
            <Text style={[styles.body, { color: tc.textSecondary }]}>
              {isEn
                ? 'Claim your listing across Guangdong Province (6 cities) to unlock verified badges, qualified B2B leads, and credit wallet.'
                : 'Revendiquez votre fiche dans la province du Guangdong (6 villes) pour obtenir vos badges vérifiés et recevoir des leads B2B qualifiés.'}
            </Text>
            <Pressable
              onPress={() => router.push('/partner/onboarding')}
              style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
            >
              <Text style={styles.primaryText}>
                {isEn ? 'Claim my business →' : 'Revendiquer mon entreprise →'}
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* KPIs & Credits */}
            <View style={styles.kpiRow}>
              <View style={[styles.kpiCard, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: colors.gold }]}>
                <Text style={[styles.kpiLabel, { color: tc.textMuted }]}>{isEn ? 'Credits' : 'Crédits'}</Text>
                <Text style={[styles.kpiValue, { color: tc.ink }]}>{metrics.currentBalance ?? credits}</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
                <Text style={[styles.kpiLabel, { color: tc.textMuted }]}>{isEn ? 'Leads' : 'Leads'}</Text>
                <Text style={[styles.kpiValue, { color: tc.ink }]}>
                  {metrics.leadsReceived ?? metrics.assignedLeads ?? assignments.length}
                </Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
                <Text style={[styles.kpiLabel, { color: tc.textMuted }]}>{isEn ? 'Accepted' : 'Acceptés'}</Text>
                <Text style={[styles.kpiValue, { color: tc.ink }]}>
                  {metrics.leadsAccepted ?? 0}
                </Text>
              </View>
            </View>

            {/* Platform Visibility Activity KPIs (Spec §4.6) */}
            <View style={styles.kpiRow}>
              <View style={[styles.kpiCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.kpiLabel, { color: tc.textMuted }]}>{isEn ? 'Views' : 'Vues'}</Text>
                <Text style={[styles.kpiValue, { color: tc.ink }]}>{metrics.profileViews ?? 0}</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.kpiLabel, { color: tc.textMuted }]}>{isEn ? 'Clicks' : 'Clics'}</Text>
                <Text style={[styles.kpiValue, { color: tc.emerald }]}>{metrics.contactClicks ?? 0}</Text>
              </View>
              <View style={[styles.kpiCard, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.kpiLabel, { color: tc.textMuted }]}>{isEn ? 'Direct' : 'Demandes'}</Text>
                <Text style={[styles.kpiValue, { color: colors.gold }]}>
                  {metrics.directBookingsCount ?? directBookings.length}
                </Text>
              </View>
            </View>

            {/* Self-Service KYB Verification Card (Spec §4.3) */}
            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.cardTitle, { color: tc.ink }]}>
                  {isEn ? 'KYB Verification' : 'Vérification KYB'}
                </Text>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '800',
                    color:
                      metrics.kybStatus === 'approved'
                        ? tc.emerald
                        : metrics.kybStatus === 'pending'
                          ? colors.gold
                          : tc.textMuted
                  }}
                >
                  {metrics.kybStatus === 'approved'
                    ? isEn
                      ? 'VERIFIED ✓'
                      : 'VÉRIFIÉ ✓'
                    : metrics.kybStatus === 'pending'
                      ? isEn
                        ? 'PENDING'
                        : 'EN ATTENTE'
                      : metrics.kybStatus === 'rejected'
                        ? isEn
                          ? 'REJECTED'
                          : 'REFUSÉ'
                        : isEn
                          ? 'NOT SUBMITTED'
                          : 'NON SOUMIS'}
                </Text>
              </View>
              <Text style={[styles.body, { color: tc.textSecondary }]}>
                {metrics.kybReviewNote ??
                  (isEn
                    ? 'Chinese license + office photo check. Independent from paid promotion.'
                    : 'Contrôle licence chinoise + photo bureau. Indépendant de la promotion payante.')}
              </Text>
              {metrics.kybStatus !== 'approved' ? (
                <Pressable
                  onPress={() => setKybOpen((v) => !v)}
                  style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
                >
                  <Text style={styles.primaryText}>
                    {kybOpen
                      ? isEn
                        ? 'Hide KYB form'
                        : 'Fermer'
                      : isEn
                        ? 'Submit KYB dossier'
                        : 'Déposer mon dossier KYB'}
                  </Text>
                </Pressable>
              ) : null}
              {kybOpen ? (
                <View style={{ gap: 8, marginTop: 4 }}>
                  <TextInput
                    value={kybLicenseNo}
                    onChangeText={setKybLicenseNo}
                    placeholder={isEn ? 'Chinese Business License No.' : 'N° Licence commerciale (营业执照)'}
                    placeholderTextColor={tc.placeholder}
                    style={[styles.qrInput, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />
                  <View style={styles.btnRow}>
                    <TextInput
                      value={kybLicenseUrl}
                      onChangeText={setKybLicenseUrl}
                      autoCapitalize="none"
                      placeholder={isEn ? 'License photo URL or pick →' : 'Photo licence (ou galerie →)'}
                      placeholderTextColor={tc.placeholder}
                      style={[styles.qrInput, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />
                    <Pressable
                      onPress={() => void pickAndUpload('kyb_license', setKybLicenseUrl)}
                      style={[styles.primaryBtn, { paddingHorizontal: 12, backgroundColor: colors.emerald }]}
                    >
                      <Text style={styles.primaryText}>
                        {uploadingPurpose === 'kyb_license' ? '…' : isEn ? 'Photo' : 'Photo'}
                      </Text>
                    </Pressable>
                  </View>
                  <View style={styles.btnRow}>
                    <TextInput
                      value={kybOfficeUrl}
                      onChangeText={setKybOfficeUrl}
                      autoCapitalize="none"
                      placeholder={isEn ? 'Office photo URL or pick →' : 'Photo bureau (ou galerie →)'}
                      placeholderTextColor={tc.placeholder}
                      style={[styles.qrInput, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />
                    <Pressable
                      onPress={() => void pickAndUpload('kyb_office', setKybOfficeUrl)}
                      style={[styles.primaryBtn, { paddingHorizontal: 12, backgroundColor: colors.emerald }]}
                    >
                      <Text style={styles.primaryText}>
                        {uploadingPurpose === 'kyb_office' ? '…' : isEn ? 'Photo' : 'Photo'}
                      </Text>
                    </Pressable>
                  </View>
                  <Pressable
                    disabled={kybBusy}
                    onPress={async () => {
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
                          setNotice(
                            isEn ? 'KYB dossier submitted!' : 'Dossier KYB transmis pour vérification !'
                          );
                          await load();
                        } else {
                          setNotice(
                            res.data.message ??
                              (isEn ? 'Check license & HTTPS image URLs.' : 'Vérifiez la licence et les URLs HTTPS.')
                          );
                        }
                      } finally {
                        setKybBusy(false);
                      }
                    }}
                    style={[styles.primaryBtn, { backgroundColor: colors.gold }]}
                  >
                    <Text style={[styles.primaryText, { color: colors.ink }]}>
                      {kybBusy ? '…' : isEn ? 'Send for verification' : 'Envoyer pour vérification'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {partnerListings.length > 0 ? (
              <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
                <Text style={[styles.cardTitle, { color: tc.ink }]}>
                  {isEn ? `My Partner Listings (${partnerListings.length})` : `Mes fiches partenaires (${partnerListings.length})`}
                </Text>
                {partnerListings.map((pl) => (
                  <Pressable
                    key={pl.id}
                    onPress={() => router.push(`/partner/listings/${pl.id}`)}
                    style={[styles.rowBetween, { paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: tc.line }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: tc.ink }} numberOfLines={1}>
                        {pl.title ?? pl.officialName ?? pl.slug}
                      </Text>
                      <Text style={{ fontSize: 11, color: tc.emerald, fontWeight: '700' }}>
                        {(pl.trustLevel ?? pl.trustStatus ?? 'claimed').toUpperCase()}
                      </Text>
                    </View>
                    <Ionicons name="create-outline" size={18} color={tc.emerald} />
                  </Pressable>
                ))}
              </View>
            ) : null}

            {/* Partner Counter QR Check-In (Synced with Web Partner Hub) */}
            <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: colors.gold }]}>
              <View style={styles.rowBetween}>
                <Text style={[styles.cardTitle, { color: tc.ink }]}>
                  {isEn ? 'On-site Counter QR' : 'QR Comptoir sur place'}
                </Text>
                <Ionicons name="qr-code-outline" size={20} color={colors.gold} />
              </View>
              <Text style={[styles.body, { color: tc.textSecondary }]}>
                {isEn
                  ? 'Generate a signed 24h check-in link so visitors can leave a verified review.'
                  : 'Générez un lien signé (24 h) permettant à vos clients de déposer un avis vérifié.'}
              </Text>
              <View style={styles.btnRow}>
                <TextInput
                  value={qrSlug}
                  onChangeText={setQrSlug}
                  placeholder="sahel-pearl-logistics-baiyun"
                  placeholderTextColor={tc.placeholder}
                  autoCapitalize="none"
                  style={[
                    styles.qrInput,
                    { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }
                  ]}
                />
                <Pressable
                  onPress={() => void generateCounterQr()}
                  disabled={qrBusy}
                  style={[styles.primaryBtn, { paddingHorizontal: 14, backgroundColor: colors.emerald }]}
                >
                  <Text style={styles.primaryText}>{qrBusy ? '…' : isEn ? 'Generate' : 'Générer'}</Text>
                </Pressable>
              </View>
              {qrData ? (
                <View style={[styles.qrBox, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                  <Text style={[styles.meta, { color: tc.emerald }]}>{qrData.title}</Text>
                  <Text style={[styles.body, { color: tc.ink }]} selectable numberOfLines={2}>
                    {qrData.checkInUrl}
                  </Text>
                  <Pressable
                    onPress={() =>
                      void Share.share({
                        message: `${qrData.title} — ${qrData.checkInUrl}`,
                        url: qrData.checkInUrl
                      })
                    }
                    style={[styles.primaryBtn, { backgroundColor: colors.gold }]}
                  >
                    <Text style={[styles.primaryText, { color: colors.ink }]}>
                      {isEn ? 'Share QR Check-In Link' : 'Partager le lien QR Check-In'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {notice ? (
              <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>{notice}</Text>
            ) : null}

            {/* Self-Service Partner Services & Portfolio Editor (all non-market verticals) */}
            {partnerListings.length > 0 ? (
              <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.cardTitle, { color: tc.ink }]}>
                  {isEn ? 'My Services & Pricing' : 'Mes Services & Tarifs'}
                </Text>
                <TextInput
                  value={editSummary}
                  onChangeText={setEditSummary}
                  multiline
                  placeholder={isEn ? 'Short presentation & rates…' : 'Présentation courte & grille tarifaire…'}
                  placeholderTextColor={tc.placeholder}
                  style={[
                    styles.qrInput,
                    { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink, minHeight: 56 }
                  ]}
                />
                <TextInput
                  value={editTags}
                  onChangeText={setEditTags}
                  placeholder={isEn ? 'Services tags (comma-separated)' : 'Services clés (virgules)'}
                  placeholderTextColor={tc.placeholder}
                  style={[styles.qrInput, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                />
                <View style={styles.btnRow}>
                  <TextInput
                    value={editWechatQr}
                    onChangeText={setEditWechatQr}
                    autoCapitalize="none"
                    placeholder={isEn ? 'WeChat QR Image (pick or URL)' : 'QR WeChat (galerie ou URL)'}
                    placeholderTextColor={tc.placeholder}
                    style={[styles.qrInput, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />
                  <Pressable
                    onPress={() => void pickAndUpload('wechat_qr', setEditWechatQr)}
                    style={[styles.primaryBtn, { paddingHorizontal: 12, backgroundColor: colors.gold }]}
                  >
                    <Text style={[styles.primaryText, { color: colors.ink }]}>
                      {uploadingPurpose === 'wechat_qr' ? '…' : 'QR'}
                    </Text>
                  </Pressable>
                </View>
                <Pressable
                  disabled={savingListing || !editListingId}
                  onPress={async () => {
                    setSavingListing(true);
                    try {
                      const res = await mobileApiRequest('/partner/listings', {
                        method: 'PATCH',
                        body: {
                          listingId: editListingId,
                          summaryFr: editSummary.trim(),
                          servicesTagsFr: editTags
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean),
                          wechatQrUrl: editWechatQr.trim() || null
                        }
                      });
                      setNotice(
                        res.ok
                          ? isEn
                            ? 'Services updated!'
                            : 'Services mis à jour !'
                          : isEn
                            ? 'Update failed.'
                            : 'Échec de mise à jour.'
                      );
                    } finally {
                      setSavingListing(false);
                    }
                  }}
                  style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
                >
                  <Text style={styles.primaryText}>
                    {savingListing
                      ? '…'
                      : isEn
                        ? 'Save Services & Pricing'
                        : 'Enregistrer mes services'}
                  </Text>
                </Pressable>
              </View>
            ) : null}

            {partnerReviews.length > 0 ? (
              <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.cardTitle, { color: tc.ink }]}>
                  {isEn
                    ? `Client Reviews (${partnerReviews.length})`
                    : `Avis clients (${partnerReviews.length})`}
                </Text>
                {partnerReviews.map((rv) => (
                  <View
                    key={rv.id}
                    style={{
                      paddingTop: 10,
                      borderTopWidth: 1,
                      borderTopColor: tc.line,
                      gap: 6
                    }}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={[styles.meta, { color: tc.ink, flex: 1 }]} numberOfLines={1}>
                        {rv.authorLabel} · {rv.listingName}
                      </Text>
                      {typeof rv.overallRating === 'number' ? (
                        <Text style={{ fontSize: 11, fontWeight: '800', color: colors.gold }}>
                          ★ {rv.overallRating}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={[styles.body, { color: tc.textSecondary }]}>{rv.comment}</Text>
                    {rv.partnerReply ? (
                      <View
                        style={{
                          borderLeftWidth: 3,
                          borderLeftColor: colors.emerald,
                          backgroundColor: tc.emeraldSoft,
                          borderRadius: 8,
                          paddingHorizontal: 8,
                          paddingVertical: 6
                        }}
                      >
                        <Text style={[styles.body, { color: tc.ink }]}>{rv.partnerReply}</Text>
                      </View>
                    ) : null}
                    <View style={styles.btnRow}>
                      <TextInput
                        value={replyDrafts[rv.id] ?? ''}
                        onChangeText={(val) =>
                          setReplyDrafts((prev) => ({ ...prev, [rv.id]: val }))
                        }
                        placeholder={isEn ? 'Write a public reply…' : 'Répondre publiquement…'}
                        placeholderTextColor={tc.placeholder}
                        style={[
                          styles.qrInput,
                          { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }
                        ]}
                      />
                      <Pressable
                        disabled={
                          replyBusyId === rv.id || (replyDrafts[rv.id] ?? '').trim().length < 3
                        }
                        onPress={() => void submitReviewReply(rv.id)}
                        style={[styles.primaryBtn, { paddingHorizontal: 12, backgroundColor: colors.emerald }]}
                      >
                        <Text style={styles.primaryText}>
                          {replyBusyId === rv.id ? '…' : isEn ? 'Reply' : 'OK'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ))}
              </View>
            ) : null}

            {directBookings.length > 0 ? (
              <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.cardTitle, { color: tc.ink }]}>
                  {isEn
                    ? `Direct Inquiries (${directBookings.length})`
                    : `Demandes directes (${directBookings.length})`}
                </Text>
                {directBookings.map((b) => (
                  <View
                    key={b.id}
                    style={{
                      paddingTop: 8,
                      borderTopWidth: 1,
                      borderTopColor: tc.line,
                      gap: 2
                    }}
                  >
                    <Text style={[styles.meta, { color: tc.emerald }]}>
                      {b.referenceCode} · {b.guestName} ({b.phoneOrWhatsapp})
                    </Text>
                    <Text style={[styles.body, { color: tc.textSecondary }]}>
                      {b.unitName ?? b.bookingType}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}

            <Text style={[styles.sectionTitle, { color: tc.ink }]}>
              {isEn ? `Qualified Lead Assignments (${assignments.length})` : `Demandes B2B assignées (${assignments.length})`}
            </Text>

            {assignments.length === 0 ? (
              <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line }]}>
                <Text style={[styles.body, { color: tc.textMuted }]}>
                  {isEn ? 'No leads assigned yet.' : 'Aucun lead assigné pour le moment.'}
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
                  style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}
                >
                  <View style={styles.rowBetween}>
                    <Text style={[styles.ref, { color: tc.emerald }]}>
                      {a.referenceCode ?? a.requestId.slice(0, 8)}
                    </Text>
                    <View style={[styles.badge, { backgroundColor: tc.emeraldSoft }]}>
                      <Text style={[styles.badgeText, { color: tc.emerald }]}>{a.status}</Text>
                    </View>
                  </View>
                  <Text style={[styles.meta, { color: tc.textMuted }]}>
                    {(a.requestType ?? 'B2B').toUpperCase()} · {formatCityLabel(a.city ?? 'guangzhou')}
                    {a.creditCost ? ` · ${a.creditCost} crédits` : ''}
                  </Text>
                  {a.summaryNeed ? <Text style={[styles.body, { color: tc.ink }]}>{a.summaryNeed}</Text> : null}
                  {contactLabel ? (
                    <Text style={[styles.contactUnlocked, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>
                      Contact: {contactLabel}
                    </Text>
                  ) : null}
                  {a.status === 'proposed' || a.status === 'offered' ? (
                    <View style={styles.btnRow}>
                      <Pressable
                        onPress={() => void actOnAssignment(aid, 'accept')}
                        disabled={busyId === aid}
                        style={[styles.primaryBtn, { flex: 1, backgroundColor: colors.emerald }]}
                      >
                        <Text style={styles.primaryText}>{isEn ? 'Accept' : 'Accepter'}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void actOnAssignment(aid, 'decline')}
                        disabled={busyId === aid}
                        style={[styles.declineBtn, { borderColor: tc.line }]}
                      >
                        <Text style={[styles.declineText, { color: tc.alert }]}>
                          {isEn ? 'Decline' : 'Décliner'}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </Pressable>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomWidth: 1
  },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 16, fontWeight: '900' },
  container: { padding: 14, gap: 12 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiCard: { flex: 1, borderRadius: 12, borderWidth: 1, borderTopWidth: 3, padding: 12, gap: 4 },
  kpiLabel: { fontSize: 11, fontWeight: '700' },
  kpiValue: { fontSize: 22, fontWeight: '900' },
  sectionTitle: { fontSize: 15, fontWeight: '800', marginTop: 4 },
  card: { borderRadius: 14, borderWidth: 1, borderTopWidth: 3, padding: 14, gap: 8 },
  cardTitle: { fontSize: 16, fontWeight: '900' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ref: { fontSize: 14, fontWeight: '900' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  badgeText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },
  meta: { fontSize: 11, fontWeight: '700' },
  body: { fontSize: 13, lineHeight: 19 },
  contactUnlocked: { fontSize: 12, fontWeight: '800', padding: 8, borderRadius: 8 },
  notice: { fontSize: 12, fontWeight: '700', padding: 10, borderRadius: 10 },
  btnRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  primaryBtn: { borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  declineBtn: { borderWidth: 1, borderRadius: 10, paddingVertical: 11, paddingHorizontal: 14, alignItems: 'center' },
  declineText: { fontSize: 13, fontWeight: '800' },
  qrInput: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 12 },
  qrBox: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 8 }
});
