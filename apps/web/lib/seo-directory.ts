import type { PublicLocale } from '@afrolink/i18n';
import type { InitialCategoryKey, ListingPublicSummary, PilotCityCode } from '@afrolink/schemas';

export const SEO_CATEGORY_KEYS: readonly InitialCategoryKey[] = [
  'markets',
  'freight',
  'sourcing',
  'interpreters',
  'hotels',
  'offices',
  'restaurants',
  'business_services'
] as const;

export function isSeoCategoryKey(value: string): value is InitialCategoryKey {
  return (SEO_CATEGORY_KEYS as readonly string[]).includes(value);
}

type BilingualText = { fr: string; en: string; 'zh-CN'?: string };
type BilingualList = { fr: string[]; en: string[]; 'zh-CN'?: string[] };

export interface SeoCityConfig {
  cityCode: PilotCityCode;
  name: string;
  zhName: string;
  eyebrow: BilingualText;
  title: BilingualText;
  metaTitle: BilingualText;
  description: BilingualText;
  highlights: BilingualList;
  districts: string[];
  siblingCity: PilotCityCode;
}

export const SEO_CITY_CONFIGS: Record<PilotCityCode, SeoCityConfig> = {
  guangzhou: {
    cityCode: 'guangzhou',
    name: 'Guangzhou',
    zhName: '广州',
    eyebrow: {
      fr: 'CORRIDOR COMMERCIAL · GUANGZHOU',
      en: 'TRADE CORRIDOR · GUANGZHOU'
    },
    title: {
      fr: 'Marchés, transitaires et services vérifiés à Guangzhou',
      en: 'Verified markets, freight forwarders & trade services in Guangzhou'
    },
    metaTitle: {
      fr: 'Guangzhou : marchés de gros, transitaires & services vérifiés | AfroLink',
      en: 'Guangzhou wholesale markets, freight & verified trade directory | AfroLink'
    },
    description: {
      fr: 'Annuaire vérifié terrain à Guangzhou (Yuexiu, Baiyun, Liwan, Tianhe) : marchés export, groupage fret Afrique, sourcing, interprètes, hôtels et bureaux.',
      en: 'Field-verified Guangzhou business directory (Yuexiu, Baiyun, Liwan, Tianhe): export wholesale markets, Africa cargo consolidation, sourcing, interpreters, hotels and offices.'
    },
    highlights: {
      fr: ['Yuexiu · Xiaobei & Sanyuanli', 'Baiyun · Hub Fret & Cuir', 'Liwan · Textile & Accessoires'],
      en: ['Yuexiu · Xiaobei & Sanyuanli', 'Baiyun · Cargo & Leather Hub', 'Liwan · Textile & Accessories']
    },
    districts: ['Yuexiu', 'Baiyun', 'Liwan', 'Tianhe', 'Haizhu'],
    siblingCity: 'foshan'
  },
  foshan: {
    cityCode: 'foshan',
    name: 'Foshan',
    zhName: '佛山',
    eyebrow: {
      fr: 'CORRIDOR INDUSTRIEL · FOSHAN',
      en: 'INDUSTRIAL CORRIDOR · FOSHAN'
    },
    title: {
      fr: 'Mobilier, céramique, sourcing usine et services vérifiés à Foshan',
      en: 'Verified furniture, ceramics, factory sourcing & services in Foshan'
    },
    metaTitle: {
      fr: 'Foshan : mobilier Lecong, céramique & sourcing usine vérifié | AfroLink',
      en: 'Foshan Lecong furniture, ceramics & verified factory sourcing | AfroLink'
    },
    description: {
      fr: 'Adresses contrôlées à Foshan (Shunde / Lecong, Chancheng, Nanhai) : showrooms mobilier, céramique, contrôle qualité usine et transitaires vers l’Afrique.',
      en: 'Verified listings in Foshan (Shunde / Lecong, Chancheng, Nanhai): furniture showrooms, ceramics, factory QC inspection and freight consolidation to Africa.'
    },
    highlights: {
      fr: ['Shunde · Cité du Meuble Lecong', 'Chancheng · Céramique & Sanitaire', 'Nanhai · Aluminium & Matériaux'],
      en: ['Shunde · Lecong Furniture City', 'Chancheng · Ceramics & Sanitaryware', 'Nanhai · Aluminium & Building Materials']
    },
    districts: ['Shunde (Lecong)', 'Chancheng', 'Nanhai'],
    siblingCity: 'guangzhou'
  },
  shenzhen: {
    cityCode: 'shenzhen',
    name: 'Shenzhen',
    zhName: '深圳',
    eyebrow: { fr: 'GUANGDONG · SHENZHEN', en: 'GUANGDONG · SHENZHEN' },
    title: {
      fr: 'Électronique Huaqiangbei & joaillerie Shuibei à Shenzhen',
      en: 'Huaqiangbei electronics & Shuibei jewellery markets in Shenzhen'
    },
    metaTitle: {
      fr: 'Shenzhen : Huaqiangbei électronique & Shuibei bijouterie | AfroLink',
      en: 'Shenzhen Huaqiangbei electronics & Shuibei jewellery directory | AfroLink'
    },
    description: {
      fr: 'Marchés grossistes clés de Shenzhen (Futian Huaqiangbei, Luohu Shuibei, Longgang) : composants, smartphones, accessoires et joaillerie.',
      en: 'Key Shenzhen wholesale hubs (Futian Huaqiangbei, Luohu Shuibei, Longgang): electronics, phones, components and fine jewellery.'
    },
    highlights: {
      fr: ['Futian · Huaqiangbei SEG', 'Luohu · Shuibei Or & Bijoux', 'Longgang · Cristal & Jade'],
      en: ['Futian · Huaqiangbei SEG', 'Luohu · Shuibei Gold & Jewellery', 'Longgang · Crystal & Jade']
    },
    districts: ['Futian', 'Luohu', 'Longgang'],
    siblingCity: 'guangzhou'
  },
  dongguan: {
    cityCode: 'dongguan',
    name: 'Dongguan',
    zhName: '东莞',
    eyebrow: { fr: 'GUANGDONG · DONGGUAN', en: 'GUANGDONG · DONGGUAN' },
    title: {
      fr: 'Mode Humen, mobilier Houjie & industrie à Dongguan',
      en: 'Humen fashion, Houjie furniture & industrial tooling in Dongguan'
    },
    metaTitle: {
      fr: 'Dongguan : marchés Humen, Houjie & quincaillerie Chang’an | AfroLink',
      en: "Dongguan Humen apparel, Houjie furniture & Chang'an tooling | AfroLink"
    },
    description: {
      fr: 'Pôles grossistes et industriels de Dongguan : vêtements Humen, mobilier Houjie, moules Chang’an et plastiques Changping.',
      en: "Dongguan wholesale and industrial hubs: Humen fashion, Houjie furniture, Chang'an moulds and Changping plastics."
    },
    highlights: {
      fr: ['Humen · Mode & Prêt-à-porter', 'Houjie · Mobilier & Décor', 'Chang’an · Moules & Machines'],
      en: ['Humen · Fashion Wholesale', 'Houjie · Furniture Expo', "Chang'an · Moulds & Machinery"]
    },
    districts: ['Humen', 'Houjie', "Chang'an", 'Changping', 'Zhangmutou'],
    siblingCity: 'shenzhen'
  },
  zhongshan: {
    cityCode: 'zhongshan',
    name: 'Zhongshan',
    zhName: '中山',
    eyebrow: { fr: 'GUANGDONG · ZHONGSHAN', en: 'GUANGDONG · ZHONGSHAN' },
    title: {
      fr: 'Capitale du luminaire Guzhen, quincaillerie & tissus à Zhongshan',
      en: 'Guzhen lighting capital, hardware & textiles in Zhongshan'
    },
    metaTitle: {
      fr: 'Zhongshan : luminaires Guzhen, quincaillerie Xiaolan & textile Shaxi | AfroLink',
      en: 'Zhongshan Guzhen lighting, Xiaolan hardware & Shaxi fabric | AfroLink'
    },
    description: {
      fr: 'Marchés spécialisés de Zhongshan : lustres, LED et éclairage architectural à Guzhen, quincaillerie Xiaolan et tissus Shaxi.',
      en: 'Specialised Zhongshan hubs: Guzhen chandeliers & LEDs, Xiaolan hardware, and Shaxi fabrics.'
    },
    highlights: {
      fr: ['Guzhen · Capitale Luminaire', 'Xiaolan · Quincaillerie', 'Shaxi · Tissus & Textile'],
      en: ['Guzhen · Lighting Capital', 'Xiaolan · Hardware', 'Shaxi · Textiles']
    },
    districts: ['Guzhen', 'Xiaolan', 'Shaxi'],
    siblingCity: 'foshan'
  },
  zhaoqing: {
    cityCode: 'zhaoqing',
    name: 'Zhaoqing',
    zhName: '肇庆',
    eyebrow: { fr: 'GUANGDONG · ZHAOQING', en: 'GUANGDONG · ZHAOQING' },
    title: {
      fr: 'Marchés du jade & sculpture à Sihui (Zhaoqing)',
      en: 'Sihui jade carving & wholesale jadeite in Zhaoqing'
    },
    metaTitle: {
      fr: 'Zhaoqing Sihui : marché de gros jade et sculptures | AfroLink',
      en: 'Zhaoqing Sihui jade wholesale directory | AfroLink'
    },
    description: {
      fr: 'Accédez au pôle de sculpture et vente en gros de jadéite à Sihui, province du Guangdong.',
      en: 'Wholesale jadeite carving and pendants hub in Sihui, Guangdong Province.'
    },
    highlights: {
      fr: ['Sihui · Cité du Jade'],
      en: ['Sihui · Jade City']
    },
    districts: ['Sihui'],
    siblingCity: 'foshan'
  }
};

