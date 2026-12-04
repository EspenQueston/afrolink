import type { PublicClientEnv } from '@afrolink/config';
import type { ListingPublicSummary } from '@afrolink/schemas';
import { wgs84ToGcj02, type GeoPoint } from '@afrolink/utils';

export type MapProviderId = PublicClientEnv['MAP_PROVIDER'];

/**
 * Sélectionne le système de coordonnées approprié selon le fournisseur de carte actif :
 * - Amap/Gaode et Mapbox China utilisent GCJ-02 en Chine continentale.
 * - OSM (dev hors Chine) utilise WGS-84.
 */
export function resolveMapDisplayCoordinates(
  wgs84: GeoPoint,
  storedGcj02: GeoPoint | null | undefined,
  provider: MapProviderId
): { point: GeoPoint; datum: 'WGS84' | 'GCJ02' } {
  if (provider === 'amap_gaode' || provider === 'mapbox_cn') {
    return {
      point: storedGcj02 ?? wgs84ToGcj02(wgs84),
      datum: 'GCJ02'
    };
  }
  return { point: wgs84, datum: 'WGS84' };
}

export type PreferredMapApp = 'amap' | 'baidu' | 'apple' | 'google';

export interface ExternalMapLinks {
  amapGaodeUrl: string;
  baiduMapsUrl: string;
  appleMapsUrl: string;
  googleMapsUrl: string;
}

export const EXTERNAL_MAP_APPS: ReadonlyArray<{
  id: PreferredMapApp;
  label: string;
  shortLabel: string;
  regionHintFr: string;
  regionHintEn: string;
}> = [
  {
    id: 'amap',
    label: 'Amap (高德地图)',
    shortLabel: 'Amap',
    regionHintFr: 'Recommandé en Chine (GCJ-02)',
    regionHintEn: 'Best in China (GCJ-02)'
  },
  {
    id: 'baidu',
    label: 'Baidu Maps (百度地图)',
    shortLabel: 'Baidu',
    regionHintFr: 'Chine continentale',
    regionHintEn: 'Mainland China'
  },
  {
    id: 'apple',
    label: 'Apple Maps',
    shortLabel: 'Apple',
    regionHintFr: 'iOS · Chine & International',
    regionHintEn: 'iOS · China & Global'
  },
  {
    id: 'google',
    label: 'Google Maps',
    shortLabel: 'Google',
    regionHintFr: 'International (WGS-84)',
    regionHintEn: 'International (WGS-84)'
  }
];

export function isPreferredMapApp(value: unknown): value is PreferredMapApp {
  return value === 'amap' || value === 'baidu' || value === 'apple' || value === 'google';
}

export function getPreferredMapUrl(links: ExternalMapLinks, preferred: PreferredMapApp = 'amap'): string {
  switch (preferred) {
    case 'baidu':
      return links.baiduMapsUrl;
    case 'apple':
      return links.appleMapsUrl;
    case 'google':
      return links.googleMapsUrl;
    case 'amap':
    default:
      return links.amapGaodeUrl;
  }
}

/**
 * Génère les liens profonds vers des applications cartographiques externes (Chine + International).
 */
export function buildExternalMapLinks(params: {
  name: string;
  addressZh: string;
  wgs84: GeoPoint;
  gcj02?: GeoPoint | null;
}): ExternalMapLinks {
  const gcj = params.gcj02 ?? wgs84ToGcj02(params.wgs84);
  const label = encodeURIComponent(`${params.name} (${params.addressZh})`);

  return {
    amapGaodeUrl: `https://uri.amap.com/marker?position=${gcj.lng},${gcj.lat}&name=${label}&coordinate=gaode&callnative=1`,
    baiduMapsUrl: `https://api.map.baidu.com/marker?location=${gcj.lat},${gcj.lng}&title=${encodeURIComponent(params.name)}&content=${encodeURIComponent(params.addressZh)}&output=html&coord_type=gcj02&src=webapp.afrolink.directory`,
    appleMapsUrl: `https://maps.apple.com/?ll=${gcj.lat},${gcj.lng}&q=${label}`,
    googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${params.wgs84.lat},${params.wgs84.lng}`
  };
}

const CITY_DISPLAY_NAME: Record<string, string> = {
  guangzhou: 'Guangzhou',
  foshan: 'Foshan',
  shenzhen: 'Shenzhen',
  dongguan: 'Dongguan',
  zhongshan: 'Zhongshan',
  zhaoqing: 'Zhaoqing'
};

/**
 * Génère le balisage Schema.org `LocalBusiness` conforme aux recommandations SEO (Section 5.2).
 */
export function buildLocalBusinessJsonLd(
  listing: ListingPublicSummary,
  canonicalUrl: string
): Record<string, unknown> {
  const priceRangeMap: Record<number, string> = {
    1: '$',
    2: '$$',
    3: '$$$',
    4: '$$$$'
  };

  return {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    '@id': `${canonicalUrl}#localbusiness`,
    name: listing.title,
    alternateName: listing.commonName ?? undefined,
    description: listing.summary,
    url: canonicalUrl,
    address: {
      '@type': 'PostalAddress',
      streetAddress: `${listing.addressTranslated} (${listing.addressZh})`,
      addressLocality: CITY_DISPLAY_NAME[listing.cityCode] ?? listing.cityCode,
      addressRegion: 'Guangdong',
      addressCountry: 'CN'
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: listing.coordinatesWgs84.lat,
      longitude: listing.coordinatesWgs84.lng
    },
    knowsLanguage: listing.spokenLanguages,
    priceRange: listing.priceBand ? priceRangeMap[listing.priceBand] : undefined
  };
}

/**
 * Génère le balisage Schema.org `Article` pour les guides éditoriaux multilingues (`/guides/[slug]`).
 */
export function buildGuideArticleJsonLd(
  guide: {
    slug: string;
    title: string;
    excerpt: string;
    locale: string;
    publishedAt: string | null;
    lastCheckedAt: string | null;
  },
  canonicalUrl: string
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${canonicalUrl}#article`,
    headline: guide.title,
    description: guide.excerpt,
    inLanguage: guide.locale,
    mainEntityOfPage: canonicalUrl,
    datePublished: guide.publishedAt ?? undefined,
    dateModified: guide.lastCheckedAt ?? guide.publishedAt ?? undefined,
    publisher: {
      '@type': 'Organization',
      name: 'AfroLink'
    }
  };
}
