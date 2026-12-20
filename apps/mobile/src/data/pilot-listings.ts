/**
 * Offline catalogue for the mobile app: a snapshot of the 8 Guangzhou/Foshan pilot
 * listings served by GET /api/v1/catalog/listings (fr and en).
 *
 * The mobile app cannot import the server-only @afrolink/database package (ADR 0003),
 * so this snapshot is checked against the server seed by scripts/mobile-offline-catalog.test.ts.
 * Regenerate it from the API whenever the pilot seed changes.
 */
import {
  GUANGDONG_MARKET_CATEGORIES,
  GUANGDONG_MARKETS,
  type MarketSubCategoryKey
} from '@afrolink/config/guangdong';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { wgs84ToGcj02 } from '@afrolink/utils';

const SUB_CAT_MAP = Object.fromEntries(
  GUANGDONG_MARKET_CATEGORIES.map((c) => [c.key, c])
) as Record<MarketSubCategoryKey, (typeof GUANGDONG_MARKET_CATEGORIES)[number]>;

const SEEDED_OFFLINE_SCORES: Record<string, { averageScore: number; reviewCount: number }> = {
  '33333333-3333-4333-8333-333333333301': { averageScore: 5.0, reviewCount: 2 },
  '33333333-3333-4333-8333-333333333302': { averageScore: 4.7, reviewCount: 3 },
  '33333333-3333-4333-8333-333333333303': { averageScore: 4.5, reviewCount: 2 },
  '33333333-3333-4333-8333-333333333305': { averageScore: 5.0, reviewCount: 1 },
  '55555555-5555-4555-8555-000000000001': { averageScore: 5.0, reviewCount: 1 },
  '55555555-5555-4555-8555-000000000113': { averageScore: 5.0, reviewCount: 1 }
};

const SEEDED_MEITUAN_OFFLINE_SUMMARIES: Record<
  string,
  Pick<
    ListingPublicSummary,
    'accommodationSummary' | 'restaurantSummary' | 'freightSummary' | 'sourcingSummary' | 'interpreterSummary'
  >
> = {
  '33333333-3333-4333-8333-333333333301': {
    freightSummary: {
      modes: ['sea_lcl', 'air_cargo'],
      ddpAvailable: true,
      startingSeaUsdPerCbm: 225,
      startingAirUsdPerKg: 10.5,
      corridorCountries: ['SN', 'CI', 'TG', 'BJ', 'CM', 'ML']
    }
  },
  '33333333-3333-4333-8333-333333333313': {
    freightSummary: {
      modes: ['air_cargo', 'express', 'sea_lcl'],
      ddpAvailable: true,
      startingSeaUsdPerCbm: 215,
      startingAirUsdPerKg: 8.8,
      corridorCountries: ['NG', 'KE', 'CI', 'SN', 'CD']
    }
  },
  '33333333-3333-4333-8333-333333333314': {
    freightSummary: {
      modes: ['sea_lcl', 'air_cargo'],
      currency: 'USD',
      ddpAvailable: true,
      startingSeaUsdPerCbm: 220,
      startingRateLabel: '$220/CBM',
      corridorCountries: ['CM', 'GA', 'CG', 'CD', 'CI']
    }
  },
  '33333333-3333-4333-8333-333333333319': {
    freightSummary: {
      modes: ['air_cargo', 'express', 'sea_lcl'],
      currency: 'XAF',
      ddpAvailable: true,
      startingSeaUsdPerCbm: 365,
      startingAirUsdPerKg: 17.5,
      startingRateLabel: '10 500 FCFA/kg',
      corridorCountries: ['CG']
    }
  },
  '33333333-3333-4333-8333-333333333320': {
    freightSummary: {
      modes: ['air_cargo', 'express', 'sea_lcl'],
      currency: 'USD',
      ddpAvailable: true,
      startingSeaUsdPerCbm: 260,
      startingAirUsdPerKg: 16,
      startingRateLabel: '$16/kg',
      corridorCountries: ['CD', 'CG', 'TG']
    }
  },
  '33333333-3333-4333-8333-333333333303': {
    sourcingSummary: {
      sectors: ['Mobilier & Hôtellerie', 'Céramique & Carrelage', 'Matériaux BTP', 'Éclairage & Sanitaire'],
      minOrderUsd: 3000,
      commissionPercentMin: 3,
      qcInspectionFeeCny: 900,
      factoryAuditAvailable: true
    }
  },
  '33333333-3333-4333-8333-333333333315': {
    sourcingSummary: {
      sectors: ['Prêt-à-porter & Mode', 'Tissus Zhongda', 'Chaussures & Sacs', 'Marque Privée (OEM)', 'Cosmétiques & Mèches'],
      minOrderUsd: 1500,
      commissionPercentMin: 3,
      qcInspectionFeeCny: 750,
      factoryAuditAvailable: true
    }
  },
  '33333333-3333-4333-8333-333333333316': {
    sourcingSummary: {
      sectors: ['Électronique & Accessoires', 'Solaire & Onduleurs', 'Smartphones & Audio', 'Caméras & Sécurité', 'OEM Tech'],
      minOrderUsd: 2500,
      commissionPercentMin: 4,
      qcInspectionFeeCny: 1000,
      factoryAuditAvailable: true
    }
  },
  '33333333-3333-4333-8333-333333333304': {
    interpreterSummary: {
      languagePairs: ['FR ↔ 中文', 'EN ↔ 中文'],
      dailyRateCny: 600,
      specialties: ['Foire de Canton', 'Textile & Mode', 'Biens de consommation', 'Négociation grossistes'],
      cantonFairExperienced: true
    }
  },
  '33333333-3333-4333-8333-333333333317': {
    interpreterSummary: {
      languagePairs: ['FR ↔ 中文', 'PT ↔ 中文', 'EN ↔ 中文'],
      dailyRateCny: 650,
      specialties: ['Mobilier & Hôtellerie', 'Céramique & BTP', 'Éclairage Guzhen', 'Négociation usines'],
      cantonFairExperienced: true
    }
  },
  '33333333-3333-4333-8333-333333333318': {
    interpreterSummary: {
      languagePairs: ['EN ↔ 中文', 'FR ↔ 中文', 'AR ↔ 中文'],
      dailyRateCny: 750,
      specialties: ['Électronique & IoT', 'Énergie Solaire', 'Machines Industrielles', 'Contrats OEM / NDA'],
      cantonFairExperienced: true
    }
  },
  '33333333-3333-4333-8333-333333333305': {
    accommodationSummary: {
      propertyType: 'hotel',
      foreignGuestRegistration: true,
      startingPriceCny: 280,
      monthlyRateFromCny: 6200,
      amenities: ['Wi-Fi Fibre', 'Passeport Étranger OK', 'Consigne Cartons', 'Réception FR/EN']
    }
  },
  '33333333-3333-4333-8333-333333333309': {
    accommodationSummary: {
      propertyType: 'serviced_apartment',
      foreignGuestRegistration: true,
      startingPriceCny: 360,
      monthlyRateFromCny: 6800,
      amenities: ['Cuisine Équipée', 'Lave-linge', 'Passeport Étranger OK', 'Tarif Mensuel']
    }
  },
  '33333333-3333-4333-8333-333333333310': {
    accommodationSummary: {
      propertyType: 'hotel',
      foreignGuestRegistration: true,
      startingPriceCny: 240,
      monthlyRateFromCny: 5400,
      amenities: ['Navette Showrooms', 'Stockage Échantillons', 'Passeport Étranger OK']
    }
  },
  '33333333-3333-4333-8333-333333333307': {
    restaurantSummary: {
      cuisineTags: ['Ouest-Africain', 'Halal', 'Sénégalais', 'Ivoirien'],
      halalCertified: true,
      avgSpendCny: 65,
      privateRoomAvailable: false,
      deliveryAvailable: true
    }
  },
  '33333333-3333-4333-8333-333333333311': {
    restaurantSummary: {
      cuisineTags: ['Grillades', 'Halal', 'Ouest-Africain', 'Braise'],
      halalCertified: true,
      avgSpendCny: 75,
      privateRoomAvailable: true,
      deliveryAvailable: true
    }
  },
  '33333333-3333-4333-8333-333333333312': {
    restaurantSummary: {
      cuisineTags: ['Éthiopien', 'Marocain', 'Halal', 'Table d’Affaires'],
      halalCertified: true,
      avgSpendCny: 88,
      privateRoomAvailable: true,
      deliveryAvailable: true
    }
  }
};

function attachOfflineScores(list: ListingPublicSummary[]): ListingPublicSummary[] {
  return list.map((item) => {
    const score = SEEDED_OFFLINE_SCORES[item.id];
    const meituan = SEEDED_MEITUAN_OFFLINE_SUMMARIES[item.id];
    if (!score && !meituan) return item;
    return { ...item, ...(score ?? {}), ...(meituan ?? {}) };
  });
}

function buildGuangdongOfflineMarkets(locale: 'fr' | 'en'): ListingPublicSummary[] {
  return GUANGDONG_MARKETS.map((m) => {
    const sub = SUB_CAT_MAP[m.subCategory];
    const isCoreHigh = m.sourceList === 'Core' && m.socialVisibility === 'High';
    return {
      id: m.id,
      slug: m.slug,
      officialName: `${m.nameZh} (${m.nameEn})`,
      commonName: m.nameEn,
      categoryKey: 'markets',
      cityCode: m.cityCode,
      districtSlug: m.districtSlug,
      districtName: m.district,
      addressZh: m.addressZh,
      addressTranslated: m.addressEn,
      nearestMetroOrLandmark: `${m.district} · ${sub?.shortFr ?? m.subCategoryLabel}`,
      coordinatesWgs84: m.coordinatesWgs84,
      coordinatesGcj02: wgs84ToGcj02(m.coordinatesWgs84),
      spokenLanguages: ['zh-CN', 'en'],
      priceBand: m.socialVisibility === 'High' ? 2 : 1,
      trustLevel: isCoreHigh ? 'location_checked' : 'unclaimed',
      lastCheckedAt: isCoreHigh ? '2026-10-15T09:00:00.000Z' : null,
      isSponsoredPlacement: false,
      title: `${m.nameEn} (${m.nameZh})`,
      summary: `${locale === 'fr' ? (sub?.labelFr ?? m.subCategoryLabel) : (sub?.labelEn ?? m.subCategoryLabel)} · ${m.mainProducts}`,
      servicesTags: [
        locale === 'fr' ? (sub?.shortFr ?? m.subCategoryLabel) : (sub?.shortEn ?? m.subCategoryLabel),
        m.socialVisibility,
        m.sourceList,
        m.district
      ]
    };
  });
}

