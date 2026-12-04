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

function attachOfflineScores(list: ListingPublicSummary[]): ListingPublicSummary[] {
  return list.map((item) => {
    const score = SEEDED_OFFLINE_SCORES[item.id];
    return score ? { ...item, ...score } : item;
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
    }
  ]
};

export const PILOT_LISTINGS_SNAPSHOT: Record<'fr' | 'en', ListingPublicSummary[]> = {
  fr: attachOfflineScores([...BASE_PILOT_LISTINGS.fr, ...buildGuangdongOfflineMarkets('fr')]),
  en: attachOfflineScores([...BASE_PILOT_LISTINGS.en, ...buildGuangdongOfflineMarkets('en')])
};
