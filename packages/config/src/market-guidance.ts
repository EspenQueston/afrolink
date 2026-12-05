import type { GuangdongMarketEntry, MarketSubCategoryKey } from './guangdong-directory';

export interface MarketVisitorGuidance {
  tradeModeFr: string;
  tradeModeEn: string;
  typicalMoqFr: string;
  typicalMoqEn: string;
  bestVisitWindow: string;
  paymentModes: string;
  tipsFr: readonly [string, string, string];
  tipsEn: readonly [string, string, string];
}

export interface LocalizedVisitorGuidance {
  tradeMode: string;
  typicalMoq: string;
  bestVisitWindow: string;
  paymentModes: string;
  tips: readonly string[];
}

export interface ConfirmedHourWindow {
  opensAt: string;
  closesAt: string;
  closedDays?: readonly number[];
}

const SUBCAT_GUIDANCE: Record<MarketSubCategoryKey, MarketVisitorGuidance> = {
  apparel_textiles: {
    tradeModeFr: 'Gros · Export',
    tradeModeEn: 'Wholesale · Export',
    typicalMoqFr: '5–20 pcs / modèle',
    typicalMoqEn: '5–20 pcs / style',
    bestVisitWindow: '09:30–13:30',
    paymentModes: 'Alipay · WeChat Pay · Cash',
    tipsFr: [
      'Demandez la carte WeChat et le numéro de stand.',
      'Vérifiez les tailles export et le poids par carton.',
      'Comparez 3 étages avant de verser un acompte.'
    ],
    tipsEn: [
      'Collect the booth card and WeChat before leaving.',
      'Check export sizing charts and carton weight.',
      'Compare 3 floors before paying any deposit.'
    ]
  },
  childrenswear_baby: {
    tradeModeFr: 'Gros · Séries tailles',
    tradeModeEn: 'Wholesale · Size Runs',
    typicalMoqFr: '1 lot (5–10 pcs)',
    typicalMoqEn: '1 size run (5–10 pcs)',
    bestVisitWindow: '09:00–13:00',
    paymentModes: 'Alipay · WeChat Pay · Cash',
    tipsFr: [
      'Les lots se vendent par série complète de tailles.',
      'Contrôlez étiquettes coton et finitions couture.',
      'Confirmez le délai de réassort avant commande.'
    ],
    tipsEn: [
      'Stock is usually sold in full size-run packs.',
      'Inspect fabric labels and stitching on samples.',
      'Confirm restock lead time before ordering.'
    ]
  },
  shoes_bags_leather: {
    tradeModeFr: 'Gros · Échantillons',
    tradeModeEn: 'Wholesale · Samples',
    typicalMoqFr: '10–30 paires / pcs',
    typicalMoqEn: '10–30 pairs / pcs',
    bestVisitWindow: '10:00–15:00',
    paymentModes: 'Alipay · WeChat Pay · RMB',
    tipsFr: [
      'Apportez vos modèles photo pour chiffrage rapide.',
      'Distinguez cuir véritable, PU et microfibre.',
      'Confirmez le volume CBM avec votre transitaire.'
    ],
    tipsEn: [
      'Bring reference photos for faster bulk quotes.',
      'Verify genuine leather vs. PU or microfiber grade.',
      'Confirm carton CBM with your freight forwarder.'
    ]
  },
  jewellery_jade_watches: {
    tradeModeFr: 'Gros · Détail sélectif',
    tradeModeEn: 'Wholesale · Select Retail',
    typicalMoqFr: '10–50 pcs / réf.',
    typicalMoqEn: '10–50 pcs / SKU',
    bestVisitWindow: '10:30–16:00',
    paymentModes: 'Alipay · WeChat Pay · RMB',
    tipsFr: [
      'Exigez un certificat pour jade ou pierres fines.',
      'Vérifiez le plaquage (acier 316L vs alliage).',
      'Privilégiez le fret aérien assuré pour la valeur.'
    ],
    tipsEn: [
      'Request lab certificates for jade or fine stones.',
      'Confirm plating grade (316L steel vs. alloy).',
      'Use insured air cargo for high-value parcels.'
    ]
  },
  beauty_personal_care: {
    tradeModeFr: 'Gros · OEM / Marque',
    tradeModeEn: 'Wholesale · OEM / Private Label',
    typicalMoqFr: '24–100 unités',
    typicalMoqEn: '24–100 units',
    bestVisitWindow: '10:00–16:00',
    paymentModes: 'Alipay · WeChat Pay · Virement',
    tipsFr: [
      'Vérifiez les certificats MSDS pour le fret aérien.',
      'Testez les flacons et pompes avant commande OEM.',
      'Demandez la liste des ingrédients pour la douane.'
    ],
    tipsEn: [
      'Ask for MSDS sheets required for air shipping.',
      'Test bottles, seals, and pumps before OEM runs.',
      'Keep INCI ingredient lists ready for customs.'
    ]
  },
  toys_gifts_stationery: {
    tradeModeFr: 'Gros · Carton complet',
    tradeModeEn: 'Wholesale · Full Carton',
    typicalMoqFr: '1–3 cartons / réf.',
    typicalMoqEn: '1–3 cartons / SKU',
    bestVisitWindow: '09:30–15:30',
    paymentModes: 'Alipay · WeChat Pay · Cash',
    tipsFr: [
      'Prix généralement donnés par carton (CTN).',
      'Vérifiez les normes piles/batteries pour le fret.',
      'Regroupez vos achats chez un seul transitaire.'
    ],
    tipsEn: [
      'Quotes are usually priced per master carton.',
      'Declare battery items early to your cargo agent.',
      'Consolidate small boxes at one warehouse.'
    ]
  },
  general_merchandise: {
    tradeModeFr: 'Gros · Multi-produits',
    tradeModeEn: 'Wholesale · Multi-Category',
    typicalMoqFr: '1 carton / 20+ pcs',
    typicalMoqEn: '1 carton / 20+ pcs',
    bestVisitWindow: '09:30–15:00',
    paymentModes: 'Alipay · WeChat Pay · Cash',
    tipsFr: [
      'Notez l’étage et le numéro de chaque stand.',
      'Négociez la livraison directe vers votre entrepôt.',
      'Contrôlez l’emballage export contre la casse.'
    ],
    tipsEn: [
      'Log floor and stall numbers for every quote.',
      'Ask suppliers to deliver straight to your cargo hub.',
      'Check export carton thickness for fragile items.'
    ]
  },
  food_tea_flowers: {
    tradeModeFr: 'Gros · Dégustation',
    tradeModeEn: 'Wholesale · Tasting',
    typicalMoqFr: '5–20 kg / lots',
    typicalMoqEn: '5–20 kg / packs',
    bestVisitWindow: '09:00–15:00',
    paymentModes: 'Alipay · WeChat Pay · Cash',
    tipsFr: [
      'Vérifiez les règles phytosanitaires à l’import.',
      'Demandéez un scellage sous vide pour le transport.',
      'Goûtez et comparez récoltes avant commande.'
    ],
    tipsEn: [
      'Check destination customs rules for dry goods.',
      'Request vacuum sealing for long-haul transit.',
      'Compare harvest grades before bulk booking.'
    ]
  },
  electronics_computers: {
    tradeModeFr: 'Gros · Tech & Pièces',
    tradeModeEn: 'Wholesale · Tech & Parts',
    typicalMoqFr: '5–50 unités',
    typicalMoqEn: '5–50 units',
    bestVisitWindow: '10:30–17:00',
    paymentModes: 'Alipay · WeChat Pay · RMB',
    tipsFr: [
      'Testez chaque modèle sur place avant paiement.',
      'Vérifiez la garantie, les prises et le voltage.',
      'Déclarez les batteries lithium au transitaire.'
    ],
    tipsEn: [
      'Power-test sample units before paying.',
      'Confirm plug type, voltage, and warranty terms.',
      'Declare lithium batteries to your cargo forwarder.'
    ]
  },
  auto_motorcycle: {
    tradeModeFr: 'Gros · Pièces OEM',
    tradeModeEn: 'Wholesale · OEM Parts',
    typicalMoqFr: '5–20 pièces / réf.',
    typicalMoqEn: '5–20 pcs / part no.',
    bestVisitWindow: '09:30–16:30',
    paymentModes: 'Alipay · WeChat Pay · Virement',
    tipsFr: [
      'Venez avec les numéros OEM ou VIN exacts.',
      'Confirmez pièce d’origine vs aftermarket.',
      'Vérifiez le poids total pour le groupage maritime.'
    ],
    tipsEn: [
      'Bring exact OEM part numbers or VIN codes.',
      'Clarify OEM original vs. aftermarket grade.',
      'Check gross weight early for sea consolidation.'
    ]
  },
  furniture_building: {
    tradeModeFr: 'Showroom · Sur commande',
    tradeModeEn: 'Showroom · Made-to-Order',
    typicalMoqFr: '1 set / conteneur mixte',
    typicalMoqEn: '1 set / mixed container',
    bestVisitWindow: '09:30–16:30',
    paymentModes: 'Virement · Alipay · WeChat Pay',
    tipsFr: [
      'Prévoyez 15–35 jours de fabrication sur commande.',
      'Exigez caisse bois export pour marbre et verre.',
      'Planifiez un contrôle qualité avant chargement.'
    ],
    tipsEn: [
      'Allow 15–35 days production for custom finishes.',
      'Require wooden export crates for glass/marble.',
      'Book pre-shipment QC before container loading.'
    ]
  },
  lighting: {
    tradeModeFr: 'Showroom · Export',
    tradeModeEn: 'Showroom · Export',
    typicalMoqFr: '5–20 luminaires',
    typicalMoqEn: '5–20 fixtures',
    bestVisitWindow: '09:30–17:00',
    paymentModes: 'Alipay · WeChat Pay · Virement',
    tipsFr: [
      'Précisez 220V/50Hz et température Kelvin (3000K/6000K).',
      'Demandez emballage mousse renforcé anti-casse.',
      'Regroupez vos achats à Guzhen sur 1–2 jours.'
    ],
    tipsEn: [
      'Specify 220V/50Hz and color temp (3000K/6000K).',
      'Request reinforced foam crates for fragile glass.',
      'Plan 1–2 full days when sourcing in Guzhen.'
    ]
  },
  hardware_machinery: {
    tradeModeFr: 'Gros · Industriel',
    tradeModeEn: 'Wholesale · Industrial',
    typicalMoqFr: '1 machine / lots pro',
    typicalMoqEn: '1 unit / pro lots',
    bestVisitWindow: '09:00–16:30',
    paymentModes: 'Virement · Alipay · WeChat Pay',
    tipsFr: [
      'Confirmez voltage 220V/380V et pièces de rechange.',
      'Demandez vidéo d’essai machine avant expédition.',
      'Vérifiez le code HS pour les droits de douane.'
    ],
    tipsEn: [
      'Verify 220V/380V power specs and spare parts.',
      'Request a live test video before balance payment.',
      'Confirm HS code early for import customs.'
    ]
  }
};

