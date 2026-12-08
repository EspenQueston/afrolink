'use client';

import React, { useEffect, useState } from 'react';
import type { PublicLocale } from '@afrolink/i18n';
import type { FreightMode, InterpreterMissionKey, SourcingServiceKey } from '@afrolink/schemas';
import type { DirectBookingContact } from './direct-booking-modal';

export interface B2BInquiryModalProps {
  open: boolean;
  onClose: () => void;
  locale: PublicLocale;
  mode: 'freight' | 'sourcing' | 'interpreter';
  listingSlug: string;
  listingName: string;
  contacts: DirectBookingContact[];
  defaultGuestName?: string | null;
  // Freight prefills
  initialDestination?: string;
  initialFreightMode?: FreightMode;
  initialVolumeOrWeight?: string;
  initialEstimatedUsd?: number;
  // Sourcing prefills
  initialSector?: string;
  initialSourcingService?: SourcingServiceKey;
  initialBudgetUsd?: number;
  // Interpreter prefills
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

export function B2BInquiryModal({
  open,
  onClose,
  locale,
  mode,
  listingSlug,
  listingName,
  contacts,
  defaultGuestName,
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
  availableCities = ['Guangzhou', 'Foshan', 'Shenzhen', 'Dongguan'],
  availableLanguagePairs = ['FR ↔ 中文', 'EN ↔ 中文'],
  availableSectors = ['Textile & Mode', 'Mobilier & BTP', 'Électronique', 'Autre']
}: B2BInquiryModalProps) {
  const isEn = locale === 'en';
  const [guestName, setGuestName] = useState(defaultGuestName ?? '');
  const [phoneOrWhatsapp, setPhoneOrWhatsapp] = useState('');

  // Freight state
  const [destinationCountry, setDestinationCountry] = useState(initialDestination);
  const [shippingMode, setShippingMode] = useState<FreightMode>(initialFreightMode);
  const [volumeOrWeight, setVolumeOrWeight] = useState(initialVolumeOrWeight);
  const [goodsType, setGoodsType] = useState('');

  // Sourcing state
  const [productCategory, setProductCategory] = useState(initialSector);
  const [serviceType, setServiceType] = useState<SourcingServiceKey>(initialSourcingService);
  const [estimatedBudgetUsd, setEstimatedBudgetUsd] = useState(String(initialBudgetUsd));
  const [notes, setNotes] = useState('');

  // Interpreter state
  const [missionType, setMissionType] = useState<InterpreterMissionKey>(initialMissionType);
  const [targetCity, setTargetCity] = useState(initialCity);
  const [startDate, setStartDate] = useState(nextDayIso(2));
  const [days, setDays] = useState(initialDays);
  const [languagePair, setLanguagePair] = useState(initialLanguagePair);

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
      setDestinationCountry(initialDestination);
      setShippingMode(initialFreightMode);
      setVolumeOrWeight(initialVolumeOrWeight);
      setProductCategory(initialSector);
      setServiceType(initialSourcingService);
      setEstimatedBudgetUsd(String(initialBudgetUsd));
      setMissionType(initialMissionType);
      setTargetCity(initialCity);
      setDays(initialDays);
      setLanguagePair(initialLanguagePair);
    }
  }, [
    open,
    initialDestination,
    initialFreightMode,
    initialVolumeOrWeight,
    initialSector,
    initialSourcingService,
    initialBudgetUsd,
    initialMissionType,
    initialCity,
    initialDays,
    initialLanguagePair
  ]);

  if (!open) return null;

  const title =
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (guestName.trim().length < 2) {
      setError(isEn ? 'Please enter your name.' : 'Veuillez indiquer votre nom.');
      return;
    }
    if (phoneOrWhatsapp.trim().length < 6) {
      setError(
        isEn ? 'Please enter a valid WhatsApp or phone number.' : 'Veuillez saisir un numéro WhatsApp ou téléphone valide.'
      );
      return;
    }

    const payload =
      mode === 'freight'
        ? {
            bookingType: 'freight' as const,
            listingSlug,
            guestName: guestName.trim(),
            phoneOrWhatsapp: phoneOrWhatsapp.trim(),
            destinationCountry: destinationCountry.trim(),
            shippingMode,
            volumeOrWeight: volumeOrWeight.trim() || '1 CBM',
            goodsType: goodsType.trim() || (isEn ? 'General commercial goods' : 'Marchandises commerciales'),
            estimatedCostUsd: initialEstimatedUsd
          }
        : mode === 'sourcing'
          ? {
              bookingType: 'sourcing' as const,
              listingSlug,
              guestName: guestName.trim(),
              phoneOrWhatsapp: phoneOrWhatsapp.trim(),
              productCategory: productCategory.trim(),
              serviceType,
              estimatedBudgetUsd: Number(estimatedBudgetUsd) > 0 ? Number(estimatedBudgetUsd) : undefined,
              notes: notes.trim() || undefined
            }
          : {
              bookingType: 'interpreter' as const,
              listingSlug,
              guestName: guestName.trim(),
              phoneOrWhatsapp: phoneOrWhatsapp.trim(),
              missionType,
              targetCity,
              startDate,
              days,
              languagePair,
              estimatedCostCny: initialEstimatedCny
            };

    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? (isEn ? 'Submission failed.' : 'Échec de l’envoi.'));
        return;
      }
      setConfirmed({
        referenceCode: data.referenceCode ?? 'AFL-B2B',
        contacts: Array.isArray(data.contacts) && data.contacts.length > 0 ? data.contacts : contacts
      });
    } catch {
      setError(isEn ? 'Network error. Please retry.' : 'Erreur réseau. Veuillez réessayer.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = (val: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(val).catch(() => {});
      setCopiedVal(val);
      setTimeout(() => setCopiedVal(null), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#DCE5DD] bg-white p-5 shadow-2xl dark:border-[#1E3B2E] dark:bg-[#0D1E17]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-[#F3F5EE] text-sm font-bold text-[#0B1F17] hover:bg-[#E2EBE4] dark:bg-[#132A20] dark:text-[#F3F6F1]"
        >
          ✕
        </button>

        {confirmed ? (
          <div className="space-y-4 py-2 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#064E3B] text-xl text-white">
              ✓
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
                {confirmed.referenceCode}
              </p>
              <h3 className="mt-1 text-lg font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">
                {isEn ? 'Request received!' : 'Demande bien reçue !'}
              </h3>
              <p className="mt-1 text-xs text-[#4B5B53] dark:text-[#A3B8AE]">
                {isEn
                  ? `${listingName} may contact you to confirm details. You can also reach them directly below:`
                  : `${listingName} pourra vous contacter pour confirmer. Vous pouvez aussi les joindre directement ci-dessous :`}
              </p>
            </div>

            <div className="space-y-2 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE] p-3 text-left dark:border-[#1E3B2E] dark:bg-[#132A20]">
              {confirmed.contacts.map((c, idx) => (
                <div
                  key={`${c.channel}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs dark:bg-[#0B1812]"
                >
                  <div className="min-w-0">
                    <span className="font-extrabold uppercase tracking-wide text-[#064E3B] dark:text-[#34D399]">
                      {c.channel}
                    </span>
                    <p className="truncate font-semibold text-[#0B1F17] dark:text-[#F3F6F1]">
                      {c.displayValue}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(c.displayValue)}
                    className="shrink-0 rounded-lg bg-[#064E3B] px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    {copiedVal === c.displayValue ? '✓' : isEn ? 'Copy' : 'Copier'}
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl bg-[#064E3B] py-2.5 text-sm font-bold text-white hover:bg-[#053D2E]"
            >
              {isEn ? 'Done' : 'Fermer'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="pr-8">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#064E3B] dark:text-[#34D399]">
                {listingName}
              </p>
              <h3 className="text-lg font-extrabold text-[#0B1F17] dark:text-[#F3F6F1]">{title}</h3>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'Full name *' : 'Nom complet *'}
                </span>
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Moussa Diallo"
                  className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-sm text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                  {isEn ? 'WhatsApp / Phone *' : 'WhatsApp / Tél *'}
                </span>
                <input
                  type="tel"
                  required
                  value={phoneOrWhatsapp}
                  onChange={(e) => setPhoneOrWhatsapp(e.target.value)}
                  placeholder="+221 77 000 00 00"
                  className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-sm text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                />
              </label>
            </div>

            {mode === 'freight' && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? 'Destination' : 'Pays destination'}
                    </span>
                    <input
                      type="text"
                      value={destinationCountry}
                      onChange={(e) => setDestinationCountry(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-sm text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                    />
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? 'Volume / Weight' : 'Volume / Poids'}
                    </span>
                    <input
                      type="text"
                      value={volumeOrWeight}
                      onChange={(e) => setVolumeOrWeight(e.target.value)}
                      placeholder="2.0 CBM / 85 kg"
                      className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-sm text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Goods type' : 'Type de marchandise'}
                  </span>
                  <input
                    type="text"
                    value={goodsType}
                    onChange={(e) => setGoodsType(e.target.value)}
                    placeholder={isEn ? 'Apparel, furniture, solar panels…' : 'Textile, mobilier, panneaux solaires…'}
                    className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-sm text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                  />
                </label>
              </>
            )}

            {mode === 'sourcing' && (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? 'Product sector' : 'Secteur produit'}
                    </span>
                    <select
                      value={productCategory}
                      onChange={(e) => setProductCategory(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-sm text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                    >
                      {availableSectors.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                      {isEn ? 'Order budget (USD)' : 'Budget commande ($)'}
                    </span>
                    <input
                      type="number"
                      min={500}
                      step={500}
                      value={estimatedBudgetUsd}
                      onChange={(e) => setEstimatedBudgetUsd(e.target.value)}
                      className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-sm text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Brief note (optional)' : 'Précision (optionnel)'}
                  </span>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={isEn ? 'Target quantity, specs or deadline…' : 'Quantité, modèle ou délai souhaité…'}
                    className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-sm text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                  />
                </label>
              </>
            )}

            {mode === 'interpreter' && (
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Start date' : 'Date de début'}
                  </span>
                  <input
                    type="date"
                    min={nextDayIso(0)}
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-sm text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'City & Days' : 'Ville & Jours'}
                  </span>
                  <div className="flex gap-2">
                    <select
                      value={targetCity}
                      onChange={(e) => setTargetCity(e.target.value)}
                      className="flex-1 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-2.5 py-2 text-sm text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                    >
                      {availableCities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={14}
                      value={days}
                      onChange={(e) => setDays(Math.max(1, Math.min(14, Number(e.target.value) || 1)))}
                      className="w-16 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-2 py-2 text-center text-sm font-bold text-[#0B1F17] dark:border-[#1E3B2E] dark:bg-[#132A20] dark:text-[#F3F6F1]"
                    />
                  </div>
                </label>

                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
                    {isEn ? 'Language pair' : 'Paire de langues'}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {availableLanguagePairs.map((lp) => (
                      <button
                        key={lp}
                        type="button"
                        onClick={() => setLanguagePair(lp)}
                        className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                          languagePair === lp
                            ? 'bg-[#064E3B] text-white'
                            : 'bg-[#F3F5EE] text-[#0B1F17] dark:bg-[#132A20] dark:text-[#F3F6F1]'
                        }`}
                      >
                        {lp}
                      </button>
                    ))}
                  </div>
                </label>
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#064E3B] py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#053D2E] disabled:opacity-50"
            >
              {submitting
                ? isEn
                  ? 'Sending…'
                  : 'Envoi en cours…'
                : isEn
                  ? 'Confirm & view direct contacts'
                  : 'Valider et voir les contacts directs'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
