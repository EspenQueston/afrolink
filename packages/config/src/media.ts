/**
 * Verified free commercial-license media catalog (Mixkit Free License, HTTP 200 verified).
 * Single trusted HTTPS CDN: https://assets.mixkit.co
 * Plain data shared by web (@afrolink/ui-web) and mobile (apps/mobile); no UI code here.
 */
export interface MediaAsset {
  imageUrl: string;
  videoUrl: string;
  altFr: string;
  altEn: string;
}

const CATEGORY_MEDIA: Record<string, MediaAsset> = {
  freight: {
    imageUrl: 'https://assets.mixkit.co/videos/11937/11937-thumb-720-0.jpg',
    videoUrl: 'https://assets.mixkit.co/videos/11937/11937-720.mp4',
    altFr: 'Logistique portuaire et fret maritime conteneurs',
    altEn: 'Container port and maritime freight logistics'
  },
  markets: {
    imageUrl: 'https://assets.mixkit.co/videos/33167/33167-thumb-720-0.jpg',
    videoUrl: 'https://assets.mixkit.co/videos/33167/33167-720.mp4',
    altFr: 'Marché de gros textile et galerie commerciale',
    altEn: 'Wholesale apparel market and retail gallery'
  },
  sourcing: {
    imageUrl: 'https://assets.mixkit.co/videos/4046/4046-thumb-720-0.jpg',
    videoUrl: 'https://assets.mixkit.co/videos/4046/4046-720.mp4',
    altFr: 'Showroom mobilier et sourcing design Foshan',
    altEn: 'Modern furniture showroom and sourcing Foshan'
  },
  interpreters: {
    imageUrl: 'https://assets.mixkit.co/videos/47005/47005-thumb-720-0.jpg',
    videoUrl: 'https://assets.mixkit.co/videos/47005/47005-720.mp4',
    altFr: 'Interprétation commerciale et négociation B2B',
    altEn: 'Business interpretation and B2B negotiation'
  },
  hotels: {
    imageUrl: 'https://assets.mixkit.co/videos/21817/21817-thumb-720-0.jpg',
    videoUrl: 'https://assets.mixkit.co/videos/21817/21817-720.mp4',
    altFr: 'Hôtel d’affaires contemporain',
    altEn: 'Modern business hotel stay'
  },
  offices: {
    imageUrl: 'https://assets.mixkit.co/videos/45923/45923-thumb-720-0.jpg',
    videoUrl: 'https://assets.mixkit.co/videos/45923/45923-720.mp4',
    altFr: 'Espace coworking et bureaux professionnels',
    altEn: 'Modern coworking office space'
  },
  restaurants: {
    imageUrl: 'https://assets.mixkit.co/videos/32457/32457-thumb-720-0.jpg',
    videoUrl: 'https://assets.mixkit.co/videos/32457/32457-720.mp4',
    altFr: 'Restaurant et table d’affaires conviviale',
    altEn: 'Business dining and restaurant interior'
  },
  business_services: {
    imageUrl: 'https://assets.mixkit.co/videos/4809/4809-thumb-720-0.jpg',
    videoUrl: 'https://assets.mixkit.co/videos/4809/4809-720.mp4',
    altFr: 'Accompagnement d’entreprise et conseil B2B',
    altEn: 'Corporate advisory and business support'
  }
};

export const CORRIDOR_MEDIA = {
  guangzhou: {
    imageUrl: 'https://assets.mixkit.co/videos/49845/49845-thumb-720-0.jpg',
    videoUrl: 'https://assets.mixkit.co/videos/49845/49845-720.mp4',
    altFr: 'Panorama urbain du corridor Guangzhou',
    altEn: 'Guangzhou business corridor skyline'
  },
  foshan: {
    imageUrl: 'https://assets.mixkit.co/videos/49878/49878-thumb-720-0.jpg',
    videoUrl: 'https://assets.mixkit.co/videos/49878/49878-720.mp4',
    altFr: 'Corridor industriel et commercial de Foshan',
    altEn: 'Foshan trade and showroom corridor'
  },
  cargoAlt: {
    imageUrl: 'https://assets.mixkit.co/videos/30979/30979-thumb-720-0.jpg',
    videoUrl: 'https://assets.mixkit.co/videos/30979/30979-720.mp4',
    altFr: 'Terminal fret et expédition internationale',
    altEn: 'International freight terminal'
  }
} as const;

