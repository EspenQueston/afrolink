import { evaluateEffectiveTrustLevel } from '@afrolink/domain';
import { pickLocalizedContent, type SupportedLocale } from '@afrolink/i18n';
import type { CatalogSearchQuery, ListingPublicSummary } from '@afrolink/schemas';
import { approximateDistanceMeters, wgs84ToGcj02 } from '@afrolink/utils';

interface LocalizedSeedFields {
  locale: SupportedLocale;
  title: string;
  summary: string;
  addressTranslated: string;
  servicesTags: string[];
}

interface PilotSeedRecord {
  id: string;
  slug: string;
  officialName: string;
  commonName: string | null;
  categoryKey: ListingPublicSummary['categoryKey'];
  cityCode: ListingPublicSummary['cityCode'];
  districtSlug: string;
  districtName: string;
  addressZh: string;
  nearestMetroOrLandmark: string | null;
  coordinatesWgs84: { lat: number; lng: number };
  spokenLanguages: ListingPublicSummary['spokenLanguages'];
  priceBand: number | null;
  storedTrustLevel: ListingPublicSummary['trustLevel'];
  lastCheckedAt: string | null;
  verificationExpiresAt: string | null;
  isSponsoredPlacement: boolean;
  translations: LocalizedSeedFields[];
}