export interface SeoCategoryConfig {
  key: InitialCategoryKey;
  eyebrow: BilingualText;
  title: BilingualText;
  metaTitle: BilingualText;
  description: BilingualText;
}

export const SEO_CATEGORY_CONFIGS: Record<InitialCategoryKey, SeoCategoryConfig> = {
  markets: {
    key: 'markets',
    eyebrow: { fr: 'CATÉGORIE · MARCHÉS DE GROS', en: 'CATEGORY · WHOLESALE MARKETS' },
    title: {
      fr: 'Marchés de gros vérifiés à Guangzhou & Foshan',
      en: 'Verified wholesale markets in Guangzhou & Foshan'
    },
    metaTitle: {
      fr: 'Marchés de gros Guangzhou & Foshan (adresse chinois + accès) | AfroLink',
      en: 'Guangzhou & Foshan wholesale markets directory | AfroLink'
    },
    description: {
      fr: 'Accédez aux marchés de gros incontournables (prêt-à-porter, denim, maroquinerie, mobilier, céramique) avec adresses chauffeur en chinois et horaires vérifiés.',
      en: 'Explore key wholesale markets (apparel, denim, leather goods, furniture, ceramics) with Chinese driver cards and checked opening hours.'
    }
  },
  freight: {
    key: 'freight',
    eyebrow: { fr: 'CATÉGORIE · TRANSITAIRES & FRET', en: 'CATEGORY · FREIGHT & CARGO' },
    title: {
      fr: 'Transitaires & groupage fret Chine–Afrique vérifiés',
      en: 'Verified China–Africa freight forwarders & cargo hubs'
    },
    metaTitle: {
      fr: 'Transitaires Guangzhou & Foshan vers l’Afrique (groupage mer & air) | AfroLink',
      en: 'Guangzhou & Foshan freight forwarders to Africa (sea & air) | AfroLink'
    },
    description: {
      fr: 'Comparez des transitaires contrôlés KYB pour le groupage maritime LCL/FCL et aérien depuis Guangzhou et Foshan vers l’Afrique de l’Ouest, Centrale et de l’Est.',
      en: 'Compare KYB-verified freight forwarders for sea LCL/FCL and air cargo from Guangzhou and Foshan to West, Central and East Africa.'
    }
  },
  sourcing: {
    key: 'sourcing',
    eyebrow: { fr: 'CATÉGORIE · SOURCING & USINES', en: 'CATEGORY · SOURCING & FACTORIES' },
    title: {
      fr: 'Agents de sourcing & contrôle qualité à Guangzhou & Foshan',
      en: 'Verified sourcing agents & factory QC in Guangzhou & Foshan'
    },
    metaTitle: {
      fr: 'Agents de sourcing & contrôle qualité Guangzhou / Foshan | AfroLink',
      en: 'Sourcing agents & factory QC in Guangzhou and Foshan | AfroLink'
    },
    description: {
      fr: 'Bureaux de sourcing vérifiés pour négocier directement en usine, sécuriser les échantillons et auditer vos chargements entre Guangzhou et Foshan.',
      en: 'Verified sourcing offices for direct factory negotiation, sample validation, and pre-shipment inspection across Guangzhou and Foshan.'
    }
  },
  interpreters: {
    key: 'interpreters',
    eyebrow: { fr: 'CATÉGORIE · INTERPRÈTES TERRAIN', en: 'CATEGORY · BUSINESS INTERPRETERS' },
    title: {
      fr: 'Interprètes business FR/EN/ZH à Guangzhou & Foshan',
      en: 'Verified FR/EN/ZH business interpreters in Guangzhou & Foshan'
    },
    metaTitle: {
      fr: 'Interprètes français-chinois & anglais-chinois Guangzhou / Foshan | AfroLink',
      en: 'French/English-Chinese trade interpreters in Guangzhou & Foshan | AfroLink'
    },
    description: {
      fr: 'Accompagnateurs et interprètes vérifiés pour vos visites marchés, négociations usine et salons professionnels (Foire de Canton, Lecong).',
      en: 'Verified business interpreters for wholesale market walks, factory negotiations, and trade fairs (Canton Fair, Lecong).'
    }
  },
  hotels: {
    key: 'hotels',
    eyebrow: { fr: 'CATÉGORIE · HÔTELS BUSINESS', en: 'CATEGORY · BUSINESS HOTELS' },
    title: {
      fr: 'Hôtels business proches des marchés à Guangzhou & Foshan',
      en: 'Verified business hotels near markets in Guangzhou & Foshan'
    },
    metaTitle: {
      fr: 'Hôtels business Guangzhou (Xiaobei, Baiyun) & Foshan | AfroLink',
      en: 'Business hotels in Guangzhou (Xiaobei, Baiyun) & Foshan | AfroLink'
    },
    description: {
      fr: 'Hébergements vérifiés à proximité immédiate des hubs grossistes, lignes de métro et entrepôts cargo à Guangzhou et Foshan.',
      en: 'Field-checked hotels located near wholesale hubs, metro lines, and cargo warehouses in Guangzhou and Foshan.'
    }
  },
  offices: {
    key: 'offices',
    eyebrow: { fr: 'CATÉGORIE · BUREAUX & COWORKING', en: 'CATEGORY · OFFICES & COWORKING' },
    title: {
      fr: 'Bureaux export & espaces de travail à Guangzhou & Foshan',
      en: 'Verified trade offices & workspaces in Guangzhou & Foshan'
    },
    metaTitle: {
      fr: 'Bureaux & domiciliation export Guangzhou / Foshan | AfroLink',
      en: 'Export offices & workspaces in Guangzhou and Foshan | AfroLink'
    },
    description: {
      fr: 'Bureaux équipés, salles de réunion et espaces export vérifiés pour recevoir vos fournisseurs et centraliser vos commandes.',
      en: 'Equipped offices, meeting rooms, and export hubs to host suppliers and consolidate shipments.'
    }
  },
  restaurants: {
    key: 'restaurants',
    eyebrow: { fr: 'CATÉGORIE · RESTAURANTS & TABLES', en: 'CATEGORY · RESTAURANTS & DINING' },
    title: {
      fr: 'Restaurants africains, halal & tables business à Guangzhou & Foshan',
      en: 'African, halal & business restaurants in Guangzhou & Foshan'
    },
    metaTitle: {
      fr: 'Restaurants africains & halal à Guangzhou (Xiaobei) et Foshan | AfroLink',
      en: 'African & halal business dining in Guangzhou and Foshan | AfroLink'
    },
    description: {
      fr: 'Adresses vérifiées pour déjeuner entre deux rendez-vous marchés ou dîner avec vos partenaires à Xiaobei, Yuexiu et Foshan.',
      en: 'Checked dining spots between market visits or for client dinners in Xiaobei, Yuexiu, and Foshan.'
    }
  },
  business_services: {
    key: 'business_services',
    eyebrow: { fr: 'CATÉGORIE · SERVICES BUSINESS & CONSEIL', en: 'CATEGORY · BUSINESS SERVICES' },
    title: {
      fr: 'Conseil export, visas, paiements & services B2B en Chine',
      en: 'Verified export advisory, company setup & B2B services'
    },
    metaTitle: {
      fr: 'Services B2B, juridique, paiement & conseil export Guangzhou / Foshan | AfroLink',
      en: 'B2B trade advisory, compliance & business services in Guangzhou & Foshan | AfroLink'
    },
    description: {
      fr: 'Prestataires vérifiés pour la conformité export, la création d’entité, l’inspection documentaire et l’accompagnement administratif.',
      en: 'Verified providers for export compliance, entity setup, trade documentation, and business support.'
    }
  }
};

export function buildDirectoryJsonLd(args: {
  baseUrl: string;
  locale: PublicLocale;
  pageUrl: string;
  pageName: string;
  pageDescription: string;
  breadcrumbName: string;
  listings: ListingPublicSummary[];
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'AfroLink',
            item: `${args.baseUrl}/${args.locale}`
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: args.breadcrumbName,
            item: args.pageUrl
          }
        ]
      },
      {
        '@type': 'ItemList',
        name: args.pageName,
        description: args.pageDescription,
        url: args.pageUrl,
        numberOfItems: args.listings.length,
        itemListElement: args.listings.map((item, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: item.title,
          url: `${args.baseUrl}/${args.locale}/places/${item.slug}`
        }))
      }
    ]
  };
}