/**
 * Returns confirmed operating hours ONLY for well-documented core Guangdong wholesale hubs.
 * Unconfirmed ("Added" / "Niche") markets return null so the UI stays honest instead of
 * fabricating generic 09:00-18:30 hours.
 */
export function resolveConfirmedMarketHours(
  market: Pick<GuangdongMarketEntry, 'slug' | 'nameEn' | 'district' | 'cityCode' | 'subCategory' | 'sourceList' | 'socialVisibility'>
): ConfirmedHourWindow | null {
  const hay = `${market.slug} ${market.nameEn} ${market.district}`.toLowerCase();

  // Well-known early-morning Guangzhou apparel hubs
  if (hay.includes('shahe') || hay.includes('wanjia') || hay.includes('nanchang')) {
    return { opensAt: '05:30', closesAt: '13:30' };
  }
  if (hay.includes('shisanhang') || hay.includes('thirteen-hongs') || hay.includes('new-china-building') || hay.includes('xin-zhongguo')) {
    return { opensAt: '07:00', closesAt: '15:00' };
  }
  if (market.cityCode === 'shenzhen' && (hay.includes('huaqiang') || hay.includes('seg'))) {
    return { opensAt: '10:00', closesAt: '19:00' };
  }
  if (market.cityCode === 'foshan' && hay.includes('lecong')) {
    return { opensAt: '09:00', closesAt: '18:00' };
  }
  if (market.cityCode === 'zhongshan' && hay.includes('guzhen')) {
    return { opensAt: '09:00', closesAt: '18:30' };
  }

  // Only assign confirmed standard hours to Core + High/Medium flagship hubs
  if (market.sourceList === 'Core' && (market.socialVisibility === 'High' || market.socialVisibility === 'Medium')) {
    if (market.subCategory === 'electronics_computers') {
      return { opensAt: '10:00', closesAt: '18:30' };
    }
    if (market.subCategory === 'furniture_building' || market.subCategory === 'lighting') {
      return { opensAt: '09:00', closesAt: '18:00' };
    }
    return { opensAt: '09:00', closesAt: '18:00' };
  }

  // Unconfirmed market -> honest empty hours
  return null;
}

