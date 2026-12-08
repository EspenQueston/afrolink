import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { AccommodationUnit } from '@afrolink/schemas';
import { mobileApiRequest } from '../services/api';
import { openSafeExternalUrl } from '../services/safe-links';
import { colors, useAppTheme } from '../theme';

const CNY_PER_USD = 7.2;
const TIME_SLOTS = ['12:00', '13:00', '14:00', '18:30', '19:30', '20:30', '21:30'] as const;

function buildUpcomingDates(count: number, locale: 'fr' | 'en'): Array<{ iso: string; label: string }> {
  const daysFr = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
  const daysEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const out: Array<{ iso: string; label: string }> = [];
  const now = new Date();
  for (let i = 0; i <= count; i++) {
    const d = new Date(now);
    d.setDate(now.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const wd = (locale === 'en' ? daysEn : daysFr)[d.getDay()] ?? '';
    const dayNum = String(d.getDate()).padStart(2, '0');
    const monthNum = String(d.getMonth() + 1).padStart(2, '0');
    out.push({ iso, label: `${wd} ${dayNum}/${monthNum}` });
  }
  return out;
}

function addDaysIso(iso: string, offset: number): string {
  const base = new Date(iso);
  const safe = Number.isNaN(base.getTime()) ? new Date() : base;
  safe.setDate(safe.getDate() + offset);
  return safe.toISOString().slice(0, 10);
}

export interface MobileBookingContact {
  channel: string;
  displayValue: string;
  isVerified?: boolean;
}

export interface MobileDirectBookingModalProps {
  visible: boolean;
  onClose: () => void;
  locale: 'fr' | 'en';
  mode: 'hotel' | 'restaurant';
  listingSlug: string;
  listingName: string;
  contacts: MobileBookingContact[];
  units?: AccommodationUnit[];
  initialUnitId?: string;
  initialNights?: number;
  checkInFrom?: string;
  checkOutUntil?: string;
}

export function MobileDirectBookingModal({
  visible,
  onClose,
  locale,
  mode,
  listingSlug,
  listingName,
  contacts,
  units = [],
  initialUnitId,
  initialNights = 3,
  checkInFrom = '12:00',
  checkOutUntil = '14:00'
}: MobileDirectBookingModalProps) {
  const { colors: tc, isDark } = useAppTheme();
  const isEn = locale === 'en';
  const upcomingDates = useMemo(() => buildUpcomingDates(30, locale), [locale]);

  const [guestName, setGuestName] = useState('');
  const [phoneOrWhatsapp, setPhoneOrWhatsapp] = useState('');
  const [selectedUnitId, setSelectedUnitId] = useState(initialUnitId ?? units[0]?.id ?? '');
  const [roomCount, setRoomCount] = useState(1);
  const [checkIn, setCheckIn] = useState(upcomingDates[1]?.iso ?? upcomingDates[0]!.iso);
  const [nights, setNights] = useState(Math.max(1, initialNights));
  // Restaurant
  const [reservationDate, setReservationDate] = useState(upcomingDates[1]?.iso ?? upcomingDates[0]!.iso);
  const [reservationTime, setReservationTime] = useState<string>('19:30');
  const [partySize, setPartySize] = useState(2);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    referenceCode: string;
    contacts: MobileBookingContact[];
  } | null>(null);

  useEffect(() => {
    if (visible) {
      setError(null);
      setConfirmed(null);
      if (initialUnitId) setSelectedUnitId(initialUnitId);
      if (initialNights) setNights(Math.max(1, initialNights));
    }
  }, [visible, initialUnitId, initialNights]);

  const selectedUnit = units.find((u) => u.id === selectedUnitId) ?? units[0];
  const checkOut = useMemo(() => addDaysIso(checkIn, nights), [checkIn, nights]);
  const totalCny = selectedUnit ? selectedUnit.pricePerNightCny * nights * roomCount : 0;
  const totalUsd = Math.round(totalCny / CNY_PER_USD);

  const handleSubmit = async () => {
    setError(null);
    if (guestName.trim().length < 2) {
      setError(isEn ? 'Please enter your name.' : 'Veuillez indiquer votre nom.');
      return;
    }
    if (phoneOrWhatsapp.trim().length < 6) {
      setError(isEn ? 'Enter a valid phone or WhatsApp.' : 'Saisissez un numéro téléphone ou WhatsApp valide.');
      return;
    }

    setSubmitting(true);
    try {
      const body =
        mode === 'hotel'
          ? {
              bookingType: 'hotel',
              listingSlug,
              guestName: guestName.trim(),
              phoneOrWhatsapp: phoneOrWhatsapp.trim(),
              unitId: selectedUnit?.id ?? 'standard',
              unitName: selectedUnit ? (isEn ? selectedUnit.nameEn : selectedUnit.nameFr) : 'Standard',
              roomCount,
              checkIn,
              checkOut,
              guests: Math.max(1, roomCount)
            }
          : {
              bookingType: 'restaurant',
              listingSlug,
              guestName: guestName.trim(),
              phoneOrWhatsapp: phoneOrWhatsapp.trim(),
              reservationDate,
              reservationTime,
              partySize
            };

      const res = await mobileApiRequest<{
        ok?: boolean;
        referenceCode?: string;
        contacts?: MobileBookingContact[];
        message?: string;
      }>('/bookings', {
        method: 'POST',
        body
      });

      if (!res.ok || !res.data.referenceCode) {
        setError(res.data.message ?? (isEn ? 'Booking failed.' : 'Erreur lors de la réservation.'));
        return;
      }

      setConfirmed({
        referenceCode: res.data.referenceCode,
        contacts:
          Array.isArray(res.data.contacts) && res.data.contacts.length > 0
            ? res.data.contacts
            : contacts
      });
    } catch {
      setError(isEn ? 'Network unavailable.' : 'Réseau indisponible.');
    } finally {
      setSubmitting(false);
    }
  };

  const openContact = (c: MobileBookingContact) => {
    const clean = c.displayValue.replace(/[^\d+]/g, '');
    if (c.channel === 'whatsapp' && clean) {
      void openSafeExternalUrl(`https://wa.me/${clean.replace(/^\+/, '')}`);
    } else if (c.channel === 'phone' && clean) {
      void openSafeExternalUrl(`tel:${clean}`);
    } else if (c.channel === 'email') {
      void openSafeExternalUrl(`mailto:${c.displayValue}`);
    }
  };

  const channelLabel = (ch: string) => {
    if (ch === 'whatsapp') return 'WhatsApp';
    if (ch === 'wechat') return 'WeChat';
    if (ch === 'phone') return isEn ? 'Phone' : 'Téléphone';
    if (ch === 'email') return 'Email';
    return ch;
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: tc.white, borderColor: tc.line }]}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.kicker, { color: tc.emerald }]}>
                {confirmed
                  ? isEn
                    ? 'BOOKING RECEIVED'
                    : 'RÉSERVATION REÇUE'
                  : mode === 'hotel'
                    ? isEn
                      ? 'QUICK ROOM BOOKING'
                      : 'RÉSERVATION CHAMBRE'
                    : isEn
                      ? 'TABLE RESERVATION'
                      : 'RÉSERVATION TABLE'}
              </Text>
              <Text numberOfLines={1} style={[styles.title, { color: tc.ink }]}>
                {listingName}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: tc.sand }]}
              hitSlop={10}
            >
              <Ionicons name="close" size={18} color={tc.ink} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {confirmed ? (
              /* CONGRATULATIONS POPUP */
              <View style={{ gap: 12 }}>
                <View
                  style={[
                    styles.congratsBox,
                    { backgroundColor: isDark ? '#0B2E22' : '#ECFDF5', borderColor: tc.emerald }
                  ]}
                >
                  <View style={[styles.checkCircle, { backgroundColor: colors.emerald }]}>
                    <Ionicons name="checkmark" size={22} color={colors.gold} />
                  </View>
                  <Text style={[styles.congratsTitle, { color: tc.emerald }]}>
                    {isEn ? 'Congratulations!' : 'Félicitations !'}
                  </Text>
                  <Text style={[styles.congratsText, { color: tc.ink }]}>
                    {isEn
                      ? `Your booking (${confirmed.referenceCode}) has been received. The establishment may contact you to confirm, or you can reach them directly below:`
                      : `Votre réservation (${confirmed.referenceCode}) a bien été reçue. L’établissement pourra vous contacter pour la confirmer, ou vous pouvez le joindre directement ci-dessous :`}
                  </Text>
                </View>

                <Text style={[styles.label, { color: tc.textMuted }]}>
                  {isEn ? 'DIRECT CONTACT DETAILS' : 'COORDONNÉES DE L’ÉTABLISSEMENT'}
                </Text>

                {confirmed.contacts.map((c, idx) => (
                  <View
                    key={`${c.channel}-${idx}`}
                    style={[styles.contactRow, { backgroundColor: tc.sand, borderColor: tc.line }]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.contactChannel, { color: tc.emerald }]}>
                        {channelLabel(c.channel)}
                      </Text>
                      <Text style={[styles.contactVal, { color: tc.ink }]} selectable>
                        {c.displayValue}
                      </Text>
                    </View>
                    {c.channel !== 'wechat' ? (
                      <Pressable
                        onPress={() => openContact(c)}
                        style={[
                          styles.contactBtn,
                          { backgroundColor: isDark ? colors.gold : colors.emerald }
                        ]}
                      >
                        <Text
                          style={[
                            styles.contactBtnText,
                            { color: isDark ? colors.ink : '#FFFFFF' }
                          ]}
                        >
                          {isEn ? 'Contact' : 'Contacter'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                ))}

                <Pressable
                  onPress={onClose}
                  style={[styles.submitBtn, { backgroundColor: colors.emerald }]}
                >
                  <Text style={styles.submitText}>{isEn ? 'Done' : 'Terminer'}</Text>
                </Pressable>
              </View>
            ) : (
              /* MINI BOOKING FORM */
              <View style={{ gap: 12 }}>
                {error ? <Text style={styles.errText}>{error}</Text> : null}

                <View style={{ gap: 6 }}>
                  <Text style={[styles.label, { color: tc.textMuted }]}>
                    {isEn ? 'FULL NAME *' : 'NOM COMPLET *'}
                  </Text>
                  <TextInput
                    value={guestName}
                    onChangeText={setGuestName}
                    placeholder={isEn ? 'e.g. Moussa Diallo' : 'ex. Moussa Diallo'}
                    placeholderTextColor={tc.placeholder}
                    style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />
                </View>

                <View style={{ gap: 6 }}>
                  <Text style={[styles.label, { color: tc.textMuted }]}>
                    {isEn ? 'PHONE / WHATSAPP *' : 'TÉLÉPHONE / WHATSAPP *'}
                  </Text>
                  <TextInput
                    value={phoneOrWhatsapp}
                    onChangeText={setPhoneOrWhatsapp}
                    keyboardType="phone-pad"
                    placeholder="+221 / +86..."
                    placeholderTextColor={tc.placeholder}
                    style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                  />
                </View>

                {mode === 'hotel' ? (
                  <>
                    {/* Room Picker */}
                    <View style={{ gap: 6 }}>
                      <Text style={[styles.label, { color: tc.textMuted }]}>
                        {isEn ? 'ROOM / UNIT' : 'CHAMBRE / APPARTEMENT'}
                      </Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                        {units.map((u) => {
                          const active = (selectedUnit?.id ?? '') === u.id;
                          return (
                            <Pressable
                              key={u.id}
                              onPress={() => setSelectedUnitId(u.id)}
                              style={[
                                styles.chip,
                                {
                                  backgroundColor: active ? colors.emerald : tc.sand,
                                  borderColor: active ? colors.emerald : tc.line
                                }
                              ]}
                            >
                              <Text style={[styles.chipText, { color: active ? '#FFFFFF' : tc.ink }]}>
                                {isEn ? u.nameEn : u.nameFr} · ¥{u.pricePerNightCny}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>

                    {/* Rooms & Nights Steppers */}
                    <View style={[styles.stepperRow, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                      <View style={styles.stepperCell}>
                        <Text style={[styles.stepperLabel, { color: tc.textSecondary }]}>
                          {isEn ? 'Rooms' : 'Chambres'}
                        </Text>
                        <View style={styles.stepperControls}>
                          <Pressable
                            onPress={() => setRoomCount((r) => Math.max(1, r - 1))}
                            style={[styles.stepBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
                          >
                            <Text style={[styles.stepBtnText, { color: tc.ink }]}>−</Text>
                          </Pressable>
                          <Text style={[styles.stepVal, { color: tc.emerald }]}>{roomCount}</Text>
                          <Pressable
                            onPress={() => setRoomCount((r) => Math.min(10, r + 1))}
                            style={[styles.stepBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
                          >
                            <Text style={[styles.stepBtnText, { color: tc.ink }]}>+</Text>
                          </Pressable>
                        </View>
                      </View>
                      <View style={[styles.divider, { backgroundColor: tc.line }]} />
                      <View style={styles.stepperCell}>
                        <Text style={[styles.stepperLabel, { color: tc.textSecondary }]}>
                          {isEn ? 'Nights' : 'Nuits'}
                        </Text>
                        <View style={styles.stepperControls}>
                          <Pressable
                            onPress={() => setNights((n) => Math.max(1, n - 1))}
                            style={[styles.stepBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
                          >
                            <Text style={[styles.stepBtnText, { color: tc.ink }]}>−</Text>
                          </Pressable>
                          <Text style={[styles.stepVal, { color: tc.emerald }]}>{nights}</Text>
                          <Pressable
                            onPress={() => setNights((n) => Math.min(30, n + 1))}
                            style={[styles.stepBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
                          >
                            <Text style={[styles.stepBtnText, { color: tc.ink }]}>+</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>

                    {/* Calendar Check-in Strip */}
                    <View style={{ gap: 6 }}>
                      <Text style={[styles.label, { color: tc.textMuted }]}>
                        {isEn
                          ? `CHECK-IN (≥ ${checkInFrom}) · CHECK-OUT ${checkOut} (≤ ${checkOutUntil})`
                          : `ENTRÉE (≥ ${checkInFrom}) · SORTIE ${checkOut} (≤ ${checkOutUntil})`}
                      </Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                        {upcomingDates.map((d) => {
                          const active = checkIn === d.iso;
                          return (
                            <Pressable
                              key={d.iso}
                              onPress={() => setCheckIn(d.iso)}
                              style={[
                                styles.chip,
                                {
                                  backgroundColor: active ? colors.emerald : tc.sand,
                                  borderColor: active ? colors.emerald : tc.line
                                }
                              ]}
                            >
                              <Text style={[styles.chipText, { color: active ? '#FFFFFF' : tc.ink }]}>
                                {d.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>

                    {/* Price Summary */}
                    <View
                      style={[
                        styles.summaryPill,
                        { backgroundColor: isDark ? '#0B2E22' : '#ECFDF5', borderColor: tc.emerald }
                      ]}
                    >
                      <Text style={[styles.summaryLeft, { color: tc.emerald }]}>
                        {roomCount} {isEn ? 'rm' : 'ch.'} · {nights} {isEn ? 'n' : 'n'}
                      </Text>
                      <Text style={[styles.summaryPrice, { color: tc.emerald }]}>
                        ¥{totalCny} (~${totalUsd})
                      </Text>
                    </View>
                  </>
                ) : (
                  /* RESTAURANT: DATE <= 1 MONTH + TIME + GUESTS */
                  <>
                    <View style={{ gap: 6 }}>
                      <Text style={[styles.label, { color: tc.textMuted }]}>
                        {isEn ? 'DATE (MAX 1 MONTH)' : 'DATE (MAX 1 MOIS)'}
                      </Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                        {upcomingDates.map((d) => {
                          const active = reservationDate === d.iso;
                          return (
                            <Pressable
                              key={d.iso}
                              onPress={() => setReservationDate(d.iso)}
                              style={[
                                styles.chip,
                                {
                                  backgroundColor: active ? colors.emerald : tc.sand,
                                  borderColor: active ? colors.emerald : tc.line
                                }
                              ]}
                            >
                              <Text style={[styles.chipText, { color: active ? '#FFFFFF' : tc.ink }]}>
                                {d.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>

                    <View style={{ gap: 6 }}>
                      <Text style={[styles.label, { color: tc.textMuted }]}>
                        {isEn ? 'TIME' : 'HEURE'}
                      </Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                        {TIME_SLOTS.map((t) => {
                          const active = reservationTime === t;
                          return (
                            <Pressable
                              key={t}
                              onPress={() => setReservationTime(t)}
                              style={[
                                styles.chip,
                                {
                                  backgroundColor: active ? colors.emerald : tc.sand,
                                  borderColor: active ? colors.emerald : tc.line
                                }
                              ]}
                            >
                              <Text style={[styles.chipText, { color: active ? '#FFFFFF' : tc.ink }]}>
                                {t}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>

                    <View style={[styles.stepperRow, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                      <Text style={[styles.stepperLabel, { color: tc.textSecondary }]}>
                        {isEn ? 'Guests' : 'Personnes'}
                      </Text>
                      <View style={styles.stepperControls}>
                        <Pressable
                          onPress={() => setPartySize((p) => Math.max(1, p - 1))}
                          style={[styles.stepBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
                        >
                          <Text style={[styles.stepBtnText, { color: tc.ink }]}>−</Text>
                        </Pressable>
                        <Text style={[styles.stepVal, { color: tc.emerald }]}>{partySize}</Text>
                        <Pressable
                          onPress={() => setPartySize((p) => Math.min(30, p + 1))}
                          style={[styles.stepBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
                        >
                          <Text style={[styles.stepBtnText, { color: tc.ink }]}>+</Text>
                        </Pressable>
                      </View>
                    </View>
                  </>
                )}

                <Pressable
                  disabled={submitting}
                  onPress={() => void handleSubmit()}
                  style={[
                    styles.submitBtn,
                    { backgroundColor: isDark ? colors.gold : colors.emerald, opacity: submitting ? 0.6 : 1 }
                  ]}
                >
                  <Text style={[styles.submitText, { color: isDark ? colors.ink : '#FFFFFF' }]}>
                    {submitting
                      ? isEn
                        ? 'Sending…'
                        : 'Envoi…'
                      : isEn
                        ? 'Confirm Reservation'
                        : 'Confirmer la réservation'}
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
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(11, 31, 23, 0.72)',
    justifyContent: 'flex-end'
  },
  sheet: {
    maxHeight: '90%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 16
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12
  },
  kicker: { fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  title: { fontSize: 16, fontWeight: '900', marginTop: 2 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center'
  },
  body: { paddingBottom: 24 },
  label: { fontSize: 10, fontWeight: '900', letterSpacing: 0.7 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontWeight: '700'
  },
  chipRow: { gap: 6 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 7
  },
  chipText: { fontSize: 11, fontWeight: '800' },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9
  },
  stepperCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  divider: { width: 1, height: 22, marginHorizontal: 10 },
  stepperLabel: { fontSize: 12, fontWeight: '700' },
  stepperControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepBtnText: { fontSize: 14, fontWeight: '900' },
  stepVal: { fontSize: 14, fontWeight: '900', minWidth: 18, textAlign: 'center' },
  summaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  summaryLeft: { fontSize: 12, fontWeight: '800' },
  summaryPrice: { fontSize: 15, fontWeight: '900' },
  submitBtn: {
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 4
  },
  submitText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  errText: {
    backgroundColor: '#FEF2F2',
    color: '#B91C1C',
    padding: 10,
    borderRadius: 10,
    fontSize: 12,
    fontWeight: '700'
  },
  congratsBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    alignItems: 'center',
    gap: 8
  },
  checkCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center'
  },
  congratsTitle: { fontSize: 17, fontWeight: '900' },
  congratsText: { fontSize: 12, lineHeight: 18, textAlign: 'center' },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  contactChannel: { fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  contactVal: { fontSize: 13, fontWeight: '800', marginTop: 1 },
  contactBtn: { borderRadius: 9, paddingHorizontal: 12, paddingVertical: 7 },
  contactBtnText: { fontSize: 11, fontWeight: '900' }
});
