'use client';

import React, { useEffect, useState } from 'react';
import {
  AFRICA_FREIGHT_COUNTRIES,
  CUSTOM_PRESET_VALUE,
  FREIGHT_PRODUCT_PRESETS,
  FREIGHT_TRANSIT_PRESETS,
  HOTEL_ROOM_PRESETS,
  INTERPRETER_LANGUAGE_PRESETS,
  RESTAURANT_DISH_PRESETS,
  findAfricaFreightCountry
} from '@afrolink/config/tariff-presets';
import type { SupportedLocale } from '@afrolink/i18n';
import type {
  AccommodationProfile,
  AccommodationUnit,
  FreightCurrency,
  FreightMode,
  FreightProfile,
  FreightTariffItem,
  FreightUnit,
  InterpreterProfile,
  RestaurantDish,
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

const INPUT_CLS =
  'h-9 w-full min-w-0 rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B1F17] outline-none transition focus:border-[#064E3B] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white';
const LABEL_CLS =
  'block truncate text-[10px] font-extrabold uppercase tracking-wide text-[#5F6E66] dark:text-[#8FA49A]';

/** Reusable dropdown with "+ Autre (ajouter un nom)..." inline input */
function PresetSelectOrCustom({
  value,
  options,
  isEn,
  placeholder,
  onChange
}: {
  value: string;
  options: Array<{ value: string; label: string }>;
  isEn: boolean;
  placeholder: string;
  onChange: (nextVal: string) => void;
}) {
  const [customMode, setCustomMode] = useState(false);
  const inOptions = options.some((o) => o.value === value);

  if (customMode) {
    return (
      <div className="flex items-center gap-1">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoFocus
          className={INPUT_CLS}
        />
        <button
          type="button"
          onClick={() => setCustomMode(false)}
          title={isEn ? 'Back to list' : 'Retour à la liste'}
          className="h-9 shrink-0 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-2 text-[11px] font-extrabold text-[#064E3B] transition hover:bg-[#064E3B] hover:text-white dark:border-[#223D32] dark:bg-[#132A20] dark:text-[#34D399]"
        >
          ↩
        </button>
      </div>
    );
  }

  return (
    <select
      value={value}
      onChange={(e) => {
        if (e.target.value === CUSTOM_PRESET_VALUE) {
          setCustomMode(true);
          onChange('');
        } else {
          onChange(e.target.value);
        }
      }}
      className={INPUT_CLS}
    >
      {value && !inOptions ? <option value={value}>{value}</option> : null}
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
      <option value={CUSTOM_PRESET_VALUE}>
        {isEn ? '+ Custom (add new name)…' : '+ Autre (ajouter un nom)…'}
      </option>
    </select>
  );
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
  const [hotelUnits, setHotelUnits] = useState<AccommodationUnit[]>([]);
  const [dishes, setDishes] = useState<RestaurantDish[]>([]);
  const [commMin, setCommMin] = useState('3');
  const [commMax, setCommMax] = useState('5');
  const [qcFee, setQcFee] = useState('800');
  const [dailyRate, setDailyRate] = useState('650');
  const [outCitySup, setOutCitySup] = useState('200');
  const [langPairs, setLangPairs] = useState<string[]>(['FR ↔ 中文', 'EN ↔ 中文']);
  const [customLang, setCustomLang] = useState('');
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
    if (current.accommodationProfile) {
      setHotelUnits(current.accommodationProfile.units ?? []);
    }
    if (current.restaurantProfile) {
      setDishes(current.restaurantProfile.dishes ?? []);
    }
    if (current.sourcingProfile) {
      setCommMin(String(current.sourcingProfile.commissionPercentMin));
      setCommMax(String(current.sourcingProfile.commissionPercentMax));
      setQcFee(String(current.sourcingProfile.qcInspectionFeeCny));
    }
    if (current.interpreterProfile) {
      setDailyRate(String(current.interpreterProfile.dailyRateCny));
      setOutCitySup(String(current.interpreterProfile.outOfCitySupplementCny));
      setLangPairs(current.interpreterProfile.languagePairs ?? []);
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
        if (res.ok && data.url) uploaded.push(data.url);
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
    const defaultIso = current.freightProfile?.corridors?.[0]?.countryCode ?? 'CD';
    const country = findAfricaFreightCountry(defaultIso);
    const defaultProduct = FREIGHT_PRODUCT_PRESETS[0]!;
    setTariffs((prev) => [
      ...prev,
      {
        id: `pt-${Date.now()}`,
        countryCode: defaultIso,
        city: country?.cities[0] ?? 'Kinshasa',
        productCategoryFr: defaultProduct.fr,
        productCategoryEn: defaultProduct.en,
        mode: 'air_cargo',
        unit: 'kg',
        price: freightCurrency === 'XAF' || freightCurrency === 'XOF' ? 10500 : 15,
        currency: freightCurrency,
        transitDays: '10–14 jours'
      }
    ]);
  };

  const addHotelUnit = () => {
    const preset = HOTEL_ROOM_PRESETS[1]!;
    setHotelUnits((prev) => [
      ...prev,
      {
        id: `hu-${Date.now()}`,
        nameFr: preset.fr,
        nameEn: preset.en,
        areaSqm: 30,
        bedConfigFr: '1 grand lit',
        bedConfigEn: '1 King bed',
        maxGuests: 2,
        hasWindow: true,
        breakfastIncluded: true,
        freeCancellation: true,
        pricePerNightCny: 280,
        imageUrl: photos[0] ?? 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=80'
      }
    ]);
  };

  const addDishRow = () => {
    const preset = RESTAURANT_DISH_PRESETS[0]!;
    setDishes((prev) => [
      ...prev,
      {
        id: `rd-${Date.now()}`,
        nameFr: preset.fr,
        nameEn: preset.en,
        nameZh: preset.en,
        category: 'signature',
        priceCny: 68,
        isSignature: true,
        imageUrl: photos[0] ?? 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1200&q=80'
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
          tariffGrid: tariffs
            .filter((t) => t.productCategoryFr.trim().length >= 2)
            .map((t) => ({ ...t, currency: t.currency || freightCurrency }))
        };
      } else if (current.categoryKey === 'hotels' && current.accommodationProfile) {
        payload.accommodationProfile = {
          ...current.accommodationProfile,
          units: hotelUnits.filter((u) => u.nameFr.trim().length >= 2)
        };
      } else if (current.categoryKey === 'restaurants' && current.restaurantProfile) {
        payload.restaurantProfile = {
          ...current.restaurantProfile,
          dishes: dishes.filter((d) => d.nameFr.trim().length >= 2)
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
          languagePairs: langPairs.filter(Boolean)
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

  const productOptions = FREIGHT_PRODUCT_PRESETS.map((p) => ({
    value: p.fr,
    label: isEn ? p.en : p.fr
  }));
  const transitOptions = FREIGHT_TRANSIT_PRESETS.map((tr) => ({ value: tr, label: tr }));
  const hotelRoomOptions = HOTEL_ROOM_PRESETS.map((r) => ({ value: r.fr, label: isEn ? r.en : r.fr }));
  const dishOptions = RESTAURANT_DISH_PRESETS.map((d) => ({ value: d.fr, label: isEn ? d.en : d.fr }));

  return (
    <div className="space-y-5">
      {/* Direct Bookings & Inquiries Inbox */}
      {directBookings.length > 0 && (
        <div className="rounded-2xl border border-[#DCE5DD] bg-white p-4 shadow-sm dark:border-[#223D32] dark:bg-[#0D2119] sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-black text-[#0B1F17] dark:text-white">
              {isEn ? `Direct Bookings (${directBookings.length})` : `Réservations directes (${directBookings.length})`}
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
                    <span className="truncate font-extrabold text-[#0B1F17] dark:text-white">{b.guestName}</span>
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
          <h3 className="text-base font-black text-[#0B1F17] dark:text-white">
            {isEn ? 'Services, Pricing & Portfolio' : 'Services, Grille Tarifaire & Portfolio'}
          </h3>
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
            <span className={LABEL_CLS}>{isEn ? 'Display Name' : 'Nom commercial'}</span>
            <input
              value={commonName}
              onChange={(e) => setCommonName(e.target.value)}
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1.5">
            <span className={LABEL_CLS}>
              {isEn ? 'Service Tags (comma-separated)' : 'Services clés (virgules)'}
            </span>
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              className={INPUT_CLS}
            />
          </label>
        </div>

        <label className="block space-y-1.5">
          <span className={LABEL_CLS}>{isEn ? 'Short Presentation' : 'Présentation'}</span>
          <textarea
            rows={2}
            value={summaryFr}
            onChange={(e) => setSummaryFr(e.target.value)}
            className="w-full rounded-xl border border-[#DCE5DD] bg-white px-3 py-2 text-xs font-semibold text-[#0B1F17] outline-none transition focus:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-white"
          />
        </label>

        {/* ── FREIGHT TARIFF GRID (Shared Dropdowns + "+ Autre" Custom Option) ── */}
        {current.categoryKey === 'freight' && (
          <div className="space-y-3 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/60 p-3.5 dark:border-[#223D32] dark:bg-[#091812] sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-black uppercase tracking-wide text-[#064E3B] dark:text-[#34D399]">
                  {isEn ? `Tariff Grid (${tariffs.length})` : `Grille Tarifaire (${tariffs.length})`}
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
                className="rounded-xl bg-[#064E3B] px-3.5 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#053D2E]"
              >
                + {isEn ? 'Add Tariff' : 'Ajouter un tarif'}
              </button>
            </div>

            {tariffs.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#5F6E66] dark:text-[#8FA49A]">
                {isEn ? 'No rates yet. Add your first shipping tariff.' : 'Aucun tarif. Ajoutez votre première ligne tarifaire.'}
              </p>
            ) : (
              <div className="space-y-3">
                {tariffs.map((t, idx) => {
                  const activeIso = t.countryCode ?? current.freightProfile?.corridors?.[0]?.countryCode ?? 'CD';
                  const country = findAfricaFreightCountry(activeIso);
                  const cityOpts = (country?.cities ?? ['Kinshasa', 'Lubumbashi', 'Goma']).map((c) => ({
                    value: c,
                    label: c
                  }));
                  const patchRow = (patch: Partial<FreightTariffItem>) =>
                    setTariffs((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));

                  return (
                    <div
                      key={t.id}
                      className="space-y-2.5 rounded-2xl border border-[#DCE5DD] bg-white p-3 shadow-xs dark:border-[#223D32] dark:bg-[#0D2119]"
                    >
                      {/* Row 1: Country · City · Product Type (Dropdown + Custom) */}
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                        <div className="space-y-1 sm:col-span-3">
                          <span className={LABEL_CLS}>{isEn ? 'Country' : 'Pays'}</span>
                          <select
                            value={activeIso}
                            onChange={(e) => {
                              const nextIso = e.target.value;
                              const nextC = findAfricaFreightCountry(nextIso);
                              patchRow({
                                countryCode: nextIso,
                                city: nextC?.cities[0] ?? t.city,
                                currency: nextC?.currency ?? freightCurrency
                              });
                            }}
                            className={INPUT_CLS}
                          >
                            {AFRICA_FREIGHT_COUNTRIES.map((ac) => (
                              <option key={ac.iso} value={ac.iso}>
                                {isEn ? ac.nameEn : ac.nameFr} ({ac.iso})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="space-y-1 sm:col-span-3">
                          <span className={LABEL_CLS}>{isEn ? 'City' : 'Ville'}</span>
                          <PresetSelectOrCustom
                            value={t.city ?? cityOpts[0]?.value ?? ''}
                            options={cityOpts}
                            isEn={isEn}
                            placeholder={isEn ? 'City name…' : 'Nom de ville…'}
                            onChange={(nextCity) => patchRow({ city: nextCity })}
                          />
                        </div>

                        <div className="space-y-1 sm:col-span-6">
                          <span className={LABEL_CLS}>{isEn ? 'Product Type' : 'Type de produit'}</span>
                          <PresetSelectOrCustom
                            value={t.productCategoryFr}
                            options={productOptions}
                            isEn={isEn}
                            placeholder={isEn ? 'Custom product name…' : 'Nom du produit…'}
                            onChange={(nextFr) => {
                              const preset = FREIGHT_PRODUCT_PRESETS.find((p) => p.fr === nextFr);
                              patchRow({
                                productCategoryFr: nextFr,
                                productCategoryEn: preset?.en ?? nextFr
                              });
                            }}
                          />
                        </div>
                      </div>

                      {/* Row 2: Mode · Unit · Price · Transit · Delete */}
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-12">
                        <div className="space-y-1 sm:col-span-3">
                          <span className={LABEL_CLS}>{isEn ? 'Transport' : 'Transport'}</span>
                          <select
                            value={t.mode}
                            onChange={(e) => patchRow({ mode: e.target.value as FreightMode })}
                            className={INPUT_CLS}
                          >
                            <option value="air_cargo">{isEn ? 'Air Cargo' : 'Avion'}</option>
                            <option value="express">Express</option>
                            <option value="sea_lcl">{isEn ? 'Sea LCL' : 'Bateau LCL'}</option>
                          </select>
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                          <span className={LABEL_CLS}>{isEn ? 'Unit' : 'Unité'}</span>
                          <select
                            value={t.unit}
                            onChange={(e) => patchRow({ unit: e.target.value as FreightUnit })}
                            className={INPUT_CLS}
                          >
                            <option value="kg">/ kg</option>
                            <option value="cbm">/ CBM</option>
                            <option value="piece">/ {isEn ? 'pc' : 'pièce'}</option>
                            <option value="carton">/ carton</option>
                          </select>
                        </div>

                        <div className="space-y-1 sm:col-span-2">
                          <span className={LABEL_CLS}>
                            {isEn ? `Price (${t.currency || freightCurrency})` : `Prix (${t.currency || freightCurrency})`}
                          </span>
                          <input
                            type="number"
                            value={t.price}
                            onChange={(e) => patchRow({ price: Number(e.target.value) || 0 })}
                            className={`${INPUT_CLS} font-extrabold`}
                          />
                        </div>

                        <div className="space-y-1 sm:col-span-3">
                          <span className={LABEL_CLS}>{isEn ? 'Transit' : 'Délai'}</span>
                          <PresetSelectOrCustom
                            value={t.transitDays}
                            options={transitOptions}
                            isEn={isEn}
                            placeholder="ex: 8–12 jours"
                            onChange={(nextTr) => patchRow({ transitDays: nextTr })}
                          />
                        </div>

                        <div className="col-span-2 flex items-end sm:col-span-2">
                          <button
                            type="button"
                            onClick={() => setTariffs((p) => p.filter((_, i) => i !== idx))}
                            className="h-9 w-full rounded-xl border border-red-200 bg-white px-3 text-xs font-bold text-red-600 transition hover:bg-red-50 dark:border-red-900/40 dark:bg-[#091812]"
                          >
                            {isEn ? 'Remove' : 'Retirer'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── HOTEL ROOMS TARIFF GRID (Shared Dropdown + "+ Autre") ── */}
        {current.categoryKey === 'hotels' && current.accommodationProfile && (
          <div className="space-y-3 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/60 p-3.5 dark:border-[#223D32] dark:bg-[#091812] sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wide text-[#064E3B] dark:text-[#34D399]">
                {isEn ? `Room Tariffs (${hotelUnits.length})` : `Tarifs Chambres (${hotelUnits.length})`}
              </span>
              <button
                type="button"
                onClick={addHotelUnit}
                className="rounded-xl bg-[#064E3B] px-3.5 py-1.5 text-[11px] font-extrabold text-white"
              >
                + {isEn ? 'Add Room' : 'Ajouter chambre'}
              </button>
            </div>
            <div className="space-y-2.5">
              {hotelUnits.map((u, idx) => (
                <div
                  key={u.id}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-[#DCE5DD] bg-white p-3 sm:grid-cols-12 dark:border-[#223D32] dark:bg-[#0D2119]"
                >
                  <div className="space-y-1 sm:col-span-5">
                    <span className={LABEL_CLS}>{isEn ? 'Room Type' : 'Type de chambre'}</span>
                    <PresetSelectOrCustom
                      value={u.nameFr}
                      options={hotelRoomOptions}
                      isEn={isEn}
                      placeholder={isEn ? 'Room name…' : 'Nom de chambre…'}
                      onChange={(val) => {
                        const p = HOTEL_ROOM_PRESETS.find((r) => r.fr === val);
                        setHotelUnits((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, nameFr: val, nameEn: p?.en ?? val } : row))
                        );
                      }}
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-3">
                    <span className={LABEL_CLS}>{isEn ? 'Price (¥/night)' : 'Prix (¥/nuit)'}</span>
                    <input
                      type="number"
                      value={u.pricePerNightCny}
                      onChange={(e) =>
                        setHotelUnits((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, pricePerNightCny: Number(e.target.value) || 0 } : row))
                        )
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <span className={LABEL_CLS}>{isEn ? 'Area (m²)' : 'Surface (m²)'}</span>
                    <input
                      type="number"
                      value={u.areaSqm}
                      onChange={(e) =>
                        setHotelUnits((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, areaSqm: Number(e.target.value) || 20 } : row))
                        )
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div className="flex items-end sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => setHotelUnits((prev) => prev.filter((_, i) => i !== idx))}
                      className="h-9 w-full rounded-xl border border-red-200 px-2 text-xs font-bold text-red-600"
                    >
                      {isEn ? 'Remove' : 'Retirer'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── RESTAURANT MENU TARIFF GRID (Shared Dropdown + "+ Autre") ── */}
        {current.categoryKey === 'restaurants' && current.restaurantProfile && (
          <div className="space-y-3 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/60 p-3.5 dark:border-[#223D32] dark:bg-[#091812] sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wide text-[#064E3B] dark:text-[#34D399]">
                {isEn ? `Menu & Prices (${dishes.length})` : `Menu & Tarifs (${dishes.length})`}
              </span>
              <button
                type="button"
                onClick={addDishRow}
                className="rounded-xl bg-[#064E3B] px-3.5 py-1.5 text-[11px] font-extrabold text-white"
              >
                + {isEn ? 'Add Dish' : 'Ajouter un plat'}
              </button>
            </div>
            <div className="space-y-2.5">
              {dishes.map((d, idx) => (
                <div
                  key={d.id}
                  className="grid grid-cols-1 gap-2 rounded-xl border border-[#DCE5DD] bg-white p-3 sm:grid-cols-12 dark:border-[#223D32] dark:bg-[#0D2119]"
                >
                  <div className="space-y-1 sm:col-span-6">
                    <span className={LABEL_CLS}>{isEn ? 'Dish Name' : 'Plat / Menu'}</span>
                    <PresetSelectOrCustom
                      value={d.nameFr}
                      options={dishOptions}
                      isEn={isEn}
                      placeholder={isEn ? 'Dish name…' : 'Nom du plat…'}
                      onChange={(val) => {
                        const p = RESTAURANT_DISH_PRESETS.find((x) => x.fr === val);
                        setDishes((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, nameFr: val, nameEn: p?.en ?? val } : row))
                        );
                      }}
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-4">
                    <span className={LABEL_CLS}>{isEn ? 'Price (¥)' : 'Prix (¥)'}</span>
                    <input
                      type="number"
                      value={d.priceCny}
                      onChange={(e) =>
                        setDishes((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, priceCny: Number(e.target.value) || 0 } : row))
                        )
                      }
                      className={INPUT_CLS}
                    />
                  </div>
                  <div className="flex items-end sm:col-span-2">
                    <button
                      type="button"
                      onClick={() => setDishes((prev) => prev.filter((_, i) => i !== idx))}
                      className="h-9 w-full rounded-xl border border-red-200 px-2 text-xs font-bold text-red-600"
                    >
                      {isEn ? 'Remove' : 'Retirer'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Sourcing Commission % Self-Editor */}
        {current.categoryKey === 'sourcing' && (
          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1.5">
              <span className={LABEL_CLS}>Comm. Min %</span>
              <input type="number" value={commMin} onChange={(e) => setCommMin(e.target.value)} className={INPUT_CLS} />
            </label>
            <label className="space-y-1.5">
              <span className={LABEL_CLS}>Comm. Max %</span>
              <input type="number" value={commMax} onChange={(e) => setCommMax(e.target.value)} className={INPUT_CLS} />
            </label>
            <label className="space-y-1.5">
              <span className={LABEL_CLS}>Audit QC (¥)</span>
              <input type="number" value={qcFee} onChange={(e) => setQcFee(e.target.value)} className={INPUT_CLS} />
            </label>
          </div>
        )}

        {/* Interpreter Rates & Languages Self-Editor (Dropdown + Custom) */}
        {current.categoryKey === 'interpreters' && (
          <div className="space-y-3 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/60 p-4 dark:border-[#223D32] dark:bg-[#091812]">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className={LABEL_CLS}>{isEn ? 'Base city (¥/day)' : 'Tarif ville (¥/j)'}</span>
                <input type="number" value={dailyRate} onChange={(e) => setDailyRate(e.target.value)} className={INPUT_CLS} />
              </label>
              <label className="space-y-1">
                <span className={LABEL_CLS}>{isEn ? 'Out-of-city (+¥/day)' : 'Hors ville (+¥/j)'}</span>
                <input type="number" value={outCitySup} onChange={(e) => setOutCitySup(e.target.value)} className={INPUT_CLS} />
              </label>
            </div>
            <div className="space-y-2">
              <span className={LABEL_CLS}>{isEn ? 'Language Pairs' : 'Paires de langues'}</span>
              <div className="flex flex-wrap gap-1.5">
                {INTERPRETER_LANGUAGE_PRESETS.map((lp) => {
                  const active = langPairs.includes(lp);
                  return (
                    <button
                      key={lp}
                      type="button"
                      onClick={() =>
                        setLangPairs((prev) => (active ? prev.filter((x) => x !== lp) : [...prev, lp]))
                      }
                      className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                        active
                          ? 'bg-[#064E3B] text-white'
                          : 'border border-[#DCE5DD] bg-white text-[#0B1F17] dark:border-[#223D32] dark:bg-[#0D2119] dark:text-white'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {lp}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  value={customLang}
                  onChange={(e) => setCustomLang(e.target.value)}
                  placeholder={isEn ? 'Add custom language pair…' : 'Ajouter une autre paire…'}
                  className={INPUT_CLS}
                />
                <button
                  type="button"
                  onClick={() => {
                    const v = customLang.trim();
                    if (v && !langPairs.includes(v)) {
                      setLangPairs((prev) => [...prev, v]);
                      setCustomLang('');
                    }
                  }}
                  className="h-9 shrink-0 rounded-xl bg-[#064E3B] px-3 text-xs font-extrabold text-white"
                >
                  + {isEn ? 'Add' : 'Ajouter'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Portfolio Photo Uploader with ★ Cover Selector */}
        <div className="space-y-3 rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/60 p-4 dark:border-[#223D32] dark:bg-[#091812]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-black uppercase tracking-wide text-[#0B1F17] dark:text-white">
              {`Portfolio Photos (${photos.length}/12)`}
            </p>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#064E3B] px-3.5 py-2 text-xs font-extrabold text-white transition hover:bg-[#053D2E]">
              <span>
                {photoUploading
                  ? isEn ? 'Uploading…' : 'Import…'
                  : isEn ? 'Upload Photos' : 'Importer des photos'}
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
                    <img src={url} alt={`Portfolio ${idx + 1}`} className="h-full w-full object-cover" />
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
              ? isEn ? 'Saving…' : 'Enregistrement…'
              : isEn ? 'Save Changes' : 'Enregistrer les modifications'}
          </button>
        </div>
      </form>
    </div>
  );
}
