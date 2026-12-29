'use client';

import React, { useState } from 'react';
import {
  AFRICA_FREIGHT_COUNTRIES,
  CUSTOM_PRESET_VALUE,
  FREIGHT_PRODUCT_PRESETS,
  FREIGHT_TRANSIT_PRESETS,
  WAREHOUSE_CITY_OPTIONS,
  findAfricaFreightCountry
} from '@afrolink/config/tariff-presets';
import type {
  FreightCorridor,
  FreightCurrency,
  FreightMode,
  FreightProfile,
  FreightTariffItem,
  FreightUnit,
  InterpreterMission,
  InterpreterMissionKey,
  InterpreterProfile,
  SourcingProfile,
  SourcingService,
  SourcingServiceKey
} from '@afrolink/schemas';

const INPUT_CLS =
  'h-9 w-full min-w-0 rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]';
const LABEL_CLS =
  'block truncate whitespace-nowrap text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]';

const PRODUCT_TYPE_OPTIONS = FREIGHT_PRODUCT_PRESETS;
const TRANSIT_DURATION_OPTIONS = FREIGHT_TRANSIT_PRESETS;
const findAfricaCountry = findAfricaFreightCountry;

function AdminPresetSelectOrCustom({
  value,
  options,
  placeholder,
  onChange
}: {
  value: string;
  options: Array<{ value: string; label: string }>;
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
          title="Back to list"
          className="h-9 shrink-0 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-2 text-[11px] font-extrabold text-[#064E3B] dark:border-[#223D32] dark:bg-[#132A20] dark:text-[#34D399]"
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
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
      <option value={CUSTOM_PRESET_VALUE}>+ Custom (add new name)…</option>
    </select>
  );
}

function parseCorridorCityList(portOrHub: string): string[] {
  return portOrHub
    .split(/\s*(?:&|,|\/|\+| et )\s*/i)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);
}

const ALL_FREIGHT_MODES: ReadonlyArray<{ key: FreightMode; label: string }> = [
  { key: 'sea_lcl', label: 'Maritime LCL' },
  { key: 'air_cargo', label: 'Air Cargo' },
  { key: 'express', label: 'Express' }
];

const SOURCING_SERVICE_KEYS: ReadonlyArray<{ key: SourcingServiceKey; label: string }> = [
  { key: 'factory_search', label: 'Factory Search' },
  { key: 'negotiation_samples', label: 'Negotiation & Samples' },
  { key: 'qc_inspection', label: 'Pre-Shipment QC' },
  { key: 'container_loading', label: 'Container Loading' },
  { key: 'oem_branding', label: 'OEM / Private Label' }
];

const INTERPRETER_MISSION_KEYS: ReadonlyArray<{ key: InterpreterMissionKey; label: string }> = [
  { key: 'canton_fair', label: 'Canton Fair / Trade Show' },
  { key: 'market_tour', label: 'Wholesale Market Tour' },
  { key: 'factory_visit', label: 'Factory Visit' },
  { key: 'technical_negotiation', label: 'Technical Negotiation' }
];

const GUANGDONG_CITY_PRESETS = [
  'Guangzhou',
  'Foshan',
  'Shenzhen',
  'Dongguan',
  'Zhongshan',
  'Zhaoqing',
  'Yiwu'
] as const;

const LANGUAGE_PAIR_PRESETS = [
  'FR ↔ 中文',
  'EN ↔ 中文',
  'AR ↔ 中文',
  'PT ↔ 中文',
  'SW ↔ 中文',
  'FR ↔ EN'
] as const;

const SOURCING_SECTOR_PRESETS = [
  'Mobilier',
  'Textile & Mode',
  'Électronique',
  'Quincaillerie',
  'Cosmétiques',
  'Solaire & Énergie',
  'Éclairage',
  'Matériaux BTP',
  'Pièces Auto'
] as const;

