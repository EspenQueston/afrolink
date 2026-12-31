import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { mobileApiRequest, mobileUploadPaymentProof, resolveMobileAssetUrl } from '../services/api';
import { colors, useAppTheme } from '../theme';

interface PartnerListingRef {
  id: string;
  slug: string;
  officialName?: string;
  commonName?: string | null;
}

interface CampaignDto {
  id: string;
  name: string;
  status: 'pending' | 'draft' | 'active' | 'paused' | 'ended' | 'rejected';
  slotKey: 'search_top_card' | 'city_banner' | 'guide_sponsor';
  budgetUsd: number;
  impressionsCount: number;
  clicksCount: number;
}

interface PartnerCampaignsPayload {
  activePlan: 'starter' | 'verified' | 'growth' | 'business';
  entitlements: {
    maxListings: number;
    includedMonthlySponsoredSlots: number;
    matchingPriorityBoost: number;
  };
  remainingMonthlySlots: number;
  items: CampaignDto[];
}

const SLOTS: ReadonlyArray<{
  key: 'search_top_card' | 'city_banner' | 'guide_sponsor';
  labelFr: string;
  labelEn: string;
}> = [
  { key: 'search_top_card', labelFr: 'Top Recherche', labelEn: 'Top Search' },
  { key: 'city_banner', labelFr: 'Bannière Ville', labelEn: 'City Banner' },
  { key: 'guide_sponsor', labelFr: 'Guide Acheteur', labelEn: 'Buyer Guide' }
];

const DURATIONS = [7, 14, 30] as const;
const BUDGETS = [50, 150, 300] as const;

