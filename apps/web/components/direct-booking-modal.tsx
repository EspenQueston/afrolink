'use client';

import React, { useEffect, useMemo, useState } from 'react';
import type { PublicLocale } from '@afrolink/i18n';
import type { AccommodationUnit } from '@afrolink/schemas';

const CNY_PER_USD = 7.2;

function addDaysIso(baseDate: Date, offsetDays: number): string {
  const safe = Number.isNaN(baseDate.getTime()) ? new Date() : baseDate;
  const d = new Date(safe);
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function diffNights(checkIn: string, checkOut: string): number {
  const s = Date.parse(checkIn);
  const e = Date.parse(checkOut);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return 1;
  return Math.min(60, Math.max(1, Math.round((e - s) / 86_400_000)));
}

export interface DirectBookingContact {
  channel: string;
  displayValue: string;
  isVerified: boolean;
}

export interface DirectBookingModalProps {
  open: boolean;
  onClose: () => void;
  locale: PublicLocale;
  mode: 'hotel' | 'restaurant';
  listingSlug: string;
  listingName: string;
  contacts: DirectBookingContact[];
  // Hotel props
  units?: AccommodationUnit[];
  initialUnitId?: string;
  initialCheckIn?: string;
  initialCheckOut?: string;
  checkInFrom?: string;
  checkOutUntil?: string;
  // Restaurant props
  timeSlots?: string[];
  // Viewer defaults
  defaultGuestName?: string | null;
}

const TIME_SLOTS = ['12:00', '13:00', '14:00', '18:30', '19:30', '20:30', '21:30'] as const;

export function DirectBookingModal({
  open,
  onClose,
  locale,
  mode,
  listingSlug,
  listingName,
  contacts,
  units = [],
  initialUnitId,
  initialCheckIn,
  initialCheckOut,
  checkInFrom = '12:00',
  checkOutUntil = '14:00',
  timeSlots,
  defaultGuestName
}: DirectBookingModalProps) {
  const isEn = locale === 'en';
  const availableSlots = timeSlots && timeSlots.length > 0 ? timeSlots : [...TIME_SLOTS];
  const todayIso = useMemo(() => addDaysIso(new Date(), 0), []);
  const maxRestaurantDateIso = useMemo(() => addDaysIso(new Date(), 30), []);

  const [guestName, setGuestName] = useState(defaultGuestName ?? '');
  const [phoneOrWhatsapp, setPhoneOrWhatsapp] = useState('');
  // Hotel state
  const [selectedUnitId, setSelectedUnitId] = useState(initialUnitId ?? units[0]?.id ?? '');
  const [roomCount, setRoomCount] = useState(1);
  const [checkIn, setCheckIn] = useState(initialCheckIn ?? addDaysIso(new Date(), 1));
  const [checkOut, setCheckOut] = useState(initialCheckOut ?? addDaysIso(new Date(), 4));
  // Restaurant state
  const [reservationDate, setReservationDate] = useState(addDaysIso(new Date(), 1));
  const [reservationTime, setReservationTime] = useState<string>(availableSlots[0] ?? '19:30');
  const [partySize, setPartySize] = useState(2);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedVal, setCopiedVal] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    referenceCode: string;
    contacts: DirectBookingContact[];
  } | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setConfirmed(null);
      if (initialUnitId) setSelectedUnitId(initialUnitId);
      if (initialCheckIn) setCheckIn(initialCheckIn);
      if (initialCheckOut) setCheckOut(initialCheckOut);
    }
  }, [open, initialUnitId, initialCheckIn, initialCheckOut]);

  if (!open) return null;

  const selectedUnit = units.find((u) => u.id === selectedUnitId) ?? units[0];
  const nights = diffNights(checkIn, checkOut);
  const totalCny = selectedUnit ? selectedUnit.pricePerNightCny * nights * roomCount : 0;
  const totalUsd = Math.round(totalCny / CNY_PER_USD);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      const payload =
        mode === 'hotel'
          ? {
              bookingType: 'hotel' as const,
              listingSlug,
              guestName: guestName.trim(),
              phoneOrWhatsapp: phoneOrWhatsapp.trim(),
              unitId: selectedUnit?.id ?? 'standard',
              unitName: selectedUnit
                ? isEn
                  ? selectedUnit.nameEn
                  : selectedUnit.nameFr
                : 'Standard',
              roomCount,
              checkIn,
              checkOut,
              guests: Math.max(1, roomCount)
            }
          : {
              bookingType: 'restaurant' as const,
              listingSlug,
              guestName: guestName.trim(),
              phoneOrWhatsapp: phoneOrWhatsapp.trim(),
              reservationDate,
              reservationTime,
              partySize
            };

      const res = await fetch('/api/v1/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = (await res.json()) as {
        ok?: boolean;
        referenceCode?: string;
        contacts?: DirectBookingContact[];
        message?: string;
      };
      if (!res.ok || !data.referenceCode) {
        setError(data.message ?? (isEn ? 'Booking failed.' : 'Erreur lors de la réservation.'));
        return;
      }
      setConfirmed({
        referenceCode: data.referenceCode,
        contacts: data.contacts && data.contacts.length > 0 ? data.contacts : contacts
      });
    } catch {
      setError(isEn ? 'Network error. Please try again.' : 'Erreur réseau. Veuillez réessayer.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyContact = async (val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedVal(val);
      setTimeout(() => setCopiedVal((c) => (c === val ? null : c)), 2000);
    } catch {
      // ignore
    }
  };

  const channelLabel = (ch: string) => {
    if (ch === 'whatsapp') return 'WhatsApp';
    if (ch === 'wechat') return 'WeChat';
    if (ch === 'phone') return isEn ? 'Phone' : 'Téléphone';
    if (ch === 'email') return 'Email';
    return ch;
  };

  const channelHref = (c: DirectBookingContact): string | null => {
    const clean = c.displayValue.replace(/[^\d+]/g, '');
    if (c.channel === 'whatsapp' && clean) return `https://wa.me/${clean.replace(/^\+/, '')}`;
    if (c.channel === 'phone' && clean) return `tel:${clean}`;
    if (c.channel === 'email') return `mailto:${c.displayValue}`;
    return null;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0B1F17]/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[#E2E7DC] bg-white p-5 shadow-2xl dark:border-[#223D32] dark:bg-[#12271F] sm:rounded-3xl">
        {/* Top Bar */}
        <div className="flex items-start justify-between gap-2 pb-3">
          <div className="min-w-0">
            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#064E3B] dark:text-[#34D399]">
              {confirmed
                ? isEn
                  ? 'Booking Received'
                  : 'Réservation confirmée'
                : mode === 'hotel'
                  ? isEn
                    ? 'Quick Room Booking'
                    : 'Réservation Chambre'
                  : isEn
                    ? 'Table Reservation'
                    : 'Réservation Table'}
            </p>
            <h2 className="truncate text-base font-black text-[#0B1F17] dark:text-white">
              {listingName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F3F5EE] text-sm font-black text-[#0B1F17] dark:bg-[#091812] dark:text-white"
          >
            ✕
          </button>
        </div>

        {confirmed ? (
          /* CONGRATULATIONS POPUP */
          <div className="space-y-4">
            <div className="rounded-2xl border border-[#064E3B]/25 bg-[#ECFDF5] p-4 text-center dark:border-[#10B981]/30 dark:bg-emerald-950/60">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#064E3B] text-lg font-black text-[#F59E0B]">
                ✓
              </div>
              <h3 className="mt-2 text-base font-black text-[#064E3B] dark:text-[#34D399]">
                {isEn ? 'Congratulations!' : 'Félicitations !'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#0B1F17] dark:text-[#C2D1C9]">
                {isEn
                  ? `Your booking (${confirmed.referenceCode}) has been received. The establishment may contact you to confirm, or you can reach them directly below:`
                  : `Votre réservation (${confirmed.referenceCode}) a bien été reçue. L’établissement pourra vous contacter pour la confirmer, ou vous pouvez le joindre directement ci-dessous :`}
              </p>
            </div>

            {/* Entity Direct Contacts (WhatsApp, WeChat, Phone, Email) */}
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Direct Contact Details' : 'Coordonnées de l’établissement'}
              </p>
              {confirmed.contacts.length === 0 ? (
                <p className="rounded-xl bg-[#F3F5EE] p-3 text-xs text-[#5F6E66] dark:bg-[#091812] dark:text-[#8FA49A]">
                  {isEn ? 'Reception will reach out shortly.' : 'La réception vous recontactera sous peu.'}
                </p>
              ) : (
                confirmed.contacts.map((c, idx) => {
                  const href = channelHref(c);
                  return (
                    <div
                      key={`${c.channel}-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2.5 dark:border-[#223D32] dark:bg-[#091812]"
                    >
                      <div className="min-w-0">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
                          {channelLabel(c.channel)}
                        </p>
                        <p className="truncate text-xs font-black text-[#0B1F17] dark:text-white">
                          {c.displayValue}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void copyContact(c.displayValue)}
                          className="rounded-lg border border-[#E2E7DC] bg-white px-2.5 py-1 text-[11px] font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#12271F] dark:text-white"
                        >
                          {copiedVal === c.displayValue
                            ? isEn
                              ? 'Copied'
                              : 'Copié'
                            : isEn
                              ? 'Copy'
                              : 'Copier'}
                        </button>
                        {href ? (
                          <a
                            href={href}
                            target={c.channel === 'whatsapp' ? '_blank' : undefined}
                            rel={c.channel === 'whatsapp' ? 'noopener noreferrer' : undefined}
                            className="rounded-lg bg-[#064E3B] px-2.5 py-1 text-[11px] font-extrabold text-white dark:bg-[#F59E0B] dark:text-[#0B1F17]"
                          >
                            {isEn ? 'Open' : 'Contacter'}
                          </a>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-[#064E3B] py-2.5 text-xs font-extrabold text-white dark:bg-[#10B981] dark:text-[#04140E]"
            >
              {isEn ? 'Done' : 'Terminer'}
            </button>
          </div>
        ) : (
          /* MINI BOOKING FORM */
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            {error ? (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700">{error}</p>
            ) : null}

            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Full Name *' : 'Nom complet *'}
                </span>
                <input
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder={isEn ? 'e.g. Moussa Diallo' : 'ex. Moussa Diallo'}
                  className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Phone / WhatsApp *' : 'Téléphone / WhatsApp *'}
                </span>
                <input
                  required
                  value={phoneOrWhatsapp}
                  onChange={(e) => setPhoneOrWhatsapp(e.target.value)}
                  placeholder="+221 / +86..."
                  className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                />
              </label>
            </div>

            {mode === 'hotel' ? (
              <>
                <div className="grid gap-2.5 sm:grid-cols-[1.5fr_0.9fr]">
                  <label className="block space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? 'Room / Unit' : 'Chambre / Appartement'}
                    </span>
                    <select
                      value={selectedUnit?.id ?? ''}
                      onChange={(e) => setSelectedUnitId(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    >
                      {units.map((u) => (
                        <option key={u.id} value={u.id}>
                          {isEn ? u.nameEn : u.nameFr} (¥{u.pricePerNightCny}/{isEn ? 'n' : 'nuit'})
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="space-y-1">
                    <span className="block text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? 'Rooms' : 'Chambres'}
                    </span>
                    <div className="flex items-center justify-between rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-1.5 dark:border-[#223D32] dark:bg-[#091812]">
                      <button
                        type="button"
                        onClick={() => setRoomCount((r) => Math.max(1, r - 1))}
                        className="h-6 w-6 rounded-md bg-white font-black text-[#0B1F17] dark:bg-[#12271F] dark:text-white"
                      >
                        −
                      </button>
                      <span className="font-black text-[#064E3B] dark:text-[#34D399]">{roomCount}</span>
                      <button
                        type="button"
                        onClick={() => setRoomCount((r) => Math.min(10, r + 1))}
                        className="h-6 w-6 rounded-md bg-white font-black text-[#0B1F17] dark:bg-[#12271F] dark:text-white"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                {/* Calendar Dates + Check-in >= 12:00 / Check-out <= 14:00 */}
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? `Check-in (from ${checkInFrom})` : `Entrée (dès ${checkInFrom})`}
                    </span>
                    <input
                      type="date"
                      required
                      min={todayIso}
                      value={checkIn}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
                        setCheckIn(v);
                        if (v >= checkOut) setCheckOut(addDaysIso(new Date(v), 1));
                      }}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? `Check-out (by ${checkOutUntil})` : `Sortie (max ${checkOutUntil})`}
                    </span>
                    <input
                      type="date"
                      required
                      min={addDaysIso(new Date(checkIn), 1)}
                      value={checkOut}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) setCheckOut(v);
                      }}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    />
                  </label>
                </div>

                {/* Live Summary Bar */}
                <div className="flex items-center justify-between rounded-xl border border-[#064E3B]/20 bg-[#ECFDF5] px-3 py-2.5 dark:border-[#10B981]/30 dark:bg-emerald-950/60">
                  <span className="text-[11px] font-bold text-[#064E3B] dark:text-[#34D399]">
                    {roomCount} {isEn ? (roomCount > 1 ? 'rooms' : 'room') : roomCount > 1 ? 'chambres' : 'chambre'} ·{' '}
                    {nights} {isEn ? (nights > 1 ? 'nights' : 'night') : nights > 1 ? 'nuits' : 'nuit'}
                  </span>
                  <span className="text-sm font-black text-[#064E3B] dark:text-[#F59E0B]">
                    ¥{totalCny} <span className="text-[11px] font-semibold opacity-80">(~${totalUsd})</span>
                  </span>
                </div>
              </>
            ) : (
              /* RESTAURANT FIELDS (Max 1 month) */
              <div className="grid grid-cols-3 gap-2">
                <label className="col-span-2 block space-y-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Date (max 1 month)' : 'Date (max 1 mois)'}
                  </span>
                  <input
                    type="date"
                    required
                    min={todayIso}
                    max={maxRestaurantDateIso}
                    value={reservationDate}
                    onChange={(e) => setReservationDate(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2.5 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Time' : 'Heure'}
                  </span>
                  <select
                    value={reservationTime}
                    onChange={(e) => setReservationTime(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-2 py-2 font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                  >
                    {availableSlots.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="col-span-3 flex items-center justify-between rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 px-3 py-2 dark:border-[#223D32] dark:bg-[#091812]">
                  <span className="text-[11px] font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                    {isEn ? 'Guests' : 'Personnes'}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setPartySize((p) => Math.max(1, p - 1))}
                      className="h-6 w-6 rounded-md bg-white font-black text-[#0B1F17] dark:bg-[#12271F] dark:text-white"
                    >
                      −
                    </button>
                    <span className="font-black text-[#064E3B] dark:text-[#34D399]">{partySize}</span>
                    <button
                      type="button"
                      onClick={() => setPartySize((p) => Math.min(30, p + 1))}
                      className="h-6 w-6 rounded-md bg-white font-black text-[#0B1F17] dark:bg-[#12271F] dark:text-white"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#064E3B] py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053D2E] disabled:opacity-50 dark:bg-[#F59E0B] dark:text-[#0B1F17]"
            >
              {submitting
                ? isEn
                  ? 'Sending…'
                  : 'Envoi…'
                : isEn
                  ? 'Confirm Reservation'
                  : 'Confirmer la réservation'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