const PILOT_SEED_RECORDS: readonly PilotSeedRecord[] = [
  {
    id: '33333333-3333-4333-8333-333333333301',
    slug: 'sahel-pearl-logistics-baiyun',
    officialName: 'Guangzhou Sahel Pearl International Freight Co., Ltd.',
    commonName: 'Sahel Pearl Cargo',
    categoryKey: 'freight',
    cityCode: 'guangzhou',
    districtSlug: 'baiyun-logistics',
    districtName: 'Baiyun',
    addressZh: '广州市白云区石井大道货运中心B栋108号',
    nearestMetroOrLandmark: 'Métro Ligne 8 — Shijing (Sortie B)',
    coordinatesWgs84: { lat: 23.2015, lng: 113.2412 },
    spokenLanguages: ['fr', 'en', 'zh-CN'],
    priceBand: 2,
    storedTrustLevel: 'performance_observed',
    lastCheckedAt: '2026-10-18T09:00:00.000Z',
    verificationExpiresAt: '2027-10-18T09:00:00.000Z',
    isSponsoredPlacement: false,
    translations: [
      {
        locale: 'fr',
        title: 'Sahel Pearl Cargo — Groupage Maritime & Aérien Afrique de l’Ouest',
        summary:
          'Entrepôt contrôlé à Baiyun avec pesée contradictoire, groupage LCL/FCL vers Dakar, Abidjan, Lomé et Douala.',
        addressTranslated: 'Bâtiment B-108, Centre de Fret Shijing Dadao, District de Baiyun, Guangzhou',
        servicesTags: ['Groupage LCL', 'Conteneur FCL', 'Fret aérien express', 'Entreposage']
      },
      {
        locale: 'en',
        title: 'Sahel Pearl Cargo — West & Central Africa Sea/Air Consolidation',
        summary:
          'Inspected Baiyun warehouse offering transparent CBM measurement and LCL/FCL consolidation to Dakar, Abidjan, Lomé and Douala.',
        addressTranslated: 'Unit B-108, Shijing Freight Hub, Baiyun District, Guangzhou',
        servicesTags: ['LCL Consolidation', 'FCL Shipping', 'Air Cargo', 'Warehousing']
      }
    ]
  },
  {
    id: '33333333-3333-4333-8333-333333333302',
    slug: 'canaan-export-apparel-market-yuexiu',
    officialName: '迦南外贸服装城 (Canaan Export Clothes Wholesale Plaza)',
    commonName: 'Marché Canaan',
    categoryKey: 'markets',
    cityCode: 'guangzhou',
    districtSlug: 'yuexiu-xiaobei',
    districtName: 'Yuexiu (Sanyuanli / Guangyuan Xi)',
    addressZh: '广州市越秀区广园西路94号迦南外贸服装城',
    nearestMetroOrLandmark: 'Métro Sanyuanli (Ligne 2) — 8 min à pied',
    coordinatesWgs84: { lat: 23.1582, lng: 113.2591 },
    spokenLanguages: ['en', 'fr', 'zh-CN'],
    priceBand: 2,
    storedTrustLevel: 'location_checked',
    lastCheckedAt: '2026-11-02T08:30:00.000Z',
    verificationExpiresAt: '2027-11-02T08:30:00.000Z',
    isSponsoredPlacement: false,
    translations: [
      {
        locale: 'fr',
        title: 'Marché Canaan — Prêt-à-porter, Denim & Chaussures Export',
        summary:
          'Centre de gros emblématique sur Guangyuan Xi Lu très fréquenté par les acheteurs africains pour les lots textiles et chaussures.',
        addressTranslated: '94 Guangyuan West Road, District de Yuexiu, Guangzhou',
        servicesTags: ['Prêt-à-porter', 'Denim', 'Lots de gros', 'Chaussures']
      },
      {
        locale: 'en',
        title: 'Canaan Export Clothes Market — Apparel & Footwear Wholesale',
        summary:
          'Landmark Guangyuan West Road wholesale plaza serving export buyers for ready-to-wear garments, denim and footwear.',
        addressTranslated: '94 Guangyuan West Road, Yuexiu District, Guangzhou',
        servicesTags: ['Export Apparel', 'Denim', 'Bulk Lots', 'Footwear']
      }
    ]
  },
  {
    id: '33333333-3333-4333-8333-333333333303',
    slug: 'lecong-louvre-furniture-sourcing-desk',
    officialName: 'Foshan Kora Sourcing & Quality Control Advisory Ltd.',
    commonName: 'Kora Sourcing Foshan',
    categoryKey: 'sourcing',
    cityCode: 'foshan',
    districtSlug: 'shunde-lecong',
    districtName: 'Shunde (Lecong)',
    addressZh: '佛山市顺德区乐从镇家具大道商会大厦904室',
    nearestMetroOrLandmark: 'Face au pôle mobilier Lecong / Métro Guangfo瀾石 + taxi 12 min',
    coordinatesWgs84: { lat: 22.9564, lng: 113.0972 },
    spokenLanguages: ['fr', 'en', 'pt', 'zh-CN'],
    priceBand: 3,
    storedTrustLevel: 'identity_checked',
    lastCheckedAt: '2026-09-25T10:00:00.000Z',
    verificationExpiresAt: '2027-09-25T10:00:00.000Z',
    isSponsoredPlacement: true,
    translations: [
      {
        locale: 'fr',
        title: 'Kora Sourcing Foshan — Mobilier Hôtelier, Céramique & Contrôle Qualité',
        summary:
          'Bureau d’achat basé à Lecong accompagnant les promoteurs immobiliers et hôteliers sur la vérification usine et le chargement conteneur.',
        addressTranslated: 'Bureau 904, Immeuble Chambre de Commerce, Avenue du Meuble, Lecong, Foshan',
        servicesTags: ['Sourcing mobilier', 'Matériaux BTP', 'Inspection avant embarquement', 'Consolidation']
      },
      {
        locale: 'en',
        title: 'Kora Sourcing Foshan — Hospitality Furniture, Tiles & Pre-Shipment QC',
        summary:
          'Lecong-based purchasing agency supporting hotel developers and importers with factory audits and container loading supervision.',
        addressTranslated: 'Suite 904, Chamber of Commerce Tower, Furniture Ave, Lecong, Foshan',
        servicesTags: ['Furniture Sourcing', 'Building Materials', 'Pre-shipment QC', 'Container Loading']
      }
    ]
  },
  {
    id: '33333333-3333-4333-8333-333333333304',
    slug: 'amina-lingua-pazhou-interpreters',
    officialName: 'Guangzhou LinguaBridge Trade Interpretation Studio',
    commonName: 'LinguaBridge Pazhou',
    categoryKey: 'interpreters',
    cityCode: 'guangzhou',
    districtSlug: 'haizhu-pazhou',
    districtName: 'Haizhu (Pazhou)',
    addressZh: '广州市海珠区新港东路1068号中洲中心南塔1206',
    nearestMetroOrLandmark: 'Métro Pazhou (Ligne 8 — Complexe Canton Fair)',
    coordinatesWgs84: { lat: 23.1005, lng: 113.3592 },
    spokenLanguages: ['fr', 'en', 'zh-CN'],
    priceBand: 2,
    storedTrustLevel: 'claimed',
    lastCheckedAt: '2026-10-05T14:00:00.000Z',
    verificationExpiresAt: null,
    isSponsoredPlacement: false,
    translations: [
      {
        locale: 'fr',
        title: 'LinguaBridge Pazhou — Interprètes FR/EN/Mandarin Salons & Visites d’Usines',
        summary:
          'Équipe d’interprètes techniques disponibles à la journée pour la Foire de Canton, les marchés spécialisés et les audits d’usine dans le Guangdong.',
        addressTranslated: 'Tour Sud 1206, Zhongzhou Center, 1068 Xingang East Road, Haizhu, Guangzhou',
        servicesTags: ['Interprétation Mandarin-Français', 'Canton Fair', 'Visite usine Foshan']
      },
      {
        locale: 'en',
        title: 'LinguaBridge Pazhou — FR/EN/Mandarin Trade Fair & Factory Interpreters',
        summary:
          'On-demand technical interpreters for Canton Fair booths, wholesale markets, and Guangdong factory negotiations.',
        addressTranslated: 'South Tower 1206, Zhongzhou Center, 1068 Xingang East Rd, Haizhu, Guangzhou',
        servicesTags: ['Mandarin-French-English', 'Canton Fair', 'Factory Visits']
      }
    ]
  }
];

