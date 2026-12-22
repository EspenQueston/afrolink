import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { formatCountryName, getSortedCountries } from '@afrolink/config/countries';
import { GUANGDONG_CITIES, type GuangdongCityKey } from '@afrolink/config/guangdong';
import { getDictionary } from '@afrolink/i18n';
import type { RequestType } from '@afrolink/schemas';
import { mobileApiRequest } from '../../src/services/api';
import { useMobileUiStore } from '../../src/store/ui-store';
import { colors, useAppTheme } from '../../src/theme';

const VERTICAL_ITEMS: Array<{ key: RequestType; fr: string; en: string }> = [
  { key: 'freight', fr: 'Fret & Cargo', en: 'Freight & Cargo' },
  { key: 'sourcing', fr: 'Sourcing Usine', en: 'Factory Sourcing' },
  { key: 'interpretation', fr: 'Interprète', en: 'Interpreter' },
  { key: 'office', fr: 'Bureau / Entrepôt', en: 'Office / Hub' },
  { key: 'accommodation', fr: 'Hôtels & Apparts', en: 'Hotels & Apts' },
  { key: 'business_support', fr: 'Conseil Société', en: 'Business Support' }
];

const CHANNELS = ['whatsapp', 'wechat', 'phone', 'email'] as const;

export default function MobileNewRequestScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ city?: string; type?: string }>();
  const locale = useMobileUiStore((s) => s.locale);
  const userPhone = useMobileUiStore((s) => s.phoneE164);
  const userEmail = useMobileUiStore((s) => s.userEmail);
  const { colors: tc } = useAppTheme();
  const dict = getDictionary(locale);
  const isEn = locale === 'en';
  const countries = useMemo(() => getSortedCountries(locale), [locale]);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [requestType, setRequestType] = useState<RequestType>(
    VERTICAL_ITEMS.some((v) => v.key === params.type) ? (params.type as RequestType) : 'freight'
  );
  const [city, setCity] = useState<GuangdongCityKey>(
    GUANGDONG_CITIES.some((c) => c.code === params.city)
      ? (params.city as GuangdongCityKey)
      : 'guangzhou'
  );
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]>('whatsapp');
  // Freight fields
  const [destinationCountryCode, setDestinationCountryCode] = useState('SN');
  const [destinationCity, setDestinationCity] = useState('Dakar');
  const [volumeCbm, setVolumeCbm] = useState('4.5');
  const [weightKg, setWeightKg] = useState('450');
  // Sourcing fields
  const [productSector, setProductSector] = useState('Textiles / Electronics');
  const [estimatedPurchaseUsd, setEstimatedPurchaseUsd] = useState('10000');
  const [needsFactoryInspection, setNeedsFactoryInspection] = useState(true);
  // Interpretation fields
  const [durationDays, setDurationDays] = useState('2');
  const [missionContext, setMissionContext] = useState<'wholesale_market' | 'factory_visit' | 'trade_fair'>('wholesale_market');
  // Office fields
  const [surfaceSqmMin, setSurfaceSqmMin] = useState('40');
  const [workstationsCount, setWorkstationsCount] = useState('4');
  const [durationMonths, setDurationMonths] = useState('6');
  // Accommodation fields
  const [guestsCount, setGuestsCount] = useState('1');
  const [nightsCount, setNightsCount] = useState('4');
  const [preferredDistrict, setPreferredDistrict] = useState('Yuexiu / Xiaobei');
  // Business support fields
  const [entityStage, setEntityStage] = useState<'existing_foreign_company' | 'new_company_setup'>('existing_foreign_company');

  const [countryModalOpen, setCountryModalOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const [serviceDropdownOpen, setServiceDropdownOpen] = useState(false);

  const [summaryNeed, setSummaryNeed] = useState('');
  const [contactValue, setContactValue] = useState(userPhone ?? userEmail ?? '');
  const [otpCode, setOtpCode] = useState('');
  const [maxRecipients, setMaxRecipients] = useState<1 | 2>(2);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [referenceCode, setReferenceCode] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countries;
    return countries.filter(
      (c) =>
        c.nameFr.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [countries, countrySearch]);

  const buildDetails = () => {
    switch (requestType) {
      case 'freight':
        return {
          weightKg: Math.max(1, Number(weightKg) || 400),
          volumeCbm: Math.max(0.1, Number(volumeCbm) || 3.5),
          destinationCountryCode: destinationCountryCode.toUpperCase().slice(0, 2) || 'SN',
          destinationCity: destinationCity.trim().length >= 2 ? destinationCity.trim() : 'Dakar',
          transportMode: 'sea_lcl' as const,
          hasBatteriesOrLiquids: false
        };
      case 'sourcing':
        return {
          productSector: productSector.trim() || 'Textiles / Electronics',
          estimatedPurchaseUsd: Math.max(500, Number(estimatedPurchaseUsd) || 10000),
          needsFactoryInspection,
          needsConsolidation: true
        };
      case 'interpretation':
        return {
          sourceLanguage: isEn ? ('en' as const) : ('fr' as const),
          targetLanguage: 'zh-CN' as const,
          durationDays: Math.max(1, Number(durationDays) || 2),
          missionContext
        };
      case 'office':
        return {
          surfaceSqmMin: Math.max(10, Number(surfaceSqmMin) || 40),
          workstationsCount: Math.max(1, Number(workstationsCount) || 4),
          durationMonths: Math.max(1, Number(durationMonths) || 6),
          needsWarehouseAttachment: false
        };
      case 'accommodation':
        return {
          guestsCount: Math.max(1, Number(guestsCount) || 1),
          nightsCount: Math.max(1, Number(nightsCount) || 4),
          preferredDistrict: preferredDistrict.trim() || (city === 'guangzhou' ? 'Yuexiu / Xiaobei' : 'Center')
        };
      case 'business_support':
        return {
          entityStage,
          declaredAdministrativeNeed: 'company_registration_orientation' as const
        };
    }
  };

  const selectedVertical =
    VERTICAL_ITEMS.find((v) => v.key === requestType) ?? VERTICAL_ITEMS[0]!;

  const channelMeta = useMemo(() => {
    switch (channel) {
      case 'whatsapp':
        return {
          label: isEn ? 'WhatsApp number (include country code)' : 'Numéro WhatsApp (avec indicatif pays)',
          placeholder: '+225 07 00 00 00 00',
          keyboardType: 'phone-pad' as const
        };
      case 'phone':
        return {
          label: isEn ? 'Phone number (include country code)' : 'Numéro de téléphone (avec indicatif pays)',
          placeholder: '+221 77 000 00 00',
          keyboardType: 'phone-pad' as const
        };
      case 'email':
        return {
          label: isEn ? 'Email address' : 'Adresse e-mail',
          placeholder: 'vous@entreprise.com',
          keyboardType: 'email-address' as const
        };
      case 'wechat':
        return {
          label: isEn
            ? 'WeChat ID or number (without country code)'
            : 'WeChat ID ou numéro WeChat (sans indicatif)',
          placeholder: isEn ? 'e.g. wxid_... or 13800138000' : 'ex. wxid_... ou 13800138000',
          keyboardType: 'default' as const
        };
    }
  }, [channel, isEn]);

  const adjustDays = (delta: number) => {
    const cur = Math.max(1, parseInt(durationDays, 10) || 1);
    setDurationDays(String(Math.min(60, Math.max(1, cur + delta))));
  };

  const submitDraft = async () => {
    setFeedback(null);
    const trimmedContact = contactValue.trim();
    if (!trimmedContact || trimmedContact.length < 4) {
      setFeedback(
        channel === 'whatsapp' || channel === 'phone'
          ? isEn
            ? 'Enter your number with country code (e.g. +225…).'
            : 'Renseignez votre numéro avec l’indicatif pays (ex. +225…).'
          : channel === 'email'
            ? isEn
              ? 'Enter a valid email address.'
              : 'Renseignez votre adresse e-mail.'
            : isEn
              ? 'Enter your WeChat ID or number without country code.'
              : 'Renseignez votre WeChat ID ou numéro WeChat sans indicatif.'
      );
      return;
    }
    if ((channel === 'whatsapp' || channel === 'phone') && !/^(?:\+|00)\d{6,}/.test(trimmedContact.replace(/[\s()-]/g, ''))) {
      setFeedback(
        isEn
          ? 'Please include your country code (e.g. +225, +221, +86).'
          : 'Ajoutez l’indicatif de votre pays devant le numéro (ex. +225, +221, +86).'
      );
      return;
    }
    if (channel === 'email' && !trimmedContact.includes('@')) {
      setFeedback(isEn ? 'Enter a valid email address.' : 'Adresse e-mail invalide.');
      return;
    }
    if (summaryNeed.trim().length < 15) {
      setFeedback(isEn ? 'Describe your need in at least 15 characters.' : 'Décrivez votre besoin (15 caractères min).');
      return;
    }
    setBusy(true);
    const targetDateStart = new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10);

    try {
      const res = await mobileApiRequest<{ id?: string; referenceCode?: string; message?: string }>(
        '/requests',
        {
          method: 'POST',
          idempotencyPrefix: 'mob-req-new',
          body: {
            requestType,
            city,
            targetDateStart,
            preferredLanguage: isEn ? 'en' : 'fr',
            preferredChannel: channel,
            urgencyDays: 7,
            summaryNeed: summaryNeed.trim(),
            details: buildDetails()
          }
        }
      );
      if (res.status === 401) {
        setFeedback(isEn ? 'Sign in first to submit a quote.' : 'Connectez-vous d’abord pour soumettre un devis.');
        return;
      }
      if (!res.ok || !res.data.id) {
        setFeedback(res.data.message ?? (isEn ? 'Check description (min 15 chars).' : 'Vérifiez la description (15 car. min).'));
        return;
      }
      setRequestId(res.data.id);
      setReferenceCode(res.data.referenceCode ?? null);
      setStep(2);
    } catch {
      setFeedback(isEn ? 'Network error — check API connectivity.' : 'Erreur réseau — vérifiez votre connexion API.');
    } finally {
      setBusy(false);
    }
  };

  const verifyAndConsent = async () => {
    if (!requestId) return;
    if (contactValue.trim().length < 4) {
      setFeedback(isEn ? 'Enter your contact number or handle.' : 'Indiquez votre numéro ou identifiant de contact.');
      return;
    }
    if (otpCode.trim().length !== 6) {
      setFeedback(isEn ? 'Enter the 6-digit verification code.' : 'Saisissez le code de vérification à 6 chiffres.');
      return;
    }
    setFeedback(null);
    setBusy(true);
    try {
      const vRes = await mobileApiRequest(`/requests/${requestId}/verify-contact`, {
        method: 'POST',
        idempotencyPrefix: 'mob-otp',
        body: { channel, contactValue: contactValue.trim(), otpCode: otpCode.trim() }
      });
      if (!vRes.ok) {
        setFeedback(
          isEn
            ? 'Invalid verification code. Please check and retry.'
            : 'Code de vérification invalide. Vérifiez et réessayez.'
        );
        return;
      }
      const cRes = await mobileApiRequest(`/requests/${requestId}/consent`, {
        method: 'POST',
        idempotencyPrefix: 'mob-cns',
        body: { requestId, maxRecipients, policyVersion: '2026.11', explicitConsentAccepted: true }
      });
      if (!cRes.ok) {
        setFeedback(isEn ? 'Could not record sharing consent.' : 'Échec enregistrement consentement.');
        return;
      }
      setStep(3);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: tc.sand }]}>
      <View style={[styles.topBar, { paddingTop: insets.top + 8, backgroundColor: tc.white, borderBottomColor: tc.line }]}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.backBtn} accessibilityRole="button">
          <Ionicons name="chevron-back" size={22} color={tc.ink} />
        </Pressable>
        <Text style={[styles.topTitle, { color: tc.ink }]}>{isEn ? 'New B2B Quote' : 'Nouveau Devis B2B'}</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 40 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>
          {dict.requests.maxRecipientsNotice}
        </Text>

        {feedback ? (
          <View style={[styles.errorBox, { borderColor: tc.alert }]}>
            <Text style={[styles.errorText, { color: tc.alert }]}>{feedback}</Text>
            {feedback.includes('Connectez') || feedback.includes('Sign in') ? (
              <Pressable onPress={() => router.push('/(auth)/sign-in')}>
                <Text style={[styles.link, { color: tc.emerald }]}>{isEn ? 'Sign in →' : 'Aller à la connexion →'}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {step === 1 ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? '1. Service type' : '1. Type de service'}
            </Text>
            <View>
              <Pressable
                onPress={() => setServiceDropdownOpen((v) => !v)}
                accessibilityRole="button"
                style={[
                  styles.dropdownTrigger,
                  {
                    backgroundColor: tc.sand,
                    borderColor: serviceDropdownOpen ? colors.emerald : tc.line
                  }
                ]}
              >
                <Text style={[styles.dropdownValue, { color: tc.ink }]}>
                  {isEn ? selectedVertical.en : selectedVertical.fr}
                </Text>
                <Ionicons
                  name={serviceDropdownOpen ? 'chevron-up' : 'chevron-down'}
                  size={17}
                  color={colors.emerald}
                />
              </Pressable>
              {serviceDropdownOpen ? (
                <View style={[styles.dropdownMenu, { backgroundColor: tc.white, borderColor: tc.line }]}>
                  {VERTICAL_ITEMS.map((v, idx) => {
                    const active = requestType === v.key;
                    return (
                      <Pressable
                        key={v.key}
                        onPress={() => {
                          setRequestType(v.key);
                          setServiceDropdownOpen(false);
                        }}
                        style={[
                          styles.dropdownItem,
                          idx < VERTICAL_ITEMS.length - 1 && {
                            borderBottomWidth: StyleSheet.hairlineWidth,
                            borderBottomColor: tc.line
                          },
                          active && { backgroundColor: tc.emeraldSoft }
                        ]}
                      >
                        <Text
                          style={[
                            styles.dropdownItemTxt,
                            { color: active ? colors.emerald : tc.ink, fontWeight: active ? '800' : '600' }
                          ]}
                        >
                          {isEn ? v.en : v.fr}
                        </Text>
                        {active ? <Ionicons name="checkmark" size={16} color={colors.emerald} /> : null}
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>

            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? '2. City (Guangdong)' : '2. Ville (Guangdong)'}
            </Text>
            <View style={styles.wrapRow}>
              {GUANGDONG_CITIES.map((c) => {
                const active = city === c.code;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => setCity(c.code)}
                    style={[
                      styles.pill,
                      { borderColor: active ? colors.emerald : tc.line },
                      active && { backgroundColor: colors.emerald }
                    ]}
                  >
                    <Text style={[styles.pillText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {requestType === 'freight' ? (
              <View style={{ gap: 8 }}>
                <Text style={[styles.label, { color: tc.textSecondary }]}>
                  {isEn ? 'Destination country (Africa / China)' : 'Pays de destination (Afrique / Chine)'}
                </Text>
                <Pressable
                  onPress={() => setCountryModalOpen(true)}
                  style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                >
                  <Text style={{ color: tc.ink, fontWeight: '700', fontSize: 13 }}>
                    {formatCountryName(destinationCountryCode, locale)} ({destinationCountryCode})
                  </Text>
                  <Ionicons name="chevron-down" size={16} color={tc.textMuted} />
                </Pressable>
                <TextInput
                  value={destinationCity}
                  onChangeText={setDestinationCity}
                  placeholder={isEn ? 'Destination city (e.g. Dakar)' : 'Ville de destination (ex. Dakar)'}
                  placeholderTextColor={tc.placeholder}
                  style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                />
                <View style={styles.twoColRow}>
                  <View style={styles.twoColField}>
                    <Text style={[styles.subLabel, { color: tc.textMuted }]}>Volume (CBM)</Text>
                    <TextInput
                      value={volumeCbm}
                      onChangeText={setVolumeCbm}
                      keyboardType="decimal-pad"
                      placeholder="4.5"
                      placeholderTextColor={tc.placeholder}
                      style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />
                  </View>
                  <View style={styles.twoColField}>
                    <Text style={[styles.subLabel, { color: tc.textMuted }]}>{isEn ? 'Weight (kg)' : 'Poids (kg)'}</Text>
                    <TextInput
                      value={weightKg}
                      onChangeText={setWeightKg}
                      keyboardType="numeric"
                      placeholder="450"
                      placeholderTextColor={tc.placeholder}
                      style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />
                  </View>
                </View>
              </View>
            ) : null}

            {requestType === 'sourcing' ? (
              <View style={{ gap: 8 }}>
                <Text style={[styles.label, { color: tc.textSecondary }]}>
                  {isEn ? 'Product sector & budget (USD)' : 'Secteur produit & budget (USD)'}
                </Text>
                <TextInput
                  value={productSector}
                  onChangeText={setProductSector}
                  placeholder={isEn ? 'e.g. Apparel, LED lighting, furniture' : 'ex. Textile, éclairage LED, mobilier'}
                  placeholderTextColor={tc.placeholder}
                  style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                />
                <View style={styles.twoColRow}>
                  <View style={styles.twoColField}>
                    <Text style={[styles.subLabel, { color: tc.textMuted }]}>{isEn ? 'Budget (USD)' : 'Budget (USD)'}</Text>
                    <TextInput
                      value={estimatedPurchaseUsd}
                      onChangeText={setEstimatedPurchaseUsd}
                      keyboardType="numeric"
                      placeholder="10000"
                      placeholderTextColor={tc.placeholder}
                      style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />
                  </View>
                  <Pressable
                    onPress={() => setNeedsFactoryInspection((v) => !v)}
                    style={[
                      styles.twoColField,
                      styles.toggleBox,
                      {
                        borderColor: needsFactoryInspection ? colors.emerald : tc.line,
                        backgroundColor: needsFactoryInspection ? tc.emeraldSoft : tc.sand
                      }
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: needsFactoryInspection ? tc.emerald : tc.textSecondary }}>
                      {isEn ? 'QC / Inspection' : 'Contrôle QC'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {requestType === 'interpretation' ? (
              <View style={{ gap: 8 }}>
                <Text style={[styles.label, { color: tc.textSecondary }]}>
                  {isEn ? 'Mission duration & context' : 'Durée & contexte de mission'}
                </Text>
                <View style={styles.twoColRow}>
                  <View style={styles.twoColField}>
                    <Text style={[styles.subLabel, { color: tc.textMuted }]}>{isEn ? 'Days' : 'Jours'}</Text>
                    <View style={[styles.stepperBox, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                      <Text style={[styles.stepperVal, { color: tc.ink }]}>
                        {Math.max(1, parseInt(durationDays, 10) || 1)}
                      </Text>
                      <View style={styles.stepperBtns}>
                        <Pressable
                          onPress={() => adjustDays(-1)}
                          accessibilityRole="button"
                          accessibilityLabel={isEn ? 'Decrease days' : 'Diminuer'}
                          style={[styles.stepBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
                        >
                          <Ionicons name="remove" size={15} color={tc.ink} />
                        </Pressable>
                        <Pressable
                          onPress={() => adjustDays(1)}
                          accessibilityRole="button"
                          accessibilityLabel={isEn ? 'Increase days' : 'Augmenter'}
                          style={[styles.stepBtn, { backgroundColor: colors.emerald, borderColor: colors.emerald }]}
                        >
                          <Ionicons name="add" size={15} color="#FFFFFF" />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                  <Pressable
                    onPress={() =>
                      setMissionContext((cur) =>
                        cur === 'wholesale_market'
                          ? 'factory_visit'
                          : cur === 'factory_visit'
                            ? 'trade_fair'
                            : 'wholesale_market'
                      )
                    }
                    style={[styles.twoColField, styles.toggleBox, { borderColor: tc.line, backgroundColor: tc.sand }]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '800', color: tc.ink }} numberOfLines={1}>
                      {missionContext === 'wholesale_market'
                        ? isEn
                          ? 'Markets'
                          : 'Marchés'
                        : missionContext === 'factory_visit'
                          ? isEn
                            ? 'Factory visit'
                            : 'Visite usine'
                          : isEn
                            ? 'Trade fair'
                            : 'Salon / Foire'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {requestType === 'office' ? (
              <View style={styles.twoColRow}>
                <View style={styles.twoColField}>
                  <Text style={[styles.subLabel, { color: tc.textMuted }]}>{isEn ? 'Area (m²)' : 'Surface (m²)'}</Text>
                  <TextInput
                    value={surfaceSqmMin}
                    onChangeText={setSurfaceSqmMin}
                    keyboardType="numeric"
                    style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />
                </View>
                <View style={styles.twoColField}>
                  <Text style={[styles.subLabel, { color: tc.textMuted }]}>{isEn ? 'Desks' : 'Postes'}</Text>
                  <TextInput
                    value={workstationsCount}
                    onChangeText={setWorkstationsCount}
                    keyboardType="numeric"
                    style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />
                </View>
                <View style={styles.twoColField}>
                  <Text style={[styles.subLabel, { color: tc.textMuted }]}>{isEn ? 'Months' : 'Mois'}</Text>
                  <TextInput
                    value={durationMonths}
                    onChangeText={setDurationMonths}
                    keyboardType="numeric"
                    style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />
                </View>
              </View>
            ) : null}

            {requestType === 'accommodation' ? (
              <View style={{ gap: 8 }}>
                <View style={styles.twoColRow}>
                  <View style={styles.twoColField}>
                    <Text style={[styles.subLabel, { color: tc.textMuted }]}>{isEn ? 'Guests' : 'Personnes'}</Text>
                    <TextInput
                      value={guestsCount}
                      onChangeText={setGuestsCount}
                      keyboardType="numeric"
                      style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />
                  </View>
                  <View style={styles.twoColField}>
                    <Text style={[styles.subLabel, { color: tc.textMuted }]}>{isEn ? 'Nights' : 'Nuits'}</Text>
                    <TextInput
                      value={nightsCount}
                      onChangeText={setNightsCount}
                      keyboardType="numeric"
                      style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />
                  </View>
                </View>
                <TextInput
                  value={preferredDistrict}
                  onChangeText={setPreferredDistrict}
                  placeholder={isEn ? 'Preferred district (e.g. Yuexiu, Pazhou)' : 'Quartier souhaité (ex. Yuexiu, Pazhou)'}
                  placeholderTextColor={tc.placeholder}
                  style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                />
              </View>
            ) : null}

            {requestType === 'business_support' ? (
              <View style={styles.wrapRow}>
                {(
                  [
                    ['existing_foreign_company', isEn ? 'Existing company' : 'Société existante'],
                    ['new_company_setup', isEn ? 'New China entity' : 'Création d’entité']
                  ] as const
                ).map(([k, lbl]) => {
                  const active = entityStage === k;
                  return (
                    <Pressable
                      key={k}
                      onPress={() => setEntityStage(k)}
                      style={[
                        styles.pill,
                        { borderColor: active ? colors.emerald : tc.line },
                        active && { backgroundColor: colors.emerald }
                      ]}
                    >
                      <Text style={[styles.pillText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>{lbl}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? '3. Preferred contact channel' : '3. Canal préféré'}
            </Text>
            <View style={styles.wrapRow}>
              {CHANNELS.map((ch) => {
                const active = channel === ch;
                return (
                  <Pressable
                    key={ch}
                    onPress={() => {
                      setChannel(ch);
                      if (ch === 'email' && userEmail && !contactValue.includes('@')) {
                        setContactValue(userEmail);
                      } else if ((ch === 'whatsapp' || ch === 'phone') && userPhone && contactValue.includes('@')) {
                        setContactValue(userPhone);
                      }
                    }}
                    style={[
                      styles.pill,
                      { borderColor: active ? colors.emerald : tc.line },
                      active && { backgroundColor: colors.emerald }
                    ]}
                  >
                    <Text style={[styles.pillText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                      {ch.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={{ gap: 4 }}>
              <Text style={[styles.subLabel, { color: tc.emerald }]}>{channelMeta.label}</Text>
              <TextInput
                value={contactValue}
                onChangeText={setContactValue}
                keyboardType={channelMeta.keyboardType}
                autoCapitalize="none"
                placeholder={channelMeta.placeholder}
                placeholderTextColor={tc.placeholder}
                style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
              />
            </View>

            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? '4. Describe your need (min 15 chars)' : '4. Description du besoin (15 car. min)'}
            </Text>
            <TextInput
              multiline
              numberOfLines={4}
              value={summaryNeed}
              onChangeText={setSummaryNeed}
              placeholder={isEn ? 'Describe cargo/product, volume, timeline…' : 'Décrivez votre besoin, volume, délais…'}
              placeholderTextColor={tc.placeholder}
              style={[styles.textarea, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />

            <Pressable
              onPress={() => void submitDraft()}
              disabled={busy}
              style={[styles.primaryBtn, { backgroundColor: colors.emerald, opacity: busy ? 0.6 : 1 }]}
            >
              <Text style={styles.primaryText}>
                {isEn ? 'Continue to OTP & Consent →' : 'Continuer vers OTP & Consentement →'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {step === 2 ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
            <Text style={[styles.ref, { color: tc.emerald }]}>Réf : {referenceCode}</Text>
            <Text style={[styles.label, { color: tc.textSecondary }]}>Contact ({channel})</Text>
            <TextInput
              value={contactValue}
              onChangeText={setContactValue}
              placeholder={isEn ? '+221… / WeChat ID / email' : '+221… / ID WeChat / e-mail'}
              placeholderTextColor={tc.placeholder}
              style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? '6-digit verification code' : 'Code de vérification à 6 chiffres'}
            </Text>
            <TextInput
              value={otpCode}
              onChangeText={(txt) => setOtpCode(txt.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="••••••"
              placeholderTextColor={tc.placeholder}
              style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            <Text style={[styles.label, { color: tc.textSecondary }]}>
              {isEn ? 'Max verified partner recipients' : 'Plafond partenaires vérifiés'}
            </Text>
            <View style={styles.wrapRow}>
              {([1, 2] as const).map((n) => {
                const active = maxRecipients === n;
                return (
                  <Pressable
                    key={n}
                    onPress={() => setMaxRecipients(n)}
                    style={[
                      styles.pill,
                      { borderColor: active ? colors.emerald : tc.line },
                      active && { backgroundColor: colors.emerald }
                    ]}
                  >
                    <Text style={[styles.pillText, { color: active ? '#FFFFFF' : tc.textSecondary }]}>
                      Max {n} {isEn ? (n > 1 ? 'partners' : 'partner') : `partenaire${n > 1 ? 's' : ''}`}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              onPress={() => void verifyAndConsent()}
              disabled={busy}
              style={[styles.primaryBtn, { backgroundColor: colors.emerald, opacity: busy ? 0.6 : 1 }]}
            >
              <Text style={styles.primaryText}>
                {isEn ? 'Confirm OTP & Consent' : 'Confirmer OTP & Consentement'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {step === 3 ? (
          <View style={[styles.card, { backgroundColor: tc.white, borderColor: tc.line, borderTopColor: tc.emerald }]}>
            <Text style={[styles.ref, { color: tc.emerald }]}>{referenceCode}</Text>
            <Text style={[styles.notice, { backgroundColor: tc.emeraldSoft, color: tc.emerald }]}>
              {isEn
                ? `Quote verified & consented (max ${maxRecipients} partners). Your contact remains masked until acceptance.`
                : `Devis vérifié et consenti (max ${maxRecipients} partenaires). Contact masqué jusqu’à acceptation.`}
            </Text>
            {requestId ? (
              <Pressable
                onPress={() => router.replace(`/requests/${requestId}`)}
                style={[styles.primaryBtn, { backgroundColor: colors.emerald }]}
              >
                <Text style={styles.primaryText}>
                  {isEn ? 'Track my quote →' : 'Suivre mon devis →'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {/* Country Picker Modal */}
      <Modal
        visible={countryModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setCountryModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setCountryModalOpen(false)}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[styles.modalSheet, { backgroundColor: tc.white, paddingBottom: insets.bottom + 16 }]}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={[styles.topTitle, { color: tc.ink }]}>
                {isEn ? 'Select country' : 'Choisir un pays'}
              </Text>
              <Pressable onPress={() => setCountryModalOpen(false)} hitSlop={10}>
                <Ionicons name="close" size={22} color={tc.ink} />
              </Pressable>
            </View>
            <TextInput
              value={countrySearch}
              onChangeText={setCountrySearch}
              placeholder={isEn ? 'Search country…' : 'Rechercher un pays…'}
              placeholderTextColor={tc.placeholder}
              style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
            />
            <ScrollView style={{ maxHeight: 340 }}>
              {filteredCountries.map((c) => {
                const active = destinationCountryCode === c.code;
                return (
                  <Pressable
                    key={c.code}
                    onPress={() => {
                      setDestinationCountryCode(c.code);
                      setCountryModalOpen(false);
                    }}
                    style={[
                      styles.countryItem,
                      { borderBottomColor: tc.line },
                      active && { backgroundColor: tc.emeraldSoft }
                    ]}
                  >
                    <Text style={{ color: tc.ink, fontWeight: active ? '800' : '600', fontSize: 13 }}>
                      {isEn ? c.nameEn : c.nameFr}
                    </Text>
                    <Text style={{ color: tc.textMuted, fontSize: 12, fontWeight: '700' }}>
                      {c.code} · {c.dialCode}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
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
  notice: { fontSize: 12, padding: 10, borderRadius: 10, fontWeight: '600' },
  card: { borderRadius: 14, borderWidth: 1, borderTopWidth: 3, padding: 14, gap: 10 },
  label: { fontSize: 12, fontWeight: '700' },
  subLabel: { fontSize: 10, fontWeight: '700', marginBottom: 3 },
  twoColRow: { flexDirection: 'row', gap: 8 },
  twoColField: { flex: 1, minWidth: 0 },
  toggleBox: {
    borderWidth: 1,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    minHeight: 40,
    marginTop: 15
  },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 6 },
  pillText: { fontSize: 11, fontWeight: '700' },
  dropdownTrigger: {
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  dropdownValue: { fontSize: 13.5, fontWeight: '800' },
  dropdownMenu: {
    marginTop: 6,
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden'
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11
  },
  dropdownItemTxt: { fontSize: 13 },
  stepperBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingLeft: 12,
    paddingRight: 6,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  stepperVal: { fontSize: 14, fontWeight: '900' },
  stepperBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 9, fontSize: 13 },
  textarea: { borderWidth: 1, borderRadius: 10, padding: 10, minHeight: 84, fontSize: 13, textAlignVertical: 'top' },
  primaryBtn: { borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  primaryText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  errorBox: { borderWidth: 1, padding: 10, borderRadius: 10, gap: 4 },
  errorText: { fontSize: 12, fontWeight: '700' },
  link: { fontSize: 12, fontWeight: '800', textDecorationLine: 'underline' },
  ref: { fontSize: 17, fontWeight: '900' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(11,31,23,0.6)', justifyContent: 'flex-end', alignItems: 'center' },
  modalSheet: { width: '100%', maxWidth: 420, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 16, gap: 10 },
  countryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth
  }
});
