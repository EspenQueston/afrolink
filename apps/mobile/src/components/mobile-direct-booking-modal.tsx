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
const WEEKDAYS_FR = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const WEEKDAYS_EN = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'
];
const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function addDaysIso(baseIso: string, offsetDays: number): string {
  const parts = baseIso.split('-').map(Number);
  const d =
    parts.length === 3
      ? new Date(parts[0]!, parts[1]! - 1, parts[2]!)
      : new Date();
  d.setDate(d.getDate() + offsetDays);
  return toIsoDate(d);
}

function diffNights(checkIn: string, checkOut: string): number {
  const s = Date.parse(checkIn);
  const e = Date.parse(checkOut);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return 1;
  return Math.min(60, Math.max(1, Math.round((e - s) / 86_400_000)));
}

function formatDisplayDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function buildMonthGrid(year: number, monthIdx: number): Array<string | null> {
  const first = new Date(year, monthIdx, 1);
  const startOffset = (first.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const cells: Array<string | null> = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(toIsoDate(new Date(year, monthIdx, day)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export interface MobileBookingContact {
  channel: string;
  displayValue: string;
  isVerified?: boolean;
}

export interface MobileDirectBookingModalProps {
  visible: boolean;
  onClose: () => void;
  locale: 'fr' | 'en' | 'zh-CN';
  mode: 'hotel' | 'restaurant';
  listingSlug: string;
  listingName: string;
  contacts: MobileBookingContact[];
  units?: AccommodationUnit[];
  initialUnitId?: string;
  initialNights?: number;
  checkInFrom?: string;
  checkOutUntil?: string;
  timeSlots?: string[];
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
  checkOutUntil = '14:00',
  timeSlots
}: MobileDirectBookingModalProps) {
  const { colors: tc, isDark } = useAppTheme();
  const isEn = locale === 'en';
  const availableSlots = timeSlots && timeSlots.length > 0 ? timeSlots : [...TIME_SLOTS];
  const todayIso = useMemo(() => toIsoDate(new Date()), []);
  const maxRestaurantDateIso = useMemo(() => addDaysIso(todayIso, 30), [todayIso]);

  const [guestName, setGuestName] = useState('');
  const [phoneOrWhatsapp, setPhoneOrWhatsapp] = useState('');

  // Hotel state
  const [selectedUnitId, setSelectedUnitId] = useState(initialUnitId ?? units[0]?.id ?? '');
  const [unitPickerOpen, setUnitPickerOpen] = useState(false);
  const [roomCount, setRoomCount] = useState(1);
  const [checkIn, setCheckIn] = useState(() => addDaysIso(todayIso, 1));
  const [checkOut, setCheckOut] = useState(() => addDaysIso(todayIso, 1 + Math.max(1, initialNights)));

  // Restaurant state
  const [reservationDate, setReservationDate] = useState(() => addDaysIso(todayIso, 1));
  const [reservationTime, setReservationTime] = useState<string>(availableSlots[0] ?? '19:30');
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const [partySize, setPartySize] = useState(2);

  // Inline PWA-style Month Calendar state
  const [calendarTarget, setCalendarTarget] = useState<'checkIn' | 'checkOut' | 'restaurant' | null>(null);
  const [calYear, setCalYear] = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedVal, setCopiedVal] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    referenceCode: string;
    contacts: MobileBookingContact[];
  } | null>(null);

  useEffect(() => {
    if (visible) {
      setError(null);
      setConfirmed(null);
      setCalendarTarget(null);
      setUnitPickerOpen(false);
      setTimePickerOpen(false);
      if (initialUnitId) setSelectedUnitId(initialUnitId);
      if (initialNights) {
        const start = addDaysIso(todayIso, 1);
        setCheckIn(start);
        setCheckOut(addDaysIso(start, Math.max(1, initialNights)));
      }
    }
  }, [visible, initialUnitId, initialNights, todayIso]);

  const selectedUnit = units.find((u) => u.id === selectedUnitId) ?? units[0];
  const nights = diffNights(checkIn, checkOut);
  const totalCny = selectedUnit ? selectedUnit.pricePerNightCny * nights * roomCount : 0;
  const totalUsd = Math.round(totalCny / CNY_PER_USD);
  const monthCells = useMemo(() => buildMonthGrid(calYear, calMonth), [calYear, calMonth]);

  const openCalendar = (target: 'checkIn' | 'checkOut' | 'restaurant') => {
    setUnitPickerOpen(false);
    setTimePickerOpen(false);
    const refIso =
      target === 'checkIn' ? checkIn : target === 'checkOut' ? checkOut : reservationDate;
    const parts = refIso.split('-').map(Number);
    if (parts.length === 3) {
      setCalYear(parts[0]!);
      setCalMonth(parts[1]! - 1);
    }
    setCalendarTarget((cur) => (cur === target ? null : target));
  };

  const shiftMonth = (delta: -1 | 1) => {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  };

  const handleSelectDate = (iso: string) => {
    if (calendarTarget === 'checkIn') {
      setCheckIn(iso);
      if (iso >= checkOut) setCheckOut(addDaysIso(iso, 1));
      setCalendarTarget('checkOut');
    } else if (calendarTarget === 'checkOut') {
      if (iso <= checkIn) {
        setCheckIn(iso);
        setCheckOut(addDaysIso(iso, 1));
      } else {
        setCheckOut(iso);
      }
      setCalendarTarget(null);
    } else if (calendarTarget === 'restaurant') {
      setReservationDate(iso);
      setCalendarTarget(null);
    }
  };

  const handleSubmit = async () => {
    setError(null);
    if (guestName.trim().length < 2) {
      setError(isEn ? 'Please enter your name.' : 'Veuillez indiquer votre nom.');
      return;
    }
    if (phoneOrWhatsapp.trim().length < 6) {
      setError(
        isEn
          ? 'Please enter a valid phone or WhatsApp number.'
          : 'Veuillez saisir un numéro de téléphone ou WhatsApp valide.'
      );
      return;
    }
    if (mode === 'restaurant' && (reservationDate < todayIso || reservationDate > maxRestaurantDateIso)) {
      setError(
        isEn
          ? 'Reservation date must be within the next 30 days.'
          : 'La date de réservation ne doit pas dépasser 1 mois.'
      );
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

  const copyContactValue = (val: string) => {
    try {
      const nav = globalThis.navigator as { clipboard?: { writeText?: (t: string) => Promise<void> } } | undefined;
      if (nav?.clipboard?.writeText) void nav.clipboard.writeText(val);
    } catch {
      // ignore on native without clipboard
    }
    setCopiedVal(val);
    setTimeout(() => setCopiedVal((cur) => (cur === val ? null : cur)), 2000);
  };

  const channelLabel = (ch: string) => {
    if (ch === 'whatsapp') return 'WhatsApp';
    if (ch === 'wechat') return 'WeChat';
    if (ch === 'phone') return isEn ? 'Phone' : 'Téléphone';
    if (ch === 'email') return 'Email';
    return ch;
  };

  const minSelectableDate =
    calendarTarget === 'checkOut' ? addDaysIso(checkIn, 1) : todayIso;
  const maxSelectableDate =
    calendarTarget === 'restaurant' ? maxRestaurantDateIso : addDaysIso(todayIso, 180);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={[styles.dialog, { backgroundColor: tc.white, borderColor: tc.line }]}>
          {/* PWA-Matching Top Header */}
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.kicker, { color: tc.emerald }]}>
                {confirmed
                  ? isEn
                    ? 'BOOKING RECEIVED'
                    : 'RÉSERVATION CONFIRMÉE'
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
              <Ionicons name="close" size={16} color={tc.ink} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {confirmed ? (
              /* CONGRATULATIONS POPUP (Exact PWA Design) */
              <View style={{ gap: 14 }}>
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

                <View style={{ gap: 8 }}>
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
                      <View style={styles.contactActions}>
                        <Pressable
                          onPress={() => copyContactValue(c.displayValue)}
                          style={[styles.copyBtn, { backgroundColor: tc.white, borderColor: tc.line }]}
                        >
                          <Text style={[styles.copyBtnText, { color: tc.ink }]}>
                            {copiedVal === c.displayValue
                              ? isEn
                                ? 'Copied'
                                : 'Copié'
                              : isEn
                                ? 'Copy'
                                : 'Copier'}
                          </Text>
                        </Pressable>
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
                              {isEn ? 'Open' : 'Contacter'}
                            </Text>
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  ))}
                </View>

                <Pressable
                  onPress={onClose}
                  style={[styles.submitBtn, { backgroundColor: colors.emerald }]}
                >
                  <Text style={styles.submitText}>{isEn ? 'Done' : 'Terminer'}</Text>
                </Pressable>
              </View>
            ) : (
              /* PWA-MATCHING MINI FORM */
              <View style={{ gap: 12 }}>
                {error ? <Text style={styles.errText}>{error}</Text> : null}

                {/* Row 1: 2-Column Name + Phone/WhatsApp (Exact PWA layout) */}
                <View style={styles.twoCol}>
                  <View style={styles.col}>
                    <Text style={[styles.label, { color: tc.textMuted }]}>
                      {isEn ? 'FULL NAME *' : 'NOM COMPLET *'}
                    </Text>
                    <TextInput
                      value={guestName}
                      onChangeText={setGuestName}
                      placeholder={isEn ? 'Moussa Diallo' : 'Moussa Diallo'}
                      placeholderTextColor={tc.placeholder}
                      style={[styles.input, { backgroundColor: tc.sand, borderColor: tc.line, color: tc.ink }]}
                    />
                  </View>
                  <View style={styles.col}>
                    <Text style={[styles.label, { color: tc.textMuted }]}>
                      {isEn ? 'PHONE / WHATSAPP *' : 'TÉL / WHATSAPP *'}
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
                </View>

                {mode === 'hotel' ? (
                  <>
                    {/* Row 2: 2-Column Room Selector (1.5fr) + Rooms Counter (0.9fr) */}
                    <View style={styles.twoCol}>
                      <View style={{ flex: 1.5, gap: 5 }}>
                        <Text style={[styles.label, { color: tc.textMuted }]}>
                          {isEn ? 'ROOM / UNIT' : 'CHAMBRE / APPARTEMENT'}
                        </Text>
                        <Pressable
                          onPress={() => {
                            setCalendarTarget(null);
                            setUnitPickerOpen((v) => !v);
                          }}
                          style={[styles.selectBox, { backgroundColor: tc.sand, borderColor: tc.line }]}
                        >
                          <Text numberOfLines={1} style={[styles.selectText, { color: tc.ink }]}>
                            {selectedUnit
                              ? `${isEn ? selectedUnit.nameEn : selectedUnit.nameFr} (¥${selectedUnit.pricePerNightCny})`
                              : 'Standard'}
                          </Text>
                          <Ionicons
                            name={unitPickerOpen ? 'chevron-up' : 'chevron-down'}
                            size={14}
                            color={tc.textSecondary}
                          />
                        </Pressable>
                      </View>

                      <View style={{ flex: 0.9, gap: 5 }}>
                        <Text style={[styles.label, { color: tc.textMuted }]}>
                          {isEn ? 'ROOMS' : 'CHAMBRES'}
                        </Text>
                        <View style={[styles.counterBox, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                          <Pressable
                            onPress={() => setRoomCount((r) => Math.max(1, r - 1))}
                            style={[styles.stepBtn, { backgroundColor: tc.white }]}
                          >
                            <Text style={[styles.stepBtnText, { color: tc.ink }]}>−</Text>
                          </Pressable>
                          <Text style={[styles.stepVal, { color: tc.emerald }]}>{roomCount}</Text>
                          <Pressable
                            onPress={() => setRoomCount((r) => Math.min(10, r + 1))}
                            style={[styles.stepBtn, { backgroundColor: tc.white }]}
                          >
                            <Text style={[styles.stepBtnText, { color: tc.ink }]}>+</Text>
                          </Pressable>
                        </View>
                      </View>
                    </View>

                    {/* Dropdown Room Options */}
                    {unitPickerOpen ? (
                      <View style={[styles.dropdownList, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                        {units.map((u) => {
                          const active = (selectedUnit?.id ?? '') === u.id;
                          return (
                            <Pressable
                              key={u.id}
                              onPress={() => {
                                setSelectedUnitId(u.id);
                                setUnitPickerOpen(false);
                              }}
                              style={[
                                styles.dropdownItem,
                                active && { backgroundColor: tc.emeraldSoft }
                              ]}
                            >
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.dropdownItemText,
                                  { color: active ? tc.emerald : tc.ink }
                                ]}
                              >
                                {isEn ? u.nameEn : u.nameFr}
                              </Text>
                              <Text style={[styles.dropdownPrice, { color: tc.emerald }]}>
                                ¥{u.pricePerNightCny}/{isEn ? 'n' : 'nuit'}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : null}

                    {/* Row 3: 2-Column Calendar Boxes (Entrée >= 12:00 | Sortie <= 14:00) */}
                    <View style={styles.twoCol}>
                      <View style={styles.col}>
                        <Text style={[styles.label, { color: tc.textMuted }]}>
                          {isEn ? `CHECK-IN (≥ ${checkInFrom})` : `ENTRÉE (DÈS ${checkInFrom})`}
                        </Text>
                        <Pressable
                          onPress={() => openCalendar('checkIn')}
                          style={[
                            styles.selectBox,
                            {
                              backgroundColor: tc.sand,
                              borderColor: calendarTarget === 'checkIn' ? tc.emerald : tc.line
                            }
                          ]}
                        >
                          <Text style={[styles.selectText, { color: tc.ink }]}>
                            {formatDisplayDate(checkIn)}
                          </Text>
                          <Ionicons name="calendar-outline" size={14} color={tc.emerald} />
                        </Pressable>
                      </View>

                      <View style={styles.col}>
                        <Text style={[styles.label, { color: tc.textMuted }]}>
                          {isEn ? `CHECK-OUT (≤ ${checkOutUntil})` : `SORTIE (MAX ${checkOutUntil})`}
                        </Text>
                        <Pressable
                          onPress={() => openCalendar('checkOut')}
                          style={[
                            styles.selectBox,
                            {
                              backgroundColor: tc.sand,
                              borderColor: calendarTarget === 'checkOut' ? tc.emerald : tc.line
                            }
                          ]}
                        >
                          <Text style={[styles.selectText, { color: tc.ink }]}>
                            {formatDisplayDate(checkOut)}
                          </Text>
                          <Ionicons name="calendar-outline" size={14} color={tc.emerald} />
                        </Pressable>
                      </View>
                    </View>
                  </>
                ) : (
                  /* RESTAURANT: 2-Column Date (<= 1 mois) + Time Dropdown + Guests Bar */
                  <>
                    <View style={styles.twoCol}>
                      <View style={{ flex: 1.5, gap: 5 }}>
                        <Text style={[styles.label, { color: tc.textMuted }]}>
                          {isEn ? 'DATE (MAX 1 MONTH)' : 'DATE (MAX 1 MOIS)'}
                        </Text>
                        <Pressable
                          onPress={() => openCalendar('restaurant')}
                          style={[
                            styles.selectBox,
                            {
                              backgroundColor: tc.sand,
                              borderColor: calendarTarget === 'restaurant' ? tc.emerald : tc.line
                            }
                          ]}
                        >
                          <Text style={[styles.selectText, { color: tc.ink }]}>
                            {formatDisplayDate(reservationDate)}
                          </Text>
                          <Ionicons name="calendar-outline" size={14} color={tc.emerald} />
                        </Pressable>
                      </View>

                      <View style={{ flex: 0.9, gap: 5 }}>
                        <Text style={[styles.label, { color: tc.textMuted }]}>
                          {isEn ? 'TIME' : 'HEURE'}
                        </Text>
                        <Pressable
                          onPress={() => {
                            setCalendarTarget(null);
                            setTimePickerOpen((v) => !v);
                          }}
                          style={[styles.selectBox, { backgroundColor: tc.sand, borderColor: tc.line }]}
                        >
                          <Text style={[styles.selectText, { color: tc.ink }]}>{reservationTime}</Text>
                          <Ionicons
                            name={timePickerOpen ? 'chevron-up' : 'chevron-down'}
                            size={14}
                            color={tc.textSecondary}
                          />
                        </Pressable>
                      </View>
                    </View>

                    {timePickerOpen ? (
                      <View style={styles.timeGrid}>
                        {availableSlots.map((t) => {
                          const active = reservationTime === t;
                          return (
                            <Pressable
                              key={t}
                              onPress={() => {
                                setReservationTime(t);
                                setTimePickerOpen(false);
                              }}
                              style={[
                                styles.timeChip,
                                {
                                  backgroundColor: active ? colors.emerald : tc.sand,
                                  borderColor: active ? colors.emerald : tc.line
                                }
                              ]}
                            >
                              <Text style={[styles.timeChipText, { color: active ? '#FFFFFF' : tc.ink }]}>
                                {t}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : null}

                    {/* Guests Bar (Exact PWA Layout) */}
                    <View style={[styles.guestsBar, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                      <Text style={[styles.guestsLabel, { color: tc.textSecondary }]}>
                        {isEn ? 'Guests' : 'Personnes'}
                      </Text>
                      <View style={styles.guestsControls}>
                        <Pressable
                          onPress={() => setPartySize((p) => Math.max(1, p - 1))}
                          style={[styles.stepBtn, { backgroundColor: tc.white }]}
                        >
                          <Text style={[styles.stepBtnText, { color: tc.ink }]}>−</Text>
                        </Pressable>
                        <Text style={[styles.stepVal, { color: tc.emerald }]}>{partySize}</Text>
                        <Pressable
                          onPress={() => setPartySize((p) => Math.min(30, p + 1))}
                          style={[styles.stepBtn, { backgroundColor: tc.white }]}
                        >
                          <Text style={[styles.stepBtnText, { color: tc.ink }]}>+</Text>
                        </Pressable>
                      </View>
                    </View>
                  </>
                )}

                {/* Inline Interactive Month Calendar (PWA-Grade) */}
                {calendarTarget !== null ? (
                  <View style={[styles.calendarCard, { backgroundColor: tc.sand, borderColor: tc.line }]}>
                    <View style={styles.calHeader}>
                      <Pressable onPress={() => shiftMonth(-1)} hitSlop={8} style={styles.calNavBtn}>
                        <Ionicons name="chevron-back" size={16} color={tc.ink} />
                      </Pressable>
                      <Text style={[styles.calTitle, { color: tc.ink }]}>
                        {(isEn ? MONTHS_EN : MONTHS_FR)[calMonth]} {calYear}
                      </Text>
                      <Pressable onPress={() => shiftMonth(1)} hitSlop={8} style={styles.calNavBtn}>
                        <Ionicons name="chevron-forward" size={16} color={tc.ink} />
                      </Pressable>
                    </View>

                    <View style={styles.calWeekRow}>
                      {(isEn ? WEEKDAYS_EN : WEEKDAYS_FR).map((w, i) => (
                        <Text key={`${w}-${i}`} style={[styles.calWeekText, { color: tc.textMuted }]}>
                          {w}
                        </Text>
                      ))}
                    </View>

                    <View style={styles.calGrid}>
                      {monthCells.map((iso, idx) => {
                        if (!iso) return <View key={`empty-${idx}`} style={styles.calCell} />;
                        const disabled = iso < minSelectableDate || iso > maxSelectableDate;
                        const isSelected =
                          mode === 'hotel'
                            ? iso === checkIn || iso === checkOut
                            : iso === reservationDate;
                        const isInRange =
                          mode === 'hotel' && iso > checkIn && iso < checkOut;

                        return (
                          <Pressable
                            key={iso}
                            disabled={disabled}
                            onPress={() => handleSelectDate(iso)}
                            style={[
                              styles.calCell,
                              isInRange && { backgroundColor: tc.emeraldSoft, borderRadius: 8 },
                              isSelected && { backgroundColor: colors.emerald, borderRadius: 10 }
                            ]}
                          >
                            <Text
                              style={[
                                styles.calDayText,
                                {
                                  color: disabled
                                    ? tc.line
                                    : isSelected
                                      ? '#FFFFFF'
                                      : isInRange
                                        ? tc.emerald
                                        : tc.ink
                                }
                              ]}
                            >
                              {Number(iso.slice(-2))}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {/* Hotel Live Summary Bar (Exact PWA Emerald Pill) */}
                {mode === 'hotel' ? (
                  <View
                    style={[
                      styles.summaryPill,
                      { backgroundColor: isDark ? '#0B2E22' : '#ECFDF5', borderColor: tc.emerald }
                    ]}
                  >
                    <Text style={[styles.summaryLeft, { color: tc.emerald }]}>
                      {roomCount}{' '}
                      {isEn
                        ? roomCount > 1
                          ? 'rooms'
                          : 'room'
                        : roomCount > 1
                          ? 'chambres'
                          : 'chambre'}{' '}
                      · {nights} {isEn ? (nights > 1 ? 'nights' : 'night') : nights > 1 ? 'nuits' : 'nuit'}
                    </Text>
                    <Text style={[styles.summaryPrice, { color: isDark ? colors.gold : colors.emerald }]}>
                      ¥{totalCny}{' '}
                      <Text style={styles.summaryUsd}>(~${totalUsd})</Text>
                    </Text>
                  </View>
                ) : null}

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
    justifyContent: 'center',
    padding: 14
  },
  dialog: {
    maxHeight: '90%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 18
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingBottom: 12
  },
  kicker: { fontSize: 10, fontWeight: '900', letterSpacing: 1.1 },
  title: { fontSize: 16, fontWeight: '900', marginTop: 2 },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center'
  },
  body: { paddingBottom: 6 },
  twoCol: { flexDirection: 'row', gap: 10 },
  col: { flex: 1, gap: 5 },
  label: { fontSize: 9.5, fontWeight: '900', letterSpacing: 0.6 },
  input: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9,
    fontSize: 12.5,
    fontWeight: '700'
  },
  selectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 9.5
  },
  selectText: { flex: 1, fontSize: 12, fontWeight: '800' },
  counterBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 6.5
  },
  stepBtn: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center'
  },
  stepBtnText: { fontSize: 14, fontWeight: '900' },
  stepVal: { fontSize: 13, fontWeight: '900', minWidth: 18, textAlign: 'center' },
  dropdownList: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden'
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8
  },
  dropdownItemText: { flex: 1, fontSize: 12, fontWeight: '800' },
  dropdownPrice: { fontSize: 12, fontWeight: '900' },
  timeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  timeChip: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 6
  },
  timeChipText: { fontSize: 11, fontWeight: '800' },
  guestsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8
  },
  guestsLabel: { fontSize: 12, fontWeight: '700' },
  guestsControls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  calendarCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 10,
    gap: 6
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between'
  },
  calNavBtn: { padding: 4 },
  calTitle: { fontSize: 12.5, fontWeight: '900' },
  calWeekRow: { flexDirection: 'row' },
  calWeekText: { flex: 1, textAlign: 'center', fontSize: 10, fontWeight: '800' },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calCell: {
    width: '14.285%',
    aspectRatio: 1.15,
    alignItems: 'center',
    justifyContent: 'center'
  },
  calDayText: { fontSize: 12, fontWeight: '800' },
  summaryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  summaryLeft: { fontSize: 11.5, fontWeight: '800' },
  summaryPrice: { fontSize: 14, fontWeight: '900' },
  summaryUsd: { fontSize: 11, fontWeight: '600', opacity: 0.8 },
  submitBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 2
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
    padding: 15,
    alignItems: 'center',
    gap: 7
  },
  checkCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center'
  },
  congratsTitle: { fontSize: 16, fontWeight: '900' },
  congratsText: { fontSize: 12, lineHeight: 17, textAlign: 'center' },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 9
  },
  contactChannel: { fontSize: 9.5, fontWeight: '900', textTransform: 'uppercase' },
  contactVal: { fontSize: 12, fontWeight: '800', marginTop: 1 },
  contactActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  copyBtn: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 6
  },
  copyBtnText: { fontSize: 10.5, fontWeight: '800' },
  contactBtn: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  contactBtnText: { fontSize: 10.5, fontWeight: '900' }
});
