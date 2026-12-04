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

export interface SeoCityConfig {
  cityCode: PilotCityCode;
  name: string;
  zhName: string;
  eyebrow: Record<PublicLocale, string>;
  title: Record<PublicLocale, string>;
  metaTitle: Record<PublicLocale, string>;
  description: Record<PublicLocale, string>;
  highlights: Record<PublicLocale, string[]>;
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
  }
};

export interface SeoCategoryConfig {
  key: InitialCategoryKey;
  eyebrow: Record<PublicLocale, string>;
  title: Record<PublicLocale, string>;
  metaTitle: Record<PublicLocale, string>;
  description: Record<PublicLocale, string>;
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
