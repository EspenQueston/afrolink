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
