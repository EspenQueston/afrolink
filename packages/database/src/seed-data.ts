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
      translations: {
        fr: {
          locale: 'fr',
          title: 'Sahel Pearl Cargo — Groupage Maritime & Aérien Afrique de l’Ouest',
          summary: 'Entrepôt contrôlé à Baiyun avec pesée contradictoire, groupage LCL/FCL vers Dakar, Abidjan, Lomé et Douala.',
          description: 'Transitaire vérifié basé au hub logistique de Shijing (Baiyun). Réception fournisseurs, contrôle des colis, palettisation export, groupage maritime LCL/FCL et fret aérien hebdomadaire avec bordereaux photos.',
          addressTranslated: 'Bâtiment B-108, Centre de Fret Shijing Dadao, District de Baiyun, Guangzhou',
          servicesTags: ['Groupage LCL', 'Conteneur FCL', 'Fret aérien express', 'Entreposage'],
          translationStatus: 'published'
        },
        en: {
          locale: 'en',
          title: 'Sahel Pearl Cargo — West & Central Africa Sea/Air Consolidation',
          summary: 'Inspected Baiyun warehouse offering transparent CBM measurement and LCL/FCL consolidation to Dakar, Abidjan, Lomé and Douala.',
          description: 'Verified logistics operator in Baiyun Shijing corridor providing supplier receiving, photo-verified CBM inspection, export consolidation, LCL/FCL sea freight and weekly air cargo.',
          addressTranslated: 'Unit B-108, Shijing Freight Hub, Baiyun District, Guangzhou',
          servicesTags: ['LCL Consolidation', 'FCL Shipping', 'Air Cargo', 'Warehousing'],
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
