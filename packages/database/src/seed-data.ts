import {
  getMarketVisitorGuidance,
  GUANGDONG_MARKET_CATEGORIES,
  GUANGDONG_MARKETS,
  resolveConfirmedMarketHours,
  resolveMarketMetroLandmark,
  type MarketSubCategoryKey
} from '@afrolink/config/guangdong';
import { getMarketSubCategoryPhotos, VERIFIED_PHOTOS } from '@afrolink/config/media';
import type { SupportedLocale } from '@afrolink/i18n';
import type {
  ContactChannel,
  InitialCategoryKey,
  ListingStatus,
  PilotCityCode,
  TrustLevel
} from '@afrolink/schemas';
import type { OpeningHourEntry } from '@afrolink/domain';
import { wgs84ToGcj02 } from '@afrolink/utils';

export interface StoredListingTranslation {
  locale: SupportedLocale;
  title: string;
  summary: string;
  description: string;
  addressTranslated: string;
  servicesTags: string[];
  seoTitle?: string;
  seoDescription?: string;
  translationStatus: 'draft' | 'in_review' | 'published' | 'outdated';
}

export interface StoredListingContact {
  id: string;
  channel: ContactChannel;
  contactValue: string;
  isPublic: boolean;
  isVerified: boolean;
}

export interface StoredTrustSignal {
  signalKey: 'median_first_reply_hours' | 'verified_interactions_90d' | 'on_site_check_year';
  source: string;
  observationWindow: string;
  publishedValue: string;
}

export interface StoredListingMedia {
  id: string;
  url: string;
  mediaType: string;
  creditText?: string | null;
}

export interface StoredListing {
  id: string;
  organizationId: string | null;
  primaryCategoryId: string;
  categoryKey: InitialCategoryKey;
  slug: string;
  officialName: string;
  commonName: string | null;
  status: ListingStatus;
  trustStatus: TrustLevel;
  cityCode: PilotCityCode;
  districtId: string;
  districtSlug: string;
  districtName: string;
  addressZh: string;
  nearestMetroOrLandmark: string | null;
  coordinatesWgs84: { lat: number; lng: number };
  coordinatesGcj02: { lat: number; lng: number };
  spokenLanguages: SupportedLocale[];
  priceBand: number | null;
  lastCheckedAt: string | null;
  verificationExpiresAt: string | null;
  isSponsoredPlacement: boolean;
  popularityScore: number;
  translations: Record<string, StoredListingTranslation>;
  aliases: string[];
  contacts: StoredListingContact[];
  hours: OpeningHourEntry[];
  trustSignals: StoredTrustSignal[];
  media?: StoredListingMedia[];
  attributes?: Record<string, unknown>;
  relatedListingIds?: string[];
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoredOrganization {
  id: string;
  legalName: string;
  displayName: string;
  orgType: string;
  registrationNoEncrypted: string | null;
  trustStatus: TrustLevel;
  lastVerifiedAt: string | null;
  verificationExpiresAt: string | null;
  status: 'pending' | 'active' | 'suspended' | 'archived';
}

export interface StoredGuideTranslation {
  locale: SupportedLocale;
  title: string;
  excerpt: string;
  bodyMdx: string;
  seoTitle?: string;
  seoDescription?: string;
  relatedListingIds: string[];
  translationStatus: 'draft' | 'in_review' | 'published' | 'outdated';
}

export interface StoredGuide {
  id: string;
  slug: string;
  cityCode: PilotCityCode | null;
  status: 'draft' | 'in_review' | 'scheduled' | 'published' | 'archived';
  isSponsored: boolean;
  version: number;
  lastCheckedAt: string | null;
  expiresAt: string | null;
  publishedAt: string | null;
  translations: Record<string, StoredGuideTranslation>;
}

export const DISTRICT_CATALOG = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    cityCode: 'guangzhou' as PilotCityCode,
    slug: 'yuexiu-xiaobei',
    nameFr: 'Yuexiu (Xiaobei / Sanyuanli)',
    nameEn: 'Yuexiu (Xiaobei / Sanyuanli)',
    nameZh: '越秀区（小北/三元里）'
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    cityCode: 'guangzhou' as PilotCityCode,
    slug: 'baiyun-logistics',
    nameFr: 'Baiyun (Hub Logistique & Cuir)',
    nameEn: 'Baiyun (Logistics & Leather Hub)',
    nameZh: '白云区'
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    cityCode: 'guangzhou' as PilotCityCode,
    slug: 'haizhu-pazhou',
    nameFr: 'Haizhu (Pazhou / Canton Fair)',
    nameEn: 'Haizhu (Pazhou / Canton Fair)',
    nameZh: '海珠区（琶洲）'
  },
  {
    id: '11111111-1111-4111-8111-111111111104',
    cityCode: 'foshan' as PilotCityCode,
    slug: 'shunde-lecong',
    nameFr: 'Shunde (Lecong — Cité du Meuble)',
    nameEn: 'Shunde (Lecong Furniture City)',
    nameZh: '顺德区（乐从家具城）'
  },
  {
    id: '11111111-1111-4111-8111-111111111105',
    cityCode: 'foshan' as PilotCityCode,
    slug: 'chancheng-ceramics',
    nameFr: 'Chancheng (Céramique & Matériaux)',
    nameEn: 'Chancheng (Ceramics & Building Materials)',
    nameZh: '禅城区'
  }
] as const;

export const CATEGORY_ID_BY_KEY: Record<InitialCategoryKey, string> = {
  markets: '22222222-2222-4222-8222-222222222201',
  freight: '22222222-2222-4222-8222-222222222202',
  sourcing: '22222222-2222-4222-8222-222222222203',
  interpreters: '22222222-2222-4222-8222-222222222204',
  hotels: '22222222-2222-4222-8222-222222222205',
  offices: '22222222-2222-4222-8222-222222222206',
  restaurants: '22222222-2222-4222-8222-222222222207',
  business_services: '22222222-2222-4222-8222-222222222208'
};

function makeDailyHours(
  opensAt: string,
  closesAt: string,
  closedDays: readonly number[] = []
): OpeningHourEntry[] {
  return [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) =>
    closedDays.includes(dayOfWeek)
      ? { dayOfWeek, opensAt: null, closesAt: null, isClosed: true }
      : { dayOfWeek, opensAt, closesAt, isClosed: false }
  );
}

/** Overrides one day of a weekly schedule (used to mirror supabase/seed.sql exactly). */
function withDay(
  hours: OpeningHourEntry[],
  dayOfWeek: number,
  patch: Partial<Omit<OpeningHourEntry, 'dayOfWeek'>>
): OpeningHourEntry[] {
  return hours.map((h) => (h.dayOfWeek === dayOfWeek ? { ...h, ...patch } : h));
}

export function createInitialSeedOrganizations(): StoredOrganization[] {
  return [
    {
      id: '44444444-4444-4444-8444-444444444401',
      legalName: 'Guangzhou Sahel Pearl International Freight Co., Ltd.',
      displayName: 'Sahel Pearl Cargo',
      orgType: 'freight',
      registrationNoEncrypted: null,
      trustStatus: 'performance_observed',
      lastVerifiedAt: '2026-10-18T09:00:00.000Z',
      verificationExpiresAt: '2027-10-18T09:00:00.000Z',
      status: 'active'
    },
    {
      id: '44444444-4444-4444-8444-444444444403',
      legalName: 'Foshan Kora Sourcing & Quality Control Advisory Ltd.',
      displayName: 'Kora Sourcing Foshan',
      orgType: 'sourcing',
      registrationNoEncrypted: null,
      trustStatus: 'identity_checked',
      lastVerifiedAt: '2026-09-25T10:00:00.000Z',
      verificationExpiresAt: '2027-09-25T10:00:00.000Z',
      status: 'active'
    },
    {
      id: '44444444-4444-4444-8444-444444444404',
      legalName: 'Guangzhou LinguaBridge Trade Interpretation Studio',
      displayName: 'LinguaBridge Pazhou',
      orgType: 'interpretation',
      registrationNoEncrypted: null,
      trustStatus: 'claimed',
      lastVerifiedAt: '2026-10-05T14:00:00.000Z',
      verificationExpiresAt: null,
      status: 'active'
    },
    {
      id: '44444444-4444-4444-8444-444444444405',
      legalName: 'Guangzhou Horizon Trade Residences & Workspaces Co., Ltd.',
      displayName: 'Horizon Business Suites',
      orgType: 'hospitality_office',
      registrationNoEncrypted: null,
      trustStatus: 'location_checked',
      lastVerifiedAt: '2026-10-12T10:00:00.000Z',
      verificationExpiresAt: '2027-10-12T10:00:00.000Z',
      status: 'active'
    },
    {
      id: '44444444-4444-4444-8444-444444444406',
      legalName: 'Foshan Pearl Delta Corporate Advisory Services Ltd.',
      displayName: 'Pearl Delta Advisory',
      orgType: 'business_support',
      registrationNoEncrypted: null,
      trustStatus: 'identity_checked',
      lastVerifiedAt: '2026-10-20T11:00:00.000Z',
      verificationExpiresAt: '2027-10-20T11:00:00.000Z',
      status: 'active'
    }
  ];
}