const BASE_PILOT_LISTINGS: Record<'fr' | 'en', ListingPublicSummary[]> = {
  "fr": [
    {
      "id": "33333333-3333-4333-8333-333333333301",
      "slug": "sahel-pearl-logistics-baiyun",
      "officialName": "Guangzhou Sahel Pearl International Freight Co., Ltd.",
      "commonName": "Sahel Pearl Cargo",
      "categoryKey": "freight",
      "cityCode": "guangzhou",
      "districtSlug": "baiyun-logistics",
      "districtName": "Baiyun (Hub Logistique & Cuir)",
      "addressZh": "广州市白云区石井大道货运中心B栋108号",
      "addressTranslated": "Bâtiment B-108, Centre de Fret Shijing Dadao, District de Baiyun, Guangzhou",
      "nearestMetroOrLandmark": "Métro Ligne 8 — Shijing (Sortie B)",
      "coordinatesWgs84": {
        "lat": 23.2015,
        "lng": 113.2412
      },
      "coordinatesGcj02": {
        "lat": 23.198848,
        "lng": 113.24653
      },
      "spokenLanguages": [
        "fr",
        "en",
        "zh-CN"
      ],
      "priceBand": 2,
      "trustLevel": "performance_observed",
      "lastCheckedAt": "2026-10-18T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Sahel Pearl Cargo — Groupage Maritime & Aérien Afrique de l’Ouest",
      "summary": "Entrepôt contrôlé à Baiyun avec pesée contradictoire, groupage LCL/FCL vers Dakar, Abidjan, Lomé et Douala.",
      "servicesTags": [
        "Groupage LCL",
        "Conteneur FCL",
        "Fret aérien express",
        "Entreposage"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333302",
      "slug": "canaan-export-apparel-market-yuexiu",
      "officialName": "迦南外贸服装城 (Canaan Export Clothes Wholesale Plaza)",
      "commonName": "Marché Canaan",
      "categoryKey": "markets",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区广园西路94号迦南外贸服装城",
      "addressTranslated": "94 Guangyuan West Road, District de Yuexiu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Sanyuanli (Ligne 2) — 8 min à pied",
      "coordinatesWgs84": {
        "lat": 23.1582,
        "lng": 113.2591
      },
      "coordinatesGcj02": {
        "lat": 23.155532,
        "lng": 113.264429
      },
      "spokenLanguages": [
        "en",
        "fr",
        "zh-CN"
      ],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-11-02T08:30:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Marché Canaan — Prêt-à-porter, Denim & Chaussures Export",
      "summary": "Centre de gros emblématique sur Guangyuan Xi Lu très fréquenté par les acheteurs africains pour les lots textiles et chaussures.",
      "servicesTags": [
        "Prêt-à-porter",
        "Denim",
        "Lots de gros",
        "Chaussures"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333303",
      "slug": "lecong-louvre-furniture-sourcing-desk",
      "officialName": "Foshan Kora Sourcing & Quality Control Advisory Ltd.",
      "commonName": "Kora Sourcing Foshan",
      "categoryKey": "sourcing",
      "cityCode": "foshan",
      "districtSlug": "shunde-lecong",
      "districtName": "Shunde (Lecong — Cité du Meuble)",
      "addressZh": "佛山市顺德区乐从镇家具大道商会大厦904室",
      "addressTranslated": "Bureau 904, Immeuble Chambre de Commerce, Avenue du Meuble, Lecong, Foshan",
      "nearestMetroOrLandmark": "Face au pôle mobilier Lecong / Métro Guangfo瀾石 + taxi 12 min",
      "coordinatesWgs84": {
        "lat": 22.9564,
        "lng": 113.0972
      },
      "coordinatesGcj02": {
        "lat": 22.95383,
        "lng": 113.102685
      },
      "spokenLanguages": [
        "fr",
        "en",
        "pt",
        "zh-CN"
      ],
      "priceBand": 3,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-09-25T10:00:00.000Z",
      "isSponsoredPlacement": true,
      "title": "Kora Sourcing Foshan — Mobilier Hôtelier, Céramique & Contrôle Qualité",
      "summary": "Bureau d’achat basé à Lecong accompagnant les promoteurs immobiliers et hôteliers sur la vérification usine et le chargement conteneur.",
      "servicesTags": [
        "Sourcing mobilier",
        "Matériaux BTP",
        "Inspection avant embarquement",
        "Consolidation"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333305",
      "slug": "xiaobei-horizon-business-hotel",
      "officialName": "Guangzhou Horizon Trade Residences & Workspaces Co., Ltd. — Xiaobei Hotel",
      "commonName": "Horizon Business Hotel Xiaobei",
      "categoryKey": "hotels",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区环市中路308号",
      "addressTranslated": "308 Huanshi Middle Road, District de Yuexiu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Xiaobei (Ligne 5 — Sortie C)",
      "coordinatesWgs84": {
        "lat": 23.1452,
        "lng": 113.2779
      },
      "coordinatesGcj02": {
        "lat": 23.14254,
        "lng": 113.283243
      },
      "spokenLanguages": [
        "fr",
        "en",
        "zh-CN"
      ],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-10-12T10:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Horizon Business Hotel Xiaobei — Séjours Acheteurs & Wi-Fi Pro",
      "summary": "Hôtel d’affaires vérifié à deux minutes du métro Xiaobei avec réception multilingue et espace de tri d’échantillons.",
      "servicesTags": [
        "Hôtel d’affaires",
        "Proche métro Xiaobei",
        "Consigne échantillons"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333308",
      "slug": "chancheng-pearl-delta-business-advisory",
      "officialName": "Foshan Pearl Delta Corporate Advisory Services Ltd.",
      "commonName": "Pearl Delta Advisory Chancheng",
      "categoryKey": "business_services",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Chancheng (Céramique & Matériaux)",
      "addressZh": "佛山市禅城区季华四路115号宏宇国金大厦A座1402室",
      "addressTranslated": "Bureau 1402, Tour A, Hongyu Guojin Building, 115 Jihua 4th Road, Chancheng, Foshan",
      "nearestMetroOrLandmark": "Proche China Ceramics City / Métro Jihua Park",
      "coordinatesWgs84": {
        "lat": 23.0082,
        "lng": 113.1068
      },
      "coordinatesGcj02": {
        "lat": 23.005651,
        "lng": 113.112289
      },
      "spokenLanguages": [
        "en",
        "fr",
        "zh-CN"
      ],
      "priceBand": 3,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-10-20T11:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Pearl Delta Advisory Chancheng — Création d’Entité & Conformité Export",
      "summary": "Cabinet B2B à Foshan Chancheng spécialisé dans l’immatriculation d’entités commerciales, la fiscalité et la vérification de contrats.",
      "servicesTags": [
        "Création de société",
        "Comptabilité & fiscalité",
        "Revue contractuelle"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333306",
      "slug": "pazhou-trade-coworking-hub",
      "officialName": "Guangzhou Horizon Trade Residences & Workspaces Co., Ltd. — Pazhou Hub",
      "commonName": "Pazhou Trade Coworking",
      "categoryKey": "offices",
      "cityCode": "guangzhou",
      "districtSlug": "haizhu-pazhou",
      "districtName": "Haizhu (Pazhou / Canton Fair)",
      "addressZh": "广州市海珠区新港东路1000号保利世贸中心C座1608室",
      "addressTranslated": "Suite 1608, Tour C, Poly World Trade Center, 1000 Xingang East Rd, Haizhu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Pazhou (Ligne 8 — Sortie PWTC)",
      "coordinatesWgs84": {
        "lat": 23.0998,
        "lng": 113.3621
      },
      "coordinatesGcj02": {
        "lat": 23.097262,
        "lng": 113.367592
      },
      "spokenLanguages": [
        "en",
        "fr",
        "zh-CN"
      ],
      "priceBand": 3,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-10-12T10:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Pazhou Trade Coworking — Bureaux Équipés & Salles de Négociation",
      "summary": "Bureaux privatifs et salles de réunion au Poly World Trade Center face au complexe de la Foire de Canton.",
      "servicesTags": [
        "Bureau privatif",
        "Salle de réunion",
        "Domiciliation courte durée"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333304",
      "slug": "amina-lingua-pazhou-interpreters",
      "officialName": "Guangzhou LinguaBridge Trade Interpretation Studio",
      "commonName": "LinguaBridge Pazhou",
      "categoryKey": "interpreters",
      "cityCode": "guangzhou",
      "districtSlug": "haizhu-pazhou",
      "districtName": "Haizhu (Pazhou / Canton Fair)",
      "addressZh": "广州市海珠区新港东路1068号中洲中心南塔1206",
      "addressTranslated": "Tour Sud 1206, Zhongzhou Center, 1068 Xingang East Road, Haizhu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Pazhou (Ligne 8 — Complexe Canton Fair)",
      "coordinatesWgs84": {
        "lat": 23.1005,
        "lng": 113.3592
      },
      "coordinatesGcj02": {
        "lat": 23.097958,
        "lng": 113.364687
      },
      "spokenLanguages": [
        "fr",
        "en",
        "zh-CN"
      ],
      "priceBand": 2,
      "trustLevel": "claimed",
      "lastCheckedAt": "2026-10-05T14:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "LinguaBridge Pazhou — Interprètes FR/EN/Mandarin Salons & Visites d’Usines",
      "summary": "Équipe d’interprètes techniques disponibles à la journée pour la Foire de Canton, les marchés spécialisés et les audits d’usine dans le Guangdong.",
      "servicesTags": [
        "Interprétation Mandarin-Français",
        "Canton Fair",
        "Visite usine Foshan"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333307",
      "slug": "dengfeng-teranga-halal-table-xiaobei",
      "officialName": "广州市越秀区登峰非洲风味清真餐厅",
      "commonName": "Table Teranga Xiaobei",
      "categoryKey": "restaurants",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区登峰街宝汉直街22号二楼",
      "addressTranslated": "2e étage, 22 Baohan Straight Street, Dengfeng, District de Yuexiu, Guangzhou",
      "nearestMetroOrLandmark": "Proche Baohan Zhijie / Métro Xiaobei (Ligne 5)",
      "coordinatesWgs84": {
        "lat": 23.1491,
        "lng": 113.2812
      },
      "coordinatesGcj02": {
        "lat": 23.146445,
        "lng": 113.286547
      },
      "spokenLanguages": [
        "fr",
        "en",
        "zh-CN"
      ],
      "priceBand": 1,
      "trustLevel": "unclaimed",
      "lastCheckedAt": "2026-10-22T12:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Table Teranga Xiaobei — Cuisine Africaine & Halal (Fiche Publique)",
      "summary": "Restaurant communautaire ouest-africain certifié halal au cœur de Baohan Zhijie, point de repère des acheteurs à Xiaobei.",
      "servicesTags": [
        "Cuisine ouest-africaine",
        "Halal",
        "Point de rencontre"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333309",
      "slug": "pazhou-pearl-serviced-apartments",
      "officialName": "Guangzhou Pearl Riverside Serviced Residences Co., Ltd.",
      "commonName": "Pearl Serviced Apartments Pazhou",
      "categoryKey": "hotels",
      "cityCode": "guangzhou",
      "districtSlug": "haizhu-pazhou",
      "districtName": "Haizhu (Pazhou / Canton Fair)",
      "addressZh": "广州市海珠区新港东路1022号保利世界贸易中心公寓D座",
      "addressTranslated": "Tour D, Poly World Trade Center Residences, 1022 Xingang East Rd, Haizhu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Pazhou (Ligne 8 — 3 min à pied du complexe Canton Fair)",
      "coordinatesWgs84": { "lat": 23.1014, "lng": 113.3642 },
      "coordinatesGcj02": { "lat": 23.098862, "lng": 113.369685 },
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 3,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-11-15T10:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Pearl Serviced Apartments Pazhou — Appartements Meublés & Séjours Mensuels",
      "summary": "Résidence hôtelière face à la Foire de Canton avec cuisine équipée, lave-linge, enregistrement étranger et tarifs nuitée ou mensuels.",
      "servicesTags": ["Appartement meublé", "Séjour mensuel", "Foire de Canton", "Cuisine équipée"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333310",
      "slug": "lecong-trade-suites-foshan",
      "officialName": "Foshan Shunde Lecong Trade Suites Hotel Co., Ltd.",
      "commonName": "Lecong Trade Suites Foshan",
      "categoryKey": "hotels",
      "cityCode": "foshan",
      "districtSlug": "shunde-lecong",
      "districtName": "Shunde (Lecong — Cité du Meuble)",
      "addressZh": "佛山市顺德区乐从镇乐从大道东B268号贸易套房酒店",
      "addressTranslated": "B268 Lecong East Avenue, Shunde, Foshan",
      "nearestMetroOrLandmark": "Face au Louvre Furniture Mall (5 min) · Navette showrooms",
      "coordinatesWgs84": { "lat": 22.9618, "lng": 113.1012 },
      "coordinatesGcj02": { "lat": 22.959225, "lng": 113.106684 },
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-11-18T09:30:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Lecong Trade Suites Foshan — Hôtel Acheteurs Mobilier & BTP",
      "summary": "Hôtel vérifié à 5 minutes du Louvre Furniture Mall avec stockage d’échantillons, navette showrooms et accueil passeports étrangers.",
      "servicesTags": ["Hôtel Foshan", "Proche Louvre Mobilier", "Consigne échantillons"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333311",
      "slug": "sanyuanli-dakar-grill-guangzhou",
      "officialName": "广州市越秀区三元里达喀尔清真烧烤餐厅",
      "commonName": "Dakar Grill Sanyuanli",
      "categoryKey": "restaurants",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区广园西路108号二楼达喀尔清真餐厅",
      "addressTranslated": "2e étage, 108 Guangyuan West Road, Sanyuanli, Yuexiu, Guangzhou",
      "nearestMetroOrLandmark": "Face au Marché Canaan · Métro Sanyuanli (Ligne 2)",
      "coordinatesWgs84": { "lat": 23.1574, "lng": 113.2606 },
      "coordinatesGcj02": { "lat": 23.154731, "lng": 113.265929 },
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-11-18T11:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Dakar Grill Sanyuanli — Poisson Braisé, Grillades Halal & Attiéké",
      "summary": "Table grillades halal juste en face du Marché Canaan, idéale pour déjeuner vite entre deux fournisseurs ou dîner en équipe.",
      "servicesTags": ["Grillades Halal", "Face Marché Canaan", "Salon privé"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333312",
      "slug": "addis-atlas-business-dining-guangzhou",
      "officialName": "广州市越秀区亚的斯阿特拉斯商务清真餐厅",
      "commonName": "Addis & Atlas Dining Xiaobei",
      "categoryKey": "restaurants",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区环市中路316号金鹰大厦三楼",
      "addressTranslated": "3e étage, Golden Eagle Plaza, 316 Huanshi Middle Road, Yuexiu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Xiaobei (Ligne 5 — Sortie B, 3 min)",
      "coordinatesWgs84": { "lat": 23.1462, "lng": 113.2794 },
      "coordinatesGcj02": { "lat": 23.143541, "lng": 113.284744 },
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-11-18T11:30:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Addis & Atlas Dining Xiaobei — Table d’Affaires Halal & Salons Privés",
      "summary": "Restaurant gastronomique halal éthiopien et marocain à 3 minutes du métro Xiaobei, équipé de salons privés pour dîners fournisseurs.",
      "servicesTags": ["Table d’affaires", "Halal", "Salon privé B2B", "Éthiopien & Marocain"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333313",
      "slug": "shenzhen-airbridge-cargo-futian",
      "officialName": "Shenzhen AirBridge Express & Africa Cargo Ltd.",
      "commonName": "AirBridge Cargo Shenzhen",
      "categoryKey": "freight",
      "cityCode": "shenzhen",
      "districtSlug": "shenzhen-futian",
      "districtName": "Futian (Huaqiangbei)",
      "addressZh": "深圳市福田区华强北振兴路赛格物流中心A座305",
      "addressTranslated": "Tour A 305, SEG Logistics Center, Zhenxing Rd, Huaqiangbei, Futian, Shenzhen",
      "nearestMetroOrLandmark": "Métro Huaqiang Road (Ligne 1 — Sortie A)",
      "coordinatesWgs84": { "lat": 22.5438, "lng": 114.0866 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 22.5438, lng: 114.0866 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-11-01T10:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "AirBridge Cargo Shenzhen — Fret Aérien Express & Électronique DDP",
      "summary": "Spécialiste aérien et express à Huaqiangbei pour smartphones, batteries certifiées et colis urgents vers Lagos, Nairobi, Abidjan, Dakar et Kinshasa.",
      "servicesTags": ["Fret Aérien DDP", "Batteries MSDS", "Express 5–7j", "Huaqiangbei"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333314",
      "slug": "atlantic-port-groupage-guangzhou",
      "officialName": "Guangzhou Atlantic Port Heavy Cargo & FCL Co., Ltd.",
      "commonName": "Atlantic Port FCL Guangzhou",
      "categoryKey": "freight",
      "cityCode": "guangzhou",
      "districtSlug": "baiyun-logistics",
      "districtName": "Baiyun (Hub Logistique & Cuir)",
      "addressZh": "广州市白云区增槎路江南货运市场C区18号仓",
      "addressTranslated": "Entrepôt C18, Jiangnan Freight Market, Zengcha Road, Baiyun, Guangzhou",
      "nearestMetroOrLandmark": "Zone Logistique Zengcha Rd (Baiyun)",
      "coordinatesWgs84": { "lat": 23.1682, "lng": 113.2185 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1682, lng: 113.2185 }),
      "spokenLanguages": ["fr", "en", "pt", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-10-28T09:30:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Atlantic Port Maritime — Groupage LCL & BTP Afrique Centrale",
      "summary": "Transit maritime lourd pour mobilier Foshan, carrelage et machines vers Douala, Pointe-Noire, Libreville, Matadi et Abidjan avec 21 jours de stockage offerts.",
      "servicesTags": ["Conteneur FCL 20/40", "Afrique Centrale", "21j Stockage Offert", "Enlèvement Foshan"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333315",
      "slug": "guangzhou-textile-qc-bureau",
      "officialName": "Guangzhou Baobab Apparel Sourcing & AQL Inspection Ltd.",
      "commonName": "Baobab Textile & QC Desk",
      "categoryKey": "sourcing",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区环市中路308号越秀商务大厦1105室",
      "addressTranslated": "Bureau 1105, Yuexiu Business Building, 308 Huanshi Middle Rd, Yuexiu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Xiaobei (Ligne 5 — Sortie B, 4 min)",
      "coordinatesWgs84": { "lat": 23.1369, "lng": 113.2775 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1369, lng: 113.2775 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "performance_observed",
      "lastCheckedAt": "2026-10-30T11:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Baobab Textile & QC Desk — Sourcing Mode, OEM & Contrôle AQL Xiaobei",
      "summary": "Bureau d’achat francophone à Xiaobei spécialisé prêt-à-porter, chaussures, marque privée OEM et contrôle qualité avant dépôt transitaire.",
      "servicesTags": ["Sourcing Mode", "Private Label OEM", "Contrôle QC AQL", "Xiaobei"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333316",
      "slug": "shenzhen-huaqiang-tech-sourcing",
      "officialName": "Shenzhen VoltLink Electronics & Solar Sourcing Lab",
      "commonName": "VoltLink Tech Sourcing Shenzhen",
      "categoryKey": "sourcing",
      "cityCode": "shenzhen",
      "districtSlug": "shenzhen-futian",
      "districtName": "Futian (Huaqiangbei)",
      "addressZh": "深圳市福田区华强北路赛格广场2208室",
      "addressTranslated": "Bureau 2208, SEG Plaza, Huaqiang North Rd, Futian, Shenzhen",
      "nearestMetroOrLandmark": "Métro Huaqiang North (Ligne 2/7 — SEG Plaza)",
      "coordinatesWgs84": { "lat": 22.5419, "lng": 114.0878 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 22.5419, lng: 114.0878 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 3,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-10-29T14:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "VoltLink Tech Sourcing — Électronique, Solaire & Tests QC Huaqiangbei",
      "summary": "Ingénieurs sourcing à SEG Plaza Shenzhen pour accessoires mobiles, kits solaires, onduleurs et tests réels de capacité avant expédition.",
      "servicesTags": ["Solaire & Onduleurs", "Électronique OEM", "Test Batteries QC", "Shenzhen"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333317",
      "slug": "foshan-btp-interpreter-diallo",
      "officialName": "Foshan Diallo & Lin Trade Interpretation Desk",
      "commonName": "Diallo & Lin Interprètes Foshan",
      "categoryKey": "interpreters",
      "cityCode": "foshan",
      "districtSlug": "shunde-lecong",
      "districtName": "Shunde (Lecong — Cité du Meuble)",
      "addressZh": "佛山市顺德区乐从镇顺联家具城北区3座502",
      "addressTranslated": "Bloc 3 Suite 502, Shunlian Furniture City North, Lecong, Shunde, Foshan",
      "nearestMetroOrLandmark": "Lecong Furniture Avenue (Shunlian North)",
      "coordinatesWgs84": { "lat": 22.9591, "lng": 113.0948 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 22.9591, lng: 113.0948 }),
      "spokenLanguages": ["fr", "pt", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-10-27T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Diallo & Lin Foshan — Interprètes FR/PT/Mandarin Mobilier, Céramique & BTP",
      "summary": "Interprètes spécialisés matériaux de construction, mobilier hôtelier et éclairage basés à Lecong (Foshan) avec accompagnement usines.",
      "servicesTags": ["FR/PT ↔ Mandarin", "Mobilier & BTP", "Foshan & Guzhen", "Visite Usine"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333318",
      "slug": "shenzhen-tech-interpreter-chen",
      "officialName": "Shenzhen Meridian Bilingual Tech Interpreters",
      "commonName": "Meridian Tech Interpreters Shenzhen",
      "categoryKey": "interpreters",
      "cityCode": "shenzhen",
      "districtSlug": "shenzhen-futian",
      "districtName": "Futian (Huaqiangbei)",
      "addressZh": "深圳市福田区深南中路2010号东风大厦1402室",
      "addressTranslated": "Suite 1402, Dongfeng Building, 2010 Shennan Middle Rd, Futian, Shenzhen",
      "nearestMetroOrLandmark": "Métro Science Museum / Huaqiang Rd (Ligne 1)",
      "coordinatesWgs84": { "lat": 22.5404, "lng": 114.0921 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 22.5404, lng: 114.0921 }),
      "spokenLanguages": ["en", "fr", "zh-CN"],
      "priceBand": 3,
      "trustLevel": "performance_observed",
      "lastCheckedAt": "2026-11-01T15:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Meridian Tech Shenzhen — Interprètes EN/FR/AR/Mandarin Électronique & Usines",
      "summary": "Interprètes techniques confirmés à Shenzhen pour audits d’usines électroniques, énergie solaire, machines industrielles et négociations OEM.",
      "servicesTags": ["EN/FR/AR ↔ Mandarin", "Usines Tech & Solaire", "Contrats OEM", "Shenzhen"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333319",
      "slug": "krichda-services-guangzhou-congo",
      "officialName": "KRICHDA SERVICES Import & Export Chine–Congo",
      "commonName": "Krichda Services",
      "categoryKey": "freight",
      "cityCode": "guangzhou",
      "districtSlug": "baiyun-logistics",
      "districtName": "Baiyun (Hub Logistique & Cuir)",
      "addressZh": "广东省广州市白云区黄石街道黄园路123号绿地时代云都汇1栋1317",
      "addressTranslated": "Bureau 1317, Bât. 1, Greenland Times Yunduhui, 123 Huangyuan Rd, Huangshi, Baiyun, Guangzhou",
      "nearestMetroOrLandmark": "Huangshi / Greenland Times Yunduhui (Baiyun, Guangzhou)",
      "coordinatesWgs84": { "lat": 23.2142, "lng": 113.2684 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.2142, lng: 113.2684 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-05T11:38:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Krichda Services — Fret Avion, Express 2–3j & Bateau Chine–Congo (FCFA)",
      "summary": "Transitaire Chine–Congo (Brazzaville & Pointe-Noire) en FCFA : Avion 10 500 FCFA/kg, Express 2–3j, Bateau dès 220 000 FCFA/CBM et paiement à la livraison.",
      "servicesTags": ["Congo Brazzaville", "Pointe-Noire", "Express 2–3j", "Paiement livraison", "FCFA"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333320",
      "slug": "isa-logistics-guangzhou-rdc",
      "officialName": "ISA Logistics Import-Export Chine–Afrique",
      "commonName": "ISA Logistics Import-Export",
      "categoryKey": "freight",
      "cityCode": "guangzhou",
      "districtSlug": "baiyun-logistics",
      "districtName": "Baiyun (Hub Logistique & Cuir)",
      "addressZh": "广州市白云区广园中路松柏东街20号联鸣商贸中心A座511房",
      "addressTranslated": "Bureau 511, Bloc A, Lianming Commercial Center, 20 Songbai East St, Guangyuan Middle Rd, Baiyun, Guangzhou",
      "nearestMetroOrLandmark": "Guangyuan Middle Rd / Lianming Commercial Center (Baiyun)",
      "coordinatesWgs84": { "lat": 23.1628, "lng": 113.2689 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1628, lng: 113.2689 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-05T11:45:00.000Z",
      "isSponsoredPlacement": false,
      "title": "ISA Logistics Import-Export — Fret Avion, Express & Conteneurs RDC, Congo & Togo ($)",
      "summary": "Transitaire Chine → RDC (Kinshasa), Congo-Brazzaville & Togo-Lomé : Avion 16$/kg, Express 3–5j (20$/kg), Capillaires, Électronique à l’unité & Conteneurs 20’/40’.",
      "servicesTags": ["RD Congo Kinshasa", "Congo-Brazzaville", "Togo Lomé", "Conteneurs 20/40", "Express 3–5j"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333321",
      "slug": "sup-cargo-guangzhou-afrique",
      "officialName": "SUP CARGO (速波国际物流)",
      "commonName": "SUP CARGO",
      "categoryKey": "freight",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Xiatang West)",
      "addressZh": "广东省广州市越秀区下塘西路70号速波国际物流转孟龙 (收件人：MIKE转)",
      "addressTranslated": "70 Xiatang West Rd, Yuexiu, Guangzhou (Supo Intl Logistics — MIKE)",
      "nearestMetroOrLandmark": "70 Xiatang West Rd, Yuexiu, Guangzhou · Tracking: https://sp.bpm.mg86.com/",
      "coordinatesWgs84": { "lat": 23.1538, "lng": 113.2756 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1538, lng: 113.2756 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "SUP CARGO — Fret Aérien Chine–Afrique (7–12j · Suivi en temps réel)",
      "summary": "Transport aérien 7–12 jours vers Côte d’Ivoire, Congo-Brazzaville, Mali, Burkina Faso et Sénégal. Électronique & cosmétiques acceptés, paiement à l’arrivée, suivi sur sp.bpm.mg86.com.",
      "servicesTags": ["Côte d’Ivoire", "Congo-Brazzaville", "Mali", "Burkina Faso", "Sénégal"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333322",
      "slug": "606-cargo-foshan-congo-mali",
      "officialName": "606 - CARGO Foshan Nanhai",
      "commonName": "606 - CARGO",
      "categoryKey": "freight",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Nanhai — Lishui (Entrepôts Fret)",
      "addressZh": "广东省佛山市南海区里水镇五一村大道国宏产业园E区104至107 606Cargo",
      "addressTranslated": "Zone E 104–107, Guohong Industrial Park, Wuyi Village Ave, Lishui, Nanhai, Foshan",
      "nearestMetroOrLandmark": "Guohong Industrial Park Zone E 104–107, Lishui, Nanhai, Foshan",
      "coordinatesWgs84": { "lat": 23.2045, "lng": 113.1592 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.2045, lng: 113.1592 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "606 - CARGO — Fret Maritime Foshan → Congo BZV/PN, Kinshasa & Mali",
      "summary": "Entrepôt ouvert 7j/7 (10h–19h) à Foshan Lishui (Zone E 104–107). Expéditions maritimes vers Congo-Brazzaville, Pointe-Noire, Kinshasa et Mali.",
      "servicesTags": ["Congo BZV & PN", "Congo Kinshasa", "Mali", "Ouvert 7j/7"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333323",
      "slug": "tf-cargo-foshan-afrique",
      "officialName": "T&F CARGO (创可利仓库)",
      "commonName": "T&F CARGO",
      "categoryKey": "freight",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Nanhai — Lishui (Entrepôts Fret)",
      "addressZh": "佛山市里水南边工业区水口大道津晶电器厂区仓库内 (创可利仓库)",
      "addressTranslated": "Jinjing Electric Factory Warehouse, Shuikou Ave, Nanbian Industrial Zone, Lishui, Foshan",
      "nearestMetroOrLandmark": "Métro L6 Xunfenggang (Sortie A) → Bus 佛252 / 里07 arrêt Taihang (太行站)",
      "coordinatesWgs84": { "lat": 23.2118, "lng": 113.1514 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.2118, lng: 113.1514 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "T&F CARGO (创可利仓库) — Fret Congo BZV/PN, Kinshasa, Côte d’Ivoire & Mali",
      "summary": "Entrepôt à Foshan Lishui (Zone industrielle Nanbian, Shuikou Ave). Dessert Congo-Brazzaville, Congo-Kinshasa, Côte d’Ivoire et Mali. Fermé le vendredi.",
      "servicesTags": ["Congo BZV & PN", "Congo Kinshasa", "Côte d’Ivoire", "Mali", "Fermé vendredi"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333324",
      "slug": "salam-cargo-foshan-abidjan-bamako",
      "officialName": "SALAM CARGO (萨兰姆仓库)",
      "commonName": "SALAM CARGO",
      "categoryKey": "freight",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Nanhai — Lishui (Entrepôts Fret)",
      "addressZh": "广东省佛山市南海区里水河塱沙市场成品八库 (萨兰姆仓库)",
      "addressTranslated": "Chengpin Ba Ku, Lishui Helangsha Market, Nanhai District, Foshan",
      "nearestMetroOrLandmark": "Métro L6 Xunfenggang → Bus 231 (Wanggang) → Bus 里01 arrêt Zhigao Electronics",
      "coordinatesWgs84": { "lat": 23.1968, "lng": 113.1642 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1968, lng: 113.1642 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "SALAM CARGO (萨兰姆仓库) — Fret Foshan → Abidjan & Bamako (7j/7)",
      "summary": "Entrepôt ouvert tous les jours de 09h00 à 21h30 à Foshan Lishui (Helangsha Market). Déchargement gratuit · Bureaux locaux à Abidjan et Bamako.",
      "servicesTags": ["Abidjan", "Bamako", "Ouvert 7j/7", "Déchargement gratuit"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333325",
      "slug": "cac-chine-afrique-cargo-foshan",
      "officialName": "Chine Afrique Cargo (C.A.C 仓库)",
      "commonName": "Chine Afrique Cargo (C.A.C)",
      "categoryKey": "freight",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Nanhai — Lishui (Entrepôts Fret)",
      "addressZh": "佛山市南海区里水镇湖州村湖州大道10号（导航：锦丰压花冲孔）",
      "addressTranslated": "No. 10 Huzhou Ave, Huzhou Village, Lishui Town, Nanhai, Foshan",
      "nearestMetroOrLandmark": "No. 10 Huzhou Ave, Lishui, Nanhai, Foshan (Nav: 锦丰压花冲孔)",
      "coordinatesWgs84": { "lat": 23.2174, "lng": 113.1688 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.2174, lng: 113.1688 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Chine Afrique Cargo (C.A.C) — Fret Avion & Bateau vers Gabon & Mali",
      "summary": "Entrepôt à Foshan Lishui (10 Huzhou Ave) ouvert 7j/7. Expéditions aériennes et maritimes dédiées Gabon (Libreville) et Mali (Bamako).",
      "servicesTags": ["Gabon", "Mali", "Avion & Bateau", "Ouvert 7j/7"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333326",
      "slug": "aic-africa-international-cargo-foshan",
      "officialName": "A.I.C CARGO — Africa International Cargo (非洲国际货运)",
      "commonName": "A.I.C CARGO",
      "categoryKey": "freight",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Nanhai — Lishui (Entrepôts Fret)",
      "addressZh": "广东省佛山市南海区里水镇草场工业区草场市场B栋5号（导航虹桥酒店）",
      "addressTranslated": "No. 5, Building B, Caochang Market, Caochang Industrial Zone, Lishui Town, Nanhai, Foshan",
      "nearestMetroOrLandmark": "Métro L6 Xunfenggang → GZ Bus 290/231 ou Foshan Bus 07/657/974 (Caochang Market B-5)",
      "coordinatesWgs84": { "lat": 23.1992, "lng": 113.1731 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1992, lng: 113.1731 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "A.I.C CARGO — Africa International Cargo Chine → Gabon (Libreville)",
      "summary": "Transitaire spécialisé Chine–Gabon à Foshan Lishui (Caochang Market B-5). Compactage balles, fret maritime et aérien avec bureau direct au Gabon.",
      "servicesTags": ["Gabon", "Libreville", "Compactage balles", "Bateau & Avion"]
    }
  ],
  "en": [
    {
      "id": "33333333-3333-4333-8333-333333333301",
      "slug": "sahel-pearl-logistics-baiyun",
      "officialName": "Guangzhou Sahel Pearl International Freight Co., Ltd.",
      "commonName": "Sahel Pearl Cargo",
      "categoryKey": "freight",
      "cityCode": "guangzhou",
      "districtSlug": "baiyun-logistics",
      "districtName": "Baiyun (Hub Logistique & Cuir)",
      "addressZh": "广州市白云区石井大道货运中心B栋108号",
      "addressTranslated": "Unit B-108, Shijing Freight Hub, Baiyun District, Guangzhou",
      "nearestMetroOrLandmark": "Métro Ligne 8 — Shijing (Sortie B)",
      "coordinatesWgs84": {
        "lat": 23.2015,
        "lng": 113.2412
      },
      "coordinatesGcj02": {
        "lat": 23.198848,
        "lng": 113.24653
      },
      "spokenLanguages": [
        "fr",
        "en",
        "zh-CN"
      ],
      "priceBand": 2,
      "trustLevel": "performance_observed",
      "lastCheckedAt": "2026-10-18T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Sahel Pearl Cargo — West & Central Africa Sea/Air Consolidation",
      "summary": "Inspected Baiyun warehouse offering transparent CBM measurement and LCL/FCL consolidation to Dakar, Abidjan, Lomé and Douala.",
      "servicesTags": [
        "LCL Consolidation",
        "FCL Shipping",
        "Air Cargo",
        "Warehousing"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333302",
      "slug": "canaan-export-apparel-market-yuexiu",
      "officialName": "迦南外贸服装城 (Canaan Export Clothes Wholesale Plaza)",
      "commonName": "Marché Canaan",
      "categoryKey": "markets",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区广园西路94号迦南外贸服装城",
      "addressTranslated": "94 Guangyuan West Road, Yuexiu District, Guangzhou",
      "nearestMetroOrLandmark": "Métro Sanyuanli (Ligne 2) — 8 min à pied",
      "coordinatesWgs84": {
        "lat": 23.1582,
        "lng": 113.2591
      },
      "coordinatesGcj02": {
        "lat": 23.155532,
        "lng": 113.264429
      },
      "spokenLanguages": [
        "en",
        "fr",
        "zh-CN"
      ],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-11-02T08:30:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Canaan Export Clothes Market — Apparel & Footwear Wholesale",
      "summary": "Landmark Guangyuan West Road wholesale plaza serving export buyers for ready-to-wear garments, denim and footwear.",
      "servicesTags": [
        "Export Apparel",
        "Denim",
        "Bulk Lots",
        "Footwear"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333303",
      "slug": "lecong-louvre-furniture-sourcing-desk",
      "officialName": "Foshan Kora Sourcing & Quality Control Advisory Ltd.",
      "commonName": "Kora Sourcing Foshan",
      "categoryKey": "sourcing",
      "cityCode": "foshan",
      "districtSlug": "shunde-lecong",
      "districtName": "Shunde (Lecong — Cité du Meuble)",
      "addressZh": "佛山市顺德区乐从镇家具大道商会大厦904室",
      "addressTranslated": "Suite 904, Chamber of Commerce Tower, Furniture Ave, Lecong, Foshan",
      "nearestMetroOrLandmark": "Face au pôle mobilier Lecong / Métro Guangfo瀾石 + taxi 12 min",
      "coordinatesWgs84": {
        "lat": 22.9564,
        "lng": 113.0972
      },
      "coordinatesGcj02": {
        "lat": 22.95383,
        "lng": 113.102685
      },
      "spokenLanguages": [
        "fr",
        "en",
        "pt",
        "zh-CN"
      ],
      "priceBand": 3,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-09-25T10:00:00.000Z",
      "isSponsoredPlacement": true,
      "title": "Kora Sourcing Foshan — Hospitality Furniture, Tiles & Pre-Shipment QC",
      "summary": "Lecong-based purchasing agency supporting hotel developers and importers with factory audits and container loading supervision.",
      "servicesTags": [
        "Furniture Sourcing",
        "Building Materials",
        "Pre-shipment QC",
        "Container Loading"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333305",
      "slug": "xiaobei-horizon-business-hotel",
      "officialName": "Guangzhou Horizon Trade Residences & Workspaces Co., Ltd. — Xiaobei Hotel",
      "commonName": "Horizon Business Hotel Xiaobei",
      "categoryKey": "hotels",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区环市中路308号",
      "addressTranslated": "308 Huanshi Middle Road, Yuexiu District, Guangzhou",
      "nearestMetroOrLandmark": "Métro Xiaobei (Ligne 5 — Sortie C)",
      "coordinatesWgs84": {
        "lat": 23.1452,
        "lng": 113.2779
      },
      "coordinatesGcj02": {
        "lat": 23.14254,
        "lng": 113.283243
      },
      "spokenLanguages": [
        "fr",
        "en",
        "zh-CN"
      ],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-10-12T10:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Horizon Business Hotel Xiaobei — Buyer Stays & Sample Storage",
      "summary": "Location-checked business hotel steps from Xiaobei Metro with multilingual front desk and sample storage.",
      "servicesTags": [
        "Business Hotel",
        "Near Xiaobei Metro",
        "Sample Storage"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333308",
      "slug": "chancheng-pearl-delta-business-advisory",
      "officialName": "Foshan Pearl Delta Corporate Advisory Services Ltd.",
      "commonName": "Pearl Delta Advisory Chancheng",
      "categoryKey": "business_services",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Chancheng (Céramique & Matériaux)",
      "addressZh": "佛山市禅城区季华四路115号宏宇国金大厦A座1402室",
      "addressTranslated": "Suite 1402, Tower A, Hongyu Guojin Building, 115 Jihua 4th Rd, Chancheng, Foshan",
      "nearestMetroOrLandmark": "Proche China Ceramics City / Métro Jihua Park",
      "coordinatesWgs84": {
        "lat": 23.0082,
        "lng": 113.1068
      },
      "coordinatesGcj02": {
        "lat": 23.005651,
        "lng": 113.112289
      },
      "spokenLanguages": [
        "en",
        "fr",
        "zh-CN"
      ],
      "priceBand": 3,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-10-20T11:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Pearl Delta Advisory Chancheng — Entity Setup & Export Compliance",
      "summary": "Chancheng corporate advisory supporting foreign buyers with HK/Mainland entity setup, tax compliance and supplier contract checks.",
      "servicesTags": [
        "Company Setup",
        "Accounting & Tax",
        "Trade Compliance"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333306",
      "slug": "pazhou-trade-coworking-hub",
      "officialName": "Guangzhou Horizon Trade Residences & Workspaces Co., Ltd. — Pazhou Hub",
      "commonName": "Pazhou Trade Coworking",
      "categoryKey": "offices",
      "cityCode": "guangzhou",
      "districtSlug": "haizhu-pazhou",
      "districtName": "Haizhu (Pazhou / Canton Fair)",
      "addressZh": "广州市海珠区新港东路1000号保利世贸中心C座1608室",
      "addressTranslated": "Suite 1608, Tower C, Poly World Trade Center, 1000 Xingang East Rd, Haizhu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Pazhou (Ligne 8 — Sortie PWTC)",
      "coordinatesWgs84": {
        "lat": 23.0998,
        "lng": 113.3621
      },
      "coordinatesGcj02": {
        "lat": 23.097262,
        "lng": 113.367592
      },
      "spokenLanguages": [
        "en",
        "fr",
        "zh-CN"
      ],
      "priceBand": 3,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-10-12T10:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Pazhou Trade Coworking — Serviced Offices & Supplier Meeting Rooms",
      "summary": "Private day offices and supplier negotiation rooms at Poly World Trade Center adjacent to Canton Fair.",
      "servicesTags": [
        "Private Office",
        "Meeting Room",
        "Canton Fair Access"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333304",
      "slug": "amina-lingua-pazhou-interpreters",
      "officialName": "Guangzhou LinguaBridge Trade Interpretation Studio",
      "commonName": "LinguaBridge Pazhou",
      "categoryKey": "interpreters",
      "cityCode": "guangzhou",
      "districtSlug": "haizhu-pazhou",
      "districtName": "Haizhu (Pazhou / Canton Fair)",
      "addressZh": "广州市海珠区新港东路1068号中洲中心南塔1206",
      "addressTranslated": "South Tower 1206, Zhongzhou Center, 1068 Xingang East Rd, Haizhu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Pazhou (Ligne 8 — Complexe Canton Fair)",
      "coordinatesWgs84": {
        "lat": 23.1005,
        "lng": 113.3592
      },
      "coordinatesGcj02": {
        "lat": 23.097958,
        "lng": 113.364687
      },
      "spokenLanguages": [
        "fr",
        "en",
        "zh-CN"
      ],
      "priceBand": 2,
      "trustLevel": "claimed",
      "lastCheckedAt": "2026-10-05T14:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "LinguaBridge Pazhou — FR/EN/Mandarin Trade Fair & Factory Interpreters",
      "summary": "On-demand technical interpreters for Canton Fair booths, wholesale markets, and Guangdong factory negotiations.",
      "servicesTags": [
        "Mandarin-French-English",
        "Canton Fair",
        "Factory Visits"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333307",
      "slug": "dengfeng-teranga-halal-table-xiaobei",
      "officialName": "广州市越秀区登峰非洲风味清真餐厅",
      "commonName": "Table Teranga Xiaobei",
      "categoryKey": "restaurants",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区登峰街宝汉直街22号二楼",
      "addressTranslated": "2F, 22 Baohan Straight Street, Dengfeng, Yuexiu District, Guangzhou",
      "nearestMetroOrLandmark": "Proche Baohan Zhijie / Métro Xiaobei (Ligne 5)",
      "coordinatesWgs84": {
        "lat": 23.1491,
        "lng": 113.2812
      },
      "coordinatesGcj02": {
        "lat": 23.146445,
        "lng": 113.286547
      },
      "spokenLanguages": [
        "fr",
        "en",
        "zh-CN"
      ],
      "priceBand": 1,
      "trustLevel": "unclaimed",
      "lastCheckedAt": "2026-10-22T12:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Table Teranga Xiaobei — West African & Halal Dining (Public Listing)",
      "summary": "Halal West African dining room on Baohan Straight Street frequented by visiting trade buyers in Xiaobei.",
      "servicesTags": [
        "West African Cuisine",
        "Halal",
        "Buyer Meetup Spot"
      ]
    },
    {
      "id": "33333333-3333-4333-8333-333333333309",
      "slug": "pazhou-pearl-serviced-apartments",
      "officialName": "Guangzhou Pearl Riverside Serviced Residences Co., Ltd.",
      "commonName": "Pearl Serviced Apartments Pazhou",
      "categoryKey": "hotels",
      "cityCode": "guangzhou",
      "districtSlug": "haizhu-pazhou",
      "districtName": "Haizhu (Pazhou / Canton Fair)",
      "addressZh": "广州市海珠区新港东路1022号保利世界贸易中心公寓D座",
      "addressTranslated": "Tower D, Poly World Trade Center Residences, 1022 Xingang East Rd, Haizhu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Pazhou (Ligne 8 — 3 min à pied du complexe Canton Fair)",
      "coordinatesWgs84": { "lat": 23.1014, "lng": 113.3642 },
      "coordinatesGcj02": { "lat": 23.098862, "lng": 113.369685 },
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 3,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-11-15T10:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Pearl Serviced Apartments Pazhou — Furnished Suites & Monthly Stays",
      "summary": "Serviced apartments steps from Canton Fair with full kitchen, washer, foreign passport registration, nightly & monthly rates.",
      "servicesTags": ["Serviced Apartment", "Monthly Rate", "Canton Fair", "Full Kitchen"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333310",
      "slug": "lecong-trade-suites-foshan",
      "officialName": "Foshan Shunde Lecong Trade Suites Hotel Co., Ltd.",
      "commonName": "Lecong Trade Suites Foshan",
      "categoryKey": "hotels",
      "cityCode": "foshan",
      "districtSlug": "shunde-lecong",
      "districtName": "Shunde (Lecong — Cité du Meuble)",
      "addressZh": "佛山市顺德区乐从镇乐从大道东B268号贸易套房酒店",
      "addressTranslated": "B268 Lecong East Avenue, Shunde District, Foshan",
      "nearestMetroOrLandmark": "Face au Louvre Furniture Mall (5 min) · Navette showrooms",
      "coordinatesWgs84": { "lat": 22.9618, "lng": 113.1012 },
      "coordinatesGcj02": { "lat": 22.959225, "lng": 113.106684 },
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-11-18T09:30:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Lecong Trade Suites Foshan — Furniture & Building Materials Buyers Hotel",
      "summary": "Verified buyers hotel 5 minutes from Louvre Furniture Mall with free sample storage, showroom shuttle and foreign passport check-in.",
      "servicesTags": ["Foshan Hotel", "Near Louvre Mall", "Sample Storage"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333311",
      "slug": "sanyuanli-dakar-grill-guangzhou",
      "officialName": "广州市越秀区三元里达喀尔清真烧烤餐厅",
      "commonName": "Dakar Grill Sanyuanli",
      "categoryKey": "restaurants",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区广园西路108号二楼达喀尔清真餐厅",
      "addressTranslated": "2F, 108 Guangyuan West Road, Sanyuanli, Yuexiu, Guangzhou",
      "nearestMetroOrLandmark": "Face au Marché Canaan · Métro Sanyuanli (Ligne 2)",
      "coordinatesWgs84": { "lat": 23.1574, "lng": 113.2606 },
      "coordinatesGcj02": { "lat": 23.154731, "lng": 113.265929 },
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-11-18T11:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Dakar Grill Sanyuanli — Charcoal Fish, Halal Grill & Attieke",
      "summary": "Halal charcoal grill right across from Canaan Market, built for quick buyer lunches and evening team dinners.",
      "servicesTags": ["Halal Grill", "Opposite Canaan Market", "Private Room"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333312",
      "slug": "addis-atlas-business-dining-guangzhou",
      "officialName": "广州市越秀区亚的斯阿特拉斯商务清真餐厅",
      "commonName": "Addis & Atlas Dining Xiaobei",
      "categoryKey": "restaurants",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区环市中路316号金鹰大厦三楼",
      "addressTranslated": "3F, Golden Eagle Plaza, 316 Huanshi Middle Road, Yuexiu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Xiaobei (Ligne 5 — Sortie B, 3 min)",
      "coordinatesWgs84": { "lat": 23.1462, "lng": 113.2794 },
      "coordinatesGcj02": { "lat": 23.143541, "lng": 113.284744 },
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-11-18T11:30:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Addis & Atlas Dining Xiaobei — Halal Business Dining & Private Rooms",
      "summary": "Upscale Ethiopian & Moroccan Halal dining 3 minutes from Xiaobei Metro with private rooms for supplier dinners.",
      "servicesTags": ["Business Dining", "Halal", "Private B2B Rooms", "Ethiopian & Moroccan"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333313",
      "slug": "shenzhen-airbridge-cargo-futian",
      "officialName": "Shenzhen AirBridge Express & Africa Cargo Ltd.",
      "commonName": "AirBridge Cargo Shenzhen",
      "categoryKey": "freight",
      "cityCode": "shenzhen",
      "districtSlug": "shenzhen-futian",
      "districtName": "Futian (Huaqiangbei)",
      "addressZh": "深圳市福田区华强北振兴路赛格物流中心A座305",
      "addressTranslated": "Tower A 305, SEG Logistics Center, Zhenxing Rd, Huaqiangbei, Futian, Shenzhen",
      "nearestMetroOrLandmark": "Métro Huaqiang Road (Ligne 1 — Sortie A)",
      "coordinatesWgs84": { "lat": 22.5438, "lng": 114.0866 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 22.5438, lng: 114.0866 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-11-01T10:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "AirBridge Cargo Shenzhen — Express Air Freight & Electronics DDP",
      "summary": "Huaqiangbei air & express cargo desk for electronics, certified batteries and urgent parcels to Lagos, Nairobi, Abidjan, Dakar and Kinshasa.",
      "servicesTags": ["Air Cargo DDP", "MSDS Batteries", "5–7d Express", "Huaqiangbei"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333314",
      "slug": "atlantic-port-groupage-guangzhou",
      "officialName": "Guangzhou Atlantic Port Heavy Cargo & FCL Co., Ltd.",
      "commonName": "Atlantic Port FCL Guangzhou",
      "categoryKey": "freight",
      "cityCode": "guangzhou",
      "districtSlug": "baiyun-logistics",
      "districtName": "Baiyun (Hub Logistique & Cuir)",
      "addressZh": "广州市白云区增槎路江南货运市场C区18号仓",
      "addressTranslated": "Warehouse C18, Jiangnan Freight Market, Zengcha Road, Baiyun, Guangzhou",
      "nearestMetroOrLandmark": "Zone Logistique Zengcha Rd (Baiyun)",
      "coordinatesWgs84": { "lat": 23.1682, "lng": 113.2185 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1682, lng: 113.2185 }),
      "spokenLanguages": ["fr", "en", "pt", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "location_checked",
      "lastCheckedAt": "2026-10-28T09:30:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Atlantic Port Maritime — Heavy Sea LCL & Central Africa Freight",
      "summary": "Heavy maritime freight for Foshan furniture, tiles and machinery to Douala, Pointe-Noire, Libreville, Matadi and Abidjan with 21 free storage days.",
      "servicesTags": ["20/40HC Containers", "Central Africa", "21d Free Storage", "Foshan Pickup"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333315",
      "slug": "guangzhou-textile-qc-bureau",
      "officialName": "Guangzhou Baobab Apparel Sourcing & AQL Inspection Ltd.",
      "commonName": "Baobab Textile & QC Desk",
      "categoryKey": "sourcing",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Sanyuanli)",
      "addressZh": "广州市越秀区环市中路308号越秀商务大厦1105室",
      "addressTranslated": "Suite 1105, Yuexiu Business Building, 308 Huanshi Middle Rd, Yuexiu, Guangzhou",
      "nearestMetroOrLandmark": "Métro Xiaobei (Ligne 5 — Sortie B, 4 min)",
      "coordinatesWgs84": { "lat": 23.1369, "lng": 113.2775 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1369, lng: 113.2775 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "performance_observed",
      "lastCheckedAt": "2026-10-30T11:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Baobab Textile & QC Desk — Apparel Sourcing, OEM & AQL QC Xiaobei",
      "summary": "Bilingual Xiaobei buying office for ready-to-wear, footwear, private-label OEM and pre-shipment AQL quality checks.",
      "servicesTags": ["Apparel Sourcing", "Private Label OEM", "AQL QC Audit", "Xiaobei"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333316",
      "slug": "shenzhen-huaqiang-tech-sourcing",
      "officialName": "Shenzhen VoltLink Electronics & Solar Sourcing Lab",
      "commonName": "VoltLink Tech Sourcing Shenzhen",
      "categoryKey": "sourcing",
      "cityCode": "shenzhen",
      "districtSlug": "shenzhen-futian",
      "districtName": "Futian (Huaqiangbei)",
      "addressZh": "深圳市福田区华强北路赛格广场2208室",
      "addressTranslated": "Suite 2208, SEG Plaza, Huaqiang North Rd, Futian, Shenzhen",
      "nearestMetroOrLandmark": "Métro Huaqiang North (Ligne 2/7 — SEG Plaza)",
      "coordinatesWgs84": { "lat": 22.5419, "lng": 114.0878 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 22.5419, lng: 114.0878 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 3,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-10-29T14:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "VoltLink Tech Sourcing — Electronics, Solar & Functional QC Huaqiangbei",
      "summary": "SEG Plaza sourcing engineers for mobile accessories, solar inverters and real capacity bench-testing before shipment.",
      "servicesTags": ["Solar & Inverters", "Electronics OEM", "Battery QC Tests", "Shenzhen"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333317",
      "slug": "foshan-btp-interpreter-diallo",
      "officialName": "Foshan Diallo & Lin Trade Interpretation Desk",
      "commonName": "Diallo & Lin Interprètes Foshan",
      "categoryKey": "interpreters",
      "cityCode": "foshan",
      "districtSlug": "shunde-lecong",
      "districtName": "Shunde (Lecong — Cité du Meuble)",
      "addressZh": "佛山市顺德区乐从镇顺联家具城北区3座502",
      "addressTranslated": "Block 3 Suite 502, Shunlian Furniture City North, Lecong, Shunde, Foshan",
      "nearestMetroOrLandmark": "Lecong Furniture Avenue (Shunlian North)",
      "coordinatesWgs84": { "lat": 22.9591, "lng": 113.0948 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 22.9591, lng: 113.0948 }),
      "spokenLanguages": ["fr", "pt", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-10-27T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Diallo & Lin Foshan — FR/PT/Mandarin Furniture, Ceramics & BTP Interpreters",
      "summary": "Dedicated building-materials, hospitality-furniture and lighting interpreters based in Lecong (Foshan) for showroom and factory visits.",
      "servicesTags": ["FR/PT ↔ Mandarin", "Furniture & BTP", "Foshan & Guzhen", "Factory Audits"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333318",
      "slug": "shenzhen-tech-interpreter-chen",
      "officialName": "Shenzhen Meridian Bilingual Tech Interpreters",
      "commonName": "Meridian Tech Interpreters Shenzhen",
      "categoryKey": "interpreters",
      "cityCode": "shenzhen",
      "districtSlug": "shenzhen-futian",
      "districtName": "Futian (Huaqiangbei)",
      "addressZh": "深圳市福田区深南中路2010号东风大厦1402室",
      "addressTranslated": "Suite 1402, Dongfeng Building, 2010 Shennan Middle Rd, Futian, Shenzhen",
      "nearestMetroOrLandmark": "Métro Science Museum / Huaqiang Rd (Ligne 1)",
      "coordinatesWgs84": { "lat": 22.5404, "lng": 114.0921 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 22.5404, lng: 114.0921 }),
      "spokenLanguages": ["en", "fr", "zh-CN"],
      "priceBand": 3,
      "trustLevel": "performance_observed",
      "lastCheckedAt": "2026-11-01T15:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Meridian Tech Shenzhen — EN/FR/AR/Mandarin Electronics & Factory Interpreters",
      "summary": "Senior technical interpreters in Shenzhen for electronics, solar energy, industrial machinery audits and OEM contract negotiations.",
      "servicesTags": ["EN/FR/AR ↔ Mandarin", "Tech & Solar Factories", "OEM Contracts", "Shenzhen"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333319",
      "slug": "krichda-services-guangzhou-congo",
      "officialName": "KRICHDA SERVICES Import & Export Chine–Congo",
      "commonName": "Krichda Services",
      "categoryKey": "freight",
      "cityCode": "guangzhou",
      "districtSlug": "baiyun-logistics",
      "districtName": "Baiyun (Hub Logistique & Cuir)",
      "addressZh": "广东省广州市白云区黄石街道黄园路123号绿地时代云都汇1栋1317",
      "addressTranslated": "Unit 1317, Bldg 1, Greenland Times Yunduhui, 123 Huangyuan Rd, Huangshi, Baiyun, Guangzhou",
      "nearestMetroOrLandmark": "Huangshi / Greenland Times Yunduhui (Baiyun, Guangzhou)",
      "coordinatesWgs84": { "lat": 23.2142, "lng": 113.2684 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.2142, lng: 113.2684 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-05T11:38:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Krichda Services — Air, 2–3d Express & Sea Cargo China–Congo (XAF)",
      "summary": "China–Congo forwarder (Brazzaville & Pointe-Noire) billed in XAF: Air 10,500 FCFA/kg, 2–3d Express, Sea from 220,000 FCFA/CBM, pay on delivery.",
      "servicesTags": ["Congo Brazzaville", "Pointe-Noire", "2–3d Express", "Cash on Delivery", "XAF"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333320",
      "slug": "isa-logistics-guangzhou-rdc",
      "officialName": "ISA Logistics Import-Export Chine–Afrique",
      "commonName": "ISA Logistics Import-Export",
      "categoryKey": "freight",
      "cityCode": "guangzhou",
      "districtSlug": "baiyun-logistics",
      "districtName": "Baiyun (Hub Logistique & Cuir)",
      "addressZh": "广州市白云区广园中路松柏东街20号联鸣商贸中心A座511房",
      "addressTranslated": "Suite 511, Block A, Lianming Commercial Center, 20 Songbai East St, Guangyuan Middle Rd, Baiyun, Guangzhou",
      "nearestMetroOrLandmark": "Guangyuan Middle Rd / Lianming Commercial Center (Baiyun)",
      "coordinatesWgs84": { "lat": 23.1628, "lng": 113.2689 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1628, lng: 113.2689 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-05T11:45:00.000Z",
      "isSponsoredPlacement": false,
      "title": "ISA Logistics Import-Export — Air, Express & Container Freight DRC, Congo & Togo ($)",
      "summary": "China → DR Congo (Kinshasa), Congo-Brazzaville & Togo forwarder: Air $16/kg, 3–5d Express ($20/kg), Hair/Wigs, Per-unit Electronics & 20/40ft Containers.",
      "servicesTags": ["DR Congo Kinshasa", "Congo-Brazzaville", "Togo Lomé", "20/40ft Containers", "3–5d Express"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333321",
      "slug": "sup-cargo-guangzhou-afrique",
      "officialName": "SUP CARGO (速波国际物流)",
      "commonName": "SUP CARGO",
      "categoryKey": "freight",
      "cityCode": "guangzhou",
      "districtSlug": "yuexiu-xiaobei",
      "districtName": "Yuexiu (Xiaobei / Xiatang West)",
      "addressZh": "广东省广州市越秀区下塘西路70号速波国际物流转孟龙 (收件人：MIKE转)",
      "addressTranslated": "70 Xiatang West Rd, Yuexiu, Guangzhou (Supo Intl Logistics — MIKE)",
      "nearestMetroOrLandmark": "70 Xiatang West Rd, Yuexiu, Guangzhou · Tracking: https://sp.bpm.mg86.com/",
      "coordinatesWgs84": { "lat": 23.1538, "lng": 113.2756 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1538, lng: 113.2756 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "SUP CARGO — China–Africa Air Freight (7–12d · Live Tracking)",
      "summary": "7–12 day air cargo to Côte d’Ivoire, Congo-Brazzaville, Mali, Burkina Faso & Senegal. Electronics & cosmetics accepted, pay on delivery, live tracking at sp.bpm.mg86.com.",
      "servicesTags": ["Côte d’Ivoire", "Congo-Brazzaville", "Mali", "Burkina Faso", "Senegal"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333322",
      "slug": "606-cargo-foshan-congo-mali",
      "officialName": "606 - CARGO Foshan Nanhai",
      "commonName": "606 - CARGO",
      "categoryKey": "freight",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Nanhai — Lishui (Entrepôts Fret)",
      "addressZh": "广东省佛山市南海区里水镇五一村大道国宏产业园E区104至107 606Cargo",
      "addressTranslated": "Zone E 104–107, Guohong Industrial Park, Wuyi Village Ave, Lishui, Nanhai, Foshan",
      "nearestMetroOrLandmark": "Guohong Industrial Park Zone E 104–107, Lishui, Nanhai, Foshan",
      "coordinatesWgs84": { "lat": 23.2045, "lng": 113.1592 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.2045, lng: 113.1592 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "606 - CARGO — Sea Freight Foshan → Congo BZV/PN, Kinshasa & Mali",
      "summary": "Open daily 10:00–19:00 in Foshan Lishui (Zone E 104–107). Sea consolidation to Congo-Brazzaville, Pointe-Noire, Kinshasa, and Mali.",
      "servicesTags": ["Congo BZV & PN", "DR Congo", "Mali", "Open 7d/7"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333323",
      "slug": "tf-cargo-foshan-afrique",
      "officialName": "T&F CARGO (创可利仓库)",
      "commonName": "T&F CARGO",
      "categoryKey": "freight",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Nanhai — Lishui (Entrepôts Fret)",
      "addressZh": "佛山市里水南边工业区水口大道津晶电器厂区仓库内 (创可利仓库)",
      "addressTranslated": "Jinjing Electric Factory Warehouse, Shuikou Ave, Nanbian Industrial Zone, Lishui, Foshan",
      "nearestMetroOrLandmark": "Métro L6 Xunfenggang (Sortie A) → Bus 佛252 / 里07 arrêt Taihang (太行站)",
      "coordinatesWgs84": { "lat": 23.2118, "lng": 113.1514 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.2118, lng: 113.1514 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "T&F CARGO — Freight Foshan → Congo BZV/PN, Kinshasa, Côte d’Ivoire & Mali",
      "summary": "Foshan Lishui warehouse (Nanbian Industrial Zone, Shuikou Ave) serving Congo-Brazzaville, DR Congo, Côte d’Ivoire, and Mali. Closed on Fridays.",
      "servicesTags": ["Congo BZV & PN", "DR Congo", "Côte d’Ivoire", "Mali", "Friday off"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333324",
      "slug": "salam-cargo-foshan-abidjan-bamako",
      "officialName": "SALAM CARGO (萨兰姆仓库)",
      "commonName": "SALAM CARGO",
      "categoryKey": "freight",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Nanhai — Lishui (Entrepôts Fret)",
      "addressZh": "广东省佛山市南海区里水河塱沙市场成品八库 (萨兰姆仓库)",
      "addressTranslated": "Chengpin Ba Ku, Lishui Helangsha Market, Nanhai District, Foshan",
      "nearestMetroOrLandmark": "Métro L6 Xunfenggang → Bus 231 (Wanggang) → Bus 里01 arrêt Zhigao Electronics",
      "coordinatesWgs84": { "lat": 23.1968, "lng": 113.1642 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1968, lng: 113.1642 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "SALAM CARGO — Freight Foshan → Abidjan & Bamako (Open Daily)",
      "summary": "Open daily 09:00–21:30 at Lishui Helangsha Market, Foshan. Free warehouse unloading · Local offices in Abidjan and Bamako.",
      "servicesTags": ["Abidjan", "Bamako", "Open 7d/7", "Free unloading"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333325",
      "slug": "cac-chine-afrique-cargo-foshan",
      "officialName": "Chine Afrique Cargo (C.A.C 仓库)",
      "commonName": "Chine Afrique Cargo (C.A.C)",
      "categoryKey": "freight",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Nanhai — Lishui (Entrepôts Fret)",
      "addressZh": "佛山市南海区里水镇湖州村湖州大道10号（导航：锦丰压花冲孔）",
      "addressTranslated": "No. 10 Huzhou Ave, Huzhou Village, Lishui Town, Nanhai, Foshan",
      "nearestMetroOrLandmark": "No. 10 Huzhou Ave, Lishui, Nanhai, Foshan (Nav: 锦丰压花冲孔)",
      "coordinatesWgs84": { "lat": 23.2174, "lng": 113.1688 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.2174, lng: 113.1688 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "Chine Afrique Cargo (C.A.C) — Air & Sea Freight to Gabon & Mali",
      "summary": "Foshan Lishui warehouse (10 Huzhou Ave) open daily. Dedicated air and sea lines to Gabon (Libreville) and Mali (Bamako).",
      "servicesTags": ["Gabon", "Mali", "Air & Sea", "Open 7d/7"]
    },
    {
      "id": "33333333-3333-4333-8333-333333333326",
      "slug": "aic-africa-international-cargo-foshan",
      "officialName": "A.I.C CARGO — Africa International Cargo (非洲国际货运)",
      "commonName": "A.I.C CARGO",
      "categoryKey": "freight",
      "cityCode": "foshan",
      "districtSlug": "chancheng-ceramics",
      "districtName": "Nanhai — Lishui (Entrepôts Fret)",
      "addressZh": "广东省佛山市南海区里水镇草场工业区草场市场B栋5号（导航虹桥酒店）",
      "addressTranslated": "No. 5, Building B, Caochang Market, Caochang Industrial Zone, Lishui Town, Nanhai, Foshan",
      "nearestMetroOrLandmark": "Métro L6 Xunfenggang → GZ Bus 290/231 ou Foshan Bus 07/657/974 (Caochang Market B-5)",
      "coordinatesWgs84": { "lat": 23.1992, "lng": 113.1731 },
      "coordinatesGcj02": wgs84ToGcj02({ lat: 23.1992, lng: 113.1731 }),
      "spokenLanguages": ["fr", "en", "zh-CN"],
      "priceBand": 2,
      "trustLevel": "identity_checked",
      "lastCheckedAt": "2026-12-20T09:00:00.000Z",
      "isSponsoredPlacement": false,
      "title": "A.I.C CARGO — Africa International Cargo China → Gabon (Libreville)",
      "summary": "China–Gabon specialist forwarder in Foshan Lishui (Caochang Market B-5). Bale pressing, sea & air freight with local Gabon desk.",
      "servicesTags": ["Gabon", "Libreville", "Bale pressing", "Sea & Air"]
    }
  ]
};

export const PILOT_LISTINGS_SNAPSHOT: Record<'fr' | 'en', ListingPublicSummary[]> = {
  fr: attachOfflineScores([...BASE_PILOT_LISTINGS.fr, ...buildGuangdongOfflineMarkets('fr')]),
  en: attachOfflineScores([...BASE_PILOT_LISTINGS.en, ...buildGuangdongOfflineMarkets('en')])
};
