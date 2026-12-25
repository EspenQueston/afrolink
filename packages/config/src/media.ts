/**
 * Verified commercial-free media catalog (Pexels License, Unsplash License & Mixkit Free License).
 * Every image URL below has been verified HTTP 200 image/jpeg.
 * Shared by Server (@afrolink/database), Web (apps/web), and Mobile (apps/mobile).
 */
import { GUANGDONG_MARKETS, type MarketSubCategoryKey } from './guangdong-directory';

export interface MediaAsset {
  imageUrl: string;
  videoUrl: string;
  altFr: string;
  altEn: string;
}

const px = (id: number) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1200`;

const un = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

/** Curated, HTTP-200 verified Pexels & Unsplash photo pool */
export const VERIFIED_PHOTOS = {
  // Apparel & Textiles (Pexels + Unsplash — verified clothing racks & boutique interiors)
  apparelRack1: px(1884581),
  apparelRack2: px(5872362),
  apparelShowroom1: px(1884581),
  apparelShowroom2: px(5872362),
  apparelDisplay: un('1753029226995-74b05a344bb1'),
  apparelSweaters: px(8846187),
  apparelClose: px(1884581),
  apparelBoutique: un('1753029226995-74b05a344bb1'),
  kidsStore: px(8061596),
  // Shoes, Bags & Leather
  leatherBags1: px(135620),
  leatherBags2: px(33812005),
  sneakersWall1: px(30472492),
  sneakersWall2: px(29792010),
  // Electronics & Hardware
  electronics1: un('1677145503755-5a8c581671fe'),
  electronics2: un('1632571401005-458e9d244591'),
  hardwareTools: un('1581092160607-ee22621dd758'),
  autoParts: un('1503376780353-7e6692767b70'),
  // Furniture & Lighting
  furniture1: un('1758448755856-01d3add0177b'),
  furniture2: px(6205509),
  lighting1: px(29774640),
  lighting2: px(29759715),
  lighting3: px(3807684),
  // Jewellery, Watches, Beauty, Toys, Tea
  jewelry1: un('1512310604669-443f26c35f52'),
  jewelry2: un('1599643478518-a784e5dc4c8f'),
  watches1: un('1523275335684-37898b6baf30'),
  beauty1: un('1512496015851-a90fb38ba796'),
  beauty2: un('1620916566398-39f1143ab7be'),
  toys1: un('1566576912321-d58ddd7a6088'),
  tea1: un('1576092768241-dec231879fc3'),
  // Freight, Cargo & Warehousing
  cargo1: px(29690177),
  cargo2: px(20581299),
  cargo3: un('1603656847440-18a18713163c'),
  warehouse1: px(11666903),
  warehouse2: un('1586528116311-ad8dd3c8310d'),
  warehouse3: un('1672552226669-f6c3041972ea'),
  // Hospitality, Workspaces, Business Services & Dining
  hotel1: un('1566073771259-6a8506099945'),
  hotelRoom1: un('1611892440504-42a792e24d32'),
  hotelRoom2: un('1590490360182-c33d57733427'),
  hotelSuite1: un('1582719478250-c89cae4dc85b'),
  apartment1: un('1522708323590-d24dbb6b0267'),
  apartment2: un('1502672260266-1c1ef2d93688'),
  apartment3: un('1560448204-e02f11c3d0e2'),
  coworking1: un('1527192491265-7e15c55b1ed2'),
  office1: un('1497366216548-37526070297c'),
  office2: px(3807693),
  meeting1: un('1517502884422-41eaead166d4'),
  advisory1: px(3807755),
  restaurant1: un('1517248135467-4c7edcad34c4'),
  restaurant2: un('1555396273-367ea4eb4db5'),
  dishGrill1: un('1544025162-d76694265947'),
  dishStew1: un('1604908176997-125f25cc6f3d'),
  dishPlatter1: un('1567620905732-2d1ec7ab7445'),
  dishFeast1: un('1504674900247-0877df9cc836'),
  dishKebab1: un('1555939594-58d7cb561ad1'),
  dishBowl1: un('1546069901-ba9599a7e63c')
} as const;

const MARKET_SUBCATEGORY_PHOTOS: Record<MarketSubCategoryKey, readonly [string, string, string, string]> = {
  apparel_textiles: [
    VERIFIED_PHOTOS.apparelShowroom1,
    VERIFIED_PHOTOS.apparelRack1,
    VERIFIED_PHOTOS.apparelSweaters,
    VERIFIED_PHOTOS.apparelBoutique
  ],
  childrenswear_baby: [
    VERIFIED_PHOTOS.kidsStore,
    VERIFIED_PHOTOS.apparelSweaters,
    VERIFIED_PHOTOS.apparelDisplay,
    VERIFIED_PHOTOS.toys1
  ],
  shoes_bags_leather: [
    VERIFIED_PHOTOS.leatherBags1,
    VERIFIED_PHOTOS.sneakersWall1,
    VERIFIED_PHOTOS.leatherBags2,
    VERIFIED_PHOTOS.sneakersWall2
  ],
  jewellery_jade_watches: [
    VERIFIED_PHOTOS.jewelry2,
    VERIFIED_PHOTOS.watches1,
    VERIFIED_PHOTOS.jewelry1,
    VERIFIED_PHOTOS.apparelDisplay
  ],
  beauty_personal_care: [
    VERIFIED_PHOTOS.beauty1,
    VERIFIED_PHOTOS.beauty2,
    VERIFIED_PHOTOS.apparelBoutique,
    VERIFIED_PHOTOS.apparelShowroom2
  ],
  toys_gifts_stationery: [
    VERIFIED_PHOTOS.toys1,
    VERIFIED_PHOTOS.kidsStore,
    VERIFIED_PHOTOS.apparelDisplay,
    VERIFIED_PHOTOS.warehouse1
  ],
  general_merchandise: [
    VERIFIED_PHOTOS.apparelShowroom2,
    VERIFIED_PHOTOS.warehouse1,
    VERIFIED_PHOTOS.apparelRack2,
    VERIFIED_PHOTOS.warehouse3
  ],
  food_tea_flowers: [
    VERIFIED_PHOTOS.tea1,
    VERIFIED_PHOTOS.restaurant1,
    VERIFIED_PHOTOS.warehouse1,
    VERIFIED_PHOTOS.apparelDisplay
  ],
  electronics_computers: [
    VERIFIED_PHOTOS.electronics1,
    VERIFIED_PHOTOS.electronics2,
    VERIFIED_PHOTOS.office1,
    VERIFIED_PHOTOS.hardwareTools
  ],
  auto_motorcycle: [
    VERIFIED_PHOTOS.autoParts,
    VERIFIED_PHOTOS.hardwareTools,
    VERIFIED_PHOTOS.warehouse2,
    VERIFIED_PHOTOS.cargo1
  ],
  furniture_building: [
    VERIFIED_PHOTOS.furniture1,
    VERIFIED_PHOTOS.furniture2,
    VERIFIED_PHOTOS.lighting1,
    VERIFIED_PHOTOS.office1
  ],
  lighting: [
    VERIFIED_PHOTOS.lighting1,
    VERIFIED_PHOTOS.lighting2,
    VERIFIED_PHOTOS.lighting3,
    VERIFIED_PHOTOS.furniture1
  ],
  hardware_machinery: [
    VERIFIED_PHOTOS.hardwareTools,
    VERIFIED_PHOTOS.warehouse2,
    VERIFIED_PHOTOS.warehouse3,
    VERIFIED_PHOTOS.cargo2
  ]
};

const MARKET_SUBCAT_BY_SLUG = new Map<string, MarketSubCategoryKey>(
  GUANGDONG_MARKETS.map((m) => [m.slug, m.subCategory])
);

const CATEGORY_MEDIA: Record<string, MediaAsset> = {
  freight: {
    imageUrl: VERIFIED_PHOTOS.cargo1,
    videoUrl: 'https://assets.mixkit.co/videos/11937/11937-720.mp4',
    altFr: 'Logistique portuaire et fret maritime conteneurs',
    altEn: 'Container port and maritime freight logistics'
  },
  markets: {
    imageUrl: VERIFIED_PHOTOS.apparelShowroom1,
    videoUrl: 'https://assets.mixkit.co/videos/33167/33167-720.mp4',
    altFr: 'Marché de gros textile et galerie commerciale',
    altEn: 'Wholesale apparel market and retail gallery'
  },
  sourcing: {
    imageUrl: VERIFIED_PHOTOS.furniture1,
    videoUrl: 'https://assets.mixkit.co/videos/4046/4046-720.mp4',
    altFr: 'Showroom mobilier et sourcing design Foshan',
    altEn: 'Modern furniture showroom and sourcing Foshan'
  },
  interpreters: {
    imageUrl: VERIFIED_PHOTOS.meeting1,
    videoUrl: 'https://assets.mixkit.co/videos/47005/47005-720.mp4',
    altFr: 'Interprétation commerciale et négociation B2B',
    altEn: 'Business interpretation and B2B negotiation'
  },
  hotels: {
    imageUrl: VERIFIED_PHOTOS.hotel1,
    videoUrl: 'https://assets.mixkit.co/videos/21817/21817-720.mp4',
    altFr: 'Hôtel d’affaires contemporain',
    altEn: 'Modern business hotel stay'
  },
  offices: {
    imageUrl: VERIFIED_PHOTOS.coworking1,
    videoUrl: 'https://assets.mixkit.co/videos/45923/45923-720.mp4',
    altFr: 'Espace coworking et bureaux professionnels',
    altEn: 'Modern coworking office space'
  },
  restaurants: {
    imageUrl: VERIFIED_PHOTOS.restaurant1,
    videoUrl: 'https://assets.mixkit.co/videos/32457/32457-720.mp4',
    altFr: 'Restaurant et table d’affaires conviviale',
    altEn: 'Business dining and restaurant interior'
  },
  business_services: {
    imageUrl: VERIFIED_PHOTOS.advisory1,
    videoUrl: 'https://assets.mixkit.co/videos/4809/4809-720.mp4',
    altFr: 'Accompagnement d’entreprise et conseil B2B',
    altEn: 'Corporate advisory and business support'
  }
};

export const CORRIDOR_MEDIA = {
  guangzhou: {
    imageUrl: VERIFIED_PHOTOS.apparelShowroom1,
    videoUrl: 'https://assets.mixkit.co/videos/49845/49845-720.mp4',
    altFr: 'Corridor commercial et marchés de Guangzhou',
    altEn: 'Guangzhou wholesale and business corridor'
  },
  foshan: {
    imageUrl: VERIFIED_PHOTOS.furniture1,
    videoUrl: 'https://assets.mixkit.co/videos/49878/49878-720.mp4',
    altFr: 'Corridor mobilier et showrooms de Foshan',
    altEn: 'Foshan furniture and showroom corridor'
  },
  cargoAlt: {
    imageUrl: VERIFIED_PHOTOS.cargo2,
    videoUrl: 'https://assets.mixkit.co/videos/30979/30979-720.mp4',
    altFr: 'Terminal fret et expédition internationale',
    altEn: 'International freight terminal'
  }
} as const;

export function getMarketSubCategoryPhotos(subCategory: MarketSubCategoryKey): readonly string[] {
  return MARKET_SUBCATEGORY_PHOTOS[subCategory] ?? MARKET_SUBCATEGORY_PHOTOS.apparel_textiles;
}

export function getListingMedia(categoryKey: string, slug?: string): MediaAsset {
  const base = CATEGORY_MEDIA[categoryKey] ?? CATEGORY_MEDIA.markets!;
  if (categoryKey === 'markets' && slug) {
    const subCat = MARKET_SUBCAT_BY_SLUG.get(slug);
    if (subCat) {
      const photos = MARKET_SUBCATEGORY_PHOTOS[subCat];
      // Deterministic visual variety across markets within the same subcategory
      const hash = Array.from(slug).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      return {
        ...base,
        imageUrl: photos[hash % photos.length] ?? base.imageUrl
      };
    }
  }
  return base;
}

export function getGuideMedia(cityCode?: string | null): MediaAsset {
  if (cityCode === 'foshan') return CORRIDOR_MEDIA.foshan;
  if (cityCode === 'guangzhou') return CORRIDOR_MEDIA.guangzhou;
  return CORRIDOR_MEDIA.cargoAlt;
}

export type AlbumCategoryKey = 'cover' | 'exterior' | 'interior' | 'spaces';

export interface ListingAlbumPhoto {
  id: string;
  category: AlbumCategoryKey;
  url: string;
  labelFr: string;
  labelEn: string;
  captionFr: string;
  captionEn: string;
}

export interface ListingAlbumTab {
  key: 'featured' | AlbumCategoryKey;
  labelFr: string;
  labelEn: string;
  count: number;
}

export interface ListingAlbum {
  tabs: ListingAlbumTab[];
  photos: ListingAlbumPhoto[];
}

export interface ListingDbMediaItem {
  id: string;
  url: string;
  mediaType?: string;
  creditText?: string | null;
}

interface CategoryAlbumBlueprint {
  labels: Record<AlbumCategoryKey, { fr: string; en: string }>;
  urls: Record<AlbumCategoryKey, readonly string[]>;
}

const ALBUM_BLUEPRINTS: Record<string, CategoryAlbumBlueprint> = {
  markets: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Galerie', en: 'Gallery' },
      interior: { fr: 'Allées', en: 'Aisles' },
      spaces: { fr: 'Produits', en: 'Products' }
    },
    urls: {
      cover: [VERIFIED_PHOTOS.apparelShowroom1, VERIFIED_PHOTOS.apparelRack1],
      exterior: [VERIFIED_PHOTOS.apparelDisplay, VERIFIED_PHOTOS.apparelShowroom2],
      interior: [VERIFIED_PHOTOS.apparelRack2, VERIFIED_PHOTOS.apparelClose],
      spaces: [VERIFIED_PHOTOS.apparelSweaters, VERIFIED_PHOTOS.apparelBoutique]
    }
  },
  hotels: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Façade', en: 'Exterior' },
      interior: { fr: 'Chambres', en: 'Rooms' },
      spaces: { fr: 'Espaces communs', en: 'Common areas' }
    },
    urls: {
      cover: [VERIFIED_PHOTOS.hotel1, VERIFIED_PHOTOS.furniture1],
      exterior: [VERIFIED_PHOTOS.lighting2, VERIFIED_PHOTOS.office1],
      interior: [VERIFIED_PHOTOS.furniture2, VERIFIED_PHOTOS.lighting1],
      spaces: [VERIFIED_PHOTOS.restaurant1, VERIFIED_PHOTOS.coworking1]
    }
  },
  freight: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Terminal & Quais', en: 'Terminal & Docks' },
      interior: { fr: 'Entrepôt', en: 'Warehouse' },
      spaces: { fr: 'Conteneurs', en: 'Containers' }
    },
    urls: {
      cover: [VERIFIED_PHOTOS.cargo1, VERIFIED_PHOTOS.cargo2],
      exterior: [VERIFIED_PHOTOS.cargo3, VERIFIED_PHOTOS.cargo2],
      interior: [VERIFIED_PHOTOS.warehouse1, VERIFIED_PHOTOS.warehouse2],
      spaces: [VERIFIED_PHOTOS.warehouse3, VERIFIED_PHOTOS.cargo1]
    }
  },
  sourcing: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Showroom', en: 'Showroom' },
      interior: { fr: 'Sélection', en: 'Samples' },
      spaces: { fr: 'Contrôle QC', en: 'QC & Loading' }
    },
    urls: {
      cover: [VERIFIED_PHOTOS.furniture1, VERIFIED_PHOTOS.apparelShowroom1],
      exterior: [VERIFIED_PHOTOS.furniture2, VERIFIED_PHOTOS.lighting1],
      interior: [VERIFIED_PHOTOS.apparelRack1, VERIFIED_PHOTOS.leatherBags1],
      spaces: [VERIFIED_PHOTOS.warehouse2, VERIFIED_PHOTOS.cargo1]
    }
  },
  interpreters: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Salons & Foires', en: 'Trade Fairs' },
      interior: { fr: 'Négociation', en: 'Meetings' },
      spaces: { fr: 'Usines', en: 'Factory Visits' }
    },
    urls: {
      cover: [VERIFIED_PHOTOS.meeting1, VERIFIED_PHOTOS.office2],
      exterior: [VERIFIED_PHOTOS.office1, VERIFIED_PHOTOS.coworking1],
      interior: [VERIFIED_PHOTOS.advisory1, VERIFIED_PHOTOS.meeting1],
      spaces: [VERIFIED_PHOTOS.warehouse1, VERIFIED_PHOTOS.hardwareTools]
    }
  },
  offices: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Immeuble', en: 'Building' },
      interior: { fr: 'Bureaux', en: 'Workspaces' },
      spaces: { fr: 'Salles réunion', en: 'Meeting Rooms' }
    },
    urls: {
      cover: [VERIFIED_PHOTOS.coworking1, VERIFIED_PHOTOS.office1],
      exterior: [VERIFIED_PHOTOS.office2, VERIFIED_PHOTOS.lighting3],
      interior: [VERIFIED_PHOTOS.advisory1, VERIFIED_PHOTOS.coworking1],
      spaces: [VERIFIED_PHOTOS.meeting1, VERIFIED_PHOTOS.office2]
    }
  },
  restaurants: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Entrée', en: 'Entrance' },
      interior: { fr: 'Salle', en: 'Dining Room' },
      spaces: { fr: 'Ambiance', en: 'Atmosphere' }
    },
    urls: {
      cover: [VERIFIED_PHOTOS.restaurant1, VERIFIED_PHOTOS.tea1],
      exterior: [VERIFIED_PHOTOS.lighting2, VERIFIED_PHOTOS.hotel1],
      interior: [VERIFIED_PHOTOS.restaurant1, VERIFIED_PHOTOS.furniture1],
      spaces: [VERIFIED_PHOTOS.tea1, VERIFIED_PHOTOS.lighting1]
    }
  },
  business_services: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Cabinet', en: 'Office' },
      interior: { fr: 'Conseil', en: 'Advisory' },
      spaces: { fr: 'Espaces', en: 'Facilities' }
    },
    urls: {
      cover: [VERIFIED_PHOTOS.advisory1, VERIFIED_PHOTOS.office1],
      exterior: [VERIFIED_PHOTOS.office2, VERIFIED_PHOTOS.coworking1],
      interior: [VERIFIED_PHOTOS.meeting1, VERIFIED_PHOTOS.advisory1],
      spaces: [VERIFIED_PHOTOS.lighting3, VERIFIED_PHOTOS.office1]
    }
  }
};

export function getListingAlbum(
  categoryKey: string,
  slug?: string,
  dbMedia?: readonly ListingDbMediaItem[] | null
): ListingAlbum {
  const blueprint = ALBUM_BLUEPRINTS[categoryKey] ?? ALBUM_BLUEPRINTS.markets!;
  const categories: AlbumCategoryKey[] = ['cover', 'exterior', 'interior', 'spaces'];

  // If this is a Guangdong market, tailor album URLs to its exact product sub-category
  let categoryUrls = blueprint.urls;
  if (categoryKey === 'markets' && slug) {
    const subCat = MARKET_SUBCAT_BY_SLUG.get(slug);
    if (subCat) {
      const p = MARKET_SUBCATEGORY_PHOTOS[subCat];
      categoryUrls = {
        cover: [p[0], p[1]],
        exterior: [p[1], p[2]],
        interior: [p[2], p[3]],
        spaces: [p[3], p[0]]
      };
    }
  }

  const photos: ListingAlbumPhoto[] = [];

  // Put real database / Storage / uploaded listing_media photos first when present
  const validDbMedia = (dbMedia ?? []).filter(
    (m) => m.url && (/^https?:\/\//i.test(m.url) || m.url.startsWith('/uploads/'))
  );
  if (validDbMedia.length > 0) {
    validDbMedia.forEach((m, index) => {
      const cat = categories[index % categories.length]!;
      const label = blueprint.labels[cat];
      photos.push({
        id: m.id || `${slug ?? categoryKey}-db-${index + 1}`,
        category: cat,
        url: m.url,
        labelFr: label.fr,
        labelEn: label.en,
        captionFr: m.creditText?.trim() || `${label.fr} · Photo ${index + 1}`,
        captionEn: m.creditText?.trim() || `${label.en} · Photo ${index + 1}`
      });
    });
  } else {
    for (const cat of categories) {
      const label = blueprint.labels[cat];
      const urls = categoryUrls[cat];
      urls.forEach((url, index) => {
        photos.push({
          id: `${slug ?? categoryKey}-${cat}-${index + 1}`,
          category: cat,
          url,
          labelFr: label.fr,
          labelEn: label.en,
          captionFr: `${label.fr} · Vue ${index + 1}`,
          captionEn: `${label.en} · View ${index + 1}`
        });
      });
    }
  }

  const tabs: ListingAlbumTab[] = [
    { key: 'featured', labelFr: 'Sélection', labelEn: 'Featured', count: photos.length },
    ...categories
      .map((cat) => ({
        key: cat,
        labelFr: blueprint.labels[cat].fr,
        labelEn: blueprint.labels[cat].en,
        count: photos.filter((p) => p.category === cat).length
      }))
      .filter((t) => t.count > 0)
  ];

  return { tabs, photos };
}
