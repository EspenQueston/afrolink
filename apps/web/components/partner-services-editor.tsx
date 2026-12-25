'use client';

import React, { useEffect, useState } from 'react';
import type { SupportedLocale } from '@afrolink/i18n';
import type {
  AccommodationProfile,
  FreightCurrency,
  FreightMode,
  FreightProfile,
  FreightTariffItem,
  FreightUnit,
  InterpreterProfile,
  RestaurantProfile,
  SourcingProfile
} from '@afrolink/schemas';

export interface PartnerEditableListing {
  id: string;
  slug: string;
  categoryKey: string;
  cityCode: string;
  officialName: string;
  commonName: string | null;
  status: string;
  summaryFr: string;
  servicesTagsFr: string[];
  mediaUrls: string[];
  wechatQrUrl?: string | null;
  accommodationProfile?: AccommodationProfile | null;
  restaurantProfile?: RestaurantProfile | null;
  freightProfile?: FreightProfile | null;
  sourcingProfile?: SourcingProfile | null;
  interpreterProfile?: InterpreterProfile | null;
}

export interface PartnerDirectBooking {
  id: string;
  referenceCode: string;
  bookingType: string;
  listingName: string;
  guestName: string;
  phoneOrWhatsapp: string;
  unitName?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
  reservationDate?: string | null;
  reservationTime?: string | null;
  status: string;
  createdAt: string;
}

function idem(prefix: string): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

function isValidMediaUrl(url: string): boolean {
  const s = url.trim();
  return /^https?:\/\//i.test(s) || (s.startsWith('/uploads/') && !s.includes('..'));
}