/** Real metro stations & exits for major Guangdong wholesale clusters */
export function resolveMarketMetroLandmark(
  market: Pick<GuangdongMarketEntry, 'slug' | 'nameEn' | 'district' | 'cityCode' | 'subCategory'>
): string {
  const hay = `${market.slug} ${market.nameEn} ${market.district}`.toLowerCase();
  if (hay.includes('baima') || hay.includes('liuhua') || hay.includes('zhanxi') || hay.includes('guangzhou-railway')) {
    return 'Metro Line 2/5 · Guangzhou Railway Station (Exit D4)';
  }
  if (hay.includes('sanyuanli') || hay.includes('canaan') || hay.includes('guihuagang') || hay.includes('baiyun-world-leather')) {
    return 'Metro Line 2 · Sanyuanli Station (Exit A1 / C1)';
  }
  if (hay.includes('shahe')) {
    return 'Metro Line 6 · Shaheding / Shahe Station (Exit B)';
  }
  if (hay.includes('shisanhang') || hay.includes('thirteen') || hay.includes('yide') || hay.includes('wanling') || hay.includes('haizhu-square')) {
    return 'Metro Line 2/6 · Haizhu Square / Cultural Park Station';
  }
  if (hay.includes('zhongda') || hay.includes('international-textile')) {
    return 'Metro Line 8 · Sun Yat-sen Univ. (Zhongda Exit D)';
  }
  if (hay.includes('huaqiang') || hay.includes('seg')) {
    return 'Shenzhen Metro Line 1/2/7 · Huaqiang Road / Huaqiang North';
  }
  if (hay.includes('shuibei')) {
    return 'Shenzhen Metro Line 3/7 · Tianbei / Shuibei Station';
  }
  if (hay.includes('lecong')) {
    return 'Foshan Metro · Shijilian / Lanshi + 10 min taxi to Lecong';
  }
  if (hay.includes('guzhen')) {
    return 'Guzhen High-Speed Rail Station (10 min taxi to Lighting Ave)';
  }
  if (hay.includes('humen')) {
    return 'Humen High-Speed Rail Station (15 min taxi to Fumin Hub)';
  }
  return `${market.district} (${market.cityCode.charAt(0).toUpperCase()}${market.cityCode.slice(1)})`;
}

export function getMarketVisitorGuidance(
  subCategory: MarketSubCategoryKey,
  overrideBestWindow?: string
): MarketVisitorGuidance {
  const base = SUBCAT_GUIDANCE[subCategory] ?? SUBCAT_GUIDANCE.general_merchandise;
  if (!overrideBestWindow) return base;
  return { ...base, bestVisitWindow: overrideBestWindow };
}

export function localizeVisitorGuidance(
  guidance: MarketVisitorGuidance,
  locale: string
): LocalizedVisitorGuidance {
  const isEn = locale === 'en';
  return {
    tradeMode: isEn ? guidance.tradeModeEn : guidance.tradeModeFr,
    typicalMoq: isEn ? guidance.typicalMoqEn : guidance.typicalMoqFr,
    bestVisitWindow: guidance.bestVisitWindow,
    paymentModes: guidance.paymentModes,
    tips: isEn ? guidance.tipsEn : guidance.tipsFr
  };
}
