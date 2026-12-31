import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { formatCityLabel, GUANGDONG_CITIES, type GuangdongCityKey } from '@afrolink/config/guangdong';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { PILOT_LISTINGS_SNAPSHOT } from '../../src/data/pilot-listings';
import {
  mobileApiRequest,
  mobileUploadPaymentProof,
  resolveMobileAssetUrl
} from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

export default function MobilePartnerOnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const planCardWidth = Math.max(150, Math.floor((screenWidth - 28 - 8) / 2));
  const locale = useMobileUiStore((s) => s.locale);
  const { colors: tc } = useAppTheme();
  const isEn = locale === 'en';

  const [query, setQuery] = useState('');
  const [city, setCity] = useState<'' | GuangdongCityKey>('');
  const snapLoc = locale === 'en' ? 'en' : 'fr';
  const [items, setItems] = useState<ListingPublicSummary[]>(PILOT_LISTINGS_SNAPSHOT[snapLoc].slice(0, 10));

  const [selectedPlan, setSelectedPlan] = useState<'starter' | 'verified' | 'growth' | 'business' | null>(null);
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [phoneOrWechat, setPhoneOrWechat] = useState('');
  const [email, setEmail] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'wechat_pay' | 'alipay'>('wechat_pay');
  const [paymentProofUrl, setPaymentProofUrl] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState<{
    wechatQrUrl: string | null;
    alipayQrUrl: string | null;
    wechatAccountName: string | null;
    alipayAccountName: string | null;
  } | null>(null);
  const [submittingPlan, setSubmittingPlan] = useState(false);
  const [planMessage, setPlanMessage] = useState<string | null>(null);
  const [isPartnerActive, setIsPartnerActive] = useState(false);

  useEffect(() => {
    void mobileApiRequest<{ config?: typeof paymentConfig }>('/partner/payment-config')
      .then((res) => {
        if (res.ok && res.data.config) setPaymentConfig(res.data.config);
      })
      .catch(() => {});

    void Promise.all([
      mobileApiRequest<{ items?: Array<{ id: string; commonName?: string | null; officialName?: string; title?: string }> }>('/partner/listings'),
      mobileApiRequest<{ profile?: { displayName?: string; email?: string; phoneE164?: string | null } }>('/me')
    ])
      .then(([pRes, meRes]) => {
        if (pRes.ok && Array.isArray(pRes.data.items)) {
          setIsPartnerActive(true);
          const first = pRes.data.items[0];
          const prof = meRes.ok ? meRes.data.profile : null;
          if (first) setCompanyName((prev) => prev || first.commonName || first.title || first.officialName || '');
          if (prof?.displayName) setContactName((prev) => prev || prof.displayName || '');
          if (prof?.email) setEmail((prev) => prev || prof.email || '');
          if (prof?.phoneE164) setPhoneOrWechat((prev) => prev || prof.phoneE164 || '');
        }
      })
      .catch(() => {});
  }, []);

  const pickPaymentProof = async () => {
    setUploadingProof(true);
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8
      });
      if (picked.canceled || !picked.assets?.[0]) return;
      const asset = picked.assets[0];
      const up = await mobileUploadPaymentProof({
        uri: asset.uri,
        mimeType: asset.mimeType ?? 'image/jpeg',
        fileName: asset.fileName ?? 'payment-proof.jpg'
      });
      if (up.ok && up.url) {
        setPaymentProofUrl(up.url);
        setPlanMessage(isEn ? 'Payment proof attached ✓' : 'Preuve de paiement jointe ✓');
      } else {
        setPlanMessage(up.message ?? (isEn ? 'Upload failed.' : 'Échec du téléversement.'));
      }
    } finally {
      setUploadingProof(false);
    }
  };
  const plansScrollRef = useRef<ScrollView | null>(null);
  const [planScrollX, setPlanScrollX] = useState(0);
  const maxPlanScrollX = (planCardWidth + 8) * 2;
  const canScrollLeft = planScrollX > 8;
  const canScrollRight = planScrollX < maxPlanScrollX - 8;

  const scrollPlansBy = (dir: -1 | 1) => {
    const nextX = Math.max(0, Math.min(maxPlanScrollX, planScrollX + dir * (planCardWidth + 8)));
    plansScrollRef.current?.scrollTo({ x: nextX, animated: true });
    setPlanScrollX(nextX);
  };

  const submitPlanRequest = async () => {
    if (!selectedPlan || !companyName.trim() || !contactName.trim() || !phoneOrWechat.trim() || !email.trim()) {
      setPlanMessage(isEn ? 'Please fill all required fields.' : 'Veuillez remplir tous les champs requis.');
      return;
    }
    setSubmittingPlan(true);
    setPlanMessage(null);
    try {
      const res = await mobileApiRequest<{ ok?: boolean; referenceCode?: string; message?: string }>(
        '/partner/subscriptions',
        {
          method: 'POST',
          body: {
            planCode: selectedPlan,
            companyName: companyName.trim(),
            contactName: contactName.trim(),
            phoneOrWechat: phoneOrWechat.trim(),
            email: email.trim(),
            cityCode: city || 'guangzhou',
            paymentMethod: selectedPlan === 'starter' ? 'free' : paymentMethod,
            paymentProofUrl: selectedPlan === 'starter' ? undefined : (paymentProofUrl ?? undefined)
          }
        }
      );
      if (res.ok && res.data.ok) {
        setPlanMessage(
          isEn
            ? `Request received ✓ (${res.data.referenceCode ?? 'AF-PLAN'}). Our team will contact you.`
            : `Demande reçue ✓ (${res.data.referenceCode ?? 'AF-PLAN'}). Notre équipe vous contactera.`
        );
        setCompanyName('');
        setContactName('');
        setPhoneOrWechat('');
        setEmail('');
        setSelectedPlan(null);
      } else {
        setPlanMessage(res.data.message ?? (isEn ? 'Request failed.' : 'Échec de l’envoi.'));
      }
    } finally {
      setSubmittingPlan(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      const qs = new URLSearchParams({ locale, limit: '12', unclaimedOnly: '1' });
      if (query.trim()) qs.set('q', query.trim());
      if (city) qs.set('city', city);
      void mobileApiRequest<{ items?: ListingPublicSummary[] }>(`/catalog/listings?${qs.toString()}`)
        .then((res) => {
          if (res.ok && Array.isArray(res.data.items)) {
            setItems(res.data.items);
          }
        })
        .catch(() => {
          const q = query.trim().toLowerCase();
          setItems(
            PILOT_LISTINGS_SNAPSHOT[snapLoc]
              .filter((x) => (!city || x.cityCode === city) && (!q || x.title.toLowerCase().includes(q)))
              .slice(0, 10)
          );
        });
    }, 200);
    return () => clearTimeout(timer);
  }, [query, city, locale]);

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>
          {isEn ? 'Partner Onboarding' : 'Devenir Partenaire'}
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 36 }]}>
        <View style={[styles.hero, { backgroundColor: colors.emerald }]}>
          <Text style={styles.heroBadge}>GUANGDONG · 6 {isEn ? 'CITIES' : 'VILLES'} · KYB B2B</Text>
          <Text style={styles.heroTitle}>
            {isEn ? 'Become an AfroLink Partner' : 'Devenez Partenaire AfroLink'}
          </Text>
          <Text style={styles.heroSub}>
            {isEn
              ? 'Verified KYB badge, qualified leads (max 2 partners), and self-service rates.'
              : 'Badge KYB vérifié, leads qualifiés (max 2 partenaires) et gestion directe de vos tarifs.'}
          </Text>
          <Pressable
            onPress={() => router.push('/partner/dashboard')}
            style={{ marginTop: 8, backgroundColor: colors.gold, borderRadius: 10, paddingVertical: 10, alignItems: 'center' }}
          >
            <Text style={{ fontSize: 12, fontWeight: '900', color: colors.ink }}>
              {isEn ? 'Partner Hub →' : 'Espace Partenaire →'}
            </Text>
          </Pressable>
        </View>

        {/* 4 B2B Partner Plans — Exact 2-Column Snap Carousel with Left/Right Arrows */}
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.6, color: tc.textMuted, textTransform: 'uppercase' }}>
              {isEn ? 'Partner Plans' : 'Plans Partenaires'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable
                onPress={() => scrollPlansBy(-1)}
                disabled={!canScrollLeft}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: canScrollLeft ? colors.emerald : tc.white,
                  borderWidth: 1,
                  borderColor: canScrollLeft ? colors.emerald : tc.line,
                  opacity: canScrollLeft ? 1 : 0.45
                }}
              >
                <Ionicons name="chevron-back" size={15} color={canScrollLeft ? '#FFFFFF' : tc.textMuted} />
              </Pressable>
              <Pressable
                onPress={() => scrollPlansBy(1)}
                disabled={!canScrollRight}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: canScrollRight ? colors.emerald : tc.white,
                  borderWidth: 1,
                  borderColor: canScrollRight ? colors.emerald : tc.line,
                  opacity: canScrollRight ? 1 : 0.45
                }}
              >
                <Ionicons name="chevron-forward" size={15} color={canScrollRight ? '#FFFFFF' : tc.textMuted} />
              </Pressable>
            </View>
          </View>

          <ScrollView
            ref={plansScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            decelerationRate="fast"
            snapToInterval={planCardWidth + 8}
            snapToAlignment="start"
            scrollEventThrottle={32}
            onScroll={(e) => setPlanScrollX(e.nativeEvent.contentOffset.x)}
            contentContainerStyle={{ gap: 8 }}
          >
            {(
              [
                {
                  id: 'starter',
                  label: 'Starter',
                  tag: null,
                  monthlyUsd: 0,
                  cta:
                    isPartnerActive
                      ? isEn
                        ? '✓ Active · Hub →'
                        : '✓ Actif · Espace →'
                      : isEn
                        ? 'Activate Starter →'
                        : 'Activer Starter →',
                  pts: isEn
                    ? ['1 claimed listing (GPS/QR)', 'Encrypted chat & leads', '0 credits (Top-Up $1/cr.)', 'Paid ad campaigns']
                    : ['1 fiche vérifiable (GPS/QR)', 'Messagerie & leads B2B', '0 crédit (Top-Up $1/cr.)', 'Campagnes payantes']
                },
                {
                  id: 'verified',
                  label: 'Verified',
                  tag: 'KYB',
                  monthlyUsd: 9.99,
                  cta: isEn ? 'Choose Verified →' : 'Choisir Verified →',
                  pts: isEn
                    ? ['10 credits / mo', '⚡ Priority KYB (Rank 1)', 'Matching boost (+6 pts)', '1 listing · Ads from $25']
                    : ['10 crédits / mois', '⚡ KYB prioritaire (Rang 1)', 'Priorité Matching (+6 pts)', '1 fiche · Ads dès $25']
                },
                {
                  id: 'growth',
                  label: 'Growth',
                  tag: isEn ? 'Popular' : 'Populaire',
                  monthlyUsd: 19.99,
                  cta: isEn ? 'Choose Growth →' : 'Choisir Growth →',
                  pts: isEn
                    ? ['25 credits / mo', '1 sponsored slot ($25 val.)', 'Up to 3 listings (+12 pts)', '⚡ Priority KYB (Rank 2)']
                    : ['25 crédits / mois', '1 placement inclus ($25 val.)', '3 fiches · Matching (+12 pts)', '⚡ KYB prioritaire (Rang 2)']
                },
                {
                  id: 'business',
                  label: 'Business',
                  tag: 'Multi-sites',
                  monthlyUsd: 199,
                  cta: isEn ? 'Request Business →' : 'Demander Business →',
                  pts: isEn
                    ? ['120 credits / mo', '2 sponsored slots ($120 val.)', 'Unlimited listings (+18 pts)', '⚡ Priority KYB & Manager']
                    : ['120 crédits / mois', '2 placements inclus ($120 val.)', 'Fiches illimitées (+18 pts)', '⚡ KYB & Account Manager']
                }
              ] as const
            ).map((plan) => {
              const active = selectedPlan === plan.id;
              const isGrowth = plan.id === 'growth';
              return (
                <View
                  key={plan.id}
                  style={{
                    width: planCardWidth,
                    borderRadius: 15,
                    borderWidth: 1.5,
                    borderTopWidth: 3,
                    borderColor: active || isGrowth ? colors.gold : tc.line,
                    borderTopColor: isGrowth ? colors.gold : colors.emerald,
                    backgroundColor: tc.white,
                    padding: 10,
                    justifyContent: 'space-between',
                    gap: 8
                  }}
                >
                  <View style={{ gap: 5 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                      <Text style={{ fontSize: 13, fontWeight: '900', color: tc.ink, flexShrink: 1 }} numberOfLines={1}>
                        {plan.label}
                      </Text>
                      {plan.tag ? (
                        <View style={{ backgroundColor: colors.emerald, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 99 }}>
                          <Text style={{ fontSize: 8.5, fontWeight: '900', color: colors.gold }}>{plan.tag}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={{ fontSize: 16, fontWeight: '900', color: colors.emerald }}>
                      {plan.monthlyUsd === 0 ? (isEn ? 'Free' : 'Gratuit') : `$${plan.monthlyUsd}`}
                      {plan.monthlyUsd > 0 ? (
                        <Text style={{ fontSize: 10, fontWeight: '600', color: tc.textMuted }}>
                          /{isEn ? 'mo' : 'mois'}
                        </Text>
                      ) : null}
                    </Text>
                    {plan.pts.map((pt) => (
                      <View key={pt} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4 }}>
                        <Ionicons name="checkmark" size={12} color={colors.emerald} style={{ marginTop: 1 }} />
                        <Text style={{ fontSize: 10.5, fontWeight: '600', color: tc.textSecondary, flex: 1, lineHeight: 14 }}>
                          {pt}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <Pressable
                    onPress={() => {
                      if (plan.id === 'starter' && isPartnerActive) {
                        router.push('/partner/dashboard');
                        return;
                      }
                      setSelectedPlan(active ? null : plan.id);
                      setPlanMessage(null);
                    }}
                    style={{
                      backgroundColor: isGrowth ? colors.gold : colors.emerald,
                      borderRadius: 10,
                      paddingVertical: 8,
                      paddingHorizontal: 6,
                      alignItems: 'center'
                    }}
                  >
                    <Text style={{ fontSize: 10.5, fontWeight: '900', color: isGrowth ? colors.ink : '#FFFFFF' }} numberOfLines={1}>
                      {plan.cta}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        </View>

        {planMessage ? (
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.emerald, backgroundColor: tc.emeraldSoft, padding: 10, borderRadius: 10 }}>
            {planMessage}
          </Text>
        ) : null}

        {selectedPlan ? (
          <View style={{ backgroundColor: tc.white, borderColor: colors.emerald, borderWidth: 1.5, borderRadius: 14, padding: 12, gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '900', color: tc.ink }}>
              {isEn ? `Request Plan: ${selectedPlan.toUpperCase()}` : `Demande Plan : ${selectedPlan.toUpperCase()}`}
            </Text>
            <TextInput
              value={companyName}
              onChangeText={setCompanyName}
              placeholder={isEn ? 'Company name *' : 'Nom de l’entreprise *'}
              placeholderTextColor={tc.placeholder}
              style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            <TextInput
              value={contactName}
              onChangeText={setContactName}
              placeholder={isEn ? 'Your name *' : 'Votre nom *'}
              placeholderTextColor={tc.placeholder}
              style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            <TextInput
              value={phoneOrWechat}
              onChangeText={setPhoneOrWechat}
              placeholder="WhatsApp / WeChat *"
              placeholderTextColor={tc.placeholder}
              style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder={isEn ? 'Business email *' : 'Email pro *'}
              placeholderTextColor={tc.placeholder}
              style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            {selectedPlan !== 'starter' ? (
              <View style={{ backgroundColor: tc.sand, borderColor: tc.line, borderWidth: 1, borderRadius: 12, padding: 10, gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {(['wechat_pay', 'alipay'] as const).map((m) => (
                      <Pressable
                        key={m}
                        onPress={() => setPaymentMethod(m)}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: 8,
                          backgroundColor: paymentMethod === m ? colors.emerald : tc.white
                        }}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '800', color: paymentMethod === m ? '#FFFFFF' : tc.ink }}>
                          {m === 'wechat_pay' ? 'WeChat Pay' : 'Alipay'}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <Text style={{ fontSize: 12, fontWeight: '900', color: colors.emerald }}>
                    ${selectedPlan === 'verified' ? 79 : selectedPlan === 'growth' ? 199 : 399}/{isEn ? 'mo' : 'mois'}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  {resolveMobileAssetUrl(
                    paymentMethod === 'wechat_pay'
                      ? paymentConfig?.wechatQrUrl
                      : paymentConfig?.alipayQrUrl
                  ) ? (
                    <Image
                      source={{
                        uri: resolveMobileAssetUrl(
                          paymentMethod === 'wechat_pay'
                            ? paymentConfig?.wechatQrUrl
                            : paymentConfig?.alipayQrUrl
                        )!
                      }}
                      style={{ width: 84, height: 84, borderRadius: 10, backgroundColor: '#FFFFFF' }}
                      resizeMode="contain"
                    />
                  ) : (
                    <View
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: 10,
                        borderWidth: 1,
                        borderStyle: 'dashed',
                        borderColor: colors.emerald,
                        backgroundColor: tc.white,
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Ionicons name="qr-code-outline" size={24} color={colors.emerald} />
                    </View>
                  )}
                  <View style={{ flex: 1, gap: 6 }}>
                    <Text style={{ fontSize: 11, fontWeight: '800', color: tc.ink }}>
                      {(paymentMethod === 'wechat_pay'
                        ? paymentConfig?.wechatAccountName
                        : paymentConfig?.alipayAccountName) || 'AfroLink Official'}
                    </Text>
                    <Pressable
                      disabled={uploadingProof}
                      onPress={() => void pickPaymentProof()}
                      style={{
                        backgroundColor: colors.emerald,
                        borderRadius: 8,
                        paddingVertical: 7,
                        paddingHorizontal: 10,
                        alignItems: 'center'
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '800', color: '#FFFFFF' }}>
                        {uploadingProof
                          ? isEn
                            ? 'Uploading…'
                            : 'Envoi…'
                          : paymentProofUrl
                            ? isEn
                              ? 'Proof attached ✓'
                              : 'Preuve jointe ✓'
                            : isEn
                              ? 'Upload payment proof'
                              : 'Joindre preuve paiement'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ) : null}
            <Pressable
              disabled={submittingPlan}
              onPress={() => void submitPlanRequest()}
              style={{ backgroundColor: colors.gold, borderRadius: 10, paddingVertical: 11, alignItems: 'center' }}
            >
              <Text style={{ fontSize: 12, fontWeight: '900', color: colors.ink }}>
                {submittingPlan
                  ? isEn
                    ? 'Sending…'
                    : 'Envoi…'
                  : isEn
                    ? 'Send activation request'
                    : 'Envoyer la demande d’activation'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={isEn ? 'Search your business or market…' : 'Rechercher votre entreprise ou marché…'}
          placeholderTextColor={tc.placeholder}
          style={[styles.input, { backgroundColor: tc.white, borderColor: tc.line, color: tc.ink }]}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          <Pressable
            onPress={() => setCity('')}
            style={[styles.pill, { borderColor: city === '' ? colors.emerald : tc.line }, city === '' && { backgroundColor: colors.emerald }]}
          >
            <Text style={{ fontSize: 11, fontWeight: '800', color: city === '' ? '#FFFFFF' : tc.ink }}>Guangdong (6)</Text>
          </Pressable>
          {GUANGDONG_CITIES.map((c) => {
            const active = city === c.code;
            return (
              <Pressable
                key={c.code}
                onPress={() => setCity(active ? '' : c.code)}
                style={[styles.pill, { borderColor: active ? colors.emerald : tc.line }, active && { backgroundColor: colors.emerald }]}
              >
                <Text style={{ fontSize: 11, fontWeight: '800', color: active ? '#FFFFFF' : tc.ink }}>{c.name}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={{ gap: 8 }}>
          {items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() =>
                router.push({
                  pathname: '/claim/[slug]',
                  params: { slug: item.slug, listingId: item.id, title: item.title }
                })
              }
              style={[styles.rowCard, { backgroundColor: tc.white, borderColor: tc.line }]}
            >
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: tc.ink }} numberOfLines={1}>
                  {item.title}
                </Text>
                <Text style={{ fontSize: 11, color: tc.textMuted }}>
                  {formatCityLabel(item.cityCode)} · {item.districtName}
                </Text>
              </View>
              <View style={[styles.claimPill, { backgroundColor: colors.emerald }]}>
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '800' }}>
                  {isEn ? 'Claim →' : 'Revendiquer →'}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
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
  hero: { borderRadius: 18, padding: 16, gap: 6 },
  heroBadge: { color: colors.gold, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  heroTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '900' },
  heroSub: { color: 'rgba(255,255,255,0.82)', fontSize: 12, lineHeight: 17 },
  input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12
  },
  claimPill: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 10 }
});
