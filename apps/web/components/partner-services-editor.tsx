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
  const [mediaText, setMediaText] = useState('');
  const [wechatQrUrl, setWechatQrUrl] = useState('');
  const [qrUploading, setQrUploading] = useState(false);

  // Vertical-specific quick editors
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
    setMediaText(current.mediaUrls.join('\n'));
    setWechatQrUrl(current.wechatQrUrl ?? '');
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
      <div className="rounded-2xl border border-dashed border-[#DCE5DD] p-5 text-center text-xs text-[#5F6E66] dark:border-[#223D32] dark:text-[#8FA49A]">
        {isEn
          ? 'No non-market service listing linked to your organization yet.'
          : 'Aucune fiche prestataire (hors marchés) liée à votre organisation pour le moment.'}
      </div>
    );
  }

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
        mediaUrls: mediaText
          .split('\n')
          .map((s) => s.trim())
          .filter((s) => s.startsWith('https://')),
        wechatQrUrl: wechatQrUrl.trim() || null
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
        onSaved(isEn ? 'Services & tariff grid saved!' : 'Services et grille tarifaire mis à jour !');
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
        <div className="space-y-2.5 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/70 p-4 dark:border-[#223D32] dark:bg-[#0D1E17]">
          <h3 className="text-sm font-extrabold text-[#0B1F17] dark:text-white">
            {isEn
              ? `Direct Requests & Bookings (${directBookings.length})`
              : `Demandes & Réservations directes (${directBookings.length})`}
          </h3>
          <div className="space-y-2">
            {directBookings.map((b) => (
              <div
                key={b.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE5DD] bg-white p-3 text-xs dark:border-[#223D32] dark:bg-[#091812]"
              >
                <div>
                  <span className="mr-2 rounded bg-[#064E3B] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F59E0B]">
                    {b.referenceCode}
                  </span>
                  <span className="font-extrabold text-[#0B1F17] dark:text-white">
                    {b.guestName} ({b.phoneOrWhatsapp})
                  </span>
                  <p className="mt-0.5 text-[#5F6E66] dark:text-[#8FA49A]">
                    {b.unitName ?? b.reservationDate ?? b.bookingType}
                  </p>
                </div>
                <a
                  href={`https://wa.me/${b.phoneOrWhatsapp.replace(/[^\d]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-[#064E3B] px-3 py-1.5 text-[11px] font-extrabold text-white"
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
        className="space-y-4 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/70 p-4 dark:border-[#223D32] dark:bg-[#0D1E17]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-[#0B1F17] dark:text-white">
            {isEn
              ? 'My Services, Tariff Grid & Portfolio'
              : 'Mes Services, Grille Tarifaire & Portfolio'}
          </h3>
          {listings.length > 1 && (
            <select
              value={current.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-1 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            >
              {listings.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.commonName ?? l.officialName} ({l.categoryKey})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Display Name' : 'Nom commercial'}
            </span>
            <input
              value={commonName}
              onChange={(e) => setCommonName(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-xs font-bold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
              {isEn ? 'Service Tags (comma-separated)' : 'Services clés (virgules)'}
            </span>
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[10px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'Business Summary' : 'Présentation courte'}
          </span>
          <textarea
            rows={2}
            value={summaryFr}
            onChange={(e) => setSummaryFr(e.target.value)}
            className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
        </label>

        <div className="space-y-1">
          <span className="text-[10px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'WeChat QR Image (upload or URL)' : 'QR WeChat (importer photo ou URL)'}
          </span>
          <div className="flex items-center gap-2">
            <input
              type="url"
              value={wechatQrUrl}
              onChange={(e) => setWechatQrUrl(e.target.value)}
              placeholder="https://…/wechat-qr.png"
              className="min-w-0 flex-1 rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-xs font-semibold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
            />
            <label className="shrink-0 cursor-pointer rounded-xl bg-[#064E3B] px-3 py-2 text-[11px] font-extrabold text-[#F59E0B]">
              {qrUploading ? '…' : isEn ? 'Upload QR' : 'Importer QR'}
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setQrUploading(true);
                  try {
                    const fd = new FormData();
                    fd.append('file', file);
                    fd.append('purpose', 'wechat_qr');
                    const res = await fetch('/api/v1/partner/upload', { method: 'POST', body: fd });
                    const data = (await res.json().catch(() => ({}))) as { url?: string };
                    if (res.ok && data.url) setWechatQrUrl(data.url);
                  } finally {
                    setQrUploading(false);
                  }
                }}
              />
            </label>
          </div>
        </div>

        {/* Freight Tariff Grid Self-Editor */}
        {current.categoryKey === 'freight' && (
          <div className="space-y-2.5 rounded-xl border border-[#DCE5DD] bg-white p-3 dark:border-[#223D32] dark:bg-[#091812]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-[#064E3B] dark:text-[#34D399]">
                  {isEn ? 'Tariff Grid' : 'Grille Tarifaire'}
                </span>
                <select
                  value={freightCurrency}
                  onChange={(e) => setFreightCurrency(e.target.value as FreightCurrency)}
                  className="rounded-lg border border-[#DCE5DD] bg-[#F3F5EE] px-2 py-1 text-[11px] font-extrabold text-[#0B1F17] dark:border-[#223D32] dark:bg-[#132A20] dark:text-white"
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
                className="rounded-lg bg-[#064E3B] px-2.5 py-1 text-[11px] font-extrabold text-white"
              >
                + {isEn ? 'Add Tariff' : 'Ajouter un tarif'}
              </button>
            </div>
            {tariffs.map((t, idx) => (
              <div key={t.id} className="grid grid-cols-2 gap-1.5 sm:grid-cols-6">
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
                  placeholder="Produit"
                  className="rounded-lg border border-[#DCE5DD] px-2 py-1 text-xs dark:border-[#223D32] dark:bg-[#0D1E17] dark:text-white"
                />
                <select
                  value={t.mode}
                  onChange={(e) =>
                    setTariffs((p) =>
                      p.map((row, i) => (i === idx ? { ...row, mode: e.target.value as FreightMode } : row))
                    )
                  }
                  className="rounded-lg border border-[#DCE5DD] px-2 py-1 text-xs dark:border-[#223D32] dark:bg-[#0D1E17] dark:text-white"
                >
                  <option value="air_cargo">Avion</option>
                  <option value="express">Express</option>
                  <option value="sea_lcl">Bateau LCL</option>
                  <option value="sea_fcl">Conteneur FCL</option>
                </select>
                <select
                  value={t.unit}
                  onChange={(e) =>
                    setTariffs((p) =>
                      p.map((row, i) => (i === idx ? { ...row, unit: e.target.value as FreightUnit } : row))
                    )
                  }
                  className="rounded-lg border border-[#DCE5DD] px-2 py-1 text-xs dark:border-[#223D32] dark:bg-[#0D1E17] dark:text-white"
                >
                  <option value="kg">/ kg</option>
                  <option value="cbm">/ CBM</option>
                  <option value="piece">/ pièce</option>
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
                  className="rounded-lg border border-[#DCE5DD] px-2 py-1 text-xs font-bold dark:border-[#223D32] dark:bg-[#0D1E17] dark:text-white"
                />
                <input
                  value={t.transitDays}
                  onChange={(e) =>
                    setTariffs((p) =>
                      p.map((row, i) => (i === idx ? { ...row, transitDays: e.target.value } : row))
                    )
                  }
                  placeholder="10–14j"
                  className="rounded-lg border border-[#DCE5DD] px-2 py-1 text-xs dark:border-[#223D32] dark:bg-[#0D1E17] dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setTariffs((p) => p.filter((_, i) => i !== idx))}
                  className="rounded-lg border border-red-200 px-2 py-1 text-[11px] font-bold text-red-600"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Sourcing Commission % Self-Editor */}
        {current.categoryKey === 'sourcing' && (
          <div className="grid grid-cols-3 gap-2.5">
            <label className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase text-[#5F6E66]">Comm. Min %</span>
              <input
                type="number"
                value={commMin}
                onChange={(e) => setCommMin(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase text-[#5F6E66]">Comm. Max %</span>
              <input
                type="number"
                value={commMax}
                onChange={(e) => setCommMax(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase text-[#5F6E66]">Audit QC (¥)</span>
              <input
                type="number"
                value={qcFee}
                onChange={(e) => setQcFee(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
          </div>
        )}

        {/* Interpreter Rates & Languages Self-Editor */}
        {current.categoryKey === 'interpreters' && (
          <div className="grid gap-2.5 sm:grid-cols-3">
            <label className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase text-[#5F6E66]">
                {isEn ? 'Languages' : 'Langues parlées'}
              </span>
              <input
                value={langPairsText}
                onChange={(e) => setLangPairsText(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase text-[#5F6E66]">
                {isEn ? 'Base city (¥/day)' : 'Tarif ville (¥/j)'}
              </span>
              <input
                type="number"
                value={dailyRate}
                onChange={(e) => setDailyRate(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase text-[#5F6E66]">
                {isEn ? 'Out-of-city (+¥/day)' : 'Hors ville (+¥/j)'}
              </span>
              <input
                type="number"
                value={outCitySup}
                onChange={(e) => setOutCitySup(e.target.value)}
                className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-1.5 text-xs font-bold dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
              />
            </label>
          </div>
        )}

        {/* Portfolio Photos */}
        <label className="block space-y-1">
          <span className="text-[10px] font-extrabold uppercase text-[#5F6E66] dark:text-[#8FA49A]">
            {isEn ? 'Portfolio / Work Photos (1 HTTPS URL per line)' : 'Portfolio / Photos réalisations (1 URL HTTPS par ligne)'}
          </span>
          <textarea
            rows={2}
            value={mediaText}
            onChange={(e) => setMediaText(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 font-mono text-[11px] text-[#0B1F17] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-[#064E3B] px-5 py-2.5 text-xs font-extrabold text-white transition hover:bg-[#053D2E] disabled:opacity-50"
        >
          {saving
            ? isEn
              ? 'Saving…'
              : 'Enregistrement…'
            : isEn
              ? 'Save Services & Pricing'
              : 'Enregistrer mes services & tarifs'}
        </button>
      </form>
    </div>
  );
}