export function queryPilotCatalog(
  rawFilter: Partial<CatalogSearchQuery>,
  locale: SupportedLocale = 'fr'
): ListingPublicSummary[] {
  const q = rawFilter.q?.toLowerCase().trim();

  const mapped = PILOT_SEED_RECORDS.map((record): ListingPublicSummary => {
    const localized = pickLocalizedContent(record.translations, locale);
    const effectiveTrust = evaluateEffectiveTrustLevel({
      storedTrustLevel: record.storedTrustLevel,
      verificationExpiresAt: record.verificationExpiresAt,
      isSponsored: record.isSponsoredPlacement
    });
    const distanceMeters =
      rawFilter.lat !== undefined && rawFilter.lng !== undefined
        ? approximateDistanceMeters(
            { lat: rawFilter.lat, lng: rawFilter.lng },
            record.coordinatesWgs84
          )
        : undefined;

    return {
      id: record.id,
      slug: record.slug,
      officialName: record.officialName,
      commonName: record.commonName,
      categoryKey: record.categoryKey,
      cityCode: record.cityCode,
      districtSlug: record.districtSlug,
      districtName: record.districtName,
      addressZh: record.addressZh,
      addressTranslated: localized.item?.addressTranslated ?? record.addressZh,
      nearestMetroOrLandmark: record.nearestMetroOrLandmark,
      coordinatesWgs84: record.coordinatesWgs84,
      coordinatesGcj02: wgs84ToGcj02(record.coordinatesWgs84),
      spokenLanguages: record.spokenLanguages,
      priceBand: record.priceBand,
      trustLevel: effectiveTrust,
      lastCheckedAt: record.lastCheckedAt,
      isSponsoredPlacement: record.isSponsoredPlacement,
      title: localized.item?.title ?? record.officialName,
      summary: localized.item?.summary ?? '',
      servicesTags: localized.item?.servicesTags ?? [],
      distanceMeters
    };
  });

  const filtered = mapped.filter((item) => {
    if (rawFilter.city && item.cityCode !== rawFilter.city) return false;
    if (rawFilter.category && item.categoryKey !== rawFilter.category) return false;
    if (rawFilter.district && item.districtSlug !== rawFilter.district) return false;
    if (rawFilter.maxPriceBand && item.priceBand && item.priceBand > rawFilter.maxPriceBand) {
      return false;
    }
    if (rawFilter.trustLevels?.length && !rawFilter.trustLevels.includes(item.trustLevel)) {
      return false;
    }
    if (
      rawFilter.languages?.length &&
      !rawFilter.languages.some((lang) => item.spokenLanguages.includes(lang))
    ) {
      return false;
    }
    if (q) {
      const haystack = [
        item.title,
        item.summary,
        item.officialName,
        item.commonName ?? '',
        item.districtName,
        ...item.servicesTags
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });

  if (rawFilter.sortBy === 'proximity') {
    filtered.sort((a, b) => (a.distanceMeters ?? Infinity) - (b.distanceMeters ?? Infinity));
  } else if (rawFilter.sortBy === 'recently_checked') {
    filtered.sort((a, b) =>
      (b.lastCheckedAt ?? '').localeCompare(a.lastCheckedAt ?? '')
    );
  }

  return filtered.slice(0, rawFilter.limit ?? 20);
}

export function getPilotListingBySlug(
  slug: string,
  locale: SupportedLocale = 'fr'
): ListingPublicSummary | null {
  const all = queryPilotCatalog({ limit: 50 }, locale);
  return all.find((entry) => entry.slug === slug) ?? null;
}
