'use client';

import React, { useState } from 'react';
import type { SupportedLocale } from '@afrolink/i18n';
import { Icon } from '@afrolink/ui-web';

interface ContactItem {
  channel: string;
  displayValue: string;
}

type VisitType = 'private_office' | 'meeting_room' | 'coworking_desk' | 'advisory_consultation';

function defaultTomorrowIso(): string {
  const d = new Date(Date.now() + 86_400_000);
  return d.toISOString().slice(0, 10);
}

function idempKey(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function OfficeAdvisoryCta({
  locale,
  categoryKey,
  listingSlug,
  listingName,
  contacts,
  viewerName
}: {
  locale: SupportedLocale;
  categoryKey: 'offices' | 'business_services';
  listingSlug: string;
  listingName: string;
  contacts: ContactItem[];
  viewerName?: string | null;
}) {
  const isEn = locale === 'en';
  const isOffice = categoryKey === 'offices';

  const [open, setOpen] = useState(false);
  const [guestName, setGuestName] = useState(viewerName ?? '');
  const [guestPhone, setGuestPhone] = useState('');
  const [visitType, setVisitType] = useState<VisitType>(
    isOffice ? 'private_office' : 'advisory_consultation'
  );
  const [visitDate, setVisitDate] = useState(defaultTomorrowIso());
  const [teamSize, setTeamSize] = useState(2);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedRef, setConfirmedRef] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const officeOptions: Array<{ value: VisitType; labelFr: string; labelEn: string }> = [
    { value: 'private_office', labelFr: 'Bureau privé', labelEn: 'Private office' },
    { value: 'meeting_room', labelFr: 'Salle de réunion', labelEn: 'Meeting room' },
    { value: 'coworking_desk', labelFr: 'Poste coworking', labelEn: 'Coworking desk' }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (guestName.trim().length < 2 || guestPhone.trim().length < 6) {
      setErrorMsg(
        isEn
          ? 'Please enter your name and WhatsApp / phone number.'
          : 'Renseignez votre nom et numéro WhatsApp / téléphone.'
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idempKey('office-req')
        },
        body: JSON.stringify({
          bookingType: 'office',
          listingSlug,
          guestName: guestName.trim(),
          guestPhone: guestPhone.trim(),
          visitType,
          visitDate,
          teamSize,
          notes: notes.trim() || undefined
        })
      });
      const data = (await res.json().catch(() => ({}))) as {
        reference?: string;
        message?: string;
      };
      if (!res.ok) {
        setErrorMsg(
          data.message ??
            (isEn ? 'Could not submit request. Please try again.' : 'Envoi impossible. Réessayez.')
        );
        return;
      }
      setConfirmedRef(data.reference ?? 'BK-OK');
    } catch {
      setErrorMsg(isEn ? 'Network error. Please retry.' : 'Erreur réseau. Réessayez.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyContact = async (key: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore
    }
  };

  const resetAndClose = () => {
    setOpen(false);
    setConfirmedRef(null);
    setErrorMsg(null);
  };

  return (
    <>
      <div className="mb-3 rounded-2xl border border-[#064E3B]/20 bg-[#ECFDF5]/60 p-3 dark:border-emerald-800 dark:bg-emerald-950/30">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#064E3B] px-4 py-3 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#053F30] sm:text-sm"
        >
          <Icon name="briefcase" className="h-4 w-4 text-[#F59E0B]" />
          <span>
            {isOffice
              ? isEn
                ? 'Request a visit / room'
                : 'Demander une visite / salle'
              : isEn
                ? 'Request a consultation'
                : 'Demander une consultation'}
          </span>
        </button>
        {!isOffice ? (
          <p className="mt-2 text-center text-[10px] font-medium leading-snug text-[#4B5B53] dark:text-[#8FA49A]">
            {isEn
              ? 'Direct connection to an independent firm — AfroLink does not provide legal or banking services.'
              : 'Mise en relation avec un cabinet indépendant — AfroLink n’est ni cabinet juridique ni banque.'}
          </p>
        ) : null}
      </div>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F17]/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-[#E2E7DC] bg-white shadow-2xl dark:border-[#223D32] dark:bg-[#0D2119]">
            <div className="flex items-center justify-between bg-[#064E3B] px-5 py-4 text-white">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#F59E0B]">
                  {isOffice
                    ? isEn
                      ? 'WORKSPACE VISIT'
                      : 'VISITE / SALLE'
                    : isEn
                      ? 'ADVISORY CONSULTATION'
                      : 'CONSULTATION CABINET'}
                </p>
                <p className="truncate text-sm font-black">{listingName}</p>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label={isEn ? 'Close' : 'Fermer'}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
              >
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>

            {confirmedRef ? (
              <div className="space-y-4 p-5">
                <div className="rounded-2xl border border-[#064E3B]/25 bg-[#ECFDF5] p-4 text-center dark:border-emerald-800 dark:bg-emerald-950/40">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
                    {isEn ? 'Request received' : 'Félicitations · Demande reçue'}
                  </p>
                  <p className="mt-1 font-mono text-lg font-black text-[#0B1F17] dark:text-white">
                    {confirmedRef}
                  </p>
                  <p className="mt-1.5 text-xs text-[#4B5B53] dark:text-[#C2D1C9]">
                    {isEn
                      ? 'The provider may contact you to confirm, or reach them directly below:'
                      : 'L’entité pourra vous contacter pour confirmer, ou joignez-la directement :'}
                  </p>
                </div>

                {contacts.length > 0 ? (
                  <div className="space-y-1.5 rounded-2xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 dark:border-[#223D32] dark:bg-[#091812]">
                    {contacts.map((c) => (
                      <div
                        key={`${c.channel}-${c.displayValue}`}
                        className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs dark:bg-[#12271F]"
                      >
                        <span className="font-extrabold uppercase text-[#064E3B] dark:text-[#34D399]">
                          {c.channel}
                        </span>
                        <span className="truncate font-mono font-semibold text-[#0B1F17] dark:text-white">
                          {c.displayValue}
                        </span>
                        <button
                          type="button"
                          onClick={() => void copyContact(`${c.channel}-${c.displayValue}`, c.displayValue)}
                          className="shrink-0 rounded-lg bg-[#064E3B] px-2 py-1 text-[10px] font-bold text-[#F59E0B]"
                        >
                          {copiedKey === `${c.channel}-${c.displayValue}`
                            ? '✓'
                            : isEn
                              ? 'Copy'
                              : 'Copier'}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}

                <button
                  type="button"
                  onClick={resetAndClose}
                  className="w-full rounded-xl bg-[#064E3B] py-3 text-xs font-extrabold text-white hover:bg-[#053F30]"
                >
                  {isEn ? 'Done' : 'Terminer'}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-3 p-5 text-xs">
                {errorMsg ? (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-700 dark:bg-red-950/50 dark:text-red-300">
                    {errorMsg}
                  </p>
                ) : null}

                {isOffice ? (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                      {isEn ? 'Space needed' : 'Type d’espace'}
                    </label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {officeOptions.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setVisitType(opt.value)}
                          className={`rounded-xl border px-2 py-2 text-[11px] font-extrabold transition ${
                            visitType === opt.value
                              ? 'border-[#064E3B] bg-[#064E3B] text-white'
                              : 'border-[#E2E7DC] bg-[#F3F5EE] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white'
                          }`}
                        >
                          {isEn ? opt.labelEn : opt.labelFr}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                      {isEn ? 'Full name' : 'Nom complet'} *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Ex: Moussa Diallo"
                      className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2.5 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                      WhatsApp / Tél *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={6}
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="+225 / +221 / +86…"
                      className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2.5 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                      {isEn ? 'Preferred date' : 'Date souhaitée'} *
                    </label>
                    <input
                      type="date"
                      required
                      value={visitDate}
                      onChange={(e) => setVisitDate(e.target.value)}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2.5 text-xs font-semibold text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                      {isEn ? 'People' : 'Personnes'}
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={teamSize}
                      onChange={(e) => setTeamSize(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                      className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] px-3 py-2.5 text-xs font-semibold text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-[#4B5B53] dark:text-[#C2D1C9]">
                    {isEn ? 'Need / notes (optional)' : 'Besoin / précisions (optionnel)'}
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      isOffice
                        ? isEn
                          ? 'Duration, equipment, or preferred time…'
                          : 'Durée, créneau ou besoin particulier…'
                        : isEn
                          ? 'WFOE, HK company, contract check…'
                          : 'Création WFOE / HK, contrat, comptabilité…'
                    }
                    className="w-full rounded-xl border border-[#E2E7DC] bg-[#F3F5EE] p-2.5 text-xs text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
                  />
                </div>

                {!isOffice ? (
                  <p className="rounded-xl bg-[#F3F5EE] px-3 py-2 text-[10px] font-medium text-[#5F6E66] dark:bg-[#091812] dark:text-[#8FA49A]">
                    {isEn
                      ? 'AfroLink connects you with an independent provider and does not deliver legal or banking services.'
                      : 'AfroLink vous met en relation avec un cabinet indépendant et ne fournit pas de service juridique ou bancaire.'}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#064E3B] py-3 text-xs font-extrabold text-white transition hover:bg-[#053F30] disabled:opacity-50"
                >
                  {submitting
                    ? isEn
                      ? 'Sending…'
                      : 'Envoi…'
                    : isOffice
                      ? isEn
                        ? 'Send visit request'
                        : 'Envoyer la demande de visite'
                      : isEn
                        ? 'Send consultation request'
                        : 'Envoyer la demande de consultation'}
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