export function PartnerServicesEditor({
  locale,
  listings,
  directBookings,
  onSaved
}: {
  locale: SupportedLocale;
  listings: PartnerEditableListing[];
  directBookings: PartnerDirectBooking[];
  onSaved: (msg: string) => void;
}) {
  const isEn = locale === 'en';
  const [selectedId, setSelectedId] = useState(listings[0]?.id ?? '');
  const current = listings.find((l) => l.id === selectedId) ?? listings[0] ?? null;

  const [commonName, setCommonName] = useState('');
  const [summaryFr, setSummaryFr] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoUploading, setPhotoUploading] = useState(false);

  // Vertical-specific editors
  const [freightCurrency, setFreightCurrency] = useState<FreightCurrency>('USD');
  const [tariffs, setTariffs] = useState<FreightTariffItem[]>([]);
  const [commMin, setCommMin] = useState('3');
  const [commMax, setCommMax] = useState('5');
  const [qcFee, setQcFee] = useState('800');
  const [dailyRate, setDailyRate] = useState('650');
  const [outCitySup, setOutCitySup] = useState('200');
  const [langPairsText, setLangPairsText] = useState('FR ↔ 中文, EN ↔ 中文');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!current) return;
    setSelectedId(current.id);
    setCommonName(current.commonName ?? current.officialName);
    setSummaryFr(current.summaryFr);
    setTagsText(current.servicesTagsFr.join(', '));
    setPhotos((current.mediaUrls ?? []).filter(isValidMediaUrl));
    if (current.freightProfile) {
      setFreightCurrency(current.freightProfile.currency ?? 'USD');
      setTariffs(current.freightProfile.tariffGrid ?? []);
    }
    if (current.sourcingProfile) {
      setCommMin(String(current.sourcingProfile.commissionPercentMin));
      setCommMax(String(current.sourcingProfile.commissionPercentMax));
      setQcFee(String(current.sourcingProfile.qcInspectionFeeCny));
    }
    if (current.interpreterProfile) {
      setDailyRate(String(current.interpreterProfile.dailyRateCny));
      setOutCitySup(String(current.interpreterProfile.outOfCitySupplementCny));
      setLangPairsText(current.interpreterProfile.languagePairs.join(', '));
    }
  }, [current?.id]);

  if (!current) {
    return (
      <div className="rounded-2xl border border-dashed border-[#D6DFD8] bg-white p-8 text-center text-xs font-medium text-[#5F6E66] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-[#8FA49A]">
        {isEn
          ? 'No service listing linked to your organization yet.'
          : 'Aucune fiche prestataire liée à votre organisation pour le moment.'}
      </div>
    );
  }

  const handlePhotoUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setPhotoUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(fileList).slice(0, 8)) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('purpose', 'listing_photo');
        const res = await fetch('/api/v1/partner/upload', { method: 'POST', body: fd });
        const data = (await res.json().catch(() => ({}))) as { url?: string };
        if (res.ok && data.url) {
          uploaded.push(data.url);
        }
      }
      if (uploaded.length > 0) {
        setPhotos((prev) => Array.from(new Set([...prev, ...uploaded])).slice(0, 12));
        onSaved(
          isEn
            ? `${uploaded.length} photo(s) uploaded — click Save to publish.`
            : `${uploaded.length} photo(s) ajoutée(s) — cliquez sur Enregistrer.`
        );
      } else {
        onSaved(isEn ? 'Photo upload failed (JPG/PNG/WebP max 8 MB).' : 'Échec import photo (JPG/PNG/WebP max 8 Mo).');
      }
    } finally {
      setPhotoUploading(false);
    }
  };

  const setAsCover = (idx: number) => {
    if (idx <= 0) return;
    setPhotos((prev) => {
      const next = [...prev];
      const [picked] = next.splice(idx, 1);
      return picked ? [picked, ...next] : prev;
    });
  };

  const removePhoto = (idx: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  const addTariffRow = () => {
    setTariffs((prev) => [
      ...prev,
      {
        id: `pt-${Date.now()}`,
        productCategoryFr: 'Colis standard',
        productCategoryEn: 'Standard parcel',
        mode: 'air_cargo',
        unit: 'kg',
        price: freightCurrency === 'XAF' || freightCurrency === 'XOF' ? 10500 : 15,
        currency: freightCurrency,
        transitDays: '10–14 jours'
      }
    ]);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        listingId: current.id,
        commonName: commonName.trim(),
        summaryFr: summaryFr.trim(),
        servicesTagsFr: tagsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        mediaUrls: photos.filter(isValidMediaUrl),
        wechatQrUrl: current.wechatQrUrl ?? null
      };

      if (current.categoryKey === 'freight' && current.freightProfile) {
        payload.freightProfile = {
          ...current.freightProfile,
          currency: freightCurrency,
          tariffGrid: tariffs.map((t) => ({ ...t, currency: freightCurrency }))
        };
      } else if (current.categoryKey === 'sourcing' && current.sourcingProfile) {
        payload.sourcingProfile = {
          ...current.sourcingProfile,
          commissionPercentMin: Number(commMin) || 3,
          commissionPercentMax: Number(commMax) || 5,
          qcInspectionFeeCny: Number(qcFee) || 800
        };
      } else if (current.categoryKey === 'interpreters' && current.interpreterProfile) {
        payload.interpreterProfile = {
          ...current.interpreterProfile,
          dailyRateCny: Number(dailyRate) || 600,
          outOfCitySupplementCny: Number(outCitySup) || 200,
          languagePairs: langPairsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        };
      }

      const res = await fetch('/api/v1/partner/listings', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': idem('partner-profile')
        },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        onSaved(isEn ? 'Services, pricing & portfolio saved ✓' : 'Services, grille tarifaire et portfolio enregistrés ✓');
      } else {
        const err = (await res.json().catch(() => ({}))) as { message?: string };
        onSaved(err.message ?? (isEn ? 'Could not save changes.' : 'Échec de la sauvegarde.'));
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Direct Bookings & Inquiries Inbox */}
      {directBookings.length > 0 && (
        <div className="rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-black text-[#0B1F17] dark:text-white">
              {isEn
                ? `Direct Bookings (${directBookings.length})`
                : `Réservations directes (${directBookings.length})`}
            </h3>
            <span className="rounded-full bg-[#F59E0B]/15 px-2.5 py-0.5 text-[11px] font-extrabold text-[#B45309] dark:text-[#F59E0B]">
              {directBookings.length}
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {directBookings.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E7DC] bg-[#F3F5EE]/70 p-3 text-xs dark:border-[#223D32] dark:bg-[#091812]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#064E3B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F59E0B]">
                      {b.referenceCode}
                    </span>
                    <span className="truncate font-extrabold text-[#0B1F17] dark:text-white">
                      {b.guestName}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">
                    {b.unitName ?? b.reservationDate ?? b.bookingType} · {b.phoneOrWhatsapp}
                  </p>
                </div>
                <a
                  href={`https://wa.me/${b.phoneOrWhatsapp.replace(/[^\d]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-xl bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#053D2E]"
                >
                  WhatsApp ↗
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Self-Service Listing, Tariff Grid & Portfolio Editor */}
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E7DC] pb-4 dark:border-[#223D32]">
          <div>
            <h3 className="text-base font-black text-[#0B1F17] dark:text-white">
              {isEn ? 'Services, Pricing & Portfolio' : 'Services, Grille Tarifaire & Portfolio'}
            </h3>
          </div>
          {listings.length > 1 && (
            <select
              value={current.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 py-2 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            >
              {listings.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.commonName ?? l.officialName} ({l.categoryKey})
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Basic Service Identity */}
        <div className="grid gap-3.5 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Display Name' : 'Nom commercial'}
            </span>
            <input
              value={commonName}
              onChange={(e) => setCommonName(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3.5 py-2.5 text-xs font-bold text-[#0B1F17] outline-none transition focus:border-[#064E3B] focus:bg-white dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </label>
          <label className="space-y-1.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Service Tags (comma-separated)' : 'Services clés (séparés par virgules)'}
            </span>
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3.5 py-2.5 text-xs font-semibold text-[#0B1F17] outline-none transition focus:border-[#064E3B] focus:bg-white dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'Short Presentation' : 'Présentation'}
          </span>
          <textarea
            rows={2}
            value={summaryFr}
            onChange={(e) => setSummaryFr(e.target.value)}
            className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3.5 py-2.5 text-xs font-semibold text-[#0B1F17] outline-none transition focus:border-[#064E3B] focus:bg-white dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
        </label>

        {/* Freight Tariff Grid Self-Editor */}
        {current.categoryKey === 'freight' && (
          <div className="space-y-3 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/60 p-4 dark:border-[#223D32] dark:bg-[#091812]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-black uppercase tracking-wide text-[#064E3B] dark:text-[#34D399]">
                  {isEn ? 'Tariff Grid' : 'Grille Tarifaire'}
                </span>
                <select
                  value={freightCurrency}
                  onChange={(e) => setFreightCurrency(e.target.value as FreightCurrency)}
                  className="rounded-lg border border-[#DCE5DD] bg-white px-2.5 py-1 text-[11px] font-extrabold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                >
                  <option value="USD">USD ($)</option>
                  <option value="XAF">FCFA (XAF)</option>
                  <option value="XOF">FCFA (XOF)</option>
                  <option value="CNY">RMB (¥)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>
              <button
                type="button"
                onClick={addTariffRow}
                className="rounded-xl bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#053D2E]"
              >
                + {isEn ? 'Add Tariff' : 'Ajouter un tarif'}
              </button>
            </div>
            {tariffs.length === 0 ? (
              <p className="py-3 text-center text-xs text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'No rates yet. Add your first shipping tariff.' : 'Aucun tarif. Ajoutez votre première ligne tarifaire.'}
              </p>
            ) : (
              <div className="space-y-2">
                {tariffs.map((t, idx) => (
                  <div key={t.id} className="grid grid-cols-2 gap-2 sm:grid-cols-[1.5fr_1fr_0.8fr_0.9fr_1fr_auto]">
                    <input
                      value={t.productCategoryFr}
                      onChange={(e) =>
                        setTariffs((p) =>
                          p.map((row, i) =>
                            i === idx
                              ? { ...row, productCategoryFr: e.target.value, productCategoryEn: e.target.value }
                              : row
                          )
                        )
                      }
                      placeholder={isEn ? 'Goods type' : 'Type de produit'}
                      className="rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-2 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                    />
                    <select
                      value={t.mode}
                      onChange={(e) =>
                        setTariffs((p) =>
                          p.map((row, i) => (i === idx ? { ...row, mode: e.target.value as FreightMode } : row))
                        )
                      }
                      className="rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-2 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                    >
                      <option value="air_cargo">{isEn ? 'Air Cargo' : 'Avion'}</option>
                      <option value="express">Express</option>
                      <option value="sea_lcl">{isEn ? 'Sea LCL' : 'Bateau LCL'}</option>
                    </select>
                    <select
                      value={t.unit}
                      onChange={(e) =>
                        setTariffs((p) =>
                          p.map((row, i) => (i === idx ? { ...row, unit: e.target.value as FreightUnit } : row))
                        )
                      }
                      className="rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-2 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                    >
                      <option value="kg">/ kg</option>
                      <option value="cbm">/ CBM</option>
                      <option value="piece">/ {isEn ? 'pc' : 'pièce'}</option>
                      <option value="carton">/ carton</option>
                    </select>
                    <input
                      type="number"
                      value={t.price}
                      onChange={(e) =>
                        setTariffs((p) =>
                          p.map((row, i) => (i === idx ? { ...row, price: Number(e.target.value) || 0 } : row))
                        )
                      }
                      className="rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-2 text-xs font-extrabold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                    />
                    <input
                      value={t.transitDays}
                      onChange={(e) =>
                        setTariffs((p) =>
                          p.map((row, i) => (i === idx ? { ...row, transitDays: e.target.value } : row))
                        )
                      }
                      placeholder="10–14j"
                      className="rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-2 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setTariffs((p) => p.filter((_, i) => i !== idx))}
                      aria-label={isEn ? 'Remove row' : 'Supprimer'}
                      className="rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-bold text-red-600 transition hover:bg-red-50 dark:border-red-900/40 dark:bg-[#0D2119]"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Sourcing Commission % Self-Editor */}
        {current.categoryKey === 'sourcing' && (
          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">Comm. Min %</span>
              <input
                type="number"
                value={commMin}
                onChange={(e) => setCommMin(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3 py-2 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">Comm. Max %</span>
              <input
                type="number"
                value={commMax}
                onChange={(e) => setCommMax(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3 py-2 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">Audit QC (¥)</span>
              <input
                type="number"
                value={qcFee}
                onChange={(e) => setQcFee(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3 py-2 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
          </div>
        )}

        {/* Interpreter Rates & Languages Self-Editor */}
        {current.categoryKey === 'interpreters' && (
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Languages' : 'Langues parlées'}
              </span>
              <input
                value={langPairsText}
                onChange={(e) => setLangPairsText(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3 py-2 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Base city (¥/day)' : 'Tarif ville (¥/j)'}
              </span>
              <input
                type="number"
                value={dailyRate}
                onChange={(e) => setDailyRate(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3 py-2 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-[11px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'Out-of-city (+¥/day)' : 'Hors ville (+¥/j)'}
              </span>
              <input
                type="number"
                value={outCitySup}
                onChange={(e) => setOutCitySup(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-[#F3F5EE]/50 px-3 py-2 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
          </div>
        )}

        {/* Portfolio Photo Uploader with ★ Cover Selector */}
        <div className="space-y-3 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/60 p-4 dark:border-[#223D32] dark:bg-[#091812]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-black uppercase tracking-wide text-[#0B1F17] dark:text-white">
                {isEn ? `Portfolio Photos (${photos.length}/12)` : `Portfolio Photos (${photos.length}/12)`}
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#053D2E]">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" strokeLinecap="round" strokeLinejoin="round" />
                <polyline points="17 8 12 3 7 8" strokeLinecap="round" strokeLinejoin="round" />
                <line x1="12" y1="3" x2="12" y2="15" strokeLinecap="round" />
              </svg>
              <span>
                {photoUploading
                  ? isEn
                    ? 'Uploading…'
                    : 'Import…'
                  : isEn
                    ? 'Upload Photos'
                    : 'Importer des photos'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                disabled={photoUploading}
                onChange={(e) => {
                  void handlePhotoUpload(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          {photos.length === 0 ? (
            <label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#C7D6CB] bg-white/80 py-8 text-center transition hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119]/60">
              <span className="text-xs font-bold text-[#064E3B] dark:text-[#34D399]">
                {isEn ? 'Click to add photos from device' : 'Cliquez pour importer vos photos'}
              </span>
              <span className="text-[11px] text-[#5F6E66] dark:text-[#8FA49A]">JPG, PNG, WebP · max 8 Mo</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  void handlePhotoUpload(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {photos.map((url, idx) => (
                <div
                  key={`${url}-${idx}`}
                  className={`group relative overflow-hidden rounded-xl border bg-white dark:bg-[#0D2119] ${
                    idx === 0
                      ? 'border-2 border-[#F59E0B] shadow-sm'
                      : 'border-[#DCE5DD] dark:border-[#223D32]'
                  }`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#E9EFEA] dark:bg-[#132A20]">
                    <img
                      src={url}
                      alt={`Portfolio ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                    {idx === 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#F59E0B]/20 px-1.5 py-0.5 text-[10px] font-black text-[#92400E] dark:text-[#F59E0B]">
                        ★ {isEn ? 'Cover' : 'Couverture'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setAsCover(idx)}
                        className="rounded-md bg-[#F3F5EE] px-1.5 py-0.5 text-[10px] font-bold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:bg-[#132A20] dark:text-[#34D399]"
                      >
                        ★ {isEn ? 'Cover' : 'Couverture'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removePhoto(idx)}
                      aria-label={isEn ? 'Remove photo' : 'Supprimer'}
                      className="rounded-md px-1.5 py-0.5 text-[11px] font-bold text-red-600 transition hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#064E3B] px-6 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#053D2E] disabled:opacity-50"
          >
            {saving
              ? isEn
                ? 'Saving…'
                : 'Enregistrement…'
              : isEn
                ? 'Save Changes'
                : 'Enregistrer les modifications'}
          </button>
        </div>
      </form>
    </div>
  );
}
