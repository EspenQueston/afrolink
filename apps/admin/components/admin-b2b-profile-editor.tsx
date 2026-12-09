'use client';

import React from 'react';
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
  'w-full rounded-xl border border-[#DCE5DD] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B1F17] focus:border-[#064E3B] focus:outline-none dark:border-[#223D32] dark:bg-[#091812] dark:text-[#F3F6F1]';
const LABEL_CLS =
  'block text-[10px] font-extrabold uppercase tracking-wider text-[#5F6E66] dark:text-[#8FA49A]';

const ALL_FREIGHT_MODES: ReadonlyArray<{ key: FreightMode; label: string }> = [
  { key: 'sea_lcl', label: 'Maritime LCL' },
  { key: 'sea_fcl', label: 'Conteneur FCL' },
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

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <label className="space-y-1">
            <span className={LABEL_CLS}>Preferred Currency</span>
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
          <label className="space-y-1">
            <span className={LABEL_CLS}>Warehouse City</span>
            <input
              value={value.warehouseCity}
              onChange={(e) => onChange({ ...value, warehouseCity: e.target.value })}
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className={LABEL_CLS}>Free Storage (d)</span>
            <input
              type="number"
              value={value.freeStorageDays}
              onChange={(e) => onChange({ ...value, freeStorageDays: Number(e.target.value) || 0 })}
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className={LABEL_CLS}>Min CBM</span>
            <input
              type="number"
              step="0.1"
              value={value.minVolumeCbm}
              onChange={(e) => onChange({ ...value, minVolumeCbm: Number(e.target.value) || 0.5 })}
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className={LABEL_CLS}>Doc Fee ($ USD)</span>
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

        {value.corridors.map((c, idx) => (
          <div
            key={`${c.countryCode}-${idx}`}
            className="grid grid-cols-2 gap-2 rounded-2xl border border-[#DCE5DD] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D1E17] sm:grid-cols-7"
          >
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>ISO</span>
              <input
                value={c.countryCode}
                onChange={(e) => updateCorridor(idx, { countryCode: e.target.value.toUpperCase() })}
                className={INPUT_CLS}
              />
            </label>
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Country</span>
              <input
                value={c.countryNameFr}
                onChange={(e) =>
                  updateCorridor(idx, { countryNameFr: e.target.value, countryNameEn: e.target.value })
                }
                className={INPUT_CLS}
              />
            </label>
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Cities (e.g. A & B)</span>
              <input
                value={c.portOrHub}
                onChange={(e) => updateCorridor(idx, { portOrHub: e.target.value })}
                className={INPUT_CLS}
              />
            </label>
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Currency</span>
              <select
                value={c.currency ?? value.currency ?? 'USD'}
                onChange={(e) =>
                  updateCorridor(idx, { currency: e.target.value as FreightCurrency })
                }
                className={INPUT_CLS}
              >
                <option value="USD">USD</option>
                <option value="XAF">XAF (FCFA)</option>
                <option value="XOF">XOF (FCFA)</option>
                <option value="CNY">CNY</option>
                <option value="EUR">EUR</option>
              </select>
            </label>
            <label className="space-y-0.5">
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
            <label className="space-y-0.5">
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
            <div className="flex items-end justify-end">
              <button
                type="button"
                onClick={() => removeCorridor(idx)}
                className="rounded-lg border border-red-200 px-2.5 py-1.5 text-[11px] font-bold text-red-600"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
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

        {(value.tariffGrid ?? []).map((t: FreightTariffItem, idx: number) => (
          <div
            key={t.id}
            className="grid grid-cols-2 gap-2 rounded-2xl border border-[#DCE5DD] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D1E17] sm:grid-cols-8"
          >
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Country ISO</span>
              <input
                value={t.countryCode ?? ''}
                placeholder="CD / CG / TG"
                onChange={(e) =>
                  onChange({
                    ...value,
                    tariffGrid: (value.tariffGrid ?? []).map((row, i) =>
                      i === idx
                        ? { ...row, countryCode: e.target.value.trim().toUpperCase() || undefined }
                        : row
                    )
                  })
                }
                className={INPUT_CLS}
              />
            </label>
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>City</span>
              <input
                value={t.city ?? ''}
                placeholder="Kinshasa…"
                onChange={(e) =>
                  onChange({
                    ...value,
                    tariffGrid: (value.tariffGrid ?? []).map((row, i) =>
                      i === idx ? { ...row, city: e.target.value.trim() || undefined } : row
                    )
                  })
                }
                className={INPUT_CLS}
              />
            </label>
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Product</span>
              <input
                value={t.productCategoryFr}
                onChange={(e) =>
                  onChange({
                    ...value,
                    tariffGrid: (value.tariffGrid ?? []).map((row, i) =>
                      i === idx
                        ? { ...row, productCategoryFr: e.target.value, productCategoryEn: e.target.value }
                        : row
                    )
                  })
                }
                className={INPUT_CLS}
              />
            </label>
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Mode</span>
              <select
                value={t.mode}
                onChange={(e) =>
                  onChange({
                    ...value,
                    tariffGrid: (value.tariffGrid ?? []).map((row, i) =>
                      i === idx ? { ...row, mode: e.target.value as FreightMode } : row
                    )
                  })
                }
                className={INPUT_CLS}
              >
                <option value="air_cargo">Avion</option>
                <option value="express">Express</option>
                <option value="sea_lcl">Bateau LCL</option>
                <option value="sea_fcl">Conteneur FCL</option>
              </select>
            </label>
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Unit</span>
              <select
                value={t.unit}
                onChange={(e) =>
                  onChange({
                    ...value,
                    tariffGrid: (value.tariffGrid ?? []).map((row, i) =>
                      i === idx ? { ...row, unit: e.target.value as FreightUnit } : row
                    )
                  })
                }
                className={INPUT_CLS}
              >
                <option value="kg">kg</option>
                <option value="cbm">CBM</option>
                <option value="piece">pièce</option>
                <option value="carton">carton</option>
              </select>
            </label>
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Price ({value.currency ?? 'USD'})</span>
              <input
                type="number"
                value={t.price}
                onChange={(e) =>
                  onChange({
                    ...value,
                    tariffGrid: (value.tariffGrid ?? []).map((row, i) =>
                      i === idx
                        ? { ...row, price: Number(e.target.value) || 0, currency: value.currency ?? 'USD' }
                        : row
                    )
                  })
                }
                className={INPUT_CLS}
              />
            </label>
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Transit</span>
              <input
                value={t.transitDays}
                onChange={(e) =>
                  onChange({
                    ...value,
                    tariffGrid: (value.tariffGrid ?? []).map((row, i) =>
                      i === idx ? { ...row, transitDays: e.target.value } : row
                    )
                  })
                }
                className={INPUT_CLS}
              />
            </label>
            <div className="flex items-end justify-end">
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...value,
                    tariffGrid: (value.tariffGrid ?? []).filter((_, i) => i !== idx)
                  })
                }
                className="rounded-lg border border-red-200 px-2.5 py-1.5 text-[11px] font-bold text-red-600"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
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
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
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
          <label className="space-y-1">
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
        </div>

        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
          <label className="space-y-1">
            <span className={LABEL_CLS}>Sectors (comma-separated)</span>
            <input
              value={value.sectors.join(', ')}
              onChange={(e) =>
                onChange({
                  ...value,
                  sectors: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                })
              }
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className={LABEL_CLS}>Cities Covered (comma-separated)</span>
            <input
              value={value.citiesCovered.join(', ')}
              onChange={(e) =>
                onChange({
                  ...value,
                  citiesCovered: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                })
              }
              className={INPUT_CLS}
            />
          </label>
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
            className="grid grid-cols-1 gap-2 rounded-2xl border border-[#DCE5DD] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D1E17] sm:grid-cols-4"
          >
            <label className="space-y-0.5">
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
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Title FR</span>
              <input
                value={svc.nameFr}
                onChange={(e) => updateService(idx, { nameFr: e.target.value, nameEn: e.target.value })}
                className={INPUT_CLS}
              />
            </label>
            <label className="space-y-0.5">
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
            <div className="flex items-end justify-end">
              <button
                type="button"
                onClick={() =>
                  onChange({ ...value, services: value.services.filter((_, i) => i !== idx) })
                }
                className="rounded-lg border border-red-200 px-2.5 py-1.5 text-[11px] font-bold text-red-600"
              >
                Remove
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
          <label className="space-y-1">
            <span className={LABEL_CLS}>Base City</span>
            <input
              value={value.baseCity}
              onChange={(e) => onChange({ ...value, baseCity: e.target.value })}
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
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

        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
          <label className="space-y-1">
            <span className={LABEL_CLS}>Language Pairs (comma-separated)</span>
            <input
              value={value.languagePairs.join(', ')}
              onChange={(e) =>
                onChange({
                  ...value,
                  languagePairs: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                })
              }
              className={INPUT_CLS}
            />
          </label>
          <label className="space-y-1">
            <span className={LABEL_CLS}>Cities Covered (comma-separated)</span>
            <input
              value={value.citiesCovered.join(', ')}
              onChange={(e) =>
                onChange({
                  ...value,
                  citiesCovered: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean)
                })
              }
              className={INPUT_CLS}
            />
          </label>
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
            className="grid grid-cols-1 gap-2 rounded-2xl border border-[#DCE5DD] bg-white p-3 dark:border-[#223D32] dark:bg-[#0D1E17] sm:grid-cols-4"
          >
            <label className="space-y-0.5">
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
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Label FR</span>
              <input
                value={m.nameFr}
                onChange={(e) => updateMission(idx, { nameFr: e.target.value, nameEn: e.target.value })}
                className={INPUT_CLS}
              />
            </label>
            <label className="space-y-0.5">
              <span className={LABEL_CLS}>Rate (¥ CNY/day)</span>
              <input
                type="number"
                value={m.rateCny}
                onChange={(e) => updateMission(idx, { rateCny: Number(e.target.value) || 500 })}
                className={INPUT_CLS}
              />
            </label>
            <div className="flex items-end justify-end">
              <button
                type="button"
                onClick={() =>
                  onChange({ ...value, missions: value.missions.filter((_, i) => i !== idx) })
                }
                className="rounded-lg border border-red-200 px-2.5 py-1.5 text-[11px] font-bold text-red-600"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
