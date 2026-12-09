import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import type { FreightMode, InterpreterMissionKey, SourcingServiceKey } from '@afrolink/schemas';
import { mobileApiRequest } from '../services/api';
import { useAppTheme } from '../theme';

export interface MobileB2BContact {
  channel: string;
  displayValue: string;
  isVerified?: boolean;
}

export interface MobileB2BInquiryModalProps {
  visible: boolean;
  onClose: () => void;
  locale: 'fr' | 'en' | 'zh-CN';
  mode: 'freight' | 'sourcing' | 'interpreter';
  listingSlug: string;
  listingName: string;
  contacts: MobileB2BContact[];
  initialDestination?: string;
  initialFreightMode?: FreightMode;
  initialVolumeOrWeight?: string;
  initialEstimatedUsd?: number;
  initialSector?: string;
  initialSourcingService?: SourcingServiceKey;
  initialBudgetUsd?: number;
  initialMissionType?: InterpreterMissionKey;
  initialCity?: string;
  initialDays?: number;
  initialLanguagePair?: string;
  initialEstimatedCny?: number;
  availableCities?: string[];
  availableLanguagePairs?: string[];
  availableSectors?: string[];
}

function nextDayIso(offset = 1): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

export function MobileB2BInquiryModal({
  visible,
  onClose,
  locale,
  mode,
  listingSlug,
  listingName,
  contacts,
  initialDestination = 'Sénégal (Dakar)',
  initialFreightMode = 'sea_lcl',
  initialVolumeOrWeight = '1.5 CBM',
  initialEstimatedUsd,
  initialSector = 'Mobilier & BTP',
  initialSourcingService = 'factory_search',
  initialBudgetUsd = 5000,
  initialMissionType = 'market_tour',
  initialCity = 'Guangzhou',
  initialDays = 2,
  initialLanguagePair = 'FR ↔ 中文',
  initialEstimatedCny,
  availableCities = ['Guangzhou', 'Foshan', 'Shenzhen'],
  availableLanguagePairs = ['FR ↔ 中文', 'EN ↔ 中文'],
  availableSectors = ['Mobilier & BTP', 'Textile & Mode', 'Électronique']
}: MobileB2BInquiryModalProps) {
  const { isDark } = useAppTheme();
  const isEn = locale === 'en';

  const [guestName, setGuestName] = useState('');
  const [phoneOrWhatsapp, setPhoneOrWhatsapp] = useState('');
  const [destinationCountry, setDestinationCountry] = useState(initialDestination);
  const [volumeOrWeight, setVolumeOrWeight] = useState(initialVolumeOrWeight);
  const [goodsType, setGoodsType] = useState('');
  const [productCategory, setProductCategory] = useState(initialSector);
  const [budgetUsd, setBudgetUsd] = useState(String(initialBudgetUsd));
  const [notes, setNotes] = useState('');
  const [targetCity, setTargetCity] = useState(initialCity);
  const [days, setDays] = useState(initialDays);
  const [languagePair, setLanguagePair] = useState(initialLanguagePair);
  const [startDate, setStartDate] = useState(nextDayIso(2));

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedVal, setCopiedVal] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    referenceCode: string;
    contacts: MobileB2BContact[];
  } | null>(null);

  useEffect(() => {
    if (visible) {
      setError(null);
      setConfirmed(null);
      setDestinationCountry(initialDestination);
      setVolumeOrWeight(initialVolumeOrWeight);
      setProductCategory(initialSector);
      setBudgetUsd(String(initialBudgetUsd));
      setTargetCity(initialCity);
      setDays(initialDays);
      setLanguagePair(initialLanguagePair);
    }
  }, [
    visible,
    initialDestination,
    initialVolumeOrWeight,
    initialSector,
    initialBudgetUsd,
    initialCity,
    initialDays,
    initialLanguagePair
  ]);

  const cardBg = isDark ? '#0D1E17' : '#FFFFFF';
  const subtleBg = isDark ? '#132A20' : '#F3F5EE';
  const borderCol = isDark ? '#1E3B2E' : '#DCE5DD';
  const textCol = isDark ? '#F3F6F1' : '#0B1F17';
  const mutedCol = isDark ? '#8FA49A' : '#5F6E66';

  const modalTitle =
    mode === 'freight'
      ? isEn
        ? 'Request exact cargo quote'
        : 'Demander un devis fret exact'
      : mode === 'sourcing'
        ? isEn
          ? 'Start a sourcing inquiry'
          : 'Lancer une demande sourcing'
        : isEn
          ? 'Book this interpreter'
          : 'Réserver cet interprète';

  const handleSubmit = async () => {
    setError(null);
    if (guestName.trim().length < 2) {
      setError(isEn ? 'Please enter your name.' : 'Veuillez indiquer votre nom.');
      return;
    }
    if (phoneOrWhatsapp.trim().length < 6) {
      setError(isEn ? 'Please enter a valid WhatsApp/phone.' : 'Numéro WhatsApp ou téléphone invalide.');
      return;
    }

    const body =
      mode === 'freight'
        ? {
            bookingType: 'freight' as const,
            listingSlug,
            guestName: guestName.trim(),
            phoneOrWhatsapp: phoneOrWhatsapp.trim(),
            destinationCountry: destinationCountry.trim(),
            shippingMode: initialFreightMode,
            volumeOrWeight: volumeOrWeight.trim() || '1 CBM',
            goodsType: goodsType.trim() || (isEn ? 'Commercial goods' : 'Marchandises commerciales'),
            estimatedCostUsd: initialEstimatedUsd
          }
        : mode === 'sourcing'
          ? {
              bookingType: 'sourcing' as const,
              listingSlug,
              guestName: guestName.trim(),
              phoneOrWhatsapp: phoneOrWhatsapp.trim(),
              productCategory: productCategory.trim(),
              serviceType: initialSourcingService,
              estimatedBudgetUsd: Number(budgetUsd) > 0 ? Number(budgetUsd) : undefined,
              notes: notes.trim() || undefined
            }
          : {
              bookingType: 'interpreter' as const,
              listingSlug,
              guestName: guestName.trim(),
              phoneOrWhatsapp: phoneOrWhatsapp.trim(),
              missionType: initialMissionType,
              targetCity,
              startDate,
              days,
              languagePair,
              estimatedCostCny: initialEstimatedCny
            };

    setSubmitting(true);
    try {
      const res = await mobileApiRequest<{
        referenceCode?: string;
        contacts?: MobileB2BContact[];
        error?: { message?: string };
      }>('/bookings', { method: 'POST', body });
      if (!res.ok) {
        setError(res.data?.error?.message ?? (isEn ? 'Submission failed.' : 'Échec de l’envoi.'));
        return;
      }
      setConfirmed({
        referenceCode: res.data?.referenceCode ?? 'AFL-B2B',
        contacts:
          Array.isArray(res.data?.contacts) && res.data.contacts.length > 0
            ? res.data.contacts
            : contacts
      });
    } catch {
      setError(isEn ? 'Network error. Please retry.' : 'Erreur réseau. Veuillez réessayer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (val: string) => {
    try {
      const nav = (
        globalThis as {
          navigator?: { clipboard?: { writeText?: (text: string) => Promise<void> } };
        }
      ).navigator;
      if (nav?.clipboard?.writeText) {
        await nav.clipboard.writeText(val);
      } else {
        await Share.share({ message: val });
      }
    } catch {
      // Ignore share cancel
    }
    setCopiedVal(val);
    setTimeout(() => setCopiedVal(null), 1600);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.dialog, { backgroundColor: cardBg, borderColor: borderCol }]}>
          <Pressable onPress={onClose} style={[styles.closeBtn, { backgroundColor: subtleBg }]}>
            <Text style={[styles.closeTxt, { color: textCol }]}>✕</Text>
          </Pressable>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            {confirmed ? (
              <View style={styles.confirmedWrap}>
                <View style={styles.checkCircle}>
                  <Text style={styles.checkMark}>✓</Text>
                </View>
                <Text style={styles.refCode}>{confirmed.referenceCode}</Text>
                <Text style={[styles.title, { color: textCol, textAlign: 'center' }]}>
                  {isEn ? 'Request received!' : 'Demande bien reçue !'}
                </Text>
                <Text style={[styles.subText, { color: mutedCol, textAlign: 'center' }]}>
                  {isEn
                    ? `${listingName} may contact you to confirm. You can also reach them directly:`
                    : `${listingName} pourra vous contacter pour confirmer. Coordonnées directes :`}
                </Text>

                <View style={[styles.contactBox, { backgroundColor: subtleBg, borderColor: borderCol }]}>
                  {confirmed.contacts.map((c, idx) => (
                    <View
                      key={`${c.channel}-${idx}`}
                      style={[styles.contactRow, { backgroundColor: cardBg }]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.channelTag}>{c.channel.toUpperCase()}</Text>
                        <Text style={[styles.contactVal, { color: textCol }]} numberOfLines={1}>
                          {c.displayValue}
                        </Text>
                      </View>
                      <Pressable onPress={() => void handleCopy(c.displayValue)} style={styles.copyBtn}>
                        <Text style={styles.copyBtnTxt}>
                          {copiedVal === c.displayValue ? '✓' : isEn ? 'Copy' : 'Copier'}
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                </View>

                <Pressable onPress={onClose} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnTxt}>{isEn ? 'Done' : 'Fermer'}</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.formWrap}>
                <Text style={styles.eyebrow} numberOfLines={1}>
                  {listingName}
                </Text>
                <Text style={[styles.title, { color: textCol }]}>{modalTitle}</Text>

                <View style={styles.row2}>
                  <View style={styles.col}>
                    <Text style={[styles.label, { color: mutedCol }]}>
                      {isEn ? 'Full name *' : 'Nom complet *'}
                    </Text>
                    <TextInput
                      value={guestName}
                      onChangeText={setGuestName}
                      placeholder="Moussa Diallo"
                      placeholderTextColor={mutedCol}
                      style={[styles.input, { backgroundColor: subtleBg, borderColor: borderCol, color: textCol }]}
                    />
                  </View>
                  <View style={styles.col}>
                    <Text style={[styles.label, { color: mutedCol }]}>WhatsApp / Tél *</Text>
                    <TextInput
                      value={phoneOrWhatsapp}
                      onChangeText={setPhoneOrWhatsapp}
                      keyboardType="phone-pad"
                      placeholder="+221 77 000 00"
                      placeholderTextColor={mutedCol}
                      style={[styles.input, { backgroundColor: subtleBg, borderColor: borderCol, color: textCol }]}
                    />
                  </View>
                </View>

                {mode === 'freight' && (
                  <>
                    <View style={styles.row2}>
                      <View style={styles.col}>
                        <Text style={[styles.label, { color: mutedCol }]}>Destination</Text>
                        <TextInput
                          value={destinationCountry}
                          onChangeText={setDestinationCountry}
                          style={[styles.input, { backgroundColor: subtleBg, borderColor: borderCol, color: textCol }]}
                        />
                      </View>
                      <View style={styles.col}>
                        <Text style={[styles.label, { color: mutedCol }]}>
                          {isEn ? 'Volume / Weight' : 'Volume / Poids'}
                        </Text>
                        <TextInput
                          value={volumeOrWeight}
                          onChangeText={setVolumeOrWeight}
                          style={[styles.input, { backgroundColor: subtleBg, borderColor: borderCol, color: textCol }]}
                        />
                      </View>
                    </View>
                    <View>
                      <Text style={[styles.label, { color: mutedCol }]}>
                        {isEn ? 'Goods type' : 'Type de marchandise'}
                      </Text>
                      <TextInput
                        value={goodsType}
                        onChangeText={setGoodsType}
                        placeholder={isEn ? 'Apparel, furniture, solar…' : 'Textile, mobilier, solaire…'}
                        placeholderTextColor={mutedCol}
                        style={[styles.input, { backgroundColor: subtleBg, borderColor: borderCol, color: textCol }]}
                      />
                    </View>
                  </>
                )}

                {mode === 'sourcing' && (
                  <>
                    <View>
                      <Text style={[styles.label, { color: mutedCol }]}>
                        {isEn ? 'Sector' : 'Secteur'}
                      </Text>
                      <View style={styles.chipWrap}>
                        {availableSectors.slice(0, 5).map((s) => (
                          <Pressable
                            key={s}
                            onPress={() => setProductCategory(s)}
                            style={[
                              styles.chip,
                              { backgroundColor: productCategory === s ? '#064E3B' : subtleBg }
                            ]}
                          >
                            <Text
                              style={[
                                styles.chipTxt,
                                { color: productCategory === s ? '#FFFFFF' : textCol }
                              ]}
                            >
                              {s}
                            </Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                    <View style={styles.row2}>
                      <View style={styles.col}>
                        <Text style={[styles.label, { color: mutedCol }]}>Budget (USD)</Text>
                        <TextInput
                          value={budgetUsd}
                          onChangeText={setBudgetUsd}
                          keyboardType="numeric"
                          style={[styles.input, { backgroundColor: subtleBg, borderColor: borderCol, color: textCol }]}
                        />
                      </View>
                      <View style={styles.col}>
                        <Text style={[styles.label, { color: mutedCol }]}>Note</Text>
                        <TextInput
                          value={notes}
                          onChangeText={setNotes}
                          placeholder="MOQ, specs…"
                          placeholderTextColor={mutedCol}
                          style={[styles.input, { backgroundColor: subtleBg, borderColor: borderCol, color: textCol }]}
                        />
                      </View>
                    </View>
                  </>
                )}

                {mode === 'interpreter' && (
                  <>
                    <View style={styles.row2}>
                      <View style={styles.col}>
                        <Text style={[styles.label, { color: mutedCol }]}>
                          {isEn ? 'Start date' : 'Date début'}
                        </Text>
                        <TextInput
                          value={startDate}
                          onChangeText={setStartDate}
                          placeholder="YYYY-MM-DD"
                          style={[styles.input, { backgroundColor: subtleBg, borderColor: borderCol, color: textCol }]}
                        />
                      </View>
                      <View style={styles.col}>
                        <Text style={[styles.label, { color: mutedCol }]}>
                          {isEn ? 'Days' : 'Jours'}
                        </Text>
                        <View style={styles.stepperRow}>
                          <Pressable
                            onPress={() => setDays((d) => Math.max(1, d - 1))}
                            style={[styles.stepBtn, { backgroundColor: subtleBg }]}
                          >
                            <Text style={[styles.stepTxt, { color: textCol }]}>−</Text>
                          </Pressable>
                          <Text style={[styles.stepVal, { color: textCol }]}>{days}j</Text>
                          <Pressable
                            onPress={() => setDays((d) => Math.min(14, d + 1))}
                            style={[styles.stepBtn, { backgroundColor: '#064E3B' }]}
                          >
                            <Text style={[styles.stepTxt, { color: '#FFFFFF' }]}>+</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>
                    <View style={styles.chipWrap}>
                      {availableCities.map((c) => (
                        <Pressable
                          key={c}
                          onPress={() => setTargetCity(c)}
                          style={[
                            styles.chip,
                            { backgroundColor: targetCity === c ? '#064E3B' : subtleBg }
                          ]}
                        >
                          <Text style={[styles.chipTxt, { color: targetCity === c ? '#FFFFFF' : textCol }]}>
                            {c}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <View style={styles.chipWrap}>
                      {availableLanguagePairs.map((lp) => (
                        <Pressable
                          key={lp}
                          onPress={() => setLanguagePair(lp)}
                          style={[
                            styles.chip,
                            { backgroundColor: languagePair === lp ? '#F59E0B' : subtleBg }
                          ]}
                        >
                          <Text style={[styles.chipTxt, { color: languagePair === lp ? '#0B1F17' : textCol }]}>
                            {lp}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </>
                )}

                {error ? <Text style={styles.errorTxt}>{error}</Text> : null}

                <Pressable
                  onPress={() => void handleSubmit()}
                  disabled={submitting}
                  style={[styles.primaryBtn, submitting && { opacity: 0.6 }]}
                >
                  <Text style={styles.primaryBtnTxt}>
                    {submitting
                      ? isEn
                        ? 'Sending…'
                        : 'Envoi…'
                      : isEn
                        ? 'Confirm & view contacts'
                        : 'Valider et voir les contacts'}
                  </Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16
  },
  dialog: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 18
  },
  closeBtn: {
    position: 'absolute',
    right: 14,
    top: 14,
    zIndex: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center'
  },
  closeTxt: { fontSize: 13, fontWeight: '800' },
  scrollContent: { paddingBottom: 8 },
  formWrap: { gap: 12 },
  confirmedWrap: { gap: 12, alignItems: 'center', paddingTop: 8 },
  checkCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#064E3B',
    alignItems: 'center',
    justifyContent: 'center'
  },
  checkMark: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  refCode: { color: '#064E3B', fontSize: 12, fontWeight: '900', letterSpacing: 1 },
  eyebrow: { fontSize: 11, fontWeight: '800', color: '#064E3B', paddingRight: 32 },
  title: { fontSize: 18, fontWeight: '900' },
  subText: { fontSize: 12, lineHeight: 17 },
  row2: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },
  label: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase', marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 13,
    fontWeight: '600'
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  chipTxt: { fontSize: 11, fontWeight: '800' },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { fontSize: 16, fontWeight: '900' },
  stepVal: { fontSize: 14, fontWeight: '900', minWidth: 28, textAlign: 'center' },
  contactBox: { width: '100%', borderRadius: 16, borderWidth: 1, padding: 10, gap: 8 },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10
  },
  channelTag: { fontSize: 10, fontWeight: '900', color: '#064E3B' },
  contactVal: { fontSize: 13, fontWeight: '700' },
  copyBtn: { backgroundColor: '#064E3B', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  copyBtnTxt: { color: '#FFFFFF', fontSize: 11, fontWeight: '800' },
  errorTxt: { color: '#DC2626', fontSize: 12, fontWeight: '700' },
  primaryBtn: {
    width: '100%',
    backgroundColor: '#064E3B',
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4
  },
  primaryBtnTxt: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' }
});