export function createInitialSeedListings(): StoredListing[] {
  const nowIso = '2026-11-02T09:00:00.000Z';
  const list: Omit<StoredListing, 'coordinatesGcj02'>[] = [
    {
      id: '33333333-3333-4333-8333-333333333301',
      organizationId: '44444444-4444-4444-8444-444444444401',
      primaryCategoryId: CATEGORY_ID_BY_KEY.freight,
      categoryKey: 'freight',
      slug: 'sahel-pearl-logistics-baiyun',
      officialName: 'Guangzhou Sahel Pearl International Freight Co., Ltd.',
      commonName: 'Sahel Pearl Cargo',
      status: 'published',
      trustStatus: 'performance_observed',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111102',
      districtSlug: 'baiyun-logistics',
      districtName: 'Baiyun (Hub Logistique & Cuir)',
      addressZh: '广州市白云区石井大道货运中心B栋108号',
      nearestMetroOrLandmark: 'Métro Ligne 8 — Shijing (Sortie B)',
      coordinatesWgs84: { lat: 23.2015, lng: 113.2412 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-10-18T09:00:00.000Z',
      verificationExpiresAt: '2027-10-18T09:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 98,
      aliases: ['Sahel Cargo', 'Shijing Freight Hub', '石井货运', 'Shijing Huoyun'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777701', channel: 'whatsapp', contactValue: '+8613800138001', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777702', channel: 'wechat', contactValue: 'sahelpearl_gz', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777703', channel: 'email', contactValue: 'desk@sahelpearl.example', isPublic: true, isVerified: true }
      ],
      // Same as supabase/seed.sql: shorter Saturday hours, receiving by appointment.
      hours: makeDailyHours('09:00', '18:30', [0]).map((h) =>
        h.dayOfWeek === 6
          ? { ...h, opensAt: '09:30', closesAt: '17:00', exceptionNote: 'Réception sur rendez-vous le samedi' }
          : h
      ),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' },
        { signalKey: 'median_first_reply_hours', source: 'platform_telemetry', observationWindow: '90d', publishedValue: '2.4' },
        { signalKey: 'verified_interactions_90d', source: 'platform_telemetry', observationWindow: '90d', publishedValue: '18' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888801', url: VERIFIED_PHOTOS.cargo1, mediaType: 'image', creditText: 'Sahel Pearl Baiyun Hub' },
        { id: '88888888-8888-4888-8888-888888888802', url: VERIFIED_PHOTOS.warehouse1, mediaType: 'image', creditText: 'Shijing Consolidation Warehouse' }
      ],
      attributes: {
        freightProfile: {
          modes: ['sea_lcl', 'air_cargo'],
          ddpAvailable: true,
          freeStorageDays: 15,
          minWeightKg: 5,
          minVolumeCbm: 0.5,
          docFeeUsd: 35,
          warehouseCity: 'Guangzhou (Baiyun)',
          acceptedGoods: ['Prêt-à-porter & Textile', 'Chaussures & Maroquinerie', 'Quincaillerie & Pièces', 'Mobilier démonté', 'Cosmétiques sans alcool'],
          restrictedGoods: ['Liquides inflammables', 'Contrefaçons déclarées', 'Batteries lithium non certifiées'],
          corridors: [
            {
              countryCode: 'SN',
              countryNameFr: 'Sénégal',
              countryNameEn: 'Senegal',
              portOrHub: 'Dakar',
              currency: 'XOF',
              seaUsdPerCbm: 225,
              airUsdPerKg: 10.5,
              seaRateLocal: 135000,
              airRateLocal: 6300,
              cityRates: [
                { city: 'Dakar', seaRate: 135000, airRate: 6300 },
                { city: 'Thiès', seaRate: 145000, airRate: 6800 }
              ],
              seaTransitDays: '35–42j',
              airTransitDays: '6–9j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true
            },
            {
              countryCode: 'CI',
              countryNameFr: "Côte d'Ivoire",
              countryNameEn: "Côte d'Ivoire",
              portOrHub: 'Abidjan',
              currency: 'XOF',
              seaUsdPerCbm: 235,
              airUsdPerKg: 10.8,
              seaRateLocal: 141000,
              airRateLocal: 6500,
              cityRates: [
                { city: 'Abidjan', seaRate: 141000, airRate: 6500 },
                { city: 'Bouaké', seaRate: 155000, airRate: 7100 }
              ],
              seaTransitDays: '36–44j',
              airTransitDays: '6–9j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true
            },
            {
              countryCode: 'TG',
              countryNameFr: 'Togo',
              countryNameEn: 'Togo',
              portOrHub: 'Lomé',
              currency: 'XOF',
              seaUsdPerCbm: 240,
              airUsdPerKg: 11.2,
              seaRateLocal: 144000,
              airRateLocal: 6700,
              cityRates: [{ city: 'Lomé', seaRate: 144000, airRate: 6700 }],
              seaTransitDays: '38–45j',
              airTransitDays: '7–10j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true
            },
            {
              countryCode: 'BJ',
              countryNameFr: 'Bénin',
              countryNameEn: 'Benin',
              portOrHub: 'Cotonou',
              currency: 'XOF',
              seaUsdPerCbm: 245,
              airUsdPerKg: 11.5,
              seaRateLocal: 147000,
              airRateLocal: 6900,
              cityRates: [{ city: 'Cotonou', seaRate: 147000, airRate: 6900 }],
              seaTransitDays: '38–46j',
              airTransitDays: '7–10j',
              frequencyFr: '2x / mois',
              frequencyEn: 'Bi-weekly',
              directRoute: true
            },
            {
              countryCode: 'CM',
              countryNameFr: 'Cameroun',
              countryNameEn: 'Cameroon',
              portOrHub: 'Douala',
              currency: 'XAF',
              seaUsdPerCbm: 260,
              airUsdPerKg: 11.8,
              seaRateLocal: 156000,
              airRateLocal: 7100,
              cityRates: [
                { city: 'Douala', seaRate: 156000, airRate: 7100 },
                { city: 'Yaoundé', seaRate: 168000, airRate: 7600 }
              ],
              seaTransitDays: '40–48j',
              airTransitDays: '7–10j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true
            },
            {
              countryCode: 'ML',
              countryNameFr: 'Mali',
              countryNameEn: 'Mali',
              portOrHub: 'Bamako',
              currency: 'XOF',
              seaUsdPerCbm: 295,
              airUsdPerKg: 12.2,
              seaRateLocal: 177000,
              airRateLocal: 7300,
              cityRates: [{ city: 'Bamako', seaRate: 177000, airRate: 7300 }],
              seaTransitDays: '45–52j',
              airTransitDays: '8–11j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: false
            }
          ],
          tariffGrid: [
            { id: 'sp-sn-air-dkr', countryCode: 'SN', city: 'Dakar', productLabelFr: 'Colis normaux (textile, chaussures)', productLabelEn: 'Standard parcels (apparel, shoes)', mode: 'air_cargo', unit: 'kg', price: 6300, currency: 'XOF', durationFr: '6–9 jours', durationEn: '6–9 days' },
            { id: 'sp-sn-sea-dkr', countryCode: 'SN', city: 'Dakar', productLabelFr: 'Groupage maritime LCL', productLabelEn: 'Sea LCL consolidation', mode: 'sea_lcl', unit: 'cbm', price: 135000, currency: 'XOF', durationFr: '35–42 jours', durationEn: '35–42 days' },
            { id: 'sp-sn-air-ths', countryCode: 'SN', city: 'Thiès', productLabelFr: 'Colis normaux (livraison Thiès)', productLabelEn: 'Standard parcels (Thiès)', mode: 'air_cargo', unit: 'kg', price: 6800, currency: 'XOF', durationFr: '7–10 jours', durationEn: '7–10 days' },
            { id: 'sp-ci-air-abj', countryCode: 'CI', city: 'Abidjan', productLabelFr: 'Colis normaux (textile, accessoires)', productLabelEn: 'Standard parcels (apparel, accessories)', mode: 'air_cargo', unit: 'kg', price: 6500, currency: 'XOF', durationFr: '6–9 jours', durationEn: '6–9 days' },
            { id: 'sp-ci-sea-abj', countryCode: 'CI', city: 'Abidjan', productLabelFr: 'Groupage maritime LCL', productLabelEn: 'Sea LCL consolidation', mode: 'sea_lcl', unit: 'cbm', price: 141000, currency: 'XOF', durationFr: '36–44 jours', durationEn: '36–44 days' },
            { id: 'sp-tg-air-lom', countryCode: 'TG', city: 'Lomé', productLabelFr: 'Colis normaux', productLabelEn: 'Standard parcels', mode: 'air_cargo', unit: 'kg', price: 6700, currency: 'XOF', durationFr: '7–10 jours', durationEn: '7–10 days' },
            { id: 'sp-tg-sea-lom', countryCode: 'TG', city: 'Lomé', productLabelFr: 'Groupage maritime LCL', productLabelEn: 'Sea LCL consolidation', mode: 'sea_lcl', unit: 'cbm', price: 144000, currency: 'XOF', durationFr: '38–45 jours', durationEn: '38–45 days' },
            { id: 'sp-bj-air-coo', countryCode: 'BJ', city: 'Cotonou', productLabelFr: 'Colis normaux', productLabelEn: 'Standard parcels', mode: 'air_cargo', unit: 'kg', price: 6900, currency: 'XOF', durationFr: '7–10 jours', durationEn: '7–10 days' },
            { id: 'sp-bj-sea-coo', countryCode: 'BJ', city: 'Cotonou', productLabelFr: 'Groupage maritime LCL', productLabelEn: 'Sea LCL consolidation', mode: 'sea_lcl', unit: 'cbm', price: 147000, currency: 'XOF', durationFr: '38–46 jours', durationEn: '38–46 days' },
            { id: 'sp-cm-air-dla', countryCode: 'CM', city: 'Douala', productLabelFr: 'Colis normaux', productLabelEn: 'Standard parcels', mode: 'air_cargo', unit: 'kg', price: 7100, currency: 'XAF', durationFr: '7–10 jours', durationEn: '7–10 days' },
            { id: 'sp-cm-sea-dla', countryCode: 'CM', city: 'Douala', productLabelFr: 'Groupage maritime LCL', productLabelEn: 'Sea LCL consolidation', mode: 'sea_lcl', unit: 'cbm', price: 156000, currency: 'XAF', durationFr: '40–48 jours', durationEn: '40–48 days' },
            { id: 'sp-cm-air-nsi', countryCode: 'CM', city: 'Yaoundé', productLabelFr: 'Colis normaux (Yaoundé)', productLabelEn: 'Standard parcels (Yaoundé)', mode: 'air_cargo', unit: 'kg', price: 7600, currency: 'XAF', durationFr: '8–11 jours', durationEn: '8–11 days' },
            { id: 'sp-ml-air-bko', countryCode: 'ML', city: 'Bamako', productLabelFr: 'Colis normaux (Bamako)', productLabelEn: 'Standard parcels (Bamako)', mode: 'air_cargo', unit: 'kg', price: 7300, currency: 'XOF', durationFr: '8–11 jours', durationEn: '8–11 days' },
            { id: 'sp-ml-sea-bko', countryCode: 'ML', city: 'Bamako', productLabelFr: 'Groupage maritime LCL (via Dakar)', productLabelEn: 'Sea LCL (via Dakar)', mode: 'sea_lcl', unit: 'cbm', price: 177000, currency: 'XOF', durationFr: '45–52 jours', durationEn: '45–52 days' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'Sahel Pearl Cargo — Groupage Maritime & Aérien Afrique de l’Ouest',
          summary: 'Entrepôt contrôlé à Baiyun avec pesée contradictoire, groupage maritime LCL et aérien vers Dakar, Abidjan, Lomé et Douala.',
          description: 'Transitaire vérifié basé au hub logistique de Shijing (Baiyun). Réception fournisseurs, contrôle des colis, palettisation export, groupage maritime LCL et fret aérien hebdomadaire avec bordereaux photos.',
          addressTranslated: 'Bâtiment B-108, Centre de Fret Shijing Dadao, District de Baiyun, Guangzhou',
          servicesTags: ['Groupage LCL', 'Fret aérien', 'DDP Clé en main', 'Entreposage'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Sahel Pearl Cargo — West & Central Africa Sea/Air Consolidation',
          summary: 'Inspected Baiyun warehouse offering transparent CBM measurement, Sea LCL and Air Cargo to Dakar, Abidjan, Lomé and Douala.',
          description: 'Verified logistics operator in Baiyun Shijing corridor providing supplier receiving, photo-verified CBM inspection, export consolidation, Sea LCL freight and weekly air cargo.',
          addressTranslated: 'Unit B-108, Shijing Freight Hub, Baiyun District, Guangzhou',
          servicesTags: ['Sea LCL', 'Air Cargo', 'DDP Customs', 'Warehousing'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333302',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.markets,
      categoryKey: 'markets',
      slug: 'canaan-export-apparel-market-yuexiu',
      officialName: '迦南外贸服装城 (Canaan Export Clothes Wholesale Plaza)',
      commonName: 'Marché Canaan',
      status: 'published',
      trustStatus: 'location_checked',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111101',
      districtSlug: 'yuexiu-xiaobei',
      districtName: 'Yuexiu (Xiaobei / Sanyuanli)',
      addressZh: '广州市越秀区广园西路94号迦南外贸服装城',
      nearestMetroOrLandmark: 'Métro Sanyuanli (Ligne 2) — 8 min à pied',
      coordinatesWgs84: { lat: 23.1582, lng: 113.2591 },
      spokenLanguages: ['en', 'fr', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-11-02T08:30:00.000Z',
      verificationExpiresAt: '2027-11-02T08:30:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 95,
      aliases: ['Canaan', 'Jianan Market', '迦南服装城', 'Jianan Fuzhuangcheng', 'Sanyuanli Garments', 'Guangyuan Xi'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777704', channel: 'phone', contactValue: '+862086001100', isPublic: true, isVerified: true }
      ],
      // Same as supabase/seed.sql: shorter Sunday hours.
      hours: makeDailyHours('09:30', '18:00', []).map((h) =>
        h.dayOfWeek === 0 ? { ...h, opensAt: '10:00', closesAt: '17:30' } : h
      ),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: getMarketSubCategoryPhotos('apparel_textiles').map((url, idx) => ({
        id: `canaan-media-${idx + 1}`,
        url,
        mediaType: 'image',
        creditText: 'Pexels / Unsplash · Verified'
      })),
      attributes: {
        subCategory: 'apparel_textiles',
        visitorGuidance: getMarketVisitorGuidance('apparel_textiles', '09:30–13:30')
      },
      relatedListingIds: [
        '33333333-3333-4333-8333-333333333301',
        '33333333-3333-4333-8333-333333333304',
        '33333333-3333-4333-8333-333333333303'
      ],
      translations: {
        fr: {
          locale: 'fr',
          title: 'Marché Canaan — Prêt-à-porter, Denim & Chaussures Export',
          summary: 'Centre de gros emblématique sur Guangyuan Xi Lu très fréquenté par les acheteurs africains pour les lots textiles et chaussures.',
          description: 'Grand marché de gros du corridor Sanyuanli / Guangyuan Xi Lu regroupant des centaines de boutiques grossistes en prêt-à-porter, denim, maroquinerie légère et chaussures d’exportation.',
          addressTranslated: '94 Guangyuan West Road, District de Yuexiu, Guangzhou',
          servicesTags: ['Prêt-à-porter', 'Denim', 'Lots de gros', 'Chaussures'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Canaan Export Clothes Market — Apparel & Footwear Wholesale',
          summary: 'Landmark Guangyuan West Road wholesale plaza serving export buyers for ready-to-wear garments, denim and footwear.',
          description: 'Major wholesale apparel and footwear hub in Yuexiu Sanyuanli corridor featuring multi-floor export suppliers, sample counters and direct bulk order desks.',
          addressTranslated: '94 Guangyuan West Road, Yuexiu District, Guangzhou',
          servicesTags: ['Export Apparel', 'Denim', 'Bulk Lots', 'Footwear'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333303',
      organizationId: '44444444-4444-4444-8444-444444444403',
      primaryCategoryId: CATEGORY_ID_BY_KEY.sourcing,
      categoryKey: 'sourcing',
      slug: 'lecong-louvre-furniture-sourcing-desk',
      officialName: 'Foshan Kora Sourcing & Quality Control Advisory Ltd.',
      commonName: 'Kora Sourcing Foshan',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'foshan',
      districtId: '11111111-1111-4111-8111-111111111104',
      districtSlug: 'shunde-lecong',
      districtName: 'Shunde (Lecong — Cité du Meuble)',
      addressZh: '佛山市顺德区乐从镇家具大道商会大厦904室',
      nearestMetroOrLandmark: 'Face au pôle mobilier Lecong / Métro Guangfo瀾石 + taxi 12 min',
      coordinatesWgs84: { lat: 22.9564, lng: 113.0972 },
      spokenLanguages: ['fr', 'en', 'pt', 'zh-CN'],
      priceBand: 3,
      lastCheckedAt: '2026-09-25T10:00:00.000Z',
      verificationExpiresAt: '2027-09-25T10:00:00.000Z',
      isSponsoredPlacement: true,
      popularityScore: 88,
      aliases: ['Lecong Furniture', 'Louvre Foshan', '乐从家具城', 'Lecong Jiajucheng'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777705', channel: 'whatsapp', contactValue: '+8613800138003', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777706', channel: 'wechat', contactValue: 'kora_foshan_qc', isPublic: true, isVerified: true }
      ],
      hours: withDay(makeDailyHours('09:00', '18:00', [0]), 6, { opensAt: '10:00', closesAt: '16:30' }),
      trustSignals: [
        { signalKey: 'median_first_reply_hours', source: 'platform_telemetry', observationWindow: '90d', publishedValue: '3.5' },
        { signalKey: 'verified_interactions_90d', source: 'platform_telemetry', observationWindow: '90d', publishedValue: '11' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888803', url: VERIFIED_PHOTOS.furniture1, mediaType: 'image', creditText: 'Lecong Furniture Showroom' },
        { id: '88888888-8888-4888-8888-888888888804', url: VERIFIED_PHOTOS.furniture2, mediaType: 'image', creditText: 'Foshan Factory Inspection' }
      ],
      attributes: {
        sourcingProfile: {
          sectors: ['Mobilier & Hôtellerie', 'Céramique & Carrelage', 'Matériaux BTP', 'Éclairage & Sanitaire'],
          citiesCovered: ['Foshan', 'Guangzhou', 'Zhongshan'],
          minOrderUsd: 3000,
          commissionPercentMin: 3,
          commissionPercentMax: 5,
          qcInspectionFeeCny: 900,
          containerLoadingFeeCny: 650,
          factoryAuditAvailable: true,
          sampleConsolidationAvailable: true,
          services: [
            { id: 'kora-s1', key: 'factory_search', nameFr: 'Recherche Usines Certifiées', nameEn: 'Verified Factory Search', pricingLabelFr: '3–5 % valeur commande', pricingLabelEn: '3–5% order value', turnaroundFr: '3–5 jours', turnaroundEn: '3–5 days' },
            { id: 'kora-s2', key: 'negotiation_samples', nameFr: 'Négociation & Échantillons', nameEn: 'Negotiation & Samples', pricingLabelFr: 'Inclus dans mandat', pricingLabelEn: 'Included in mandate', turnaroundFr: '48–72h', turnaroundEn: '48–72h' },
            { id: 'kora-s3', key: 'qc_inspection', nameFr: 'Inspection QC Avant Embarquement', nameEn: 'Pre-Shipment QC Audit', pricingLabelFr: '¥900 / visite usine', pricingLabelEn: '¥900 / factory visit', turnaroundFr: 'Rapport 24h', turnaroundEn: '24h report' },
            { id: 'kora-s4', key: 'container_loading', nameFr: 'Supervision Chargement Conteneur', nameEn: 'Container Loading Supervision', pricingLabelFr: '¥650 / conteneur', pricingLabelEn: '¥650 / container', turnaroundFr: 'Photos & scellé', turnaroundEn: 'Photos & seal' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'Kora Sourcing Foshan — Mobilier Hôtelier, Céramique & Contrôle Qualité',
          summary: 'Bureau d’achat basé à Lecong accompagnant les promoteurs immobiliers et hôteliers sur la vérification usine et le chargement conteneur.',
          description: 'Cabinet de sourcing implanté au cœur de la Cité du Meuble de Lecong (Foshan). Sélection d’usines certifiées, négociation OEM, contrôle qualité avant embarquement et coordination conteneur.',
          addressTranslated: 'Bureau 904, Immeuble Chambre de Commerce, Avenue du Meuble, Lecong, Foshan',
          servicesTags: ['Sourcing mobilier', 'Matériaux BTP', 'Inspection avant embarquement', 'Consolidation'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Kora Sourcing Foshan — Hospitality Furniture, Tiles & Pre-Shipment QC',
          summary: 'Lecong-based purchasing agency supporting hotel developers and importers with factory audits and container loading supervision.',
          description: 'Dedicated sourcing and QC desk in Shunde Lecong Furniture Corridor providing supplier qualification, custom hospitality furniture procurement, ceramic tile audits and loading supervision.',
          addressTranslated: 'Suite 904, Chamber of Commerce Tower, Furniture Ave, Lecong, Foshan',
          servicesTags: ['Furniture Sourcing', 'Building Materials', 'Pre-shipment QC', 'Container Loading'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333304',
      organizationId: '44444444-4444-4444-8444-444444444404',
      primaryCategoryId: CATEGORY_ID_BY_KEY.interpreters,
      categoryKey: 'interpreters',
      slug: 'amina-lingua-pazhou-interpreters',
      officialName: 'Guangzhou LinguaBridge Trade Interpretation Studio',
      commonName: 'LinguaBridge Pazhou',
      status: 'published',
      trustStatus: 'claimed',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111103',
      districtSlug: 'haizhu-pazhou',
      districtName: 'Haizhu (Pazhou / Canton Fair)',
      addressZh: '广州市海珠区新港东路1068号中洲中心南塔1206',
      nearestMetroOrLandmark: 'Métro Pazhou (Ligne 8 — Complexe Canton Fair)',
      coordinatesWgs84: { lat: 23.1005, lng: 113.3592 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-10-05T14:00:00.000Z',
      verificationExpiresAt: null,
      isSponsoredPlacement: false,
      popularityScore: 80,
      aliases: ['Pazhou Canton Fair Interpreters', 'Zhongzhou Center'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777707', channel: 'whatsapp', contactValue: '+8613800138004', isPublic: true, isVerified: false },
        { id: '77777777-7777-4777-8777-777777777708', channel: 'wechat', contactValue: 'linguabridge_pz', isPublic: true, isVerified: false }
      ],
      hours: withDay(
        withDay(makeDailyHours('08:30', '18:00', [0]), 0, { exceptionNote: 'Disponible durant Canton Fair' }),
        6,
        { opensAt: '09:00', closesAt: '17:00' }
      ),
      trustSignals: [],
      media: [
        { id: '88888888-8888-4888-8888-888888888805', url: VERIFIED_PHOTOS.meeting1, mediaType: 'image', creditText: 'Pazhou Business Interpretation' },
        { id: '88888888-8888-4888-8888-888888888806', url: VERIFIED_PHOTOS.office1, mediaType: 'image', creditText: 'Zhongzhou Center Pazhou' }
      ],
      attributes: {
        interpreterProfile: {
          languagePairs: ['FR ↔ 中文', 'EN ↔ 中文'],
          dailyRateCny: 600,
          outOfCitySupplementCny: 200,
          baseCity: 'Guangzhou',
          citiesCovered: ['Guangzhou', 'Foshan', 'Dongguan', 'Shenzhen'],
          specialties: ['Foire de Canton', 'Textile & Mode', 'Biens de consommation', 'Négociation grossistes'],
          yearsExperience: 6,
          standardHoursPerDay: 8,
          cantonFairExperienced: true,
          missions: [
            { id: 'lb-m1', key: 'canton_fair', nameFr: 'Foire de Canton / Salons', nameEn: 'Canton Fair / Trade Shows', rateCny: 700, hoursIncluded: 8 },
            { id: 'lb-m2', key: 'market_tour', nameFr: 'Tournée Marchés (Guangzhou)', nameEn: 'Wholesale Market Tour', rateCny: 600, hoursIncluded: 8 },
            { id: 'lb-m3', key: 'factory_visit', nameFr: 'Visite Usine Guangdong', nameEn: 'Guangdong Factory Visit', rateCny: 750, hoursIncluded: 8 },
            { id: 'lb-m4', key: 'technical_negotiation', nameFr: 'Négociation Commerciale & Contrats', nameEn: 'Commercial Negotiation', rateCny: 800, hoursIncluded: 8 }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'LinguaBridge Pazhou — Interprètes FR/EN/Mandarin Salons & Visites d’Usines',
          summary: 'Équipe d’interprètes techniques disponibles à la journée pour la Foire de Canton, les marchés spécialisés et les audits d’usine dans le Guangdong.',
          description: 'Interprètes commerciaux bilingues et trilingues basés à Pazhou pour l’accompagnement lors de la Foire de Canton, la prise de notes techniques et la négociation fournisseur.',
          addressTranslated: 'Tour Sud 1206, Zhongzhou Center, 1068 Xingang East Road, Haizhu, Guangzhou',
          servicesTags: ['Interprétation Mandarin-Français', 'Canton Fair', 'Visite usine Foshan'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'LinguaBridge Pazhou — FR/EN/Mandarin Trade Fair & Factory Interpreters',
          summary: 'On-demand technical interpreters for Canton Fair booths, wholesale markets, and Guangdong factory negotiations.',
          description: 'Pazhou-based trade interpreters supporting French, English and Mandarin negotiations across Canton Fair complexes, wholesale markets and Pearl River Delta factories.',
          addressTranslated: 'South Tower 1206, Zhongzhou Center, 1068 Xingang East Rd, Haizhu, Guangzhou',
          servicesTags: ['Mandarin-French-English', 'Canton Fair', 'Factory Visits'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333305',
      organizationId: '44444444-4444-4444-8444-444444444405',
      primaryCategoryId: CATEGORY_ID_BY_KEY.hotels,
      categoryKey: 'hotels',
      slug: 'xiaobei-horizon-business-hotel',
      officialName: 'Guangzhou Horizon Trade Residences & Workspaces Co., Ltd. — Xiaobei Hotel',
      commonName: 'Horizon Business Hotel Xiaobei',
      status: 'published',
      trustStatus: 'location_checked',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111101',
      districtSlug: 'yuexiu-xiaobei',
      districtName: 'Yuexiu (Xiaobei / Sanyuanli)',
      addressZh: '广州市越秀区环市中路308号',
      nearestMetroOrLandmark: 'Métro Xiaobei (Ligne 5 — Sortie C)',
      coordinatesWgs84: { lat: 23.1452, lng: 113.2779 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-10-12T10:00:00.000Z',
      verificationExpiresAt: '2027-10-12T10:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 86,
      aliases: ['Xiaobei Metro Hotel', 'Huanshi Zhonglu'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777709', channel: 'phone', contactValue: '+862083002200', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('00:00', '23:59', []),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        VERIFIED_PHOTOS.hotel1,
        VERIFIED_PHOTOS.hotelRoom1,
        VERIFIED_PHOTOS.hotelRoom2,
        VERIFIED_PHOTOS.hotelSuite1
      ].map((url, idx) => ({
        id: `horizon-hotel-media-${idx + 1}`,
        url,
        mediaType: 'image' as const,
        creditText: 'Unsplash · Verified'
      })),
      attributes: {
        accommodationProfile: {
          propertyType: 'hotel',
          foreignGuestRegistration: true,
          checkInTime: '12:00',
          checkOutTime: '14:00',
          startingPriceCny: 280,
          monthlyRateFromCny: 6200,
          depositPolicyFr: 'Caution 300 ¥ (WeChat / Alipay / Espèces) remboursée au départ. Enregistrement passeport étranger sur place.',
          depositPolicyEn: '300 ¥ refundable deposit (WeChat / Alipay / Cash). Instant foreign passport police registration at reception.',
          policies: {
            checkInFrom: '12:00',
            checkOutUntil: '14:00',
            allowed: [
              'Passeport étranger (涉外登记)',
              'Consigne cartons échantillons',
              'Enfants bienvenus',
              'WeChat Pay / Alipay / Espèces'
            ],
            notAllowed: ['Fumer en chambre', 'Animaux', 'Fêtes après 22h'],
            conditionsFr: 'Annulation gratuite jusqu’à 18h la veille. Départ tardif après 14h facturé en demi-journée.',
            conditionsEn: 'Free cancellation until 18:00 the day before. Late check-out after 14:00 incurs a half-day fee.'
          },
          amenities: [
            'Wi-Fi Fibre',
            'Passeport Étranger OK',
            'Consigne Cartons',
            'Réception FR/EN',
            'Métro 2 min',
            'Blanchisserie'
          ],
          units: [
            {
              id: 'horizon-std-king',
              nameFr: 'Chambre Affaires King',
              nameEn: 'Business King Room',
              areaSqm: 28,
              bedConfigFr: '1 grand lit 1,8 m',
              bedConfigEn: '1 King bed 1.8m',
              maxGuests: 2,
              hasWindow: true,
              breakfastIncluded: true,
              freeCancellation: true,
              pricePerNightCny: 280,
              imageUrl: VERIFIED_PHOTOS.hotelRoom1
            },
            {
              id: 'horizon-twin-buyers',
              nameFr: 'Chambre Twin Acheteurs',
              nameEn: 'Buyers Twin Room',
              areaSqm: 32,
              bedConfigFr: '2 lits 1,2 m',
              bedConfigEn: '2 Twin beds 1.2m',
              maxGuests: 2,
              hasWindow: true,
              breakfastIncluded: true,
              freeCancellation: true,
              pricePerNightCny: 320,
              imageUrl: VERIFIED_PHOTOS.hotelRoom2
            },
            {
              id: 'horizon-exec-suite',
              nameFr: 'Suite Sourcing & Bureau',
              nameEn: 'Sourcing Desk Suite',
              areaSqm: 46,
              bedConfigFr: '1 lit 1,8 m + salon',
              bedConfigEn: '1 King + lounge',
              maxGuests: 3,
              hasWindow: true,
              breakfastIncluded: true,
              freeCancellation: true,
              pricePerNightCny: 460,
              monthlyRateCny: 9800,
              imageUrl: VERIFIED_PHOTOS.hotelSuite1
            }
          ]
        }
      },
      relatedListingIds: [
        '33333333-3333-4333-8333-333333333301',
        '33333333-3333-4333-8333-333333333304',
        '33333333-3333-4333-8333-333333333303'
      ],
      translations: {
        fr: {
          locale: 'fr',
          title: 'Horizon Business Hotel Xiaobei — Séjours Acheteurs & Wi-Fi Pro',
          summary: 'Hôtel d’affaires vérifié à deux minutes du métro Xiaobei avec réception multilingue et espace de tri d’échantillons.',
          description: 'Établissement conçu pour les acheteurs en déplacement à Guangzhou : accès rapide aux marchés de Xiaobei et Sanyuanli, chambres calmes, impression documents et consigne sécurisée.',
          addressTranslated: '308 Huanshi Middle Road, District de Yuexiu, Guangzhou',
          servicesTags: ['Hôtel d’affaires', 'Proche métro Xiaobei', 'Consigne échantillons'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Horizon Business Hotel Xiaobei — Buyer Stays & Sample Storage',
          summary: 'Location-checked business hotel steps from Xiaobei Metro with multilingual front desk and sample storage.',
          description: 'Business accommodation in Yuexiu tailored for international sourcing buyers, offering reliable workspace connectivity, luggage/sample holding and rapid transit to wholesale districts.',
          addressTranslated: '308 Huanshi Middle Road, Yuexiu District, Guangzhou',
          servicesTags: ['Business Hotel', 'Near Xiaobei Metro', 'Sample Storage'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333306',
      organizationId: '44444444-4444-4444-8444-444444444405',
      primaryCategoryId: CATEGORY_ID_BY_KEY.offices,
      categoryKey: 'offices',
      slug: 'pazhou-trade-coworking-hub',
      officialName: 'Guangzhou Horizon Trade Residences & Workspaces Co., Ltd. — Pazhou Hub',
      commonName: 'Pazhou Trade Coworking',
      status: 'published',
      trustStatus: 'location_checked',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111103',
      districtSlug: 'haizhu-pazhou',
      districtName: 'Haizhu (Pazhou / Canton Fair)',
      addressZh: '广州市海珠区新港东路1000号保利世贸中心C座1608室',
      nearestMetroOrLandmark: 'Métro Pazhou (Ligne 8 — Sortie PWTC)',
      coordinatesWgs84: { lat: 23.0998, lng: 113.3621 },
      spokenLanguages: ['en', 'fr', 'zh-CN'],
      priceBand: 3,
      lastCheckedAt: '2026-10-12T10:00:00.000Z',
      verificationExpiresAt: '2027-10-12T10:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 82,
      aliases: ['PWTC Coworking', 'Poly World Trade Center'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777710', channel: 'email', contactValue: 'booking@pazhouhub.example', isPublic: true, isVerified: true }
      ],
      hours: withDay(makeDailyHours('08:30', '19:30', [0]), 6, { opensAt: '09:30', closesAt: '17:30' }),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: getMarketSubCategoryPhotos('apparel_textiles').map((url, idx) => ({
        id: `canaan-media-${idx + 1}`,
        url,
        mediaType: 'image',
        creditText: 'Pexels / Unsplash · Verified'
      })),
      attributes: {
        subCategory: 'apparel_textiles',
        visitorGuidance: getMarketVisitorGuidance('apparel_textiles', '09:30–13:30')
      },
      relatedListingIds: [
        '33333333-3333-4333-8333-333333333301',
        '33333333-3333-4333-8333-333333333304',
        '33333333-3333-4333-8333-333333333303'
      ],
      translations: {
        fr: {
          locale: 'fr',
          title: 'Pazhou Trade Coworking — Bureaux Équipés & Salles de Négociation',
          summary: 'Bureaux privatifs et salles de réunion au Poly World Trade Center face au complexe de la Foire de Canton.',
          description: 'Espaces professionnels louables à la journée ou au mois pour recevoir vos fournisseurs, inspecter des prototypes et organiser des réunions confidentielles pendant vos missions à Guangzhou.',
          addressTranslated: 'Suite 1608, Tour C, Poly World Trade Center, 1000 Xingang East Rd, Haizhu, Guangzhou',
          servicesTags: ['Bureau privatif', 'Salle de réunion', 'Domiciliation courte durée'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Pazhou Trade Coworking — Serviced Offices & Supplier Meeting Rooms',
          summary: 'Private day offices and supplier negotiation rooms at Poly World Trade Center adjacent to Canton Fair.',
          description: 'Flexible offices, high-speed fiber rooms and sample presentation tables inside PWTC Tower C for buyers holding confidential supplier reviews in Pazhou.',
          addressTranslated: 'Suite 1608, Tower C, Poly World Trade Center, 1000 Xingang East Rd, Haizhu, Guangzhou',
          servicesTags: ['Private Office', 'Meeting Room', 'Canton Fair Access'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333307',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.restaurants,
      categoryKey: 'restaurants',
      slug: 'dengfeng-teranga-halal-table-xiaobei',
      officialName: '广州市越秀区登峰非洲风味清真餐厅',
      commonName: 'Table Teranga Xiaobei',
      status: 'published',
      trustStatus: 'unclaimed',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111101',
      districtSlug: 'yuexiu-xiaobei',
      districtName: 'Yuexiu (Xiaobei / Sanyuanli)',
      addressZh: '广州市越秀区登峰街宝汉直街22号二楼',
      nearestMetroOrLandmark: 'Proche Baohan Zhijie / Métro Xiaobei (Ligne 5)',
      coordinatesWgs84: { lat: 23.1491, lng: 113.2812 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 1,
      lastCheckedAt: '2026-10-22T12:00:00.000Z',
      verificationExpiresAt: null,
      isSponsoredPlacement: false,
      popularityScore: 76,
      aliases: ['Baohan Zhijie Halal', 'Dengfeng Teranga'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777711', channel: 'phone', contactValue: '+862083007700', isPublic: true, isVerified: false }
      ],
      hours: withDay(makeDailyHours('11:30', '22:30', []), 0, { opensAt: '12:00', closesAt: '22:00' }),
      trustSignals: [],
      media: [
        VERIFIED_PHOTOS.restaurant1,
        VERIFIED_PHOTOS.dishStew1,
        VERIFIED_PHOTOS.dishGrill1,
        VERIFIED_PHOTOS.dishFeast1
      ].map((url, idx) => ({
        id: `teranga-media-${idx + 1}`,
        url,
        mediaType: 'image' as const,
        creditText: 'Unsplash · Verified'
      })),
      attributes: {
        restaurantProfile: {
          cuisineTags: ['Ouest-Africain', 'Halal', 'Sénégalais', 'Ivoirien'],
          halalCertified: true,
          avgSpendCny: 65,
          privateRoomAvailable: false,
          deliveryAvailable: true,
          seatingCapacity: 48,
          dishes: [
            {
              id: 'teranga-thieb',
              nameFr: 'Thiéboudienne Royal',
              nameEn: 'Royal Thieboudienne',
              nameZh: '塞内加尔鱼焖饭',
              category: 'signature',
              priceCny: 58,
              isSignature: true,
              imageUrl: VERIFIED_PHOTOS.dishStew1
            },
            {
              id: 'teranga-yassa',
              nameFr: 'Poulet Yassa Citronné',
              nameEn: 'Citrus Chicken Yassa',
              nameZh: '洋葱柠檬鸡饭',
              category: 'signature',
              priceCny: 52,
              isSignature: true,
              imageUrl: VERIFIED_PHOTOS.dishBowl1
            },
            {
              id: 'teranga-mafe',
              nameFr: 'Mafé Bœuf Arachide',
              nameEn: 'Beef Peanut Mafe',
              nameZh: '花生酱炖牛肉',
              category: 'signature',
              priceCny: 56,
              isSignature: true,
              imageUrl: VERIFIED_PHOTOS.dishFeast1
            },
            {
              id: 'teranga-dibiterie',
              nameFr: 'Grillades Agneau & Alloco',
              nameEn: 'Grilled Lamb & Plantain',
              nameZh: '炭烤羊肉配炸芭蕉',
              category: 'grill',
              priceCny: 78,
              isSignature: false,
              imageUrl: VERIFIED_PHOTOS.dishGrill1
            },
            {
              id: 'teranga-set-group',
              nameFr: 'Menu Équipe Acheteurs (4 pers.)',
              nameEn: 'Buyers Team Platter (4 pax)',
              nameZh: '采购团队四人套餐',
              category: 'set_menu',
              priceCny: 228,
              isSignature: true,
              servesCount: 4,
              imageUrl: VERIFIED_PHOTOS.dishPlatter1
            }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'Table Teranga Xiaobei — Cuisine Africaine & Halal (Fiche Publique)',
          summary: 'Restaurant communautaire ouest-africain certifié halal au cœur de Baohan Zhijie, point de repère des acheteurs à Xiaobei.',
          description: 'Fiche publique informative recensant un lieu de restauration apprécié des voyageurs d’affaires francophones et anglophones autour de Dengfeng / Xiaobei.',
          addressTranslated: '2e étage, 22 Baohan Straight Street, Dengfeng, District de Yuexiu, Guangzhou',
          servicesTags: ['Cuisine ouest-africaine', 'Halal', 'Point de rencontre'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Table Teranga Xiaobei — West African & Halal Dining (Public Listing)',
          summary: 'Halal West African dining room on Baohan Straight Street frequented by visiting trade buyers in Xiaobei.',
          description: 'Unclaimed public directory entry providing verified street location and Chinese taxi address for buyers visiting Xiaobei Dengfeng.',
          addressTranslated: '2F, 22 Baohan Straight Street, Dengfeng, Yuexiu District, Guangzhou',
          servicesTags: ['West African Cuisine', 'Halal', 'Buyer Meetup Spot'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333308',
      organizationId: '44444444-4444-4444-8444-444444444406',
      primaryCategoryId: CATEGORY_ID_BY_KEY.business_services,
      categoryKey: 'business_services',
      slug: 'chancheng-pearl-delta-business-advisory',
      officialName: 'Foshan Pearl Delta Corporate Advisory Services Ltd.',
      commonName: 'Pearl Delta Advisory Chancheng',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'foshan',
      districtId: '11111111-1111-4111-8111-111111111105',
      districtSlug: 'chancheng-ceramics',
      districtName: 'Chancheng (Céramique & Matériaux)',
      addressZh: '佛山市禅城区季华四路115号宏宇国金大厦A座1402室',
      nearestMetroOrLandmark: 'Proche China Ceramics City / Métro Jihua Park',
      coordinatesWgs84: { lat: 23.0082, lng: 113.1068 },
      spokenLanguages: ['en', 'fr', 'zh-CN'],
      priceBand: 3,
      lastCheckedAt: '2026-10-20T11:00:00.000Z',
      verificationExpiresAt: '2027-10-20T11:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 84,
      aliases: ['China Ceramics City Advisory', 'Jihua Lu Foshan'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777712', channel: 'email', contactValue: 'advisory@pearldelta.example', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('09:00', '18:00', [0, 6]),
      trustSignals: [],
      translations: {
        fr: {
          locale: 'fr',
          title: 'Pearl Delta Advisory Chancheng — Création d’Entité & Conformité Export',
          summary: 'Cabinet B2B à Foshan Chancheng spécialisé dans l’immatriculation d’entités commerciales, la fiscalité et la vérification de contrats.',
          description: 'Accompagnement structuré pour bureaux de représentation, sociétés de négoce à Hong Kong ou en Chine continentale, ouverture comptable et conformité documentaire export.',
          addressTranslated: 'Bureau 1402, Tour A, Hongyu Guojin Building, 115 Jihua 4th Road, Chancheng, Foshan',
          servicesTags: ['Création de société', 'Comptabilité & fiscalité', 'Revue contractuelle'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Pearl Delta Advisory Chancheng — Entity Setup & Export Compliance',
          summary: 'Chancheng corporate advisory supporting foreign buyers with HK/Mainland entity setup, tax compliance and supplier contract checks.',
          description: 'B2B administrative and compliance firm near Foshan ceramics corridor assisting international traders with representative office orientation, tax partners and trade documentation.',
          addressTranslated: 'Suite 1402, Tower A, Hongyu Guojin Building, 115 Jihua 4th Rd, Chancheng, Foshan',
          servicesTags: ['Company Setup', 'Accounting & Tax', 'Trade Compliance'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333309',
      organizationId: '44444444-4444-4444-8444-444444444405',
      primaryCategoryId: CATEGORY_ID_BY_KEY.hotels,
      categoryKey: 'hotels',
      slug: 'pazhou-pearl-serviced-apartments',
      officialName: 'Guangzhou Pearl Riverside Serviced Residences Co., Ltd.',
      commonName: 'Pearl Serviced Apartments Pazhou',
      status: 'published',
      trustStatus: 'location_checked',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111103',
      districtSlug: 'haizhu-pazhou',
      districtName: 'Haizhu (Pazhou / Canton Fair)',
      addressZh: '广州市海珠区新港东路1022号保利世界贸易中心公寓D座',
      nearestMetroOrLandmark: 'Métro Pazhou (Ligne 8 — 3 min à pied du complexe Canton Fair)',
      coordinatesWgs84: { lat: 23.1014, lng: 113.3642 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 3,
      lastCheckedAt: '2026-11-15T10:00:00.000Z',
      verificationExpiresAt: '2027-11-15T10:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 91,
      aliases: ['PWTC Apartments', 'Canton Fair Residence', 'Pazhou Appartement'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777713', channel: 'phone', contactValue: '+862089223100', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777714', channel: 'wechat', contactValue: 'PearlPazhouRes', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('00:00', '23:59', []),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        VERIFIED_PHOTOS.apartment1,
        VERIFIED_PHOTOS.apartment2,
        VERIFIED_PHOTOS.apartment3,
        VERIFIED_PHOTOS.hotelSuite1
      ].map((url, idx) => ({
        id: `pazhou-apt-media-${idx + 1}`,
        url,
        mediaType: 'image' as const,
        creditText: 'Unsplash · Verified'
      })),
      attributes: {
        accommodationProfile: {
          propertyType: 'serviced_apartment',
          foreignGuestRegistration: true,
          checkInTime: '12:00',
          checkOutTime: '14:00',
          startingPriceCny: 360,
          monthlyRateFromCny: 6800,
          depositPolicyFr: 'Séjour court : caution 500 ¥. Séjour mensuel (30j+) : 1 mois de caution, facturation société disponible.',
          depositPolicyEn: 'Short stay: 500 ¥ deposit. Monthly stay (30d+): 1-month refundable deposit, corporate fapiao invoice available.',
          policies: {
            checkInFrom: '12:00',
            checkOutUntil: '14:00',
            allowed: [
              'Passeport étranger (涉外登记)',
              'Cuisine & séjours 30j+',
              'Facture Fapiao société',
              'Visiteurs jusqu’à 22h'
            ],
            notAllowed: ['Sous-location', 'Animaux', 'Fumer dans les appartements'],
            conditionsFr: 'Caution 500 ¥ (court séjour) ou 1 mois (mensuel). Entrée dès 12h selon disponibilité, sortie max 14h.',
            conditionsEn: '500 ¥ short-stay deposit (1 month for monthly lease). Check-in from 12:00, check-out by 14:00.'
          },
          amenities: [
            'Cuisine Équipée',
            'Lave-linge',
            'Passeport Étranger OK',
            'Tarif Mensuel',
            'Foire de Canton 3 min',
            'Wi-Fi Fibre 500M'
          ],
          units: [
            {
              id: 'pazhou-studio-exec',
              nameFr: 'Studio Exécutif Cuisine',
              nameEn: 'Executive Kitchen Studio',
              areaSqm: 42,
              bedConfigFr: '1 grand lit 1,8 m + kitchenette',
              bedConfigEn: '1 King bed + kitchenette',
              maxGuests: 2,
              hasWindow: true,
              breakfastIncluded: false,
              freeCancellation: true,
              pricePerNightCny: 360,
              monthlyRateCny: 6800,
              imageUrl: VERIFIED_PHOTOS.apartment1
            },
            {
              id: 'pazhou-1br-river',
              nameFr: 'Appartement 1 Chambre Salon',
              nameEn: '1-Bedroom Business Suite',
              areaSqm: 62,
              bedConfigFr: '1 lit 1,8 m + salon bureau',
              bedConfigEn: '1 King + work lounge',
              maxGuests: 3,
              hasWindow: true,
              breakfastIncluded: false,
              freeCancellation: true,
              pricePerNightCny: 490,
              monthlyRateCny: 8900,
              imageUrl: VERIFIED_PHOTOS.apartment2
            },
            {
              id: 'pazhou-2br-team',
              nameFr: 'Résidence 2 Chambres Équipe',
              nameEn: '2-Bedroom Buyers Residence',
              areaSqm: 88,
              bedConfigFr: '2 lits King + cuisine complète',
              bedConfigEn: '2 King beds + full kitchen',
              maxGuests: 4,
              hasWindow: true,
              breakfastIncluded: false,
              freeCancellation: true,
              pricePerNightCny: 690,
              monthlyRateCny: 12500,
              imageUrl: VERIFIED_PHOTOS.apartment3
            }
          ]
        }
      },
      relatedListingIds: [
        '33333333-3333-4333-8333-333333333306',
        '33333333-3333-4333-8333-333333333304',
        '33333333-3333-4333-8333-333333333305'
      ],
      translations: {
        fr: {
          locale: 'fr',
          title: 'Pearl Serviced Apartments Pazhou — Appartements Meublés & Séjours Mensuels',
          summary: 'Résidence hôtelière face à la Foire de Canton avec cuisine équipée, lave-linge, enregistrement étranger et tarifs nuitée ou mensuels.',
          description: 'Appartements spacieux dans le complexe Poly World Trade Center pour acheteurs et équipes en mission moyenne ou longue durée à Guangzhou.',
          addressTranslated: 'Tour D, Poly World Trade Center Residences, 1022 Xingang East Rd, Haizhu, Guangzhou',
          servicesTags: ['Appartement meublé', 'Séjour mensuel', 'Foire de Canton', 'Cuisine équipée'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Pearl Serviced Apartments Pazhou — Furnished Suites & Monthly Stays',
          summary: 'Serviced apartments steps from Canton Fair with full kitchen, washer, foreign passport registration, nightly & monthly rates.',
          description: 'Spacious furnished residences inside PWTC Tower D built for international buyers and sourcing teams staying in Guangzhou.',
          addressTranslated: 'Tower D, Poly World Trade Center Residences, 1022 Xingang East Rd, Haizhu, Guangzhou',
          servicesTags: ['Serviced Apartment', 'Monthly Rate', 'Canton Fair', 'Full Kitchen'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333310',
      organizationId: '44444444-4444-4444-8444-444444444406',
      primaryCategoryId: CATEGORY_ID_BY_KEY.hotels,
      categoryKey: 'hotels',
      slug: 'lecong-trade-suites-foshan',
      officialName: 'Foshan Shunde Lecong Trade Suites Hotel Co., Ltd.',
      commonName: 'Lecong Trade Suites Foshan',
      status: 'published',
      trustStatus: 'location_checked',
      cityCode: 'foshan',
      districtId: '11111111-1111-4111-8111-111111111104',
      districtSlug: 'shunde-lecong',
      districtName: 'Shunde (Lecong — Cité du Meuble)',
      addressZh: '佛山市顺德区乐从镇乐从大道东B268号贸易套房酒店',
      nearestMetroOrLandmark: 'Face au Louvre Furniture Mall (5 min) · Navette showrooms',
      coordinatesWgs84: { lat: 22.9618, lng: 113.1012 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-11-18T09:30:00.000Z',
      verificationExpiresAt: '2027-11-18T09:30:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 87,
      aliases: ['Lecong Furniture Hotel', 'Louvre Foshan Suites'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777715', channel: 'phone', contactValue: '+8675728826600', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('00:00', '23:59', []),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        VERIFIED_PHOTOS.hotelSuite1,
        VERIFIED_PHOTOS.hotelRoom2,
        VERIFIED_PHOTOS.hotel1,
        VERIFIED_PHOTOS.hotelRoom1
      ].map((url, idx) => ({
        id: `lecong-hotel-media-${idx + 1}`,
        url,
        mediaType: 'image' as const,
        creditText: 'Unsplash · Verified'
      })),
      attributes: {
        accommodationProfile: {
          propertyType: 'hotel',
          foreignGuestRegistration: true,
          checkInTime: '12:00',
          checkOutTime: '14:00',
          startingPriceCny: 240,
          monthlyRateFromCny: 5400,
          depositPolicyFr: 'Caution 200 ¥ remboursable. Stockage gratuit jusqu’à 6 cartons d’échantillons en réserve sécurisée.',
          depositPolicyEn: '200 ¥ refundable deposit. Complimentary storage for up to 6 sample cartons in locked room.',
          policies: {
            checkInFrom: '12:00',
            checkOutUntil: '14:00',
            allowed: [
              'Passeport étranger (涉外登记)',
              'Stockage jusqu’à 6 cartons',
              'Navette showrooms gratuite',
              'Parking privé'
            ],
            notAllowed: ['Fumer en chambre', 'Animaux', 'Stockage produits inflammables'],
            conditionsFr: 'Caution 200 ¥ remboursée au départ. Annulation sans frais 24h avant l’arrivée.',
            conditionsEn: '200 ¥ deposit refunded at check-out. Free cancellation up to 24h before arrival.'
          },
          amenities: [
            'Navette Showrooms',
            'Stockage Échantillons',
            'Passeport Étranger OK',
            'Petit-déj Halal/Intl',
            'Parking Gratuit'
          ],
          units: [
            {
              id: 'lecong-deluxe-king',
              nameFr: 'Chambre Supérieure King',
              nameEn: 'Superior King Room',
              areaSqm: 30,
              bedConfigFr: '1 grand lit 1,8 m',
              bedConfigEn: '1 King bed 1.8m',
              maxGuests: 2,
              hasWindow: true,
              breakfastIncluded: true,
              freeCancellation: true,
              pricePerNightCny: 240,
              imageUrl: VERIFIED_PHOTOS.hotelRoom2
            },
            {
              id: 'lecong-twin-pro',
              nameFr: 'Chambre Twin Sourcing',
              nameEn: 'Sourcing Twin Room',
              areaSqm: 34,
              bedConfigFr: '2 lits 1,35 m + bureau',
              bedConfigEn: '2 beds 1.35m + desk',
              maxGuests: 2,
              hasWindow: true,
              breakfastIncluded: true,
              freeCancellation: true,
              pricePerNightCny: 270,
              imageUrl: VERIFIED_PHOTOS.hotelRoom1
            },
            {
              id: 'lecong-suite-showroom',
              nameFr: 'Suite Affaires Lecong',
              nameEn: 'Lecong Business Suite',
              areaSqm: 52,
              bedConfigFr: '1 lit King + salon réunion',
              bedConfigEn: '1 King + meeting lounge',
              maxGuests: 3,
              hasWindow: true,
              breakfastIncluded: true,
              freeCancellation: true,
              pricePerNightCny: 390,
              monthlyRateCny: 8400,
              imageUrl: VERIFIED_PHOTOS.hotelSuite1
            }
          ]
        }
      },
      relatedListingIds: [
        '33333333-3333-4333-8333-333333333303',
        '33333333-3333-4333-8333-333333333308'
      ],
      translations: {
        fr: {
          locale: 'fr',
          title: 'Lecong Trade Suites Foshan — Hôtel Acheteurs Mobilier & BTP',
          summary: 'Hôtel vérifié à 5 minutes du Louvre Furniture Mall avec stockage d’échantillons, navette showrooms et accueil passeports étrangers.',
          description: 'Base idéale à Foshan Shunde pour les acheteurs de mobilier, luminaires et céramique souhaitant éviter les trajets quotidiens depuis Guangzhou.',
          addressTranslated: 'B268 Lecong East Avenue, Shunde, Foshan',
          servicesTags: ['Hôtel Foshan', 'Proche Louvre Mobilier', 'Consigne échantillons'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Lecong Trade Suites Foshan — Furniture & Building Materials Buyers Hotel',
          summary: 'Verified buyers hotel 5 minutes from Louvre Furniture Mall with free sample storage, showroom shuttle and foreign passport check-in.',
          description: 'Practical Foshan Shunde base for furniture, lighting and ceramics buyers looking for quiet rooms right next to Lecong showrooms.',
          addressTranslated: 'B268 Lecong East Avenue, Shunde District, Foshan',
          servicesTags: ['Foshan Hotel', 'Near Louvre Mall', 'Sample Storage'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333311',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.restaurants,
      categoryKey: 'restaurants',
      slug: 'sanyuanli-dakar-grill-guangzhou',
      officialName: '广州市越秀区三元里达喀尔清真烧烤餐厅',
      commonName: 'Dakar Grill Sanyuanli',
      status: 'published',
      trustStatus: 'location_checked',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111101',
      districtSlug: 'yuexiu-xiaobei',
      districtName: 'Yuexiu (Xiaobei / Sanyuanli)',
      addressZh: '广州市越秀区广园西路108号二楼达喀尔清真餐厅',
      nearestMetroOrLandmark: 'Face au Marché Canaan · Métro Sanyuanli (Ligne 2)',
      coordinatesWgs84: { lat: 23.1574, lng: 113.2606 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-11-18T11:00:00.000Z',
      verificationExpiresAt: '2027-11-18T11:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 85,
      aliases: ['Canaan Grill', 'Sanyuanli Halal Grill', 'Dakar Grill'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777716', channel: 'phone', contactValue: '+862086551980', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('11:00', '23:30', []),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        VERIFIED_PHOTOS.dishGrill1,
        VERIFIED_PHOTOS.restaurant2,
        VERIFIED_PHOTOS.dishKebab1,
        VERIFIED_PHOTOS.dishPlatter1
      ].map((url, idx) => ({
        id: `dakar-grill-media-${idx + 1}`,
        url,
        mediaType: 'image' as const,
        creditText: 'Unsplash · Verified'
      })),
      attributes: {
        restaurantProfile: {
          cuisineTags: ['Grillades', 'Halal', 'Ouest-Africain', 'Braise'],
          halalCertified: true,
          avgSpendCny: 75,
          privateRoomAvailable: true,
          deliveryAvailable: true,
          seatingCapacity: 65,
          dishes: [
            {
              id: 'dakar-poisson-braise',
              nameFr: 'Poisson Braisé & Attiéké',
              nameEn: 'Charcoal Grilled Fish & Attieke',
              nameZh: '炭烤全鱼配木薯粉',
              category: 'grill',
              priceCny: 88,
              isSignature: true,
              imageUrl: VERIFIED_PHOTOS.dishGrill1
            },
            {
              id: 'dakar-brochettes',
              nameFr: 'Brochettes Bœuf Suya',
              nameEn: 'Spiced Beef Suya Skewers',
              nameZh: '非洲香料烤牛肉串',
              category: 'grill',
              priceCny: 62,
              isSignature: true,
              imageUrl: VERIFIED_PHOTOS.dishKebab1
            },
            {
              id: 'dakar-poulet-braise',
              nameFr: 'Demi-Poulet Braisé & Alloco',
              nameEn: 'Half Flame-Grilled Chicken & Plantain',
              nameZh: '炭烤半鸡配炸芭蕉',
              category: 'signature',
              priceCny: 68,
              isSignature: true,
              imageUrl: VERIFIED_PHOTOS.dishFeast1
            },
            {
              id: 'dakar-set-canaan',
              nameFr: 'Formule Midi Acheteur Canaan',
              nameEn: 'Canaan Buyer Express Lunch',
              nameZh: '迦南采购午市套餐',
              category: 'set_menu',
              priceCny: 55,
              isSignature: false,
              servesCount: 1,
              imageUrl: VERIFIED_PHOTOS.dishBowl1
            },
            {
              id: 'dakar-plateau-6',
              nameFr: 'Grand Plateau Grillades (6 pers.)',
              nameEn: 'Mixed Grill Platter (6 pax)',
              nameZh: '六人炭烤拼盘套餐',
              category: 'set_menu',
              priceCny: 368,
              isSignature: true,
              servesCount: 6,
              imageUrl: VERIFIED_PHOTOS.dishPlatter1
            }
          ]
        }
      },
      relatedListingIds: [
        '33333333-3333-4333-8333-333333333302',
        '33333333-3333-4333-8333-333333333301',
        '33333333-3333-4333-8333-333333333305'
      ],
      translations: {
        fr: {
          locale: 'fr',
          title: 'Dakar Grill Sanyuanli — Poisson Braisé, Grillades Halal & Attiéké',
          summary: 'Table grillades halal juste en face du Marché Canaan, idéale pour déjeuner vite entre deux fournisseurs ou dîner en équipe.',
          description: 'Cuisine braisée au charbon, poisson entier, brochettes suya et attiéké servis jusqu’à 23h30 avec salon privé pour groupes d’acheteurs.',
          addressTranslated: '2e étage, 108 Guangyuan West Road, Sanyuanli, Yuexiu, Guangzhou',
          servicesTags: ['Grillades Halal', 'Face Marché Canaan', 'Salon privé'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Dakar Grill Sanyuanli — Charcoal Fish, Halal Grill & Attieke',
          summary: 'Halal charcoal grill right across from Canaan Market, built for quick buyer lunches and evening team dinners.',
          description: 'Flame-grilled whole fish, spiced beef suya skewers and West African platters open until 23:30 with private group dining.',
          addressTranslated: '2F, 108 Guangyuan West Road, Sanyuanli, Yuexiu, Guangzhou',
          servicesTags: ['Halal Grill', 'Opposite Canaan Market', 'Private Room'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333312',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.restaurants,
      categoryKey: 'restaurants',
      slug: 'addis-atlas-business-dining-guangzhou',
      officialName: '广州市越秀区亚的斯阿特拉斯商务清真餐厅',
      commonName: 'Addis & Atlas Dining Xiaobei',
      status: 'published',
      trustStatus: 'location_checked',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111101',
      districtSlug: 'yuexiu-xiaobei',
      districtName: 'Yuexiu (Xiaobei / Sanyuanli)',
      addressZh: '广州市越秀区环市中路316号金鹰大厦三楼',
      nearestMetroOrLandmark: 'Métro Xiaobei (Ligne 5 — Sortie B, 3 min)',
      coordinatesWgs84: { lat: 23.1462, lng: 113.2794 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-11-18T11:30:00.000Z',
      verificationExpiresAt: '2027-11-18T11:30:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 88,
      aliases: ['Addis Atlas Xiaobei', 'Golden Eagle Halal Restaurant'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777717', channel: 'phone', contactValue: '+862083584420', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('11:30', '23:00', []),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        VERIFIED_PHOTOS.restaurant2,
        VERIFIED_PHOTOS.dishFeast1,
        VERIFIED_PHOTOS.dishStew1,
        VERIFIED_PHOTOS.restaurant1
      ].map((url, idx) => ({
        id: `addis-atlas-media-${idx + 1}`,
        url,
        mediaType: 'image' as const,
        creditText: 'Unsplash · Verified'
      })),
      attributes: {
        restaurantProfile: {
          cuisineTags: ['Éthiopien', 'Marocain', 'Halal', 'Table d’Affaires'],
          halalCertified: true,
          avgSpendCny: 88,
          privateRoomAvailable: true,
          deliveryAvailable: true,
          seatingCapacity: 80,
          dishes: [
            {
              id: 'addis-tajine-agneau',
              nameFr: 'Tajine d’Agneau aux Pruneaux',
              nameEn: 'Moroccan Lamb & Prune Tagine',
              nameZh: '摩洛哥蜜枣炖羊肉塔吉锅',
              category: 'signature',
              priceCny: 92,
              isSignature: true,
              imageUrl: VERIFIED_PHOTOS.dishStew1
            },
            {
              id: 'addis-beyaynetu',
              nameFr: 'Plateau Injera & Doro Wat',
              nameEn: 'Injera & Doro Wat Platter',
              nameZh: '埃塞俄比亚特色英吉拉拼盘',
              category: 'signature',
              priceCny: 86,
              isSignature: true,
              imageUrl: VERIFIED_PHOTOS.dishFeast1
            },
            {
              id: 'addis-couscous-royal',
              nameFr: 'Couscous Royal Halal',
              nameEn: 'Royal Halal Couscous',
              nameZh: '皇家清真库斯库斯',
              category: 'signature',
              priceCny: 84,
              isSignature: true,
              imageUrl: VERIFIED_PHOTOS.dishBowl1
            },
            {
              id: 'addis-menu-b2b',
              nameFr: 'Dîner Salon Privé B2B (6 pers.)',
              nameEn: 'B2B Private Room Dinner (6 pax)',
              nameZh: '商务包厢六人晚宴套餐',
              category: 'set_menu',
              priceCny: 498,
              isSignature: true,
              servesCount: 6,
              imageUrl: VERIFIED_PHOTOS.dishPlatter1
            }
          ]
        }
      },
      relatedListingIds: [
        '33333333-3333-4333-8333-333333333305',
        '33333333-3333-4333-8333-333333333307',
        '33333333-3333-4333-8333-333333333301'
      ],
      translations: {
        fr: {
          locale: 'fr',
          title: 'Addis & Atlas Dining Xiaobei — Table d’Affaires Halal & Salons Privés',
          summary: 'Restaurant gastronomique halal éthiopien et marocain à 3 minutes du métro Xiaobei, équipé de salons privés pour dîners fournisseurs.',
          description: 'Cadre calme et soigné au 3e étage de Golden Eagle Plaza, idéal pour inviter un fournisseur, un transitaire ou une délégation commerciale.',
          addressTranslated: '3e étage, Golden Eagle Plaza, 316 Huanshi Middle Road, Yuexiu, Guangzhou',
          servicesTags: ['Table d’affaires', 'Halal', 'Salon privé B2B', 'Éthiopien & Marocain'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Addis & Atlas Dining Xiaobei — Halal Business Dining & Private Rooms',
          summary: 'Upscale Ethiopian & Moroccan Halal dining 3 minutes from Xiaobei Metro with private rooms for supplier dinners.',
          description: 'Calm business dining room on 3F Golden Eagle Plaza designed for hosting suppliers, freight partners and visiting delegations.',
          addressTranslated: '3F, Golden Eagle Plaza, 316 Huanshi Middle Road, Yuexiu, Guangzhou',
          servicesTags: ['Business Dining', 'Halal', 'Private B2B Rooms', 'Ethiopian & Moroccan'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333313',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.freight,
      categoryKey: 'freight',
      slug: 'shenzhen-airbridge-cargo-futian',
      officialName: 'Shenzhen AirBridge Express & Africa Cargo Ltd.',
      commonName: 'AirBridge Cargo Shenzhen',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'shenzhen',
      districtId: '11111111-1111-4111-8111-111111111117',
      districtSlug: 'shenzhen-futian',
      districtName: 'Futian (Huaqiangbei)',
      addressZh: '深圳市福田区华强北振兴路赛格物流中心A座305',
      nearestMetroOrLandmark: 'Métro Huaqiang Road (Ligne 1 — Sortie A)',
      coordinatesWgs84: { lat: 22.5438, lng: 114.0866 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-11-01T10:00:00.000Z',
      verificationExpiresAt: '2027-11-01T10:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 91,
      aliases: ['AirBridge Shenzhen', 'Huaqiangbei Air Cargo', '深圳非洲空运'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777718', channel: 'whatsapp', contactValue: '+8613800138013', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777719', channel: 'wechat', contactValue: 'airbridge_sz_cargo', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777720', channel: 'email', contactValue: 'ops@airbridge-sz.example', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('09:00', '19:30', [0]),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' },
        { signalKey: 'median_first_reply_hours', source: 'platform_telemetry', observationWindow: '90d', publishedValue: '1.8' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888813', url: VERIFIED_PHOTOS.cargo2, mediaType: 'image', creditText: 'Shenzhen Air Cargo Hub' },
        { id: '88888888-8888-4888-8888-888888888814', url: VERIFIED_PHOTOS.warehouse2, mediaType: 'image', creditText: 'Futian Parcel Consolidation' }
      ],
      attributes: {
        freightProfile: {
          modes: ['air_cargo', 'express', 'sea_lcl'],
          ddpAvailable: true,
          freeStorageDays: 10,
          minWeightKg: 2,
          minVolumeCbm: 0.5,
          docFeeUsd: 25,
          warehouseCity: 'Shenzhen (Futian)',
          acceptedGoods: ['Smartphones & Accessoires', 'Électronique & Solaires', 'Batteries certifiées MSDS', 'Échantillons Express', 'Pièces détachées'],
          restrictedGoods: ['Poudres non déclarées', 'Liquides inflammables', 'Produits périssables'],
          corridors: [
            {
              countryCode: 'NG',
              countryNameFr: 'Nigeria',
              countryNameEn: 'Nigeria',
              portOrHub: 'Lagos',
              currency: 'USD',
              seaUsdPerCbm: 240,
              airUsdPerKg: 9.2,
              expressUsdPerKg: 13.5,
              seaRateLocal: 240,
              airRateLocal: 9.2,
              expressRateLocal: 13.5,
              cityRates: [
                { city: 'Lagos', seaRate: 240, airRate: 9.2, expressRate: 13.5 },
                { city: 'Abuja', seaRate: 265, airRate: 10.2, expressRate: 14.8 }
              ],
              seaTransitDays: '36–42j',
              airTransitDays: '5–7j',
              frequencyFr: '3x / semaine',
              frequencyEn: '3x / week',
              directRoute: true
            },
            {
              countryCode: 'KE',
              countryNameFr: 'Kenya',
              countryNameEn: 'Kenya',
              portOrHub: 'Nairobi',
              currency: 'USD',
              seaUsdPerCbm: 215,
              airUsdPerKg: 8.8,
              expressUsdPerKg: 12.8,
              seaRateLocal: 215,
              airRateLocal: 8.8,
              expressRateLocal: 12.8,
              cityRates: [
                { city: 'Nairobi', seaRate: 215, airRate: 8.8, expressRate: 12.8 },
                { city: 'Mombasa', seaRate: 195, airRate: 9.4, expressRate: 13.4 }
              ],
              seaTransitDays: '28–35j',
              airTransitDays: '4–6j',
              frequencyFr: '3x / semaine',
              frequencyEn: '3x / week',
              directRoute: true
            },
            {
              countryCode: 'CI',
              countryNameFr: "Côte d'Ivoire",
              countryNameEn: "Côte d'Ivoire",
              portOrHub: 'Abidjan',
              currency: 'XOF',
              seaUsdPerCbm: 250,
              airUsdPerKg: 10.2,
              expressUsdPerKg: 14.5,
              seaRateLocal: 150000,
              airRateLocal: 6100,
              expressRateLocal: 8700,
              cityRates: [{ city: 'Abidjan', seaRate: 150000, airRate: 6100, expressRate: 8700 }],
              seaTransitDays: '38–45j',
              airTransitDays: '5–8j',
              frequencyFr: '2x / semaine',
              frequencyEn: '2x / week',
              directRoute: true
            },
            {
              countryCode: 'SN',
              countryNameFr: 'Sénégal',
              countryNameEn: 'Senegal',
              portOrHub: 'Dakar',
              currency: 'XOF',
              seaUsdPerCbm: 245,
              airUsdPerKg: 10.0,
              expressUsdPerKg: 14.2,
              seaRateLocal: 147000,
              airRateLocal: 6000,
              expressRateLocal: 8500,
              cityRates: [{ city: 'Dakar', seaRate: 147000, airRate: 6000, expressRate: 8500 }],
              seaTransitDays: '37–44j',
              airTransitDays: '5–8j',
              frequencyFr: '2x / semaine',
              frequencyEn: '2x / week',
              directRoute: true
            },
            {
              countryCode: 'CD',
              countryNameFr: 'RD Congo',
              countryNameEn: 'DR Congo',
              portOrHub: 'Kinshasa',
              currency: 'USD',
              airUsdPerKg: 11.4,
              expressUsdPerKg: 16.0,
              airRateLocal: 11.4,
              expressRateLocal: 16.0,
              cityRates: [
                { city: 'Kinshasa', airRate: 11.4, expressRate: 16.0 },
                { city: 'Lubumbashi', airRate: 13.0, expressRate: 17.5 }
              ],
              airTransitDays: '6–9j',
              frequencyFr: '2x / semaine',
              frequencyEn: '2x / week',
              directRoute: true
            }
          ],
          tariffGrid: [
            { id: 'ab-ng-air-los', countryCode: 'NG', city: 'Lagos', productLabelFr: 'Électronique & Accessoires', productLabelEn: 'Electronics & Accessories', mode: 'air_cargo', unit: 'kg', price: 9.2, currency: 'USD', durationFr: '5–7 jours', durationEn: '5–7 days' },
            { id: 'ab-ng-exp-los', countryCode: 'NG', city: 'Lagos', productLabelFr: 'Express Urgent (batteries MSDS)', productLabelEn: 'Urgent Express (MSDS batteries)', mode: 'express', unit: 'kg', price: 13.5, currency: 'USD', durationFr: '3–4 jours', durationEn: '3–4 days' },
            { id: 'ab-ng-sea-los', countryCode: 'NG', city: 'Lagos', productLabelFr: 'Groupage maritime LCL', productLabelEn: 'Sea LCL consolidation', mode: 'sea_lcl', unit: 'cbm', price: 240, currency: 'USD', durationFr: '36–42 jours', durationEn: '36–42 days' },
            { id: 'ab-ke-air-nbo', countryCode: 'KE', city: 'Nairobi', productLabelFr: 'Électronique & Solaires', productLabelEn: 'Electronics & Solar', mode: 'air_cargo', unit: 'kg', price: 8.8, currency: 'USD', durationFr: '4–6 jours', durationEn: '4–6 days' },
            { id: 'ab-ke-exp-nbo', countryCode: 'KE', city: 'Nairobi', productLabelFr: 'Express Urgent', productLabelEn: 'Urgent Express', mode: 'express', unit: 'kg', price: 12.8, currency: 'USD', durationFr: '3–4 jours', durationEn: '3–4 days' },
            { id: 'ab-ke-sea-mba', countryCode: 'KE', city: 'Mombasa', productLabelFr: 'Groupage maritime LCL', productLabelEn: 'Sea LCL consolidation', mode: 'sea_lcl', unit: 'cbm', price: 195, currency: 'USD', durationFr: '28–35 jours', durationEn: '28–35 days' },
            { id: 'ab-ci-air-abj', countryCode: 'CI', city: 'Abidjan', productLabelFr: 'Électronique & Colis normaux', productLabelEn: 'Electronics & Standard parcels', mode: 'air_cargo', unit: 'kg', price: 6100, currency: 'XOF', durationFr: '5–8 jours', durationEn: '5–8 days' },
            { id: 'ab-ci-exp-abj', countryCode: 'CI', city: 'Abidjan', productLabelFr: 'Express 3–5j', productLabelEn: 'Express 3–5d', mode: 'express', unit: 'kg', price: 8700, currency: 'XOF', durationFr: '3–5 jours', durationEn: '3–5 days' },
            { id: 'ab-sn-air-dkr', countryCode: 'SN', city: 'Dakar', productLabelFr: 'Électronique & Colis normaux', productLabelEn: 'Electronics & Standard parcels', mode: 'air_cargo', unit: 'kg', price: 6000, currency: 'XOF', durationFr: '5–8 jours', durationEn: '5–8 days' },
            { id: 'ab-cd-air-fih', countryCode: 'CD', city: 'Kinshasa', productLabelFr: 'Électronique & Smartphones', productLabelEn: 'Electronics & Smartphones', mode: 'air_cargo', unit: 'kg', price: 11.4, currency: 'USD', durationFr: '6–9 jours', durationEn: '6–9 days' },
            { id: 'ab-cd-exp-fih', countryCode: 'CD', city: 'Kinshasa', productLabelFr: 'Express Urgent', productLabelEn: 'Urgent Express', mode: 'express', unit: 'kg', price: 16.0, currency: 'USD', durationFr: '3–5 jours', durationEn: '3–5 days' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'AirBridge Cargo Shenzhen — Fret Aérien Express & Électronique DDP',
          summary: 'Spécialiste aérien et express à Huaqiangbei pour smartphones, batteries certifiées et colis urgents vers Lagos, Nairobi, Abidjan, Dakar et Kinshasa.',
          description: 'Entrepôt de consolidation aérienne au cœur de Futian (Shenzhen) avec 3 départs par semaine, dédouanement DDP clé en main et reconditionnement sécurisé pour électronique.',
          addressTranslated: 'Tour A 305, SEG Logistics Center, Zhenxing Rd, Huaqiangbei, Futian, Shenzhen',
          servicesTags: ['Fret Aérien DDP', 'Batteries MSDS', 'Express 5–7j', 'Huaqiangbei'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'AirBridge Cargo Shenzhen — Express Air Freight & Electronics DDP',
          summary: 'Huaqiangbei air & express cargo desk for electronics, certified batteries and urgent parcels to Lagos, Nairobi, Abidjan, Dakar and Kinshasa.',
          description: 'Futian air-consolidation warehouse with 3 weekly departures, turnkey DDP customs clearance and anti-static repacking for Shenzhen tech buyers.',
          addressTranslated: 'Tower A 305, SEG Logistics Center, Zhenxing Rd, Huaqiangbei, Futian, Shenzhen',
          servicesTags: ['Air Cargo DDP', 'MSDS Batteries', '5–7d Express', 'Huaqiangbei'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333314',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.freight,
      categoryKey: 'freight',
      slug: 'atlantic-port-groupage-guangzhou',
      officialName: 'Guangzhou Atlantic Port Heavy Cargo & Sea LCL Co., Ltd.',
      commonName: 'Atlantic Port Maritime Guangzhou',
      status: 'published',
      trustStatus: 'location_checked',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111102',
      districtSlug: 'baiyun-logistics',
      districtName: 'Baiyun (Hub Logistique & Cuir)',
      addressZh: '广州市白云区增槎路江南货运市场C区18号仓',
      nearestMetroOrLandmark: 'Zone Logistique Zengcha Rd (Baiyun)',
      coordinatesWgs84: { lat: 23.1682, lng: 113.2185 },
      spokenLanguages: ['fr', 'en', 'pt', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-10-28T09:30:00.000Z',
      verificationExpiresAt: '2027-10-28T09:30:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 86,
      aliases: ['Atlantic Port Maritime', 'Zengcha Maritime Warehouse', '增槎路海运仓'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777721', channel: 'whatsapp', contactValue: '+8613800138014', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777722', channel: 'wechat', contactValue: 'atlantic_lcl_gz', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777723', channel: 'phone', contactValue: '+862081234514', isPublic: true, isVerified: false }
      ],
      hours: makeDailyHours('08:30', '18:30', [0]),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888815', url: VERIFIED_PHOTOS.cargo3, mediaType: 'image', creditText: 'Maritime Container Terminal' },
        { id: '88888888-8888-4888-8888-888888888816', url: VERIFIED_PHOTOS.warehouse3, mediaType: 'image', creditText: 'Heavy Cargo Loading Bay' }
      ],
      attributes: {
        freightProfile: {
          modes: ['sea_lcl', 'air_cargo'],
          ddpAvailable: true,
          freeStorageDays: 21,
          minWeightKg: 30,
          minVolumeCbm: 1,
          docFeeUsd: 40,
          warehouseCity: 'Guangzhou (Zengcha)',
          acceptedGoods: ['Mobilier & Cuisines Foshan', 'Carrelage & Matériaux BTP', 'Machines & Équipements', 'Panneaux solaires', 'Pièces automobiles'],
          restrictedGoods: ['Produits chimiques dangereux', 'Colis < 1 CBM sans groupage'],
          corridors: [
            {
              countryCode: 'CM',
              countryNameFr: 'Cameroun',
              countryNameEn: 'Cameroon',
              portOrHub: 'Douala',
              currency: 'XAF',
              seaUsdPerCbm: 230,
              airUsdPerKg: 12.0,
              seaRateLocal: 138000,
              airRateLocal: 7200,
              cityRates: [
                { city: 'Douala', seaRate: 138000, airRate: 7200 },
                { city: 'Yaoundé', seaRate: 152000, airRate: 7800 }
              ],
              seaTransitDays: '38–45j',
              airTransitDays: '8–11j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true
            },
            {
              countryCode: 'GA',
              countryNameFr: 'Gabon',
              countryNameEn: 'Gabon',
              portOrHub: 'Libreville',
              currency: 'XAF',
              seaUsdPerCbm: 255,
              airUsdPerKg: 13.0,
              seaRateLocal: 153000,
              airRateLocal: 7800,
              cityRates: [
                { city: 'Libreville', seaRate: 153000, airRate: 7800 },
                { city: 'Port-Gentil', seaRate: 168000, airRate: 8400 }
              ],
              seaTransitDays: '40–48j',
              airTransitDays: '8–12j',
              frequencyFr: '2x / mois',
              frequencyEn: 'Bi-weekly',
              directRoute: true
            },
            {
              countryCode: 'CG',
              countryNameFr: 'Congo-Brazzaville',
              countryNameEn: 'Congo-Brazzaville',
              portOrHub: 'Pointe-Noire',
              currency: 'XAF',
              seaUsdPerCbm: 245,
              airUsdPerKg: 12.5,
              seaRateLocal: 147000,
              airRateLocal: 7500,
              cityRates: [
                { city: 'Pointe-Noire', seaRate: 147000, airRate: 7500 },
                { city: 'Brazzaville', seaRate: 165000, airRate: 8200 }
              ],
              seaTransitDays: '38–46j',
              airTransitDays: '8–12j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true
            },
            {
              countryCode: 'CD',
              countryNameFr: 'RD Congo',
              countryNameEn: 'DR Congo',
              portOrHub: 'Kinshasa',
              currency: 'USD',
              seaUsdPerCbm: 275,
              airUsdPerKg: 13.5,
              seaRateLocal: 275,
              airRateLocal: 13.5,
              cityRates: [
                { city: 'Kinshasa', seaRate: 275, airRate: 13.5 },
                { city: 'Matadi', seaRate: 255, airRate: 14.0 }
              ],
              seaTransitDays: '42–50j',
              airTransitDays: '9–13j',
              frequencyFr: '2x / mois',
              frequencyEn: 'Bi-weekly',
              directRoute: true
            },
            {
              countryCode: 'CI',
              countryNameFr: "Côte d'Ivoire",
              countryNameEn: "Côte d'Ivoire",
              portOrHub: 'Abidjan',
              currency: 'XOF',
              seaUsdPerCbm: 220,
              airUsdPerKg: 11.5,
              seaRateLocal: 132000,
              airRateLocal: 6900,
              cityRates: [{ city: 'Abidjan', seaRate: 132000, airRate: 6900 }],
              seaTransitDays: '35–42j',
              airTransitDays: '7–10j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true
            }
          ],
          tariffGrid: [
            { id: 'ap-cm-sea-dla', countryCode: 'CM', city: 'Douala', productLabelFr: 'Mobilier & Matériaux BTP (LCL)', productLabelEn: 'Furniture & Construction (LCL)', mode: 'sea_lcl', unit: 'cbm', price: 138000, currency: 'XAF', durationFr: '38–45 jours', durationEn: '38–45 days' },
            { id: 'ap-cm-air-dla', countryCode: 'CM', city: 'Douala', productLabelFr: 'Pièces & Colis urgents', productLabelEn: 'Spare parts & Urgent parcels', mode: 'air_cargo', unit: 'kg', price: 7200, currency: 'XAF', durationFr: '8–11 jours', durationEn: '8–11 days' },
            { id: 'ap-ga-sea-lbv', countryCode: 'GA', city: 'Libreville', productLabelFr: 'Mobilier & Équipements (LCL)', productLabelEn: 'Furniture & Equipment (LCL)', mode: 'sea_lcl', unit: 'cbm', price: 153000, currency: 'XAF', durationFr: '40–48 jours', durationEn: '40–48 days' },
            { id: 'ap-cg-sea-pnr', countryCode: 'CG', city: 'Pointe-Noire', productLabelFr: 'Mobilier Foshan & BTP (LCL)', productLabelEn: 'Foshan Furniture & BTP (LCL)', mode: 'sea_lcl', unit: 'cbm', price: 147000, currency: 'XAF', durationFr: '38–46 jours', durationEn: '38–46 days' },
            { id: 'ap-cg-sea-bzv', countryCode: 'CG', city: 'Brazzaville', productLabelFr: 'Mobilier Foshan & BTP (LCL)', productLabelEn: 'Foshan Furniture & BTP (LCL)', mode: 'sea_lcl', unit: 'cbm', price: 165000, currency: 'XAF', durationFr: '42–50 jours', durationEn: '42–50 days' },
            { id: 'ap-cd-sea-fih', countryCode: 'CD', city: 'Kinshasa', productLabelFr: 'Groupage Maritime LCL (via Matadi)', productLabelEn: 'Sea LCL Consolidation (via Matadi)', mode: 'sea_lcl', unit: 'cbm', price: 275, currency: 'USD', durationFr: '42–50 jours', durationEn: '42–50 days' },
            { id: 'ap-ci-sea-abj', countryCode: 'CI', city: 'Abidjan', productLabelFr: 'Mobilier & Carrelage (LCL)', productLabelEn: 'Furniture & Tiles (LCL)', mode: 'sea_lcl', unit: 'cbm', price: 132000, currency: 'XOF', durationFr: '35–42 jours', durationEn: '35–42 days' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'Atlantic Port Maritime — Groupage LCL & BTP Afrique Centrale',
          summary: 'Transit maritime lourd pour mobilier Foshan, carrelage et machines vers Douala, Pointe-Noire, Libreville, Kinshasa et Abidjan avec 21 jours de stockage offerts.',
          description: 'Plateforme maritime spécialisée dans les groupages volumineux (LCL dès 1 CBM) avec quai chariot élévateur et enlèvement direct usines Foshan.',
          addressTranslated: 'Entrepôt C18, Jiangnan Freight Market, Zengcha Road, Baiyun, Guangzhou',
          servicesTags: ['Groupage LCL', 'Afrique Centrale', '21j Stockage Offert', 'Enlèvement Foshan'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Atlantic Port Maritime — Heavy Sea LCL & Central Africa Freight',
          summary: 'Heavy maritime freight for Foshan furniture, tiles and machinery to Douala, Pointe-Noire, Libreville, Kinshasa and Abidjan with 21 free storage days.',
          description: 'Dedicated sea-freight warehouse handling heavy LCL consolidations from 1 CBM with forklift bays and direct Foshan factory pickup.',
          addressTranslated: 'Warehouse C18, Jiangnan Freight Market, Zengcha Road, Baiyun, Guangzhou',
          servicesTags: ['Sea LCL', 'Central Africa', '21d Free Storage', 'Foshan Pickup'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333315',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.sourcing,
      categoryKey: 'sourcing',
      slug: 'guangzhou-textile-qc-bureau',
      officialName: 'Guangzhou Baobab Apparel Sourcing & AQL Inspection Ltd.',
      commonName: 'Baobab Textile & QC Desk',
      status: 'published',
      trustStatus: 'performance_observed',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111101',
      districtSlug: 'yuexiu-xiaobei',
      districtName: 'Yuexiu (Xiaobei / Sanyuanli)',
      addressZh: '广州市越秀区环市中路308号越秀商务大厦1105室',
      nearestMetroOrLandmark: 'Métro Xiaobei (Ligne 5 — Sortie B, 4 min)',
      coordinatesWgs84: { lat: 23.1369, lng: 113.2775 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-10-30T11:00:00.000Z',
      verificationExpiresAt: '2027-10-30T11:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 93,
      aliases: ['Baobab Sourcing Guangzhou', 'Xiaobei Textile QC'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777724', channel: 'whatsapp', contactValue: '+8613800138015', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777725', channel: 'wechat', contactValue: 'baobab_qc_gz', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777726', channel: 'email', contactValue: 'sourcing@baobab-gz.example', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('09:00', '18:30', [0]),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' },
        { signalKey: 'median_first_reply_hours', source: 'platform_telemetry', observationWindow: '90d', publishedValue: '2.1' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888817', url: VERIFIED_PHOTOS.apparelShowroom1, mediaType: 'image', creditText: 'Apparel Quality Inspection' },
        { id: '88888888-8888-4888-8888-888888888818', url: VERIFIED_PHOTOS.office2, mediaType: 'image', creditText: 'Xiaobei Sourcing Office' }
      ],
      attributes: {
        sourcingProfile: {
          sectors: ['Prêt-à-porter & Mode', 'Tissus Zhongda', 'Chaussures & Sacs', 'Marque Privée (OEM)', 'Cosmétiques & Mèches'],
          citiesCovered: ['Guangzhou', 'Dongguan', 'Foshan'],
          minOrderUsd: 1500,
          commissionPercentMin: 3,
          commissionPercentMax: 5,
          qcInspectionFeeCny: 750,
          containerLoadingFeeCny: 550,
          factoryAuditAvailable: true,
          sampleConsolidationAvailable: true,
          services: [
            { id: 'bao-s1', key: 'factory_search', nameFr: 'Sourcing Ateliers Mode & Chaussures', nameEn: 'Apparel & Footwear Factory Sourcing', pricingLabelFr: '3–5 % valeur commande', pricingLabelEn: '3–5% order value', turnaroundFr: '2–4 jours', turnaroundEn: '2–4 days' },
            { id: 'bao-s2', key: 'oem_branding', nameFr: 'Étiquetage Marque Privée (OEM)', nameEn: 'Private Label & Packaging OEM', pricingLabelFr: 'Dès ¥600 / référence', pricingLabelEn: 'From ¥600 / SKU', turnaroundFr: '5–10 jours', turnaroundEn: '5–10 days' },
            { id: 'bao-s3', key: 'qc_inspection', nameFr: 'Contrôle Qualité AQL (Tailles/Coutures)', nameEn: 'AQL Garment QC Inspection', pricingLabelFr: '¥750 / journée', pricingLabelEn: '¥750 / day', turnaroundFr: 'Rapport photo 24h', turnaroundEn: '24h photo report' },
            { id: 'bao-s4', key: 'negotiation_samples', nameFr: 'Consolidation Échantillons Marchés', nameEn: 'Market Sample Consolidation', pricingLabelFr: '¥300 / lot', pricingLabelEn: '¥300 / batch', turnaroundFr: '48h', turnaroundEn: '48h' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'Baobab Textile & QC Desk — Sourcing Mode, OEM & Contrôle AQL Xiaobei',
          summary: 'Bureau d’achat francophone à Xiaobei spécialisé prêt-à-porter, chaussures, marque privée OEM et contrôle qualité avant dépôt transitaire.',
          description: 'Accompagnement complet des boutiques et grossistes africains entre Baima, Shisanhang, Zhongda et les ateliers de Baiyun : vérification tailles, étiquettes personnalisées et contrôle AQL.',
          addressTranslated: 'Bureau 1105, Yuexiu Business Building, 308 Huanshi Middle Rd, Yuexiu, Guangzhou',
          servicesTags: ['Sourcing Mode', 'Private Label OEM', 'Contrôle QC AQL', 'Xiaobei'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Baobab Textile & QC Desk — Apparel Sourcing, OEM & AQL QC Xiaobei',
          summary: 'Bilingual Xiaobei buying office for ready-to-wear, footwear, private-label OEM and pre-shipment AQL quality checks.',
          description: 'End-to-end apparel and footwear procurement across Baima, Shisanhang, Zhongda and Baiyun workshops with size-run audits and custom label production.',
          addressTranslated: 'Suite 1105, Yuexiu Business Building, 308 Huanshi Middle Rd, Yuexiu, Guangzhou',
          servicesTags: ['Apparel Sourcing', 'Private Label OEM', 'AQL QC Audit', 'Xiaobei'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333316',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.sourcing,
      categoryKey: 'sourcing',
      slug: 'shenzhen-huaqiang-tech-sourcing',
      officialName: 'Shenzhen VoltLink Electronics & Solar Sourcing Lab',
      commonName: 'VoltLink Tech Sourcing Shenzhen',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'shenzhen',
      districtId: '11111111-1111-4111-8111-111111111117',
      districtSlug: 'shenzhen-futian',
      districtName: 'Futian (Huaqiangbei)',
      addressZh: '深圳市福田区华强北路赛格广场2208室',
      nearestMetroOrLandmark: 'Métro Huaqiang North (Ligne 2/7 — SEG Plaza)',
      coordinatesWgs84: { lat: 22.5419, lng: 114.0878 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 3,
      lastCheckedAt: '2026-10-29T14:00:00.000Z',
      verificationExpiresAt: '2027-10-29T14:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 89,
      aliases: ['VoltLink Shenzhen', 'SEG Plaza Sourcing', 'Huaqiangbei QC'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777727', channel: 'whatsapp', contactValue: '+8613800138016', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777728', channel: 'wechat', contactValue: 'voltlink_sz_qc', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777729', channel: 'email', contactValue: 'tech@voltlink-sz.example', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('09:30', '18:30', [0]),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888819', url: VERIFIED_PHOTOS.electronics1, mediaType: 'image', creditText: 'Shenzhen Electronics Testing' },
        { id: '88888888-8888-4888-8888-888888888820', url: VERIFIED_PHOTOS.coworking1, mediaType: 'image', creditText: 'SEG Plaza Sourcing Desk' }
      ],
      attributes: {
        sourcingProfile: {
          sectors: ['Électronique & Accessoires', 'Solaire & Onduleurs', 'Smartphones & Audio', 'Caméras & Sécurité', 'OEM Tech'],
          citiesCovered: ['Shenzhen', 'Dongguan', 'Guangzhou'],
          minOrderUsd: 2500,
          commissionPercentMin: 4,
          commissionPercentMax: 6,
          qcInspectionFeeCny: 1000,
          containerLoadingFeeCny: 700,
          factoryAuditAvailable: true,
          sampleConsolidationAvailable: true,
          services: [
            { id: 'vl-s1', key: 'factory_search', nameFr: 'Sourcing Usines Tech & Solaire', nameEn: 'Tech & Solar Factory Sourcing', pricingLabelFr: '4–6 % valeur commande', pricingLabelEn: '4–6% order value', turnaroundFr: '3–5 jours', turnaroundEn: '3–5 days' },
            { id: 'vl-s2', key: 'qc_inspection', nameFr: 'Test Fonctionnel & Capacité Batteries', nameEn: 'Functional & Battery Capacity QC', pricingLabelFr: '¥1 000 / audit', pricingLabelEn: '¥1,000 / audit', turnaroundFr: 'Rapport vidéo 24h', turnaroundEn: '24h video report' },
            { id: 'vl-s3', key: 'oem_branding', nameFr: 'Personnalisation Logo & Boîte OEM', nameEn: 'OEM Logo & Packaging Setup', pricingLabelFr: 'Dès ¥800 / modèle', pricingLabelEn: 'From ¥800 / model', turnaroundFr: '7 jours', turnaroundEn: '7 days' },
            { id: 'vl-s4', key: 'negotiation_samples', nameFr: 'Test & Envoi Échantillons Express', nameEn: 'Sample Testing & Express Dispatch', pricingLabelFr: '¥350 / lot', pricingLabelEn: '¥350 / batch', turnaroundFr: '48h', turnaroundEn: '48h' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'VoltLink Tech Sourcing — Électronique, Solaire & Tests QC Huaqiangbei',
          summary: 'Ingénieurs sourcing à SEG Plaza Shenzhen pour accessoires mobiles, kits solaires, onduleurs et tests réels de capacité avant expédition.',
          description: 'Vérification directe des usines de Bao’an et Longhua : tests de tension, capacité réelle des batteries lithium, certification CE/MSDS et contrôle qualité vidéo.',
          addressTranslated: 'Bureau 2208, SEG Plaza, Huaqiang North Rd, Futian, Shenzhen',
          servicesTags: ['Solaire & Onduleurs', 'Électronique OEM', 'Test Batteries QC', 'Shenzhen'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'VoltLink Tech Sourcing — Electronics, Solar & Functional QC Huaqiangbei',
          summary: 'SEG Plaza sourcing engineers for mobile accessories, solar inverters and real capacity bench-testing before shipment.',
          description: 'Direct Bao’an & Longhua factory qualification with voltage testing, real lithium battery capacity verification, MSDS checks and video QC reports.',
          addressTranslated: 'Suite 2208, SEG Plaza, Huaqiang North Rd, Futian, Shenzhen',
          servicesTags: ['Solar & Inverters', 'Electronics OEM', 'Battery QC Tests', 'Shenzhen'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333317',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.interpreters,
      categoryKey: 'interpreters',
      slug: 'foshan-btp-interpreter-diallo',
      officialName: 'Foshan Diallo & Lin Trade Interpretation Desk',
      commonName: 'Diallo & Lin Interprètes Foshan',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'foshan',
      districtId: '11111111-1111-4111-8111-111111111104',
      districtSlug: 'shunde-lecong',
      districtName: 'Shunde (Lecong — Cité du Meuble)',
      addressZh: '佛山市顺德区乐从镇顺联家具城北区3座502',
      nearestMetroOrLandmark: 'Lecong Furniture Avenue (Shunlian North)',
      coordinatesWgs84: { lat: 22.9591, lng: 113.0948 },
      spokenLanguages: ['fr', 'pt', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-10-27T09:00:00.000Z',
      verificationExpiresAt: '2027-10-27T09:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 87,
      aliases: ['Diallo Interpreter Foshan', 'Lecong French Interpreter'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777730', channel: 'whatsapp', contactValue: '+8613800138017', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777731', channel: 'wechat', contactValue: 'diallo_foshan_interp', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777732', channel: 'email', contactValue: 'desk@diallolin-fs.example', isPublic: true, isVerified: false }
      ],
      hours: makeDailyHours('08:30', '18:30', []),
      trustSignals: [
        { signalKey: 'median_first_reply_hours', source: 'platform_telemetry', observationWindow: '90d', publishedValue: '1.9' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888821', url: VERIFIED_PHOTOS.advisory1, mediaType: 'image', creditText: 'Foshan Factory Negotiation' },
        { id: '88888888-8888-4888-8888-888888888822', url: VERIFIED_PHOTOS.furniture1, mediaType: 'image', creditText: 'Lecong Furniture Escort' }
      ],
      attributes: {
        interpreterProfile: {
          languagePairs: ['FR ↔ 中文', 'PT ↔ 中文', 'EN ↔ 中文'],
          dailyRateCny: 650,
          outOfCitySupplementCny: 180,
          baseCity: 'Foshan',
          citiesCovered: ['Foshan', 'Guangzhou', 'Zhongshan'],
          specialties: ['Mobilier & Hôtellerie', 'Céramique & BTP', 'Éclairage Guzhen', 'Négociation usines'],
          yearsExperience: 7,
          standardHoursPerDay: 8,
          cantonFairExperienced: true,
          missions: [
            { id: 'dl-m1', key: 'market_tour', nameFr: 'Tournée Showrooms Lecong / Céramique', nameEn: 'Lecong Furniture & Tile Tour', rateCny: 650, hoursIncluded: 8 },
            { id: 'dl-m2', key: 'factory_visit', nameFr: 'Visite Usine & Vérification Devis', nameEn: 'Factory Visit & Quote Check', rateCny: 750, hoursIncluded: 8 },
            { id: 'dl-m3', key: 'technical_negotiation', nameFr: 'Négociation Projet Hôtel / Villa', nameEn: 'Hotel / Villa Project Negotiation', rateCny: 850, hoursIncluded: 8 },
            { id: 'dl-m4', key: 'canton_fair', nameFr: 'Foire de Canton (Pazhou)', nameEn: 'Canton Fair (Pazhou)', rateCny: 780, hoursIncluded: 8 }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'Diallo & Lin Foshan — Interprètes FR/PT/Mandarin Mobilier, Céramique & BTP',
          summary: 'Interprètes spécialisés matériaux de construction, mobilier hôtelier et éclairage basés à Lecong (Foshan) avec accompagnement usines.',
          description: 'Plus de 7 ans d’expérience sur les marchés de Lecong, China Ceramics City et Guzhen pour sécuriser vos spécifications techniques, délais et conditions de paiement usine.',
          addressTranslated: 'Bloc 3 Suite 502, Shunlian Furniture City North, Lecong, Shunde, Foshan',
          servicesTags: ['FR/PT ↔ Mandarin', 'Mobilier & BTP', 'Foshan & Guzhen', 'Visite Usine'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Diallo & Lin Foshan — FR/PT/Mandarin Furniture, Ceramics & BTP Interpreters',
          summary: 'Dedicated building-materials, hospitality-furniture and lighting interpreters based in Lecong (Foshan) for showroom and factory visits.',
          description: 'Over 7 years supporting African developers across Lecong, China Ceramics City and Guzhen to verify specs, pricing and factory lead times.',
          addressTranslated: 'Block 3 Suite 502, Shunlian Furniture City North, Lecong, Shunde, Foshan',
          servicesTags: ['FR/PT ↔ Mandarin', 'Furniture & BTP', 'Foshan & Guzhen', 'Factory Audits'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333318',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.interpreters,
      categoryKey: 'interpreters',
      slug: 'shenzhen-tech-interpreter-chen',
      officialName: 'Shenzhen Meridian Bilingual Tech Interpreters',
      commonName: 'Meridian Tech Interpreters Shenzhen',
      status: 'published',
      trustStatus: 'performance_observed',
      cityCode: 'shenzhen',
      districtId: '11111111-1111-4111-8111-111111111117',
      districtSlug: 'shenzhen-futian',
      districtName: 'Futian (Huaqiangbei)',
      addressZh: '深圳市福田区深南中路2010号东风大厦1402室',
      nearestMetroOrLandmark: 'Métro Science Museum / Huaqiang Rd (Ligne 1)',
      coordinatesWgs84: { lat: 22.5404, lng: 114.0921 },
      spokenLanguages: ['en', 'fr', 'zh-CN'],
      priceBand: 3,
      lastCheckedAt: '2026-11-01T15:00:00.000Z',
      verificationExpiresAt: '2027-11-01T15:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 90,
      aliases: ['Meridian Shenzhen Interpreter', 'Huaqiangbei Tech Translator'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777733', channel: 'whatsapp', contactValue: '+8613800138018', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777734', channel: 'wechat', contactValue: 'meridian_sz_interp', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777735', channel: 'email', contactValue: 'booking@meridian-sz.example', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('08:30', '19:00', [0]),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' },
        { signalKey: 'median_first_reply_hours', source: 'platform_telemetry', observationWindow: '90d', publishedValue: '1.5' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888823', url: VERIFIED_PHOTOS.office1, mediaType: 'image', creditText: 'Shenzhen Technical Interpretation' },
        { id: '88888888-8888-4888-8888-888888888824', url: VERIFIED_PHOTOS.meeting1, mediaType: 'image', creditText: 'OEM Contract Negotiation' }
      ],
      attributes: {
        interpreterProfile: {
          languagePairs: ['EN ↔ 中文', 'FR ↔ 中文', 'AR ↔ 中文'],
          dailyRateCny: 750,
          outOfCitySupplementCny: 220,
          baseCity: 'Shenzhen',
          citiesCovered: ['Shenzhen', 'Dongguan', 'Guangzhou'],
          specialties: ['Électronique & IoT', 'Énergie Solaire', 'Machines Industrielles', 'Contrats OEM / NDA'],
          yearsExperience: 8,
          standardHoursPerDay: 8,
          cantonFairExperienced: true,
          missions: [
            { id: 'ms-m1', key: 'market_tour', nameFr: 'Tournée Huaqiangbei (Électronique)', nameEn: 'Huaqiangbei Electronics Tour', rateCny: 750, hoursIncluded: 8 },
            { id: 'ms-m2', key: 'factory_visit', nameFr: 'Audit Usine Shenzhen / Dongguan', nameEn: 'Shenzhen / Dongguan Factory Audit', rateCny: 850, hoursIncluded: 8 },
            { id: 'ms-m3', key: 'technical_negotiation', nameFr: 'Négociation Technique OEM / Solaire', nameEn: 'Technical OEM / Solar Negotiation', rateCny: 950, hoursIncluded: 8 },
            { id: 'ms-m4', key: 'canton_fair', nameFr: 'Foire de Canton / Hi-Tech Fair', nameEn: 'Canton Fair / Hi-Tech Fair', rateCny: 900, hoursIncluded: 8 }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'Meridian Tech Shenzhen — Interprètes EN/FR/AR/Mandarin Électronique & Usines',
          summary: 'Interprètes techniques confirmés à Shenzhen pour audits d’usines électroniques, énergie solaire, machines industrielles et négociations OEM.',
          description: 'Équipe d’interprètes ingénieurs couvrant Shenzhen, Dongguan et Guangzhou avec maîtrise du vocabulaire industriel, contrats OEM et fiches techniques.',
          addressTranslated: 'Suite 1402, Dongfeng Building, 2010 Shennan Middle Rd, Futian, Shenzhen',
          servicesTags: ['EN/FR/AR ↔ Mandarin', 'Usines Tech & Solaire', 'Contrats OEM', 'Shenzhen'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Meridian Tech Shenzhen — EN/FR/AR/Mandarin Electronics & Factory Interpreters',
          summary: 'Senior technical interpreters in Shenzhen for electronics, solar energy, industrial machinery audits and OEM contract negotiations.',
          description: 'Engineering-literate interpreters covering Shenzhen, Dongguan and Guangzhou for factory inspections, technical datasheets and supplier contracts.',
          addressTranslated: 'Suite 1402, Dongfeng Building, 2010 Shennan Middle Rd, Futian, Shenzhen',
          servicesTags: ['EN/FR/AR ↔ Mandarin', 'Tech & Solar Factories', 'OEM Contracts', 'Shenzhen'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333319',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.freight,
      categoryKey: 'freight',
      slug: 'krichda-services-guangzhou-congo',
      officialName: 'KRICHDA SERVICES Import & Export Chine–Congo',
      commonName: 'Krichda Services',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111102',
      districtSlug: 'baiyun-logistics',
      districtName: 'Baiyun (Hub Logistique & Cuir)',
      addressZh: '广东省广州市白云区黄石街道黄园路123号绿地时代云都汇1栋1317',
      nearestMetroOrLandmark: 'Huangshi / Greenland Times Yunduhui (Baiyun, Guangzhou)',
      coordinatesWgs84: { lat: 23.2142, lng: 113.2684 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-12-05T11:38:00.000Z',
      verificationExpiresAt: '2027-12-05T11:38:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 95,
      aliases: ['Krichda', 'Krichda Services', 'KRICHDA-B1', 'Congo Brazzaville Cargo'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777736', channel: 'whatsapp', contactValue: '+8613181707783', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777737', channel: 'phone', contactValue: '+8618520515353', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777738', channel: 'phone', contactValue: '+242066840550', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('09:00', '19:00', []),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888825', url: VERIFIED_PHOTOS.cargo1, mediaType: 'image', creditText: 'Krichda Services Air & Sea Cargo' },
        { id: '88888888-8888-4888-8888-888888888826', url: VERIFIED_PHOTOS.warehouse1, mediaType: 'image', creditText: 'Guangzhou & Foshan Warehouses' }
      ],
      attributes: {
        freightProfile: {
          modes: ['air_cargo', 'express', 'sea_lcl'],
          currency: 'XAF',
          ddpAvailable: true,
          freeStorageDays: 14,
          minWeightKg: 1,
          minVolumeCbm: 0.1,
          docFeeUsd: 0,
          warehouseCity: 'Guangzhou & Foshan Nanhai',
          secondaryWarehouseZh: '佛山市南海区里水镇二纵路洲村远华仓储 (入仓号: KRICHDA-B1)',
          roundingRulesFr: 'Poids < 1 kg facturé 1 kg · 1,10–1,34 kg → 1,5 kg · 1,35–1,99 kg → 2 kg · Volume < 0,1 m³ facturé 0,1 m³.',
          roundingRulesEn: 'Weight < 1 kg billed 1 kg · 1.10–1.34 kg → 1.5 kg · 1.35–1.99 kg → 2 kg · Volume < 0.1 CBM billed 0.1 CBM.',
          paymentTermsFr: 'Paiement à la livraison des colis (refus des colis en port dû / 拒收到付件).',
          paymentTermsEn: 'Cash on delivery upon arrival (freight-collect parcels to China warehouse rejected).',
          acceptedGoods: ['Produits ordinaires & Mode', 'Produits à batterie (Express)', 'Liquides & Médicaments (Express)', 'Téléphones & Ordinateurs', 'Colis lourds Bateau (CBM)'],
          restrictedGoods: ['Colis en port dû (拒收到付件)', 'Colis sans marque client (nom + tél étranger)'],
          corridors: [
            {
              countryCode: 'CG',
              countryNameFr: 'Congo-Brazzaville',
              countryNameEn: 'Congo-Brazzaville',
              portOrHub: 'Brazzaville & Pointe-Noire',
              currency: 'XAF',
              seaRatePerCbm: 220000,
              airRatePerKg: 10500,
              expressRatePerKg: 15000,
              seaTransitDays: '45–60j',
              airTransitDays: '10–14j (Express 2–3j)',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [
                { city: 'Brazzaville', seaRatePerCbm: 255000, airRatePerKg: 10500, expressRatePerKg: 15000, seaTransitDays: '45–60j', airTransitDays: '10–14j' },
                { city: 'Pointe-Noire', seaRatePerCbm: 220000, airRatePerKg: 11000, expressRatePerKg: 15000, seaTransitDays: '45–60j', airTransitDays: '10–14j' }
              ]
            }
          ],
          tariffGrid: [
            { id: 'kr-1', countryCode: 'CG', city: 'Brazzaville', productCategoryFr: 'Colis ordinaires (Avion Normal)', productCategoryEn: 'Standard Parcels (Normal Air)', mode: 'air_cargo', unit: 'kg', price: 10500, currency: 'XAF', transitDays: '10–14 jours', destinationNote: 'Brazzaville' },
            { id: 'kr-2', countryCode: 'CG', city: 'Pointe-Noire', productCategoryFr: 'Colis ordinaires (Avion Normal)', productCategoryEn: 'Standard Parcels (Normal Air)', mode: 'air_cargo', unit: 'kg', price: 11000, currency: 'XAF', transitDays: '10–14 jours', destinationNote: 'Pointe-Noire' },
            { id: 'kr-3', countryCode: 'CG', productCategoryFr: 'Produits ordinaires (Express)', productCategoryEn: 'Standard Goods (Express)', mode: 'express', unit: 'kg', price: 15000, currency: 'XAF', transitDays: '2–3 jours', destinationNote: 'Brazzaville / Pointe-Noire' },
            { id: 'kr-4', countryCode: 'CG', productCategoryFr: 'Produits à batterie (Express)', productCategoryEn: 'Battery Items (Express)', mode: 'express', unit: 'kg', price: 17000, currency: 'XAF', transitDays: '2–3 jours', destinationNote: 'Brazzaville / Pointe-Noire' },
            { id: 'kr-5', countryCode: 'CG', productCategoryFr: 'Téléphone', productCategoryEn: 'Smartphone', mode: 'express', unit: 'piece', price: 25000, currency: 'XAF', transitDays: '2–3 jours', destinationNote: 'Congo' },
            { id: 'kr-6', countryCode: 'CG', productCategoryFr: 'Ordinateur portable', productCategoryEn: 'Laptop Computer', mode: 'express', unit: 'piece', price: 40000, currency: 'XAF', transitDays: '2–3 jours', destinationNote: 'Congo' },
            { id: 'kr-7', countryCode: 'CG', city: 'Pointe-Noire', productCategoryFr: 'Fret Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 220000, currency: 'XAF', transitDays: '45–60 jours', destinationNote: 'Pointe-Noire' },
            { id: 'kr-8', countryCode: 'CG', city: 'Brazzaville', productCategoryFr: 'Fret Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 255000, currency: 'XAF', transitDays: '45–60 jours', destinationNote: 'Brazzaville' }
          ],
          africaOffices: [
            { city: 'Brazzaville', address: '01 bis rue Becket / Arrêt Mayité (diagonal bar Le Qatar), Mfilou', phone: '+242 06 684 05 50', contactName: 'Mr Ganel · Mr Eliezer (+242 06 826 34 84)' },
            { city: 'Pointe-Noire', address: 'Site 1: 7-7 de Dany, Tié-Tié · Site 2: Tchystère (pharmacie Eureka)', phone: '+242 06 499 05 62', contactName: 'Marie' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'Krichda Services — Fret Avion, Express 2–3j & Bateau Chine–Congo (FCFA)',
          summary: 'Transitaire Chine–Congo (Brazzaville & Pointe-Noire) en FCFA : Avion 10 500 FCFA/kg, Express 2–3j, Bateau dès 220 000 FCFA/CBM et paiement à la livraison.',
          description: 'Entrepôt Avion à Guangzhou Baiyun et entrepôt Bateau à Foshan Nanhai (code KRICHDA-B1). Expéditions ordinaires, liquides, médicaments, batteries, téléphones et ordinateurs avec agences de retrait à Brazzaville et Pointe-Noire.',
          addressTranslated: 'Bureau 1317, Bât. 1, Greenland Times Yunduhui, 123 Huangyuan Rd, Huangshi, Baiyun, Guangzhou',
          servicesTags: ['Congo Brazzaville', 'Pointe-Noire', 'Express 2–3j', 'Paiement livraison', 'FCFA'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Krichda Services — Air, 2–3d Express & Sea Cargo China–Congo (XAF)',
          summary: 'China–Congo forwarder (Brazzaville & Pointe-Noire) billed in XAF: Air 10,500 FCFA/kg, 2–3d Express, Sea from 220,000 FCFA/CBM, pay on delivery.',
          description: 'Guangzhou Baiyun Air hub and Foshan Nanhai Sea warehouse (code KRICHDA-B1) shipping general cargo, batteries, phones, laptops and liquids to Brazzaville and Pointe-Noire.',
          addressTranslated: 'Unit 1317, Bldg 1, Greenland Times Yunduhui, 123 Huangyuan Rd, Huangshi, Baiyun, Guangzhou',
          servicesTags: ['Congo Brazzaville', 'Pointe-Noire', '2–3d Express', 'Cash on Delivery', 'XAF'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333320',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.freight,
      categoryKey: 'freight',
      slug: 'isa-logistics-guangzhou-rdc',
      officialName: 'ISA Logistics Import-Export Chine–Afrique',
      commonName: 'ISA Logistics Import-Export',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111102',
      districtSlug: 'baiyun-logistics',
      districtName: 'Baiyun (Hub Logistique & Cuir)',
      addressZh: '广州市白云区广园中路松柏东街20号联鸣商贸中心A座511房',
      nearestMetroOrLandmark: 'Guangyuan Middle Rd / Lianming Commercial Center (Baiyun)',
      coordinatesWgs84: { lat: 23.1628, lng: 113.2689 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: '2026-12-05T11:45:00.000Z',
      verificationExpiresAt: '2027-12-05T11:45:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 96,
      aliases: ['ISA Logistics', 'ISA China Logistique', 'Kinshasa Cargo', '联鸣商贸中心'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777739', channel: 'whatsapp', contactValue: '+8613119521652', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777740', channel: 'phone', contactValue: '+8613143504441', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777741', channel: 'wechat', contactValue: '+8613143504441', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777742', channel: 'email', contactValue: 'isalogistic15@gmail.com', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('09:00', '19:30', []),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888827', url: VERIFIED_PHOTOS.cargo3, mediaType: 'image', creditText: 'ISA Logistics Container & Air Freight' },
        { id: '88888888-8888-4888-8888-888888888828', url: VERIFIED_PHOTOS.warehouse2, mediaType: 'image', creditText: 'Guangzhou Baiyun Consolidation Hub' }
      ],
      attributes: {
        freightProfile: {
          modes: ['air_cargo', 'express', 'sea_lcl'],
          currency: 'USD',
          ddpAvailable: true,
          freeStorageDays: 15,
          minWeightKg: 1,
          minVolumeCbm: 0.5,
          docFeeUsd: 0,
          warehouseCity: 'Guangzhou (Baiyun — Guangyuan Middle Rd)',
          roundingRulesFr: 'Indiquer clairement sur chaque colis : mode (Normal/Express/Bateau/Hong Kong), nom complet, téléphone, pays & ville.',
          roundingRulesEn: 'Clearly label each carton with mode (Normal/Express/Sea/Hong Kong), full name, phone, country & city.',
          paymentTermsFr: 'Tout colis de plus de 10 kg doit être réglé à hauteur de 5 kg minimum avant expédition.',
          paymentTermsEn: 'Parcels over 10 kg require a minimum 5 kg advance payment before dispatch.',
          acceptedGoods: ['Vêtements & Chaussures', 'Perruques & Capillaires', 'Téléphones / Tablettes / PC', 'Batteries, Liquides & Poudres (via Hong Kong)', 'Véhicules & Machines (Conteneur 20/40)'],
          restrictedGoods: ['Colis non marqués sans mode d’envoi ni destinataire'],
          corridors: [
            {
              countryCode: 'CD',
              countryNameFr: 'RD Congo',
              countryNameEn: 'DR Congo',
              portOrHub: 'Kinshasa & Lubumbashi',
              currency: 'USD',
              seaRatePerCbm: 260,
              airRatePerKg: 16,
              expressRatePerKg: 20,
              seaUsdPerCbm: 260,
              airUsdPerKg: 16,
              seaTransitDays: '40–55j',
              airTransitDays: '10–14j (Express 3–5j)',
              frequencyFr: 'Départ chaque dimanche',
              frequencyEn: 'Every Sunday',
              directRoute: true,
              cityRates: [
                { city: 'Kinshasa', seaRatePerCbm: 260, airRatePerKg: 16, expressRatePerKg: 20, seaTransitDays: '40–55j', airTransitDays: '10–14j' },
                { city: 'Lubumbashi', seaRatePerCbm: 320, airRatePerKg: 19, expressRatePerKg: 24, seaTransitDays: '45–60j', airTransitDays: '12–16j' }
              ]
            },
            {
              countryCode: 'CG',
              countryNameFr: 'Congo-Brazzaville',
              countryNameEn: 'Congo-Brazzaville',
              portOrHub: 'Brazzaville & Pointe-Noire',
              currency: 'XAF',
              seaRatePerCbm: 150000,
              airRatePerKg: 10000,
              expressRatePerKg: 13000,
              seaTransitDays: '38–50j',
              airTransitDays: '10–14j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [
                { city: 'Pointe-Noire', seaRatePerCbm: 150000, airRatePerKg: 10000, expressRatePerKg: 13000, seaTransitDays: '38–48j', airTransitDays: '10–14j' },
                { city: 'Brazzaville', seaRatePerCbm: 165000, airRatePerKg: 10500, expressRatePerKg: 13500, seaTransitDays: '42–52j', airTransitDays: '10–14j' }
              ]
            },
            {
              countryCode: 'TG',
              countryNameFr: 'Togo',
              countryNameEn: 'Togo',
              portOrHub: 'Lomé',
              currency: 'XOF',
              seaRatePerCbm: 148000,
              airRatePerKg: 8500,
              expressRatePerKg: 11500,
              seaTransitDays: '36–46j',
              airTransitDays: '8–12j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [
                { city: 'Lomé', seaRatePerCbm: 148000, airRatePerKg: 8500, expressRatePerKg: 11500, seaTransitDays: '36–46j', airTransitDays: '8–12j' }
              ]
            }
          ],
          tariffGrid: [
            // RD Congo (USD)
            { id: 'isa-1', countryCode: 'CD', city: 'Kinshasa', productCategoryFr: 'Colis standards (vêtements, chaussures)', productCategoryEn: 'Standard Parcels (apparel, shoes)', mode: 'air_cargo', unit: 'kg', price: 16, currency: 'USD', transitDays: '10–14 jours (départ dim.)', destinationNote: 'Kinshasa' },
            { id: 'isa-1b', countryCode: 'CD', city: 'Lubumbashi', productCategoryFr: 'Colis standards (vêtements, chaussures)', productCategoryEn: 'Standard Parcels (apparel, shoes)', mode: 'air_cargo', unit: 'kg', price: 19, currency: 'USD', transitDays: '12–16 jours', destinationNote: 'Lubumbashi' },
            { id: 'isa-2', countryCode: 'CD', city: 'Kinshasa', productCategoryFr: 'Expédition Express', productCategoryEn: 'Express Air Dispatch', mode: 'express', unit: 'kg', price: 20, currency: 'USD', transitDays: '3–5 jours', destinationNote: 'Kinshasa' },
            { id: 'isa-2b', countryCode: 'CD', city: 'Lubumbashi', productCategoryFr: 'Expédition Express', productCategoryEn: 'Express Air Dispatch', mode: 'express', unit: 'kg', price: 24, currency: 'USD', transitDays: '4–6 jours', destinationNote: 'Lubumbashi' },
            { id: 'isa-3', countryCode: 'CD', productCategoryFr: 'Produits capillaires (perruques, lace, closure)', productCategoryEn: 'Hair Products (wigs, lace frontal)', mode: 'air_cargo', unit: 'kg', price: 20, currency: 'USD', transitDays: '10–14 jours', destinationNote: 'RD Congo' },
            { id: 'isa-4', countryCode: 'CD', productCategoryFr: 'Colis sensibles (batteries, liquides via HK)', productCategoryEn: 'Sensitive Cargo (batteries, liquids via HK)', mode: 'air_cargo', unit: 'kg', price: 23, currency: 'USD', transitDays: '~30 jours', destinationNote: 'RD Congo via HK' },
            { id: 'isa-5', countryCode: 'CD', productCategoryFr: 'Téléphone', productCategoryEn: 'Smartphone', mode: 'air_cargo', unit: 'piece', price: 35, currency: 'USD', transitDays: '10–14 jours', destinationNote: 'RD Congo' },
            { id: 'isa-6', countryCode: 'CD', productCategoryFr: 'Tablette', productCategoryEn: 'Tablet', mode: 'air_cargo', unit: 'piece', price: 50, currency: 'USD', transitDays: '10–14 jours', destinationNote: 'RD Congo' },
            { id: 'isa-7', countryCode: 'CD', productCategoryFr: 'Ordinateur portable / PC', productCategoryEn: 'Laptop / PC', mode: 'air_cargo', unit: 'piece', price: 75, currency: 'USD', transitDays: '10–14 jours', destinationNote: 'RD Congo' },
            { id: 'isa-8', countryCode: 'CD', productCategoryFr: 'Écouteurs Bluetooth', productCategoryEn: 'Bluetooth Earbuds', mode: 'air_cargo', unit: 'piece', price: 5, currency: 'USD', transitDays: '10–14 jours', destinationNote: 'RD Congo' },
            { id: 'isa-9', countryCode: 'CD', city: 'Kinshasa', productCategoryFr: 'Groupage Maritime / Véhicules & Machines', productCategoryEn: 'Sea LCL / Vehicles & Machinery', mode: 'sea_lcl', unit: 'cbm', price: 260, currency: 'USD', transitDays: '40–55 jours', destinationNote: 'Kinshasa' },
            { id: 'isa-9b', countryCode: 'CD', city: 'Lubumbashi', productCategoryFr: 'Groupage Maritime / Véhicules & Machines', productCategoryEn: 'Sea LCL / Vehicles & Machinery', mode: 'sea_lcl', unit: 'cbm', price: 320, currency: 'USD', transitDays: '45–60 jours', destinationNote: 'Lubumbashi' },
            // Congo-Brazzaville (XAF / FCFA)
            { id: 'isa-cg-1', countryCode: 'CG', city: 'Pointe-Noire', productCategoryFr: 'Colis standards (Avion)', productCategoryEn: 'Standard Parcels (Air)', mode: 'air_cargo', unit: 'kg', price: 10000, currency: 'XAF', transitDays: '10–14 jours', destinationNote: 'Pointe-Noire' },
            { id: 'isa-cg-2', countryCode: 'CG', city: 'Brazzaville', productCategoryFr: 'Colis standards (Avion)', productCategoryEn: 'Standard Parcels (Air)', mode: 'air_cargo', unit: 'kg', price: 10500, currency: 'XAF', transitDays: '10–14 jours', destinationNote: 'Brazzaville' },
            { id: 'isa-cg-3', countryCode: 'CG', city: 'Pointe-Noire', productCategoryFr: 'Expédition Express', productCategoryEn: 'Express Air Dispatch', mode: 'express', unit: 'kg', price: 13000, currency: 'XAF', transitDays: '3–5 jours', destinationNote: 'Pointe-Noire' },
            { id: 'isa-cg-4', countryCode: 'CG', city: 'Brazzaville', productCategoryFr: 'Expédition Express', productCategoryEn: 'Express Air Dispatch', mode: 'express', unit: 'kg', price: 13500, currency: 'XAF', transitDays: '3–5 jours', destinationNote: 'Brazzaville' },
            { id: 'isa-cg-5', countryCode: 'CG', city: 'Pointe-Noire', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 150000, currency: 'XAF', transitDays: '38–48 jours', destinationNote: 'Pointe-Noire' },
            { id: 'isa-cg-6', countryCode: 'CG', city: 'Brazzaville', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 165000, currency: 'XAF', transitDays: '42–52 jours', destinationNote: 'Brazzaville' },
            // Togo (XOF / FCFA)
            { id: 'isa-tg-1', countryCode: 'TG', city: 'Lomé', productCategoryFr: 'Colis standards (Avion)', productCategoryEn: 'Standard Parcels (Air)', mode: 'air_cargo', unit: 'kg', price: 8500, currency: 'XOF', transitDays: '8–12 jours', destinationNote: 'Lomé' },
            { id: 'isa-tg-2', countryCode: 'TG', city: 'Lomé', productCategoryFr: 'Expédition Express', productCategoryEn: 'Express Air Dispatch', mode: 'express', unit: 'kg', price: 11500, currency: 'XOF', transitDays: '3–5 jours', destinationNote: 'Lomé' },
            { id: 'isa-tg-3', countryCode: 'TG', city: 'Lomé', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 148000, currency: 'XOF', transitDays: '36–46 jours', destinationNote: 'Lomé' }
          ],
          africaOffices: [
            { city: 'Kinshasa (Gombe)', address: 'No 7286 Avenue Flambeau, Gare Commune de la Gombe (Réf. Hôpital HJ)', phone: '+243 815 703 071', contactName: 'Mme Arisiana · Mr Grace (+243 983 397 184) · Mr Juste (+243 854 018 342)' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'ISA Logistics Import-Export — Fret Avion, Express & Conteneurs RDC, Congo & Togo ($)',
          summary: 'Transitaire Chine → RDC (Kinshasa), Congo-Brazzaville & Togo-Lomé : Avion 16$/kg, Express 3–5j (20$/kg), Capillaires, Électronique à l’unité & Conteneurs 20’/40’.',
          description: 'Entrepôt à Guangzhou Baiyun (Lianming Center A-511) : fret aérien départ chaque dimanche, expédition sensible via Hong Kong, groupage maritime, véhicules & machines, inspection QC et paiement fournisseur.',
          addressTranslated: 'Bureau 511, Bloc A, Lianming Commercial Center, 20 Songbai East St, Guangyuan Middle Rd, Baiyun, Guangzhou',
          servicesTags: ['RD Congo Kinshasa', 'Congo-Brazzaville', 'Togo Lomé', 'Conteneurs 20/40', 'Express 3–5j'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'ISA Logistics Import-Export — Air, Express & Container Freight DRC, Congo & Togo ($)',
          summary: 'China → DR Congo (Kinshasa), Congo-Brazzaville & Togo forwarder: Air $16/kg, 3–5d Express ($20/kg), Hair/Wigs, Per-unit Electronics & 20/40ft Containers.',
          description: 'Guangzhou Baiyun hub (Lianming Center A-511) offering Sunday air departures, Hong Kong sensitive cargo line, sea consolidation, vehicles/machinery shipping and QC checks.',
          addressTranslated: 'Suite 511, Block A, Lianming Commercial Center, 20 Songbai East St, Guangyuan Middle Rd, Baiyun, Guangzhou',
          servicesTags: ['DR Congo Kinshasa', 'Congo-Brazzaville', 'Togo Lomé', '20/40ft Containers', '3–5d Express'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333321',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.freight,
      categoryKey: 'freight',
      slug: 'sup-cargo-guangzhou-afrique',
      officialName: 'SUP CARGO (速波国际物流)',
      commonName: 'SUP CARGO',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'guangzhou',
      districtId: '11111111-1111-4111-8111-111111111101',
      districtSlug: 'yuexiu-xiaobei',
      districtName: 'Yuexiu (Xiaobei / Xiatang West)',
      addressZh: '广东省广州市越秀区下塘西路70号速波国际物流转孟龙 (收件人：MIKE转)',
      nearestMetroOrLandmark: '70 Xiatang West Rd, Yuexiu, Guangzhou · Tracking: https://sp.bpm.mg86.com/',
      coordinatesWgs84: { lat: 23.1538, lng: 113.2756 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: nowIso,
      verificationExpiresAt: '2027-12-20T00:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 94,
      aliases: ['SUP CARGO', '速波国际物流', 'MIKE', 'SARON', 'sp.bpm.mg86.com'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777743', channel: 'whatsapp', contactValue: '+8615779572870', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777744', channel: 'wechat', contactValue: '+8615779572870', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777745', channel: 'whatsapp', contactValue: '+8618818801467', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777746', channel: 'phone', contactValue: '+8615779572870', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('09:00', '19:30', []),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888829', url: VERIFIED_PHOTOS.cargo1, mediaType: 'image', creditText: 'SUP CARGO Transport Aérien Chine–Afrique' },
        { id: '88888888-8888-4888-8888-888888888830', url: VERIFIED_PHOTOS.warehouse1, mediaType: 'image', creditText: 'Entrepôt Guangzhou Yuexiu' }
      ],
      attributes: {
        websiteUrl: 'https://sp.bpm.mg86.com/',
        freightProfile: {
          modes: ['air_cargo', 'express'],
          currency: 'XOF',
          ddpAvailable: true,
          freeStorageDays: 14,
          minWeightKg: 1,
          minVolumeCbm: 0.1,
          docFeeUsd: 0,
          warehouseCity: 'Guangzhou Yuexiu',
          paymentTermsFr: 'Frais de dédouanement inclus · Paiement à la livraison accepté · Suivi colis en temps réel sur https://sp.bpm.mg86.com/ · Colis en port dû (拒收到付件) refusés.',
          paymentTermsEn: 'Customs clearance included · Pay on delivery accepted · Live parcel tracking at https://sp.bpm.mg86.com/ · Freight-collect parcels rejected.',
          acceptedGoods: ['Colis ordinaires', 'Appareils électroniques', 'Produits cosmétiques', 'Mode & Accessoires'],
          restrictedGoods: ['Colis en port dû (拒收到付件)', 'Colis sans marque client (nom + téléphone étranger obligatoire)'],
          corridors: [
            {
              countryCode: 'CI',
              countryNameFr: 'Côte d’Ivoire',
              countryNameEn: 'Côte d’Ivoire',
              portOrHub: 'Abidjan',
              currency: 'XOF',
              airRatePerKg: 9500,
              airTransitDays: '10–12j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Abidjan', airRatePerKg: 9500, airTransitDays: '10–12j' }]
            },
            {
              countryCode: 'CG',
              countryNameFr: 'Congo-Brazzaville',
              countryNameEn: 'Congo-Brazzaville',
              portOrHub: 'Brazzaville',
              currency: 'XAF',
              airRatePerKg: 10500,
              airTransitDays: '7–10j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Brazzaville', airRatePerKg: 10500, airTransitDays: '7–10j' }]
            },
            {
              countryCode: 'ML',
              countryNameFr: 'Mali',
              countryNameEn: 'Mali',
              portOrHub: 'Bamako',
              currency: 'XOF',
              airRatePerKg: 9500,
              airTransitDays: '7–10j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Bamako', airRatePerKg: 9500, airTransitDays: '7–10j' }]
            },
            {
              countryCode: 'BF',
              countryNameFr: 'Burkina Faso',
              countryNameEn: 'Burkina Faso',
              portOrHub: 'Ouagadougou',
              currency: 'XOF',
              airRatePerKg: 9800,
              airTransitDays: '7–10j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Ouagadougou', airRatePerKg: 9800, airTransitDays: '7–10j' }]
            },
            {
              countryCode: 'SN',
              countryNameFr: 'Sénégal',
              countryNameEn: 'Senegal',
              portOrHub: 'Dakar',
              currency: 'XOF',
              airRatePerKg: 9500,
              airTransitDays: '7–10j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Dakar', airRatePerKg: 9500, airTransitDays: '7–10j' }]
            }
          ],
          tariffGrid: [
            { id: 'sup-ci-1', countryCode: 'CI', city: 'Abidjan', productCategoryFr: 'Fret Aérien (dédouanement inclus)', productCategoryEn: 'Air Freight (customs included)', mode: 'air_cargo', unit: 'kg', price: 9500, currency: 'XOF', transitDays: '10–12 jours', destinationNote: 'Abidjan' },
            { id: 'sup-cg-1', countryCode: 'CG', city: 'Brazzaville', productCategoryFr: 'Fret Aérien (électronique & cosmétiques)', productCategoryEn: 'Air Freight (electronics & cosmetics)', mode: 'air_cargo', unit: 'kg', price: 10500, currency: 'XAF', transitDays: '7–10 jours', destinationNote: 'Brazzaville' },
            { id: 'sup-ml-1', countryCode: 'ML', city: 'Bamako', productCategoryFr: 'Fret Aérien (dédouanement inclus)', productCategoryEn: 'Air Freight (customs included)', mode: 'air_cargo', unit: 'kg', price: 9500, currency: 'XOF', transitDays: '7–10 jours', destinationNote: 'Bamako' },
            { id: 'sup-bf-1', countryCode: 'BF', city: 'Ouagadougou', productCategoryFr: 'Fret Aérien (dédouanement inclus)', productCategoryEn: 'Air Freight (customs included)', mode: 'air_cargo', unit: 'kg', price: 9800, currency: 'XOF', transitDays: '7–10 jours', destinationNote: 'Ouagadougou' },
            { id: 'sup-sn-1', countryCode: 'SN', city: 'Dakar', productCategoryFr: 'Fret Aérien (dédouanement inclus)', productCategoryEn: 'Air Freight (customs included)', mode: 'air_cargo', unit: 'kg', price: 9500, currency: 'XOF', transitDays: '7–10 jours', destinationNote: 'Dakar' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'SUP CARGO — Fret Aérien Chine–Afrique (7–12j · Suivi en temps réel)',
          summary: 'Transport aérien 7–12 jours vers Côte d’Ivoire, Congo-Brazzaville, Mali, Burkina Faso et Sénégal. Électronique & cosmétiques acceptés, paiement à l’arrivée, suivi sur sp.bpm.mg86.com.',
          description: 'Entrepôt à Guangzhou Yuexiu (70 Xiatang West Rd, contact MIKE +86 157 7957 2870 & SARON +86 188 1880 1467). Marquage obligatoire du colis (nom + téléphone étranger). Colis en port dû refusés.',
          addressTranslated: '70 Xiatang West Rd, Yuexiu, Guangzhou (Supo Intl Logistics — MIKE)',
          servicesTags: ['Côte d’Ivoire', 'Congo-Brazzaville', 'Mali', 'Burkina Faso', 'Sénégal'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'SUP CARGO — China–Africa Air Freight (7–12d · Live Tracking)',
          summary: '7–12 day air cargo to Côte d’Ivoire, Congo-Brazzaville, Mali, Burkina Faso & Senegal. Electronics & cosmetics accepted, pay on delivery, live tracking at sp.bpm.mg86.com.',
          description: 'Guangzhou Yuexiu warehouse (70 Xiatang West Rd, MIKE +86 157 7957 2870 & SARON +86 188 1880 1467). Customer shipping mark (name + foreign phone) required. Freight-collect rejected.',
          addressTranslated: '70 Xiatang West Rd, Yuexiu, Guangzhou (Supo Intl Logistics — MIKE)',
          servicesTags: ['Côte d’Ivoire', 'Congo-Brazzaville', 'Mali', 'Burkina Faso', 'Senegal'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333322',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.freight,
      categoryKey: 'freight',
      slug: '606-cargo-foshan-congo-mali',
      officialName: '606 - CARGO Foshan Nanhai',
      commonName: '606 - CARGO',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'foshan',
      districtId: '11111111-1111-4111-8111-111111111105',
      districtSlug: 'chancheng-ceramics',
      districtName: 'Nanhai — Lishui (Entrepôts Fret)',
      addressZh: '广东省佛山市南海区里水镇五一村大道国宏产业园E区104至107 606Cargo',
      nearestMetroOrLandmark: 'Guohong Industrial Park Zone E 104–107, Lishui, Nanhai, Foshan',
      coordinatesWgs84: { lat: 23.2045, lng: 113.1592 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: nowIso,
      verificationExpiresAt: '2027-12-20T00:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 91,
      aliases: ['606 Cargo', '606-CARGO', '国宏产业园', 'Congo Mali Cargo'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777747', channel: 'phone', contactValue: '+8618520465881', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777748', channel: 'phone', contactValue: '+8613078883702', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777749', channel: 'phone', contactValue: '+8613160848717', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('10:00', '19:00', []),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888831', url: VERIFIED_PHOTOS.cargo2, mediaType: 'image', creditText: '606 - CARGO Foshan Nanhai' }
      ],
      attributes: {
        freightProfile: {
          modes: ['sea_lcl'],
          currency: 'XAF',
          ddpAvailable: true,
          freeStorageDays: 30,
          minWeightKg: 1,
          minVolumeCbm: 0.1,
          docFeeUsd: 0,
          warehouseCity: 'Foshan Nanhai (Lishui)',
          paymentTermsFr: 'Ouvert 7j/7 (10h00–19h00). Indiquer clairement le pays, la ville, le destinataire et le téléphone (sans mention, colis non réceptionné). Stockage max 6 mois au dépôt.',
          paymentTermsEn: 'Open daily 10:00–19:00. Clearly label country, destination city, recipient name and phone (unlabeled parcels rejected). Max 6 months warehouse storage.',
          acceptedGoods: ['Marchandises générales', 'Groupage maritime (CBM)', 'Meubles & matériaux Foshan'],
          restrictedGoods: ['Colis sans pays/destination/téléphone', 'Stockage > 6 mois au dépôt'],
          corridors: [
            {
              countryCode: 'CG',
              countryNameFr: 'Congo-Brazzaville',
              countryNameEn: 'Congo-Brazzaville',
              portOrHub: 'Brazzaville & Pointe-Noire',
              currency: 'XAF',
              seaRatePerCbm: 225000,
              seaTransitDays: '45–60j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [
                { city: 'Pointe-Noire', seaRatePerCbm: 225000, seaTransitDays: '45–55j' },
                { city: 'Brazzaville', seaRatePerCbm: 250000, seaTransitDays: '50–60j' }
              ]
            },
            {
              countryCode: 'CD',
              countryNameFr: 'RD Congo',
              countryNameEn: 'DR Congo',
              portOrHub: 'Kinshasa',
              currency: 'USD',
              seaRatePerCbm: 270,
              seaTransitDays: '45–60j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Kinshasa', seaRatePerCbm: 270, seaTransitDays: '45–60j' }]
            },
            {
              countryCode: 'ML',
              countryNameFr: 'Mali',
              countryNameEn: 'Mali',
              portOrHub: 'Bamako',
              currency: 'XOF',
              seaRatePerCbm: 240000,
              seaTransitDays: '45–60j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Bamako', seaRatePerCbm: 240000, seaTransitDays: '45–60j' }]
            }
          ],
          tariffGrid: [
            { id: 'c606-cg-1', countryCode: 'CG', city: 'Pointe-Noire', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 225000, currency: 'XAF', transitDays: '45–55 jours', destinationNote: 'Pointe-Noire' },
            { id: 'c606-cg-2', countryCode: 'CG', city: 'Brazzaville', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 250000, currency: 'XAF', transitDays: '50–60 jours', destinationNote: 'Brazzaville' },
            { id: 'c606-cd-1', countryCode: 'CD', city: 'Kinshasa', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 270, currency: 'USD', transitDays: '45–60 jours', destinationNote: 'Kinshasa' },
            { id: 'c606-ml-1', countryCode: 'ML', city: 'Bamako', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 240000, currency: 'XOF', transitDays: '45–60 jours', destinationNote: 'Bamako' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: '606 - CARGO — Fret Maritime Foshan → Congo BZV/PN, Kinshasa & Mali',
          summary: 'Entrepôt ouvert 7j/7 (10h–19h) à Foshan Lishui (Zone E 104–107). Expéditions maritimes vers Congo-Brazzaville, Pointe-Noire, Kinshasa et Mali.',
          description: '606-CARGO réceptionne vos colis tous les jours de 10h00 à 19h00 à Guohong Industrial Park (Lishui, Nanhai). Marquage pays + ville + nom + téléphone obligatoire.',
          addressTranslated: 'Zone E 104–107, Guohong Industrial Park, Wuyi Village Ave, Lishui, Nanhai, Foshan',
          servicesTags: ['Congo BZV & PN', 'Congo Kinshasa', 'Mali', 'Ouvert 7j/7'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: '606 - CARGO — Sea Freight Foshan → Congo BZV/PN, Kinshasa & Mali',
          summary: 'Open daily 10:00–19:00 in Foshan Lishui (Zone E 104–107). Sea consolidation to Congo-Brazzaville, Pointe-Noire, Kinshasa, and Mali.',
          description: '606-CARGO receives parcels daily from 10:00 to 19:00 at Guohong Industrial Park (Lishui, Nanhai). Clear destination, name and phone marking mandatory.',
          addressTranslated: 'Zone E 104–107, Guohong Industrial Park, Wuyi Village Ave, Lishui, Nanhai, Foshan',
          servicesTags: ['Congo BZV & PN', 'DR Congo', 'Mali', 'Open 7d/7'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333323',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.freight,
      categoryKey: 'freight',
      slug: 'tf-cargo-foshan-afrique',
      officialName: 'T&F CARGO (创可利仓库)',
      commonName: 'T&F CARGO',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'foshan',
      districtId: '11111111-1111-4111-8111-111111111105',
      districtSlug: 'chancheng-ceramics',
      districtName: 'Nanhai — Lishui (Entrepôts Fret)',
      addressZh: '佛山市里水南边工业区水口大道津晶电器厂区仓库内 (创可利仓库)',
      nearestMetroOrLandmark: 'Métro L6 Xunfenggang (Sortie A) → Bus 佛252 / 里07 arrêt Taihang (太行站)',
      coordinatesWgs84: { lat: 23.2118, lng: 113.1514 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: nowIso,
      verificationExpiresAt: '2027-12-20T00:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 92,
      aliases: ['T&F CARGO', '创可利仓库', 'TFCARGO', '津晶电器'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777750', channel: 'whatsapp', contactValue: '+8618923105086', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777751', channel: 'wechat', contactValue: '+8618923105086', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777752', channel: 'whatsapp', contactValue: '+8618924165892', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777753', channel: 'phone', contactValue: '+8675785689850', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777754', channel: 'email', contactValue: 'TFCARGO@126.com', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('09:30', '19:00', [5]),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888832', url: VERIFIED_PHOTOS.warehouse1, mediaType: 'image', creditText: 'T&F CARGO Entrepôt Foshan Lishui' }
      ],
      attributes: {
        freightProfile: {
          modes: ['sea_lcl', 'air_cargo'],
          currency: 'XOF',
          ddpAvailable: true,
          freeStorageDays: 14,
          minWeightKg: 1,
          minVolumeCbm: 0.1,
          docFeeUsd: 0,
          warehouseCity: 'Foshan Nanhai (Lishui)',
          paymentTermsFr: 'Fermé le vendredi (星期五休息 / Friday off). Contact bureau : 0757-85689850 / 85680851 · Email : TFCARGO@126.com.',
          paymentTermsEn: 'Closed on Fridays (Friday off). Office tel: 0757-85689850 / 85680851 · Email: TFCARGO@126.com.',
          acceptedGoods: ['Marchandises générales', 'Groupage maritime & aérien', 'Équipements & cartons commerciaux'],
          restrictedGoods: ['Marchandises interdites en douane'],
          corridors: [
            {
              countryCode: 'CG',
              countryNameFr: 'Congo-Brazzaville',
              countryNameEn: 'Congo-Brazzaville',
              portOrHub: 'Brazzaville & Pointe-Noire',
              currency: 'XAF',
              seaRatePerCbm: 225000,
              airRatePerKg: 10500,
              seaTransitDays: '45–60j',
              airTransitDays: '10–14j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [
                { city: 'Pointe-Noire', seaRatePerCbm: 225000, airRatePerKg: 10500, seaTransitDays: '45–55j', airTransitDays: '10–14j' },
                { city: 'Brazzaville', seaRatePerCbm: 250000, airRatePerKg: 10500, seaTransitDays: '50–60j', airTransitDays: '10–14j' }
              ]
            },
            {
              countryCode: 'CD',
              countryNameFr: 'RD Congo',
              countryNameEn: 'DR Congo',
              portOrHub: 'Kinshasa',
              currency: 'USD',
              seaRatePerCbm: 270,
              airRatePerKg: 16,
              seaTransitDays: '45–60j',
              airTransitDays: '10–14j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Kinshasa', seaRatePerCbm: 270, airRatePerKg: 16, seaTransitDays: '45–60j', airTransitDays: '10–14j' }]
            },
            {
              countryCode: 'CI',
              countryNameFr: 'Côte d’Ivoire',
              countryNameEn: 'Côte d’Ivoire',
              portOrHub: 'Abidjan',
              currency: 'XOF',
              seaRatePerCbm: 195000,
              airRatePerKg: 9000,
              seaTransitDays: '40–50j',
              airTransitDays: '10–12j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Abidjan', seaRatePerCbm: 195000, airRatePerKg: 9000, seaTransitDays: '40–50j', airTransitDays: '10–12j' }]
            },
            {
              countryCode: 'ML',
              countryNameFr: 'Mali',
              countryNameEn: 'Mali',
              portOrHub: 'Bamako',
              currency: 'XOF',
              seaRatePerCbm: 235000,
              airRatePerKg: 9500,
              seaTransitDays: '45–55j',
              airTransitDays: '10–14j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Bamako', seaRatePerCbm: 235000, airRatePerKg: 9500, seaTransitDays: '45–55j', airTransitDays: '10–14j' }]
            }
          ],
          tariffGrid: [
            { id: 'tf-cg-1', countryCode: 'CG', city: 'Brazzaville', productCategoryFr: 'Groupage Maritime', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 250000, currency: 'XAF', transitDays: '50–60 jours', destinationNote: 'Brazzaville' },
            { id: 'tf-cd-1', countryCode: 'CD', city: 'Kinshasa', productCategoryFr: 'Groupage Maritime', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 270, currency: 'USD', transitDays: '45–60 jours', destinationNote: 'Kinshasa' },
            { id: 'tf-ci-1', countryCode: 'CI', city: 'Abidjan', productCategoryFr: 'Groupage Maritime', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 195000, currency: 'XOF', transitDays: '40–50 jours', destinationNote: 'Abidjan' },
            { id: 'tf-ml-1', countryCode: 'ML', city: 'Bamako', productCategoryFr: 'Groupage Maritime', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 235000, currency: 'XOF', transitDays: '45–55 jours', destinationNote: 'Bamako' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'T&F CARGO (创可利仓库) — Fret Congo BZV/PN, Kinshasa, Côte d’Ivoire & Mali',
          summary: 'Entrepôt à Foshan Lishui (Zone industrielle Nanbian, Shuikou Ave). Dessert Congo-Brazzaville, Congo-Kinshasa, Côte d’Ivoire et Mali. Fermé le vendredi.',
          description: 'Accès facile via Métro Ligne 6 Xunfenggang (Sortie A) puis Bus 佛252 ou 里07 arrêt Taihang. Contacts WhatsApp/WeChat +86 189 2310 5086 / +86 189 2416 5892.',
          addressTranslated: 'Jinjing Electric Factory Warehouse, Shuikou Ave, Nanbian Industrial Zone, Lishui, Foshan',
          servicesTags: ['Congo BZV & PN', 'Congo Kinshasa', 'Côte d’Ivoire', 'Mali', 'Fermé vendredi'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'T&F CARGO — Freight Foshan → Congo BZV/PN, Kinshasa, Côte d’Ivoire & Mali',
          summary: 'Foshan Lishui warehouse (Nanbian Industrial Zone, Shuikou Ave) serving Congo-Brazzaville, DR Congo, Côte d’Ivoire, and Mali. Closed on Fridays.',
          description: 'Reachable via Metro Line 6 Xunfenggang (Exit A) then Bus 佛252 or 里07 to Taihang stop. WhatsApp/WeChat +86 189 2310 5086 / +86 189 2416 5892.',
          addressTranslated: 'Jinjing Electric Factory Warehouse, Shuikou Ave, Nanbian Industrial Zone, Lishui, Foshan',
          servicesTags: ['Congo BZV & PN', 'DR Congo', 'Côte d’Ivoire', 'Mali', 'Friday off'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333324',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.freight,
      categoryKey: 'freight',
      slug: 'salam-cargo-foshan-abidjan-bamako',
      officialName: 'SALAM CARGO (萨兰姆仓库)',
      commonName: 'SALAM CARGO',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'foshan',
      districtId: '11111111-1111-4111-8111-111111111105',
      districtSlug: 'chancheng-ceramics',
      districtName: 'Nanhai — Lishui (Entrepôts Fret)',
      addressZh: '广东省佛山市南海区里水河塱沙市场成品八库 (萨兰姆仓库)',
      nearestMetroOrLandmark: 'Métro L6 Xunfenggang → Bus 231 (Wanggang) → Bus 里01 arrêt Zhigao Electronics',
      coordinatesWgs84: { lat: 23.1968, lng: 113.1642 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: nowIso,
      verificationExpiresAt: '2027-12-20T00:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 93,
      aliases: ['SALAM CARGO', '萨兰姆仓库', 'Abidjan Cargo', 'Bamako Cargo', 'Chengpin Ba Ku'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777755', channel: 'whatsapp', contactValue: '+8613710277572', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777756', channel: 'wechat', contactValue: '+8613719497595', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777757', channel: 'whatsapp', contactValue: '+8613710857785', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777758', channel: 'phone', contactValue: '+8613710857784', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('09:00', '21:30', []),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888833', url: VERIFIED_PHOTOS.cargo1, mediaType: 'image', creditText: 'SALAM CARGO Abidjan & Bamako' }
      ],
      attributes: {
        freightProfile: {
          modes: ['sea_lcl', 'air_cargo'],
          currency: 'XOF',
          ddpAvailable: true,
          freeStorageDays: 14,
          minWeightKg: 1,
          minVolumeCbm: 0.1,
          docFeeUsd: 0,
          warehouseCity: 'Foshan Nanhai (Lishui Helangsha)',
          paymentTermsFr: 'Ouvert 7j/7 (09h00–21h30). Déchargement gratuit à l’entrepôt (本仓库卸，不收费用). Packing list : +86 137 1085 7784.',
          paymentTermsEn: 'Open daily 09:00–21:30. Free unloading at warehouse. Packing list contact: +86 137 1085 7784.',
          acceptedGoods: ['Marchandises générales', 'Groupage maritime & aérien', 'Colis commerciaux Abidjan & Bamako'],
          restrictedGoods: ['Marchandises interdites en douane'],
          corridors: [
            {
              countryCode: 'CI',
              countryNameFr: 'Côte d’Ivoire',
              countryNameEn: 'Côte d’Ivoire',
              portOrHub: 'Abidjan',
              currency: 'XOF',
              seaRatePerCbm: 195000,
              airRatePerKg: 9000,
              seaTransitDays: '40–50j',
              airTransitDays: '10–12j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Abidjan', seaRatePerCbm: 195000, airRatePerKg: 9000, seaTransitDays: '40–50j', airTransitDays: '10–12j' }]
            },
            {
              countryCode: 'ML',
              countryNameFr: 'Mali',
              countryNameEn: 'Mali',
              portOrHub: 'Bamako',
              currency: 'XOF',
              seaRatePerCbm: 235000,
              airRatePerKg: 9500,
              seaTransitDays: '45–55j',
              airTransitDays: '10–14j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Bamako', seaRatePerCbm: 235000, airRatePerKg: 9500, seaTransitDays: '45–55j', airTransitDays: '10–14j' }]
            }
          ],
          tariffGrid: [
            { id: 'sal-ci-1', countryCode: 'CI', city: 'Abidjan', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 195000, currency: 'XOF', transitDays: '40–50 jours', destinationNote: 'Abidjan' },
            { id: 'sal-ci-2', countryCode: 'CI', city: 'Abidjan', productCategoryFr: 'Fret Aérien', productCategoryEn: 'Air Freight', mode: 'air_cargo', unit: 'kg', price: 9000, currency: 'XOF', transitDays: '10–12 jours', destinationNote: 'Abidjan' },
            { id: 'sal-ml-1', countryCode: 'ML', city: 'Bamako', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 235000, currency: 'XOF', transitDays: '45–55 jours', destinationNote: 'Bamako' },
            { id: 'sal-ml-2', countryCode: 'ML', city: 'Bamako', productCategoryFr: 'Fret Aérien', productCategoryEn: 'Air Freight', mode: 'air_cargo', unit: 'kg', price: 9500, currency: 'XOF', transitDays: '10–14 jours', destinationNote: 'Bamako' }
          ],
          africaOffices: [
            { city: 'Abidjan (Côte d’Ivoire)', address: 'Bureau Salam Cargo Abidjan', phone: '+225 07 09 75 09 32', contactName: 'GK · OK (+225 07 08 00 16 98)' },
            { city: 'Bamako (Mali)', address: 'Bureau Salam Cargo Bamako', phone: '+223 73 27 34 95', contactName: 'SOUMI' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'SALAM CARGO (萨兰姆仓库) — Fret Foshan → Abidjan & Bamako (7j/7)',
          summary: 'Entrepôt ouvert tous les jours de 09h00 à 21h30 à Foshan Lishui (Helangsha Market). Déchargement gratuit · Bureaux locaux à Abidjan et Bamako.',
          description: 'Contacts Chine : Abdoul (+86 137 1027 7572), MC (+86 137 1949 7595), Dimo (+86 137 1085 7785), Packing list (+86 137 1085 7784). Déchargement gratuit à l’entrepôt.',
          addressTranslated: 'Chengpin Ba Ku, Lishui Helangsha Market, Nanhai District, Foshan',
          servicesTags: ['Abidjan', 'Bamako', 'Ouvert 7j/7', 'Déchargement gratuit'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'SALAM CARGO — Freight Foshan → Abidjan & Bamako (Open Daily)',
          summary: 'Open daily 09:00–21:30 at Lishui Helangsha Market, Foshan. Free warehouse unloading · Local offices in Abidjan and Bamako.',
          description: 'China desk: Abdoul (+86 137 1027 7572), MC (+86 137 1949 7595), Dimo (+86 137 1085 7785), Packing list (+86 137 1085 7784).',
          addressTranslated: 'Chengpin Ba Ku, Lishui Helangsha Market, Nanhai District, Foshan',
          servicesTags: ['Abidjan', 'Bamako', 'Open 7d/7', 'Free unloading'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333325',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.freight,
      categoryKey: 'freight',
      slug: 'cac-chine-afrique-cargo-foshan',
      officialName: 'Chine Afrique Cargo (C.A.C 仓库)',
      commonName: 'Chine Afrique Cargo (C.A.C)',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'foshan',
      districtId: '11111111-1111-4111-8111-111111111105',
      districtSlug: 'chancheng-ceramics',
      districtName: 'Nanhai — Lishui (Entrepôts Fret)',
      addressZh: '佛山市南海区里水镇湖州村湖州大道10号（导航：锦丰压花冲孔）',
      nearestMetroOrLandmark: 'No. 10 Huzhou Ave, Lishui, Nanhai, Foshan (Nav: 锦丰压花冲孔)',
      coordinatesWgs84: { lat: 23.2174, lng: 113.1688 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: nowIso,
      verificationExpiresAt: '2027-12-20T00:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 91,
      aliases: ['Chine Afrique Cargo', 'C.A.C', 'CAC Cargo', 'Diaby', 'Daisy', 'Gabon Mali Cargo'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777759', channel: 'whatsapp', contactValue: '+8613825016747', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777760', channel: 'wechat', contactValue: '+8618818840612', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777761', channel: 'whatsapp', contactValue: '+8613725207494', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777762', channel: 'phone', contactValue: '+8617278827180', isPublic: true, isVerified: true }
      ],
      hours: [
        { dayOfWeek: 1, opensAt: '09:30', closesAt: '20:00', isClosed: false },
        { dayOfWeek: 2, opensAt: '09:30', closesAt: '20:00', isClosed: false },
        { dayOfWeek: 3, opensAt: '09:30', closesAt: '20:00', isClosed: false },
        { dayOfWeek: 4, opensAt: '09:30', closesAt: '20:00', isClosed: false },
        { dayOfWeek: 5, opensAt: '09:30', closesAt: '20:00', isClosed: false },
        { dayOfWeek: 6, opensAt: '09:30', closesAt: '20:00', isClosed: false },
        { dayOfWeek: 0, opensAt: '09:30', closesAt: '18:00', isClosed: false }
      ],
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888834', url: VERIFIED_PHOTOS.cargo2, mediaType: 'image', creditText: 'Chine Afrique Cargo C.A.C Gabon & Mali' }
      ],
      attributes: {
        freightProfile: {
          modes: ['air_cargo', 'sea_lcl'],
          currency: 'XAF',
          ddpAvailable: true,
          freeStorageDays: 14,
          minWeightKg: 1,
          minVolumeCbm: 0.1,
          docFeeUsd: 0,
          warehouseCity: 'Foshan Nanhai (Lishui Huzhou)',
          paymentTermsFr: 'Lun–Sam 09h30–20h00 · Dim 09h30–18h00. Contacts Chine : Cargo (+86 138 2501 6747), Diaby (+86 188 1884 0612), Daisy (+86 137 2520 7494), Entrepôt (+86 172 7882 7180).',
          paymentTermsEn: 'Mon–Sat 09:30–20:00 · Sun 09:30–18:00. China contacts: Cargo (+86 138 2501 6747), Diaby (+86 188 1884 0612), Daisy (+86 137 2520 7494), Warehouse (+86 172 7882 7180).',
          acceptedGoods: ['Colis aériens', 'Groupage maritime (CBM)', 'Marchandises générales Gabon & Mali'],
          restrictedGoods: ['Marchandises interdites en douane'],
          corridors: [
            {
              countryCode: 'GA',
              countryNameFr: 'Gabon',
              countryNameEn: 'Gabon',
              portOrHub: 'Libreville',
              currency: 'XAF',
              seaRatePerCbm: 230000,
              airRatePerKg: 10500,
              seaTransitDays: '45–55j',
              airTransitDays: '10–14j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Libreville', seaRatePerCbm: 230000, airRatePerKg: 10500, seaTransitDays: '45–55j', airTransitDays: '10–14j' }]
            },
            {
              countryCode: 'ML',
              countryNameFr: 'Mali',
              countryNameEn: 'Mali',
              portOrHub: 'Bamako',
              currency: 'XOF',
              seaRatePerCbm: 235000,
              airRatePerKg: 9500,
              seaTransitDays: '45–55j',
              airTransitDays: '10–14j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Bamako', seaRatePerCbm: 235000, airRatePerKg: 9500, seaTransitDays: '45–55j', airTransitDays: '10–14j' }]
            }
          ],
          tariffGrid: [
            { id: 'cac-ga-1', countryCode: 'GA', city: 'Libreville', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 230000, currency: 'XAF', transitDays: '45–55 jours', destinationNote: 'Libreville' },
            { id: 'cac-ga-2', countryCode: 'GA', city: 'Libreville', productCategoryFr: 'Fret Aérien', productCategoryEn: 'Air Freight', mode: 'air_cargo', unit: 'kg', price: 10500, currency: 'XAF', transitDays: '10–14 jours', destinationNote: 'Libreville' },
            { id: 'cac-ml-1', countryCode: 'ML', city: 'Bamako', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 235000, currency: 'XOF', transitDays: '45–55 jours', destinationNote: 'Bamako' },
            { id: 'cac-ml-2', countryCode: 'ML', city: 'Bamako', productCategoryFr: 'Fret Aérien', productCategoryEn: 'Air Freight', mode: 'air_cargo', unit: 'kg', price: 9500, currency: 'XOF', transitDays: '10–14 jours', destinationNote: 'Bamako' }
          ],
          africaOffices: [
            { city: 'Libreville (Gabon)', address: 'Agence Chine Afrique Cargo Gabon', phone: '+241 07 38 59 57', contactName: 'Bureau Gabon' },
            { city: 'Bamako (Mali)', address: 'Agence Chine Afrique Cargo Mali', phone: '+223 83 91 61 31', contactName: 'Bureau Mali (+223 72 02 16 96)' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'Chine Afrique Cargo (C.A.C) — Fret Avion & Bateau vers Gabon & Mali',
          summary: 'Entrepôt à Foshan Lishui (10 Huzhou Ave) ouvert 7j/7. Expéditions aériennes et maritimes dédiées Gabon (Libreville) et Mali (Bamako).',
          description: 'C.A.C Cargo propose un suivi direct WhatsApp/WeChat (Diaby, Daisy, Cargo) et des bureaux de retrait dédiés au Gabon (+241 07 38 59 57) et au Mali (+223 83 91 61 31).',
          addressTranslated: 'No. 10 Huzhou Ave, Huzhou Village, Lishui Town, Nanhai, Foshan',
          servicesTags: ['Gabon', 'Mali', 'Avion & Bateau', 'Ouvert 7j/7'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Chine Afrique Cargo (C.A.C) — Air & Sea Freight to Gabon & Mali',
          summary: 'Foshan Lishui warehouse (10 Huzhou Ave) open daily. Dedicated air and sea lines to Gabon (Libreville) and Mali (Bamako).',
          description: 'Direct WhatsApp/WeChat desk (Diaby, Daisy, Cargo) with local pickup offices in Gabon (+241 07 38 59 57) and Mali (+223 83 91 61 31).',
          addressTranslated: 'No. 10 Huzhou Ave, Huzhou Village, Lishui Town, Nanhai, Foshan',
          servicesTags: ['Gabon', 'Mali', 'Air & Sea', 'Open 7d/7'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    },
    {
      id: '33333333-3333-4333-8333-333333333326',
      organizationId: null,
      primaryCategoryId: CATEGORY_ID_BY_KEY.freight,
      categoryKey: 'freight',
      slug: 'aic-africa-international-cargo-foshan',
      officialName: 'A.I.C CARGO — Africa International Cargo (非洲国际货运)',
      commonName: 'A.I.C CARGO',
      status: 'published',
      trustStatus: 'identity_checked',
      cityCode: 'foshan',
      districtId: '11111111-1111-4111-8111-111111111105',
      districtSlug: 'chancheng-ceramics',
      districtName: 'Nanhai — Lishui (Entrepôts Fret)',
      addressZh: '广东省佛山市南海区里水镇草场工业区草场市场B栋5号（导航虹桥酒店）',
      nearestMetroOrLandmark: 'Métro L6 Xunfenggang → GZ Bus 290/231 ou Foshan Bus 07/657/974 (Caochang Market B-5)',
      coordinatesWgs84: { lat: 23.1992, lng: 113.1731 },
      spokenLanguages: ['fr', 'en', 'zh-CN'],
      priceBand: 2,
      lastCheckedAt: nowIso,
      verificationExpiresAt: '2027-12-20T00:00:00.000Z',
      isSponsoredPlacement: false,
      popularityScore: 90,
      aliases: ['AIC Cargo', 'A.I.C CARGO', 'Africa International Cargo', '非洲国际货运', 'Keita Tidiane', 'Sacko Mamadou'],
      contacts: [
        { id: '77777777-7777-4777-8777-777777777763', channel: 'whatsapp', contactValue: '+8613160838934', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777764', channel: 'whatsapp', contactValue: '+8613286837645', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777765', channel: 'phone', contactValue: '+8618588542042', isPublic: true, isVerified: true },
        { id: '77777777-7777-4777-8777-777777777766', channel: 'phone', contactValue: '+8617846991231', isPublic: true, isVerified: true }
      ],
      hours: makeDailyHours('09:30', '19:30', []),
      trustSignals: [
        { signalKey: 'on_site_check_year', source: 'afrolink_field_audit', observationWindow: '2026', publishedValue: '2026' }
      ],
      media: [
        { id: '88888888-8888-4888-8888-888888888835', url: VERIFIED_PHOTOS.warehouse1, mediaType: 'image', creditText: 'A.I.C CARGO Entrepôt Foshan Caochang' }
      ],
      attributes: {
        freightProfile: {
          modes: ['sea_lcl', 'air_cargo'],
          currency: 'XAF',
          ddpAvailable: true,
          freeStorageDays: 14,
          minWeightKg: 1,
          minVolumeCbm: 0.1,
          docFeeUsd: 0,
          warehouseCity: 'Foshan Nanhai (Lishui Caochang)',
          paymentTermsFr: 'Contacts Chine : Keita Tidiane (+86 131 6083 8934), Sacko Mamadou (+86 132 8683 7645), Entrepôt (+86 185 8854 2042 / 178 4699 1231).',
          paymentTermsEn: 'China contacts: Keita Tidiane (+86 131 6083 8934), Sacko Mamadou (+86 132 8683 7645), Warehouse (+86 185 8854 2042 / 178 4699 1231).',
          acceptedGoods: ['Groupage maritime (CBM)', 'Fret aérien', 'Pressage / compactage balles & textiles'],
          restrictedGoods: ['Marchandises interdites en douane'],
          corridors: [
            {
              countryCode: 'GA',
              countryNameFr: 'Gabon',
              countryNameEn: 'Gabon',
              portOrHub: 'Libreville',
              currency: 'XAF',
              seaRatePerCbm: 230000,
              airRatePerKg: 10500,
              seaTransitDays: '45–55j',
              airTransitDays: '10–14j',
              frequencyFr: 'Hebdomadaire',
              frequencyEn: 'Weekly',
              directRoute: true,
              cityRates: [{ city: 'Libreville', seaRatePerCbm: 230000, airRatePerKg: 10500, seaTransitDays: '45–55j', airTransitDays: '10–14j' }]
            }
          ],
          tariffGrid: [
            { id: 'aic-ga-1', countryCode: 'GA', city: 'Libreville', productCategoryFr: 'Groupage Maritime (Bateau)', productCategoryEn: 'Sea Freight LCL', mode: 'sea_lcl', unit: 'cbm', price: 230000, currency: 'XAF', transitDays: '45–55 jours', destinationNote: 'Libreville' },
            { id: 'aic-ga-2', countryCode: 'GA', city: 'Libreville', productCategoryFr: 'Fret Aérien', productCategoryEn: 'Air Freight', mode: 'air_cargo', unit: 'kg', price: 10500, currency: 'XAF', transitDays: '10–14 jours', destinationNote: 'Libreville' }
          ],
          africaOffices: [
            { city: 'Libreville (Gabon)', address: 'Bureau A.I.C Cargo Gabon', phone: '+241 74 157 415', contactName: 'Bureau Gabon (+241 65 807 280)' }
          ]
        }
      },
      translations: {
        fr: {
          locale: 'fr',
          title: 'A.I.C CARGO — Africa International Cargo Chine → Gabon (Libreville)',
          summary: 'Transitaire spécialisé Chine–Gabon à Foshan Lishui (Caochang Market B-5). Compactage balles, fret maritime et aérien avec bureau direct au Gabon.',
          description: 'Entrepôt accessible via Métro L6 Xunfenggang + Bus 290/231/974 (Navigation : Hongqiao Hotel). Responsables Chine : Keita Tidiane & Sacko Mamadou.',
          addressTranslated: 'No. 5, Building B, Caochang Market, Caochang Industrial Zone, Lishui Town, Nanhai, Foshan',
          servicesTags: ['Gabon', 'Libreville', 'Compactage balles', 'Bateau & Avion'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'A.I.C CARGO — Africa International Cargo China → Gabon (Libreville)',
          summary: 'China–Gabon specialist forwarder in Foshan Lishui (Caochang Market B-5). Bale pressing, sea & air freight with local Gabon desk.',
          description: 'Reachable via Metro Line 6 Xunfenggang + Bus 290/231/974 (Nav: Hongqiao Hotel). China contacts: Keita Tidiane & Sacko Mamadou.',
          addressTranslated: 'No. 5, Building B, Caochang Market, Caochang Industrial Zone, Lishui Town, Nanhai, Foshan',
          servicesTags: ['Gabon', 'Libreville', 'Bale pressing', 'Sea & Air'],
          translationStatus: 'published'
        }
      },
      publishedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    }
  ];

  const subCatMap = Object.fromEntries(
    GUANGDONG_MARKET_CATEGORIES.map((c) => [c.key, c])
  ) as Record<MarketSubCategoryKey, (typeof GUANGDONG_MARKET_CATEGORIES)[number]>;

  const guangdongMarketListings: StoredListing[] = GUANGDONG_MARKETS.map((m) => {
    const sub = subCatMap[m.subCategory];
    const isCoreHigh = m.sourceList === 'Core' && m.socialVisibility === 'High';
    const popularity = m.socialVisibility === 'High' ? 68 : m.socialVisibility === 'Medium' ? 52 : 38;
    const confirmedHours = resolveConfirmedMarketHours(m);
    const marketHours: OpeningHourEntry[] = confirmedHours
      ? [1, 2, 3, 4, 5, 6, 0].map((dayOfWeek) => ({
          dayOfWeek,
          opensAt: confirmedHours.opensAt,
          closesAt: confirmedHours.closesAt,
          isClosed: confirmedHours.closedDays?.includes(dayOfWeek) ?? false
        }))
      : [];
    const bestWindow = confirmedHours
      ? `${confirmedHours.opensAt}–${confirmedHours.closesAt}`
      : undefined;
    const guidance = getMarketVisitorGuidance(m.subCategory, bestWindow);
    const subPhotos = getMarketSubCategoryPhotos(m.subCategory);
    const hash = Array.from(m.slug).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    const orderedPhotos = subPhotos.map(
      (_, i) => subPhotos[(hash + i) % subPhotos.length]!
    );

    return {
      id: m.id,
      organizationId: null,
      primaryCategoryId: '22222222-2222-4222-8222-222222222201',
      categoryKey: 'markets',
      slug: m.slug,
      officialName: `${m.nameZh} (${m.nameEn})`,
      commonName: m.nameEn,
      status: 'published',
      trustStatus: isCoreHigh ? 'location_checked' : 'unclaimed',
      cityCode: m.cityCode,
      districtId: '11111111-1111-4111-8111-111111111101',
      districtSlug: m.districtSlug,
      districtName: m.district,
      addressZh: m.addressZh,
      nearestMetroOrLandmark: resolveMarketMetroLandmark(m),
      coordinatesWgs84: m.coordinatesWgs84,
      coordinatesGcj02: wgs84ToGcj02(m.coordinatesWgs84),
      spokenLanguages: ['zh-CN', 'en'],
      priceBand: m.socialVisibility === 'High' ? 2 : 1,
      lastCheckedAt: isCoreHigh ? '2026-10-15T09:00:00.000Z' : null,
      verificationExpiresAt: isCoreHigh ? '2027-10-15T00:00:00.000Z' : null,
      isSponsoredPlacement: false,
      popularityScore: popularity,
      aliases: [m.nameZh, m.nameEn, m.district, m.subCategoryLabel, m.mainProducts],
      contacts: [],
      hours: marketHours,
      trustSignals: [],
      media: orderedPhotos.map((url, idx) => ({
        id: `${m.slug}-media-${idx + 1}`,
        url,
        mediaType: 'image',
        creditText: `${sub?.shortEn ?? m.subCategoryLabel} · Verified stock`
      })),
      attributes: {
        subCategory: m.subCategory,
        visitorGuidance: guidance
      },
      translations: {
        fr: {
          locale: 'fr',
          title: `${m.nameEn} (${m.nameZh})`,
          summary: `${sub?.shortFr ?? m.subCategoryLabel} · ${m.mainProducts}`,
          description: `${sub?.labelFr ?? m.subCategoryLabel} à ${m.district}. Spécialités : ${m.mainProducts}.`,
          addressTranslated: m.addressEn,
          servicesTags: [sub?.shortFr ?? m.subCategoryLabel, m.district, ...m.mainProducts.split(',').slice(0, 2).map((s) => s.trim())].filter(Boolean),
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: `${m.nameEn} (${m.nameZh})`,
          summary: `${sub?.shortEn ?? m.subCategoryLabel} · ${m.mainProducts}`,
          description: `${sub?.labelEn ?? m.subCategoryLabel} in ${m.district}. Key products: ${m.mainProducts}.`,
          addressTranslated: m.addressEn,
          servicesTags: [sub?.shortEn ?? m.subCategoryLabel, m.district, ...m.mainProducts.split(',').slice(0, 2).map((s) => s.trim())].filter(Boolean),
          translationStatus: 'published'
        },
        'zh-CN': {
          locale: 'zh-CN',
          title: m.nameZh,
          summary: `${m.district} · ${m.mainProducts}`,
          description: `${m.nameZh}（${m.district}），主营：${m.mainProducts}。`,
          addressTranslated: m.addressZh,
          servicesTags: [m.subCategoryLabel, m.district],
          translationStatus: 'published'
        }
      },
      publishedAt: '2026-10-01T09:00:00.000Z',
      createdAt: '2026-10-01T09:00:00.000Z',
      updatedAt: '2026-10-01T09:00:00.000Z'
    };
  });

  return [...list, ...guangdongMarketListings].map((entry) => ({
    ...entry,
    coordinatesGcj02: wgs84ToGcj02(entry.coordinatesWgs84)
  }));
}

export function createInitialSeedGuides(): StoredGuide[] {
  return [
    {
      id: '99999999-9999-4999-8999-999999999901',
      slug: 'guangzhou-wholesale-markets-and-freight-corridor',
      cityCode: 'guangzhou',
      status: 'published',
      isSponsored: false,
      version: 1,
      lastCheckedAt: '2026-11-01T09:00:00.000Z',
      expiresAt: '2027-12-31T00:00:00.000Z',
      publishedAt: '2026-11-01T09:00:00.000Z',
      translations: {
        fr: {
          locale: 'fr',
          title: 'Guangzhou : relier les marchés de Yuexiu au fret de Baiyun sans perte de temps',
          excerpt: 'Itinéraire vérifié entre Canaan/Sanyuanli et les entrepôts de groupage de Shijing pour sécuriser la réception et la pesée.',
          bodyMdx: '## Préparer votre journée d’achat\n\nCommencez le matin sur Guangyuan Xi Lu (Marché Canaan) avec vos fiches techniques et demandez systématiquement le volume estimé en CBM.\n\n## Sécuriser l’entreposage à Baiyun\n\nAvant tout dépôt en entrepôt à Shijing, exigez un bordereau photo horodaté et vérifiez les frais de consolidation.',
          seoTitle: 'Guide Marchés & Fret Guangzhou — Yuexiu à Baiyun | AfroLink',
          seoDescription: 'Comment organiser vos achats entre Yuexiu et les transitaires vérifiés de Guangzhou Baiyun.',
          relatedListingIds: ['33333333-3333-4333-8333-333333333301', '33333333-3333-4333-8333-333333333302'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Guangzhou Sourcing Route: Connecting Yuexiu Markets to Baiyun Freight',
          excerpt: 'Practical workflow from Canaan/Sanyuanli wholesale plazas to inspected Shijing consolidation warehouses.',
          bodyMdx: '## Morning Market Walks\n\nStart early along Guangyuan West Road (Canaan Export Market) with sample specs and confirm carton dimensions.\n\n## Verified Warehouse Receiving\n\nBefore delivering cargo to Baiyun Shijing, request stamped receiving receipts and independent CBM measurements.',
          seoTitle: 'Guangzhou Wholesale & Freight Corridor Guide | AfroLink',
          seoDescription: 'Step-by-step field guide linking Yuexiu wholesale markets to verified Baiyun freight forwarders.',
          relatedListingIds: ['33333333-3333-4333-8333-333333333301', '33333333-3333-4333-8333-333333333302'],
          translationStatus: 'published'
        }
      }
    },
    {
      id: '99999999-9999-4999-8999-999999999902',
      slug: 'foshan-lecong-furniture-sourcing-checklist',
      cityCode: 'foshan',
      status: 'published',
      isSponsored: false,
      version: 1,
      lastCheckedAt: '2026-11-01T09:00:00.000Z',
      expiresAt: '2027-12-31T00:00:00.000Z',
      publishedAt: '2026-11-01T09:00:00.000Z',
      translations: {
        fr: {
          locale: 'fr',
          title: 'Foshan Lecong & Chancheng : checklist achat mobilier et matériaux',
          excerpt: 'Contrôles essentiels avant paiement d’acompte dans les showrooms de Lecong et les zones céramiques de Chancheng.',
          bodyMdx: '## Vérifier l’entité derrière le showroom\n\nDistinguez les showrooms commerciaux des usines réelles en exigeant une inspection physique et des photos de ligne de production.\n\n## Supervision avant embarquement\n\nPlanifiez un contrôle qualité avant fermeture du conteneur pour éviter les substitutions de matériaux.',
          seoTitle: 'Guide Achat Mobilier & Céramique Foshan Lecong | AfroLink',
          seoDescription: 'Checklist terrain pour sourcer mobilier et matériaux de construction à Foshan Lecong et Chancheng.',
          relatedListingIds: ['33333333-3333-4333-8333-333333333303', '33333333-3333-4333-8333-333333333308'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Foshan Lecong & Chancheng: Furniture & Building Materials Sourcing Checklist',
          excerpt: 'Essential verification steps before wiring deposits across Lecong furniture showrooms and Chancheng ceramic hubs.',
          bodyMdx: '## Showroom vs. Factory Verification\n\nConfirm whether a showroom operates its own manufacturing line and verify legal entity registration before deposit.\n\n## Pre-Shipment Container Audit\n\nSchedule on-site QC and container loading supervision to protect finishing specs and packaging.',
          seoTitle: 'Foshan Lecong Furniture & Tiles Sourcing Guide | AfroLink',
          seoDescription: 'Field checklist for hospitality furniture and ceramic tile procurement in Foshan.',
          relatedListingIds: ['33333333-3333-4333-8333-333333333303', '33333333-3333-4333-8333-333333333308'],
          translationStatus: 'published'
        }
      }
    }
  ];
}