export function getListingMedia(categoryKey: string): MediaAsset {
  return CATEGORY_MEDIA[categoryKey] ?? CATEGORY_MEDIA.markets!;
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

const mixkitThumb = (id: number) =>
  `https://assets.mixkit.co/videos/${id}/${id}-thumb-720-0.jpg`;

interface CategoryAlbumBlueprint {
  labels: Record<AlbumCategoryKey, { fr: string; en: string }>;
  ids: Record<AlbumCategoryKey, readonly number[]>;
}

const ALBUM_BLUEPRINTS: Record<string, CategoryAlbumBlueprint> = {
  markets: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Façade', en: 'Exterior' },
      interior: { fr: 'Allées', en: 'Aisles' },
      spaces: { fr: 'Produits', en: 'Products' }
    },
    ids: {
      cover: [33167, 4046],
      exterior: [49845, 49878, 49846],
      interior: [33168, 45923, 21817],
      spaces: [4047, 32457, 4809]
    }
  },
  hotels: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Façade', en: 'Exterior' },
      interior: { fr: 'Chambres', en: 'Rooms' },
      spaces: { fr: 'Espaces communs', en: 'Common areas' }
    },
    ids: {
      cover: [21817, 21816],
      exterior: [49845, 49878],
      interior: [21818, 21819, 4046],
      spaces: [32457, 45923, 45922]
    }
  },
  freight: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Terminal & Quais', en: 'Terminal & Docks' },
      interior: { fr: 'Entrepôt', en: 'Warehouse' },
      spaces: { fr: 'Conteneurs', en: 'Containers' }
    },
    ids: {
      cover: [11937, 30979],
      exterior: [11936, 11938, 49878],
      interior: [45924, 4809],
      spaces: [49845, 4810]
    }
  },
  sourcing: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Showroom', en: 'Showroom' },
      interior: { fr: 'Sélection', en: 'Samples' },
      spaces: { fr: 'Contrôle QC', en: 'QC & Loading' }
    },
    ids: {
      cover: [4046, 4047],
      exterior: [49878, 4043, 4044],
      interior: [4048, 33167, 33168],
      spaces: [11937, 4809]
    }
  },
  interpreters: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Salons & Foires', en: 'Trade Fairs' },
      interior: { fr: 'Négociation', en: 'Meetings' },
      spaces: { fr: 'Usines', en: 'Factory Visits' }
    },
    ids: {
      cover: [47005, 47004],
      exterior: [49845, 49878],
      interior: [47006, 45923, 45921],
      spaces: [4809, 4808]
    }
  },
  offices: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Immeuble', en: 'Building' },
      interior: { fr: 'Bureaux', en: 'Workspaces' },
      spaces: { fr: 'Salles réunion', en: 'Meeting Rooms' }
    },
    ids: {
      cover: [45923, 45921],
      exterior: [49845, 49846],
      interior: [45922, 45924, 4809],
      spaces: [47005, 4810]
    }
  },
  restaurants: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Entrée', en: 'Entrance' },
      interior: { fr: 'Salle', en: 'Dining Room' },
      spaces: { fr: 'Cuisine & Plats', en: 'Dishes' }
    },
    ids: {
      cover: [32457, 32455],
      exterior: [49845, 32456],
      interior: [32458, 21817],
      spaces: [21818, 32455]
    }
  },
  business_services: {
    labels: {
      cover: { fr: 'Couverture', en: 'Cover' },
      exterior: { fr: 'Cabinet', en: 'Office' },
      interior: { fr: 'Conseil', en: 'Advisory' },
      spaces: { fr: 'Espaces', en: 'Facilities' }
    },
    ids: {
      cover: [4809, 4808],
      exterior: [49845, 49878],
      interior: [4810, 45923, 47005],
      spaces: [45922, 45924]
    }
  }
};

export function getListingAlbum(categoryKey: string, slug?: string): ListingAlbum {
  const blueprint = ALBUM_BLUEPRINTS[categoryKey] ?? ALBUM_BLUEPRINTS.markets!;
  const categories: AlbumCategoryKey[] = ['cover', 'exterior', 'interior', 'spaces'];
  const photos: ListingAlbumPhoto[] = [];

  for (const cat of categories) {
    const label = blueprint.labels[cat];
    const ids = blueprint.ids[cat];
    ids.forEach((id, index) => {
      photos.push({
        id: `${slug ?? categoryKey}-${cat}-${index + 1}`,
        category: cat,
        url: mixkitThumb(id),
        labelFr: label.fr,
        labelEn: label.en,
        captionFr: `${label.fr} · Vue ${index + 1}`,
        captionEn: `${label.en} · View ${index + 1}`
      });
    });
  }

  const tabs: ListingAlbumTab[] = [
    { key: 'featured', labelFr: 'Sélection', labelEn: 'Featured', count: photos.length },
    ...categories.map((cat) => ({
      key: cat,
      labelFr: blueprint.labels[cat].fr,
      labelEn: blueprint.labels[cat].en,
      count: blueprint.ids[cat].length
    }))
  ];

  return { tabs, photos };
}