function AdminMultiChipSelector({
  label,
  values,
  presets,
  placeholder,
  maxItems = 10,
  maxLength = 48,
  onChange
}: {
  label: string;
  values: string[];
  presets: readonly string[];
  placeholder: string;
  maxItems?: number;
  maxLength?: number;
  onChange: (next: string[]) => void;
}) {
  const [draft, setDraft] = useState('');
  const allOptions = Array.from(new Set([...presets, ...values]));

  const toggle = (item: string) => {
    const exists = values.includes(item);
    if (exists) {
      if (values.length <= 1) return;
      onChange(values.filter((v) => v !== item));
    } else {
      if (values.length >= maxItems) return;
      onChange([...values, item]);
    }
  };

  const addCustom = () => {
    const clean = draft.trim().slice(0, maxLength);
    if (!clean || values.length >= maxItems) return;
    if (!values.includes(clean)) {
      onChange([...values, clean]);
    }
    setDraft('');
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className={LABEL_CLS}>{label}</span>
        <span className="text-[10px] font-bold text-[#5F6E66] dark:text-[#8FA49A]">
          {values.length}/{maxItems}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {allOptions.map((item) => {
          const active = values.includes(item);
          return (
            <button
              key={item}
              type="button"
              onClick={() => toggle(item)}
              className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                active
                  ? 'border-[#064E3B] bg-[#064E3B] text-white dark:border-[#10B981] dark:bg-[#10B981] dark:text-[#04140E]'
                  : 'border-[#DCE5DD] bg-white text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
              }`}
            >
              {active ? `✓ ${item}` : item}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={draft}
          maxLength={maxLength}
          disabled={values.length >= maxItems}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addCustom();
            }
          }}
          placeholder={values.length >= maxItems ? `Limit ${maxItems} reached` : placeholder}
          className={INPUT_CLS}
        />
        <button
          type="button"
          disabled={values.length >= maxItems}
          onClick={addCustom}
          className="h-9 shrink-0 rounded-xl border border-[#DCE5DD] bg-[#F3F5EE] px-3 text-[11px] font-extrabold text-[#064E3B] transition hover:border-[#064E3B] disabled:opacity-45 dark:border-[#223D32] dark:bg-[#132A20] dark:text-[#34D399]"
        >
          + Add
        </button>
      </div>
    </div>
  );
}

export function createDefaultFreightProfile(): FreightProfile {
  return {
    modes: ['sea_lcl', 'air_cargo'],
    currency: 'USD',
    ddpAvailable: true,
    freeStorageDays: 15,
    minWeightKg: 5,
    minVolumeCbm: 0.5,
    docFeeUsd: 35,
    warehouseCity: 'Guangzhou (Baiyun)',
    acceptedGoods: ['Textile & Mode', 'Quincaillerie', 'Mobilier'],
    restrictedGoods: ['Liquides inflammables', 'Contrefaçons'],
    corridors: [
      {
        countryCode: 'SN',
        countryNameFr: 'Sénégal',
        countryNameEn: 'Senegal',
        portOrHub: 'Dakar',
        seaUsdPerCbm: 230,
        airUsdPerKg: 10.5,
        seaTransitDays: '35–42j',
        airTransitDays: '6–9j',
        frequencyFr: 'Hebdomadaire',
        frequencyEn: 'Weekly',
        directRoute: true
      }
    ],
    tariffGrid: [],
    africaOffices: []
  };
}

export function createDefaultSourcingProfile(): SourcingProfile {
  return {
    sectors: ['Mobilier', 'Textile & Mode'],
    citiesCovered: ['Guangzhou', 'Foshan'],
    minOrderUsd: 2000,
    commissionPercentMin: 3,
    commissionPercentMax: 5,
    qcInspectionFeeCny: 800,
    containerLoadingFeeCny: 600,
    factoryAuditAvailable: true,
    sampleConsolidationAvailable: true,
    services: [
      {
        id: 'svc-1',
        key: 'factory_search',
        nameFr: 'Recherche Usines Certifiées',
        nameEn: 'Verified Factory Search',
        pricingLabelFr: '3–5 % valeur commande',
        pricingLabelEn: '3–5% order value',
        turnaroundFr: '3–5 jours',
        turnaroundEn: '3–5 days'
      }
    ]
  };
}

export function createDefaultInterpreterProfile(): InterpreterProfile {
  return {
    languagePairs: ['FR ↔ 中文', 'EN ↔ 中文'],
    dailyRateCny: 650,
    outOfCitySupplementCny: 200,
    baseCity: 'Guangzhou',
    citiesCovered: ['Guangzhou', 'Foshan', 'Shenzhen'],
    specialties: ['Foire de Canton', 'Négociation grossistes'],
    yearsExperience: 5,
    standardHoursPerDay: 8,
    cantonFairExperienced: true,
    missions: [
      {
        id: 'ms-1',
        key: 'market_tour',
        nameFr: 'Tournée Marchés (1 jour)',
        nameEn: 'Wholesale Market Tour',
        rateCny: 650,
        hoursIncluded: 8
      }
    ]
  };
}

/* ─────────────────────────── Freight Editor ─────────────────────────── */

export function AdminFreightProfileEditor({
  value,
  onChange
}: {
  value: FreightProfile;
  onChange: (next: FreightProfile) => void;
}) {
  const toggleMode = (mode: FreightMode) => {
    const has = value.modes.includes(mode);
    const nextModes = has ? value.modes.filter((m) => m !== mode) : [...value.modes, mode];
    if (nextModes.length === 0) return;
    onChange({ ...value, modes: nextModes });
  };

  const updateCorridor = (idx: number, patch: Partial<FreightCorridor>) => {
    const next = value.corridors.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    onChange({ ...value, corridors: next });
  };

  const addCorridor = () => {
    onChange({
      ...value,
      corridors: [
        ...value.corridors,
        {
          countryCode: 'CI',
          countryNameFr: "Côte d'Ivoire",
          countryNameEn: "Côte d'Ivoire",
          portOrHub: 'Abidjan',
          seaUsdPerCbm: 240,
          airUsdPerKg: 10.8,
          seaTransitDays: '36–44j',
          airTransitDays: '6–9j',
          frequencyFr: 'Hebdomadaire',
          frequencyEn: 'Weekly',
          directRoute: true
        }
      ]
    });
  };

  const removeCorridor = (idx: number) => {
    onChange({ ...value, corridors: value.corridors.filter((_, i) => i !== idx) });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#0D1E17]">
        <p className="mb-2 text-xs font-black text-[#064E3B] dark:text-[#34D399]">
          Transport Modes & Warehouse Rules
        </p>

        <div className="mb-3 flex flex-wrap gap-1.5">
          {ALL_FREIGHT_MODES.map((m) => {
            const active = value.modes.includes(m.key);
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => toggleMode(m.key)}
                className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                  active
                    ? 'bg-[#064E3B] text-white'
                    : 'border border-[#DCE5DD] bg-white text-[#4B5B53] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#C2D1C9]'
                }`}
              >
                {m.label}
              </button>
            );
          })}
          <label className="ml-auto inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
            <input
              type="checkbox"
              checked={value.ddpAvailable}
              onChange={(e) => onChange({ ...value, ddpAvailable: e.target.checked })}
              className="accent-[#064E3B]"
            />
            DDP Customs Included
          </label>
        </div>

        <div className="grid grid-cols-2 items-end gap-2.5 sm:grid-cols-5">
          <label className="min-w-0 space-y-1">
            <span className={LABEL_CLS}>Currency</span>
            <select
              value={value.currency ?? 'USD'}
              onChange={(e) => onChange({ ...value, currency: e.target.value as FreightCurrency })}
              className={INPUT_CLS}
            >
              <option value="USD">USD ($)</option>
              <option value="XAF">FCFA (XAF)</option>
              <option value="XOF">FCFA (XOF)</option>
              <option value="CNY">RMB (¥)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </label>
          <label className="min-w-0 space-y-1">
            <span className={LABEL_CLS}>Warehouse</span>
            <select
              value={
                WAREHOUSE_CITY_OPTIONS.includes(value.warehouseCity)
                  ? value.warehouseCity
                  : value.warehouseCity || WAREHOUSE_CITY_OPTIONS[0]
              }
              onChange={(e) => onChange({ ...value, warehouseCity: e.target.value })}
              className={INPUT_CLS}
            >
              {!WAREHOUSE_CITY_OPTIONS.includes(value.warehouseCity) && value.warehouseCity ? (
                <option value={value.warehouseCity}>{value.warehouseCity}</option>
              ) : null}
              {WAREHOUSE_CITY_OPTIONS.map((wh) => (
                <option key={wh} value={wh}>
                  {wh}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 space-y-1">
            <span className={LABEL_CLS}>Free Storage (d)</span>
            <input
              type="number"
              value={value.freeStorageDays}
              onChange={(e) => onChange({ ...value, freeStorageDays: Number(e.target.value) || 0 })}
              className={INPUT_CLS}
            />
          </label>
          <label className="min-w-0 space-y-1">
            <span className={LABEL_CLS}>Min CBM</span>
            <input
              type="number"
              step="0.1"
              value={value.minVolumeCbm}
              onChange={(e) => onChange({ ...value, minVolumeCbm: Number(e.target.value) || 0.5 })}
              className={INPUT_CLS}
            />
          </label>
          <label className="min-w-0 space-y-1">
            <span className={LABEL_CLS}>Doc Fee ($)</span>
            <input
              type="number"
              value={value.docFeeUsd}
              onChange={(e) => onChange({ ...value, docFeeUsd: Number(e.target.value) || 0 })}
              className={INPUT_CLS}
            />
          </label>
        </div>

        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
          <label className="space-y-1">
            <span className={LABEL_CLS}>Accepted Goods (comma-separated)</span>
            <input
              value={value.acceptedGoods.join(', ')}
              onChange={(e) =>
                onChange({
                  ...value,
                  acceptedGoods: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                })
              }
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className={LABEL_CLS}>Restricted Goods (comma-separated)</span>
            <input
              value={value.restrictedGoods.join(', ')}
              onChange={(e) =>
                onChange({
                  ...value,
                  restrictedGoods: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                })
              }
              className={INPUT_CLS}
            />
          </label>
        </div>
      </div>

      {/* Corridors */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-black text-[#0B1F17] dark:text-[#F3F6F1]">
            Africa Corridors ({value.corridors.length})
          </p>
          <button
            type="button"
            onClick={addCorridor}
            className="rounded-lg bg-[#064E3B] px-3 py-1 text-[11px] font-extrabold text-white"
          >
            + Add Corridor
          </button>
        </div>

        {value.corridors.map((c, idx) => {
          const preset = findAfricaCountry(c.countryCode);
          const selectedCities = parseCorridorCityList(c.portOrHub);
          const availableCities = preset ? [...preset.cities] : selectedCities;
          const toggleCorridorCity = (cityName: string) => {
            const exists = selectedCities.includes(cityName);
            let nextList: string[];
            if (exists) {
              if (selectedCities.length === 1) return; // keep at least 1 city
              nextList = selectedCities.filter((x) => x !== cityName);
            } else {
              if (selectedCities.length >= 3) return; // max 3 cities per country
              nextList = [...selectedCities, cityName];
            }
            updateCorridor(idx, { portOrHub: nextList.join(' & ') });
          };

          return (
            <div
              key={`${c.countryCode}-${idx}`}
              className="space-y-2.5 rounded-2xl border border-[#DCE5DD] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D1E17]"
            >
              <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-12">
                <label className="min-w-0 space-y-1 sm:col-span-4">
                  <span className={LABEL_CLS}>Country</span>
                  <select
                    value={preset ? preset.iso : c.countryCode}
                    onChange={(e) => {
                      const nextPreset = findAfricaCountry(e.target.value);
                      if (nextPreset) {
                        updateCorridor(idx, {
                          countryCode: nextPreset.iso,
                          countryNameFr: nextPreset.nameFr,
                          countryNameEn: nextPreset.nameEn,
                          currency: nextPreset.currency,
                          portOrHub: nextPreset.cities.slice(0, 2).join(' & ')
                        });
                      }
                    }}
                    className={INPUT_CLS}
                  >
                    {!preset ? (
                      <option value={c.countryCode}>
                        {c.countryNameEn || c.countryNameFr} ({c.countryCode})
                      </option>
                    ) : null}
                    {AFRICA_FREIGHT_COUNTRIES.map((ac) => (
                      <option key={ac.iso} value={ac.iso}>
                        {ac.nameEn} ({ac.iso})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="min-w-0 space-y-1 sm:col-span-2">
                  <span className={LABEL_CLS}>Currency</span>
                  <select
                    value={c.currency ?? value.currency ?? 'USD'}
                    onChange={(e) =>
                      updateCorridor(idx, { currency: e.target.value as FreightCurrency })
                    }
                    className={INPUT_CLS}
                  >
                    <option value="USD">USD</option>
                    <option value="XAF">XAF</option>
                    <option value="XOF">XOF</option>
                    <option value="CNY">CNY</option>
                    <option value="EUR">EUR</option>
                  </select>
                </label>

                <label className="min-w-0 space-y-1 sm:col-span-2">
                  <span className={LABEL_CLS}>Sea / CBM</span>
                  <input
                    type="number"
                    value={c.seaRatePerCbm ?? c.seaUsdPerCbm ?? ''}
                    onChange={(e) =>
                      updateCorridor(idx, {
                        seaRatePerCbm: e.target.value ? Number(e.target.value) : undefined
                      })
                    }
                    className={INPUT_CLS}
                  />
                </label>

                <label className="min-w-0 space-y-1 sm:col-span-2">
                  <span className={LABEL_CLS}>Air / kg</span>
                  <input
                    type="number"
                    step="0.5"
                    value={c.airRatePerKg ?? c.airUsdPerKg ?? ''}
                    onChange={(e) =>
                      updateCorridor(idx, {
                        airRatePerKg: e.target.value ? Number(e.target.value) : undefined
                      })
                    }
                    className={INPUT_CLS}
                  />
                </label>

                <div className="flex items-end justify-end sm:col-span-2">
                  <button
                    type="button"
                    onClick={() => removeCorridor(idx)}
                    className="h-9 w-full rounded-xl border border-red-200 px-2.5 text-[11px] font-bold text-red-600 transition hover:bg-red-50 dark:border-red-900/40 dark:hover:bg-red-950/30"
                  >
                    Remove
                  </button>
                </div>
              </div>

              {/* Max 3 Cities selector for this country */}
              <div className="flex flex-wrap items-center gap-1.5 border-t border-[#F3F5EE] pt-2 dark:border-[#1E352B]">
                <span className="mr-1 text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]">
                  Cities (max 3):
                </span>
                {availableCities.map((cityName) => {
                  const active = selectedCities.includes(cityName);
                  return (
                    <button
                      key={`${c.countryCode}-city-${cityName}`}
                      type="button"
                      onClick={() => toggleCorridorCity(cityName)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                        active
                          ? 'bg-[#064E3B] text-white'
                          : 'border border-[#DCE5DD] bg-[#F3F5EE] text-[#4B5B53] hover:border-[#064E3B] dark:border-[#223D32] dark:bg-[#091812] dark:text-[#9BB0A5]'
                      }`}
                    >
                      {active ? '✓ ' : '+ '}
                      {cityName}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Product × Mode × Unit × Currency Tariff Grid */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-black text-[#0B1F17] dark:text-[#F3F6F1]">
            Product Tariff Grid ({(value.tariffGrid ?? []).length}) · {value.currency ?? 'USD'}
          </p>
          <button
            type="button"
            onClick={() =>
              onChange({
                ...value,
                tariffGrid: [
                  ...(value.tariffGrid ?? []),
                  {
                    id: `tg-${Date.now()}`,
                    productCategoryFr: 'Colis standard',
                    productCategoryEn: 'Standard parcel',
                    mode: 'air_cargo',
                    unit: 'kg',
                    price: value.currency === 'XAF' || value.currency === 'XOF' ? 10500 : 16,
                    currency: value.currency ?? 'USD',
                    transitDays: '10–14 jours'
                  }
                ]
              })
            }
            className="rounded-lg bg-[#064E3B] px-3 py-1 text-[11px] font-extrabold text-white"
          >
            + Add Product Tariff
          </button>
        </div>

        {(value.tariffGrid ?? []).map((t: FreightTariffItem, idx: number) => {
          const defaultIso = value.corridors[0]?.countryCode ?? 'CD';
          const activeIso = t.countryCode ?? defaultIso;
          const countryPreset = findAfricaCountry(activeIso);
          const matchedCorridor = value.corridors.find((c) => c.countryCode === activeIso);
          const cityOptions = matchedCorridor
            ? parseCorridorCityList(matchedCorridor.portOrHub)
            : countryPreset
              ? [...countryPreset.cities]
              : [];
          const rowCurrency = matchedCorridor?.currency ?? countryPreset?.currency ?? value.currency ?? 'USD';

          const patchTariff = (patch: Partial<FreightTariffItem>) =>
            onChange({
              ...value,
              tariffGrid: (value.tariffGrid ?? []).map((row, i) => (i === idx ? { ...row, ...patch } : row))
            });

          return (
            <div
              key={t.id}
              className="space-y-2 rounded-2xl border border-[#DCE5DD] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D1E17]"
            >
              {/* Row 1: Country · City · Product Type (cleanly aligned) */}
              <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-12">
                <label className="min-w-0 space-y-1 sm:col-span-3">
                  <span className={LABEL_CLS}>Country</span>
                  <select
                    value={activeIso}
                    onChange={(e) => {
                      const nextIso = e.target.value;
                      const nextPreset = findAfricaCountry(nextIso);
                      const nextCorr = value.corridors.find((c) => c.countryCode === nextIso);
                      const firstCity = nextCorr
                        ? parseCorridorCityList(nextCorr.portOrHub)[0]
                        : nextPreset?.cities[0];
                      patchTariff({
                        countryCode: nextIso,
                        city: firstCity,
                        currency: nextCorr?.currency ?? nextPreset?.currency ?? value.currency ?? 'USD'
                      });
                    }}
                    className={INPUT_CLS}
                  >
                    {AFRICA_FREIGHT_COUNTRIES.map((ac) => (
                      <option key={`tf-c-${ac.iso}`} value={ac.iso}>
                        {ac.nameEn} ({ac.iso})
                      </option>
                    ))}
                  </select>
                </label>

                <div className="min-w-0 space-y-1 sm:col-span-3">
                  <span className={LABEL_CLS}>City</span>
                  <AdminPresetSelectOrCustom
                    value={t.city ?? cityOptions[0] ?? ''}
                    options={cityOptions.map((c) => ({ value: c, label: c }))}
                    placeholder="Custom city…"
                    onChange={(nextCity) => patchTariff({ city: nextCity || undefined })}
                  />
                </div>

                <div className="min-w-0 space-y-1 sm:col-span-6">
                  <span className={LABEL_CLS}>Product Type</span>
                  <AdminPresetSelectOrCustom
                    value={t.productCategoryFr}
                    options={PRODUCT_TYPE_OPTIONS.map((p) => ({ value: p.fr, label: p.en }))}
                    placeholder="Custom product name…"
                    onChange={(nextFr) => {
                      const picked = PRODUCT_TYPE_OPTIONS.find((p) => p.fr === nextFr);
                      patchTariff({
                        productCategoryFr: nextFr,
                        productCategoryEn: picked?.en ?? nextFr
                      });
                    }}
                  />
                </div>
              </div>

              {/* Row 2: Mode · Unit · Price · Transit · Remove (perfectly aligned) */}
              <div className="grid grid-cols-2 items-end gap-2 sm:grid-cols-12">
                <label className="min-w-0 space-y-1 sm:col-span-3">
                  <span className={LABEL_CLS}>Mode</span>
                  <select
                    value={t.mode}
                    onChange={(e) => patchTariff({ mode: e.target.value as FreightMode })}
                    className={INPUT_CLS}
                  >
                    <option value="air_cargo">Air Cargo</option>
                    <option value="express">Express</option>
                    <option value="sea_lcl">Sea LCL</option>
                  </select>
                </label>

                <label className="min-w-0 space-y-1 sm:col-span-2">
                  <span className={LABEL_CLS}>Unit</span>
                  <select
                    value={t.unit}
                    onChange={(e) => patchTariff({ unit: e.target.value as FreightUnit })}
                    className={INPUT_CLS}
                  >
                    <option value="kg">kg</option>
                    <option value="cbm">CBM</option>
                    <option value="piece">piece</option>
                    <option value="carton">carton</option>
                  </select>
                </label>

                <label className="min-w-0 space-y-1 sm:col-span-2">
                  <span className={LABEL_CLS}>Price ({rowCurrency})</span>
                  <input
                    type="number"
                    value={t.price}
                    onChange={(e) =>
                      patchTariff({ price: Number(e.target.value) || 0, currency: rowCurrency })
                    }
                    className={INPUT_CLS}
                  />
                </label>

                <div className="min-w-0 space-y-1 sm:col-span-3">
                  <span className={LABEL_CLS}>Transit</span>
                  <AdminPresetSelectOrCustom
                    value={t.transitDays}
                    options={TRANSIT_DURATION_OPTIONS.map((tr) => ({ value: tr, label: tr }))}
                    placeholder="e.g. 8–12 days"
                    onChange={(nextTr) => patchTariff({ transitDays: nextTr })}
                  />
                </div>

                <div className="flex items-end justify-end sm:col-span-2">
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...value,
                        tariffGrid: (value.tariffGrid ?? []).filter((_, i) => i !== idx)
                      })
                    }
                    className="h-9 w-full rounded-xl border border-red-200 px-2.5 text-[11px] font-bold text-red-600 transition hover:bg-red-50 dark:border-red-900/40 dark:hover:bg-red-950/30"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────── Sourcing Editor ─────────────────────────── */

export function AdminSourcingProfileEditor({
  value,
  onChange
}: {
  value: SourcingProfile;
  onChange: (next: SourcingProfile) => void;
}) {
  const updateService = (idx: number, patch: Partial<SourcingService>) => {
    onChange({
      ...value,
      services: value.services.map((s, i) => (i === idx ? { ...s, ...patch } : s))
    });
  };

  const addService = () => {
    onChange({
      ...value,
      services: [
        ...value.services,
        {
          id: `svc-${Date.now()}`,
          key: 'qc_inspection',
          nameFr: 'Inspection QC Avant Embarquement',
          nameEn: 'Pre-Shipment QC Audit',
          pricingLabelFr: '¥800 / visite',
          pricingLabelEn: '¥800 / visit',
          turnaroundFr: '24h',
          turnaroundEn: '24h'
        }
      ]
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#0D1E17]">
        <p className="mb-2 text-xs font-black text-[#064E3B] dark:text-[#34D399]">
          Sourcing Fees, Sectors & QC Capabilities
        </p>
        <div className="grid grid-cols-2 items-end gap-2.5 sm:grid-cols-5">
          <label className="space-y-1">
            <span className={LABEL_CLS}>Min Order ($ USD)</span>
            <input
              type="number"
              value={value.minOrderUsd}
              onChange={(e) => onChange({ ...value, minOrderUsd: Number(e.target.value) || 1000 })}
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className={LABEL_CLS}>Comm. Min %</span>
            <input
              type="number"
              value={value.commissionPercentMin}
              onChange={(e) =>
                onChange({ ...value, commissionPercentMin: Number(e.target.value) || 0 })
              }
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className={LABEL_CLS}>Comm. Max %</span>
            <input
              type="number"
              value={value.commissionPercentMax}
              onChange={(e) =>
                onChange({ ...value, commissionPercentMax: Number(e.target.value) || 0 })
              }
              className={INPUT_CLS}
            />
          </label>
          <label className="min-w-0 space-y-1">
            <span className={LABEL_CLS}>QC Fee (¥ CNY)</span>
            <input
              type="number"
              value={value.qcInspectionFeeCny}
              onChange={(e) =>
                onChange({ ...value, qcInspectionFeeCny: Number(e.target.value) || 500 })
              }
              className={INPUT_CLS}
            />
          </label>
          <label className="min-w-0 space-y-1">
            <span className={LABEL_CLS}>Container Loading (¥)</span>
            <input
              type="number"
              value={value.containerLoadingFeeCny ?? 0}
              onChange={(e) =>
                onChange({
                  ...value,
                  containerLoadingFeeCny: Number(e.target.value) || undefined
                })
              }
              className={INPUT_CLS}
            />
          </label>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <AdminMultiChipSelector
            label="Product Sectors"
            values={value.sectors}
            presets={SOURCING_SECTOR_PRESETS}
            placeholder="Add custom sector…"
            onChange={(next) => onChange({ ...value, sectors: next })}
          />
          <AdminMultiChipSelector
            label="Cities Covered"
            values={value.citiesCovered}
            presets={GUANGDONG_CITY_PRESETS}
            placeholder="Add custom city…"
            onChange={(next) => onChange({ ...value, citiesCovered: next })}
          />
        </div>

        <div className="mt-2.5 flex flex-wrap gap-4 text-xs font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
          <label className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={value.factoryAuditAvailable}
              onChange={(e) => onChange({ ...value, factoryAuditAvailable: e.target.checked })}
              className="accent-[#064E3B]"
            />
            Factory Audit / QC Available
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={value.sampleConsolidationAvailable}
              onChange={(e) =>
                onChange({ ...value, sampleConsolidationAvailable: e.target.checked })
              }
              className="accent-[#064E3B]"
            />
            Sample Consolidation
          </label>
        </div>
      </div>

      {/* Services */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-black text-[#0B1F17] dark:text-[#F3F6F1]">
            Services & Pricing ({value.services.length})
          </p>
          <button
            type="button"
            onClick={addService}
            className="rounded-lg bg-[#064E3B] px-3 py-1 text-[11px] font-extrabold text-white"
          >
            + Add Service
          </button>
        </div>

        {value.services.map((svc, idx) => (
          <div
            key={svc.id}
            className="grid grid-cols-1 items-end gap-2 rounded-2xl border border-[#DCE5DD] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D1E17] sm:grid-cols-12"
          >
            <label className="min-w-0 space-y-0.5 sm:col-span-3">
              <span className={LABEL_CLS}>Type</span>
              <select
                value={svc.key}
                onChange={(e) => updateService(idx, { key: e.target.value as SourcingServiceKey })}
                className={INPUT_CLS}
              >
                {SOURCING_SERVICE_KEYS.map((sk) => (
                  <option key={sk.key} value={sk.key}>
                    {sk.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 space-y-0.5 sm:col-span-3">
              <span className={LABEL_CLS}>Title</span>
              <input
                value={svc.nameFr}
                onChange={(e) => updateService(idx, { nameFr: e.target.value, nameEn: e.target.value })}
                className={INPUT_CLS}
              />
            </label>
            <label className="min-w-0 space-y-0.5 sm:col-span-3">
              <span className={LABEL_CLS}>Pricing Label</span>
              <input
                value={svc.pricingLabelFr}
                onChange={(e) =>
                  updateService(idx, {
                    pricingLabelFr: e.target.value,
                    pricingLabelEn: e.target.value
                  })
                }
                className={INPUT_CLS}
              />
            </label>
            <label className="min-w-0 space-y-0.5 sm:col-span-2">
              <span className={LABEL_CLS}>Turnaround</span>
              <input
                value={svc.turnaroundFr ?? ''}
                placeholder="48h / 3-5j"
                onChange={(e) =>
                  updateService(idx, {
                    turnaroundFr: e.target.value,
                    turnaroundEn: e.target.value
                  })
                }
                className={INPUT_CLS}
              />
            </label>
            <div className="flex items-end justify-end sm:col-span-1">
              <button
                type="button"
                onClick={() =>
                  onChange({ ...value, services: value.services.filter((_, i) => i !== idx) })
                }
                className="h-9 rounded-xl border border-red-200 px-2.5 text-[11px] font-bold text-red-600 dark:border-red-900/60 dark:text-red-400"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────── Interpreter Editor ─────────────────────────── */

export function AdminInterpreterProfileEditor({
  value,
  onChange
}: {
  value: InterpreterProfile;
  onChange: (next: InterpreterProfile) => void;
}) {
  const updateMission = (idx: number, patch: Partial<InterpreterMission>) => {
    onChange({
      ...value,
      missions: value.missions.map((m, i) => (i === idx ? { ...m, ...patch } : m))
    });
  };

  const addMission = () => {
    onChange({
      ...value,
      missions: [
        ...value.missions,
        {
          id: `ms-${Date.now()}`,
          key: 'factory_visit',
          nameFr: 'Visite Usine Guangdong',
          nameEn: 'Guangdong Factory Visit',
          rateCny: 750,
          hoursIncluded: 8
        }
      ]
    });
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[#DCE5DD] bg-[#F3F5EE]/70 p-3.5 dark:border-[#223D32] dark:bg-[#0D1E17]">
        <p className="mb-2 text-xs font-black text-[#064E3B] dark:text-[#34D399]">
          Languages, Daily Rates & Coverage
        </p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <label className="space-y-1">
            <span className={LABEL_CLS}>Daily Rate (¥ CNY)</span>
            <input
              type="number"
              value={value.dailyRateCny}
              onChange={(e) => onChange({ ...value, dailyRateCny: Number(e.target.value) || 500 })}
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className={LABEL_CLS}>Out-of-City +¥/j</span>
            <input
              type="number"
              value={value.outOfCitySupplementCny}
              onChange={(e) =>
                onChange({ ...value, outOfCitySupplementCny: Number(e.target.value) || 0 })
              }
              className={INPUT_CLS}
            />
          </label>
          <label className="min-w-0 space-y-1">
            <span className={LABEL_CLS}>Base City</span>
            <AdminPresetSelectOrCustom
              value={value.baseCity}
              options={GUANGDONG_CITY_PRESETS.map((c) => ({ value: c, label: c }))}
              placeholder="City name…"
              onChange={(nextVal) => onChange({ ...value, baseCity: nextVal })}
            />
          </label>
          <label className="min-w-0 space-y-1">
            <span className={LABEL_CLS}>Years Exp.</span>
            <input
              type="number"
              value={value.yearsExperience}
              onChange={(e) =>
                onChange({ ...value, yearsExperience: Number(e.target.value) || 1 })
              }
              className={INPUT_CLS}
            />
          </label>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <AdminMultiChipSelector
            label="Language Pairs"
            values={value.languagePairs}
            presets={LANGUAGE_PAIR_PRESETS}
            placeholder="e.g. ES ↔ 中文"
            onChange={(next) => onChange({ ...value, languagePairs: next })}
          />
          <AdminMultiChipSelector
            label="Cities Covered"
            values={value.citiesCovered}
            presets={GUANGDONG_CITY_PRESETS}
            placeholder="Add custom city…"
            onChange={(next) => onChange({ ...value, citiesCovered: next })}
          />
        </div>

        <label className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold text-[#0B1F17] dark:text-[#F3F6F1]">
          <input
            type="checkbox"
            checked={value.cantonFairExperienced}
            onChange={(e) => onChange({ ...value, cantonFairExperienced: e.target.checked })}
            className="accent-[#064E3B]"
          />
          Canton Fair Experienced
        </label>
      </div>

      {/* Missions */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-black text-[#0B1F17] dark:text-[#F3F6F1]">
            Missions & Daily Rates ({value.missions.length})
          </p>
          <button
            type="button"
            onClick={addMission}
            className="rounded-lg bg-[#064E3B] px-3 py-1 text-[11px] font-extrabold text-white"
          >
            + Add Mission
          </button>
        </div>

        {value.missions.map((m, idx) => (
          <div
            key={m.id}
            className="grid grid-cols-1 items-end gap-2 rounded-2xl border border-[#DCE5DD] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D1E17] sm:grid-cols-12"
          >
            <label className="min-w-0 space-y-0.5 sm:col-span-3">
              <span className={LABEL_CLS}>Mission Type</span>
              <select
                value={m.key}
                onChange={(e) =>
                  updateMission(idx, { key: e.target.value as InterpreterMissionKey })
                }
                className={INPUT_CLS}
              >
                {INTERPRETER_MISSION_KEYS.map((mk) => (
                  <option key={mk.key} value={mk.key}>
                    {mk.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="min-w-0 space-y-0.5 sm:col-span-4">
              <span className={LABEL_CLS}>Label</span>
              <input
                value={m.nameFr}
                onChange={(e) => updateMission(idx, { nameFr: e.target.value, nameEn: e.target.value })}
                className={INPUT_CLS}
              />
            </label>
            <label className="min-w-0 space-y-0.5 sm:col-span-2">
              <span className={LABEL_CLS}>Rate (¥/day)</span>
              <input
                type="number"
                value={m.rateCny}
                onChange={(e) => updateMission(idx, { rateCny: Number(e.target.value) || 500 })}
                className={INPUT_CLS}
              />
            </label>
            <label className="min-w-0 space-y-0.5 sm:col-span-2">
              <span className={LABEL_CLS}>Hours</span>
              <input
                type="number"
                min={1}
                max={24}
                value={m.hoursIncluded}
                onChange={(e) =>
                  updateMission(idx, { hoursIncluded: Number(e.target.value) || 8 })
                }
                className={INPUT_CLS}
              />
            </label>
            <div className="flex items-end justify-end sm:col-span-1">
              <button
                type="button"
                onClick={() =>
                  onChange({ ...value, missions: value.missions.filter((_, i) => i !== idx) })
                }
                className="h-9 rounded-xl border border-red-200 px-2.5 text-[11px] font-bold text-red-600 dark:border-red-900/60 dark:text-red-400"
              >
                ✕
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