export function MobilePartnerCampaignsPanel({
  locale,
  listings
}: {
  locale: 'fr' | 'en' | 'zh-CN';
  listings: PartnerListingRef[];
}) {
  const { isDark } = useAppTheme();
  const isEn = locale === 'en';

  const [data, setData] = useState<PartnerCampaignsPayload | null>(null);
  const [listingId, setListingId] = useState(listings[0]?.id ?? '');
  const [name, setName] = useState('');
  const [slotKey, setSlotKey] = useState<'search_top_card' | 'city_banner' | 'guide_sponsor'>('search_top_card');
  const [durationDays, setDurationDays] = useState<number>(14);
  const [budgetUsd, setBudgetUsd] = useState<number>(150);
  const [usesPlanSlot, setUsesPlanSlot] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'wechat_pay' | 'alipay'>('wechat_pay');
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    const res = await mobileApiRequest<PartnerCampaignsPayload>('/partner/campaigns');
    if (res.ok && res.data) {
      setData(res.data);
      setUsesPlanSlot(res.data.remainingMonthlySlots > 0);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!listingId && listings[0]?.id) setListingId(listings[0].id);
  }, [listings, listingId]);

  const handlePickProof = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85
    });
    if (picked.canceled || !picked.assets[0]) return;
    setUploading(true);
    setFeedback(null);
    try {
      const asset = picked.assets[0];
      const up = await mobileUploadPaymentProof({
        uri: asset.uri,
        fileName: asset.fileName ?? 'payment-proof.jpg',
        mimeType: asset.mimeType ?? 'image/jpeg'
      });
      if (up.ok && up.url) {
        setProofUrl(up.url);
        setFeedback({ ok: true, text: isEn ? 'Proof uploaded ✓' : 'Preuve ajoutée ✓' });
      } else {
        setFeedback({ ok: false, text: up.message ?? 'Upload failed.' });
      }
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async () => {
    if (!listingId || name.trim().length < 3) {
      setFeedback({
        ok: false,
        text: isEn ? 'Select a listing and enter a title.' : 'Choisissez une fiche et un titre.'
      });
      return;
    }
    if (!usesPlanSlot && !proofUrl) {
      setFeedback({
        ok: false,
        text: isEn ? 'Upload payment proof first.' : 'Ajoutez la preuve de paiement.'
      });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await mobileApiRequest<{ message?: string }>('/partner/campaigns', {
        method: 'POST',
        idempotencyPrefix: 'mob-cmp',
        body: {
          listingId,
          name: name.trim(),
          slotKey,
          durationDays,
          budgetUsd: usesPlanSlot ? 150 : budgetUsd,
          bidCpcUsd: 0.45,
          usesPlanSlot,
          paymentMethod: usesPlanSlot ? 'plan_included' : paymentMethod,
          paymentProofUrl: usesPlanSlot ? null : proofUrl
        }
      });
      if (!res.ok) {
        setFeedback({ ok: false, text: res.data?.message ?? 'Error' });
        return;
      }
      setName('');
      setProofUrl(null);
      setFeedback({
        ok: true,
        text: isEn ? 'Campaign submitted for review ✓' : 'Campagne envoyée pour validation ✓'
      });
      await load();
    } finally {
      setSubmitting(false);
    }
  };

  const cardBg = isDark ? '#12271F' : '#FFFFFF';
  const subtleBg = isDark ? '#091812' : '#F3F5EE';
  const borderCol = isDark ? '#223D32' : '#DCE5DD';
  const textCol = isDark ? '#F3F6F1' : '#0B1F17';
  const mutedCol = isDark ? '#8FA49A' : '#5F6E66';
  const accentGreen = isDark ? '#34D399' : '#064E3B';
  const remaining = data?.remainingMonthlySlots ?? 0;
  const maxSlots = data?.entitlements.includedMonthlySponsoredSlots ?? 0;
  const maxListings = data?.entitlements.maxListings ?? 1;

  return (
    <View style={styles.wrap}>
      {/* Entitlements Strip */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.kpiLbl, { color: mutedCol }]}>PLAN</Text>
          <Text style={[styles.kpiVal, { color: accentGreen }]}>
            {(data?.activePlan ?? 'starter').toUpperCase()}
          </Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.kpiLbl, { color: mutedCol }]}>{isEn ? 'SLOTS' : 'INCLUS'}</Text>
          <Text style={[styles.kpiVal, { color: textCol }]}>
            {remaining}/{maxSlots}
          </Text>
        </View>
        <View style={[styles.kpiBox, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Text style={[styles.kpiLbl, { color: mutedCol }]}>{isEn ? 'QUOTA' : 'FICHES'}</Text>
          <Text style={[styles.kpiVal, { color: textCol }]}>
            {listings.length}/{maxListings >= 999 ? '∞' : maxListings}
          </Text>
        </View>
      </View>

      {feedback ? (
        <View style={[styles.toast, { backgroundColor: feedback.ok ? '#064E3B' : '#DC2626' }]}>
          <Text style={styles.toastTxt}>{feedback.text}</Text>
        </View>
      ) : null}

      {/* Submission Card */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
        <Text style={[styles.kicker, { color: accentGreen }]}>
          {isEn ? 'NEW SPONSORED CAMPAIGN' : 'NOUVELLE CAMPAGNE SPONSORISÉE'}
        </Text>

        {listings.length > 0 ? (
          <View style={styles.chipRow}>
            {listings.map((l) => {
              const active = listingId === l.id;
              return (
                <Pressable
                  key={l.id}
                  onPress={() => setListingId(l.id)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: active ? (isDark ? '#10B981' : '#064E3B') : subtleBg,
                      borderColor: active ? (isDark ? '#10B981' : '#064E3B') : borderCol
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.pillTxt,
                      { color: active ? (isDark ? '#04140E' : '#FFFFFF') : textCol }
                    ]}
                    numberOfLines={1}
                  >
                    {l.commonName ?? l.officialName ?? l.slug}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <TextInput
          value={name}
          onChangeText={setName}
          placeholder={isEn ? 'Campaign title…' : 'Nom de la campagne…'}
          placeholderTextColor={mutedCol}
          style={[styles.input, { backgroundColor: subtleBg, borderColor: borderCol, color: textCol }]}
        />

        <View style={styles.chipRow}>
          {SLOTS.map((s) => {
            const active = slotKey === s.key;
            return (
              <Pressable
                key={s.key}
                onPress={() => setSlotKey(s.key)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? (isDark ? '#10B981' : '#064E3B') : subtleBg,
                    borderColor: active ? (isDark ? '#10B981' : '#064E3B') : borderCol
                  }
                ]}
              >
                <Text
                  style={[
                    styles.pillTxt,
                    { color: active ? (isDark ? '#04140E' : '#FFFFFF') : textCol }
                  ]}
                >
                  {isEn ? s.labelEn : s.labelFr}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.chipRow}>
          {DURATIONS.map((d) => {
            const active = durationDays === d;
            return (
              <Pressable
                key={d}
                onPress={() => setDurationDays(d)}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? (isDark ? '#10B981' : '#064E3B') : subtleBg,
                    borderColor: active ? (isDark ? '#10B981' : '#064E3B') : borderCol
                  }
                ]}
              >
                <Text
                  style={[
                    styles.pillTxt,
                    { color: active ? (isDark ? '#04140E' : '#FFFFFF') : textCol }
                  ]}
                >
                  {d}{isEn ? 'd' : 'j'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.chipRow}>
          {remaining > 0 ? (
            <Pressable
              onPress={() => setUsesPlanSlot(true)}
              style={[
                styles.pill,
                {
                  backgroundColor: usesPlanSlot ? (isDark ? '#10B981' : '#064E3B') : subtleBg,
                  borderColor: usesPlanSlot ? (isDark ? '#10B981' : '#064E3B') : borderCol
                }
              ]}
            >
              <Text
                style={[
                  styles.pillTxt,
                  { color: usesPlanSlot ? (isDark ? '#04140E' : '#FFFFFF') : textCol }
                ]}
              >
                ✓ {isEn ? 'Plan Slot ($0)' : 'Inclus ($0)'}
              </Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => setUsesPlanSlot(false)}
            style={[
              styles.pill,
              {
                backgroundColor: !usesPlanSlot ? (isDark ? '#10B981' : '#064E3B') : subtleBg,
                borderColor: !usesPlanSlot ? (isDark ? '#10B981' : '#064E3B') : borderCol
              }
            ]}
          >
            <Text
              style={[
                styles.pillTxt,
                { color: !usesPlanSlot ? (isDark ? '#04140E' : '#FFFFFF') : textCol }
              ]}
            >
              WeChat / Alipay
            </Text>
          </Pressable>
        </View>

        {!usesPlanSlot ? (
          <View style={{ gap: 8 }}>
            <View style={styles.chipRow}>
              {BUDGETS.map((b) => (
                <Pressable
                  key={b}
                  onPress={() => setBudgetUsd(b)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: budgetUsd === b ? colors.gold : subtleBg,
                      borderColor: budgetUsd === b ? colors.gold : borderCol
                    }
                  ]}
                >
                  <Text style={[styles.pillTxt, { color: budgetUsd === b ? colors.ink : textCol }]}>
                    ${b}
                  </Text>
                </Pressable>
              ))}
              {(['wechat_pay', 'alipay'] as const).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => setPaymentMethod(m)}
                  style={[
                    styles.pill,
                    {
                      backgroundColor: paymentMethod === m ? subtleBg : cardBg,
                      borderColor: paymentMethod === m ? accentGreen : borderCol
                    }
                  ]}
                >
                  <Text style={[styles.pillTxt, { color: paymentMethod === m ? accentGreen : mutedCol }]}>
                    {m === 'wechat_pay' ? 'WeChat' : 'Alipay'}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => setQrOpen((v) => !v)}
                style={[styles.pill, { backgroundColor: subtleBg, borderColor: borderCol }]}
              >
                <Text style={[styles.pillTxt, { color: accentGreen }]}>
                  {qrOpen ? (isEn ? 'Hide QR' : 'Masquer QR') : isEn ? 'Payment QR' : 'QR Paiement'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => void handlePickProof()}
                style={[styles.pill, { backgroundColor: '#064E3B', borderColor: '#064E3B' }]}
              >
                <Text style={[styles.pillTxt, { color: '#FFFFFF' }]}>
                  {uploading
                    ? '…'
                    : proofUrl
                      ? isEn
                        ? 'Proof ✓'
                        : 'Preuve ✓'
                      : isEn
                        ? 'Upload Proof'
                        : 'Preuve Paiement'}
                </Text>
              </Pressable>
            </View>
            {qrOpen ? (
              <View style={[styles.qrWrap, { backgroundColor: '#FFFFFF' }]}>
                <Image
                  source={{ uri: resolveMobileAssetUrl('/images/payment-qr-default.jpg') ?? '' }}
                  style={{ width: 150, height: 150 }}
                  resizeMode="contain"
                />
              </View>
            ) : null}
          </View>
        ) : null}

        <Pressable
          onPress={() => void handleSubmit()}
          disabled={submitting || listings.length === 0}
          style={[styles.ctaBtn, (submitting || listings.length === 0) && { opacity: 0.5 }]}
        >
          <Text style={styles.ctaTxt}>
            {submitting ? '…' : isEn ? 'Submit Campaign' : 'Soumettre ma Campagne'}
          </Text>
        </Pressable>
      </View>

      {/* Campaigns List */}
      <View style={[styles.card, { backgroundColor: cardBg, borderColor: borderCol }]}>
        <Text style={[styles.kicker, { color: accentGreen }]}>
          {isEn ? `MY CAMPAIGNS (${data?.items.length ?? 0})` : `MES CAMPAGNES (${data?.items.length ?? 0})`}
        </Text>
        {(data?.items.length ?? 0) === 0 ? (
          <Text style={{ fontSize: 12, color: mutedCol }}>
            {isEn ? 'No campaigns yet.' : 'Aucune campagne soumise.'}
          </Text>
        ) : (
          data!.items.map((c) => (
            <View
              key={c.id}
              style={[styles.itemRow, { backgroundColor: subtleBg, borderColor: borderCol }]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.itemName, { color: textCol }]} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={{ fontSize: 11, color: mutedCol }}>
                  ${c.budgetUsd} · {c.impressionsCount} imp · {c.clicksCount} clics
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor:
                      c.status === 'active'
                        ? '#064E3B'
                        : c.status === 'pending'
                          ? '#FEF3C7'
                          : '#E2E7DC'
                  }
                ]}
              >
                <Text
                  style={{
                    fontSize: 10,
                    fontWeight: '900',
                    color: c.status === 'active' ? '#FFFFFF' : c.status === 'pending' ? '#92400E' : '#4B5B53'
                  }}
                >
                  {c.status.toUpperCase()}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  kpiRow: { flexDirection: 'row', gap: 8 },
  kpiBox: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 10 },
  kpiLbl: { fontSize: 9.5, fontWeight: '800', letterSpacing: 0.4 },
  kpiVal: { fontSize: 14, fontWeight: '900', marginTop: 2 },
  toast: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  toastTxt: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  card: { borderRadius: 18, borderWidth: 1, padding: 14, gap: 10 },
  kicker: { fontSize: 10.5, fontWeight: '900', letterSpacing: 1 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { borderRadius: 999, borderWidth: 1, paddingHorizontal: 11, paddingVertical: 6 },
  pillTxt: { fontSize: 11.5, fontWeight: '800' },
  input: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, fontWeight: '600' },
  qrWrap: { alignItems: 'center', borderRadius: 14, padding: 10 },
  ctaBtn: { backgroundColor: '#F59E0B', borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  ctaTxt: { color: '#0B1F17', fontSize: 13.5, fontWeight: '900' },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 8
  },
  itemName: { fontSize: 12.5, fontWeight: '800' },
  statusBadge: { borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }
});
