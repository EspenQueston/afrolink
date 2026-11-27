import type { ListingPublicSummary } from '@afrolink/schemas';

export interface TripStageInternal {
  id: string;
  listingId: string;
  sortOrder: number;
  privateNote?: string | null;
}

export interface SourcingTripInternal {
  id: string;
  userId: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  shareToken: string | null;
  isPublicReadonly: boolean;
  items: TripStageInternal[];
}

export interface PublicSharedTripStage {
  id: string;
  listingId: string;
  sortOrder: number;
  slug?: string;
  title?: string;
  addressZh?: string;
  addressTranslated?: string;
  coordinatesWgs84?: { lat: number; lng: number };
  trustLevel?: string;
  lastCheckedAt?: string | null;
}

export interface PublicSharedTripView {
  id: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  isPublicReadonly: true;
  items: PublicSharedTripStage[];
}

/**
 * Supprime strictement toutes les notes privées et identifiants personnels du propriétaire
 * avant exposition via un lien de partage en lecture seule (`/api/v1/trips/share/[token]`).
 */
export function sanitizeSharedTrip(
  trip: SourcingTripInternal,
  listingIndex: Map<string, ListingPublicSummary>
): PublicSharedTripView {
  const ordered = [...trip.items].sort((a, b) => a.sortOrder - b.sortOrder);
  return {
    id: trip.id,
    title: trip.title,
    startDate: trip.startDate,
    endDate: trip.endDate,
    isPublicReadonly: true,
    items: ordered.map((item) => {
      const listing = listingIndex.get(item.listingId);
      return {
        id: item.id,
        listingId: item.listingId,
        sortOrder: item.sortOrder,
        slug: listing?.slug,
        title: listing?.title,
        addressZh: listing?.addressZh,
        addressTranslated: listing?.addressTranslated,
        coordinatesWgs84: listing?.coordinatesWgs84,
        trustLevel: listing?.trustLevel,
        lastCheckedAt: listing?.lastCheckedAt ?? null
      };
    })
  };
}

/**
 * Construit un paquet hors-ligne léger contenant les adresses chinoises, coordonnées et statuts
 * essentiels pour consultation sur le terrain (Guangzhou/Foshan) sans connexion réseau.
 */
export function buildOfflineTripBundle(
  trip: SourcingTripInternal,
  listingIndex: Map<string, ListingPublicSummary>,
  includePrivateNotes = true
) {
  const ordered = [...trip.items].sort((a, b) => a.sortOrder - b.sortOrder);
  const stages = ordered.map((item) => {
    const listing = listingIndex.get(item.listingId);
    return {
      id: item.id,
      listingId: item.listingId,
      sortOrder: item.sortOrder,
      ...(includePrivateNotes && item.privateNote ? { privateNote: item.privateNote } : {}),
      slug: listing?.slug ?? '',
      title: listing?.title ?? '',
      cityCode: listing?.cityCode ?? 'guangzhou',
      districtName: listing?.districtName ?? '',
      addressZh: listing?.addressZh ?? '',
      addressTranslated: listing?.addressTranslated ?? '',
      nearestMetroOrLandmark: listing?.nearestMetroOrLandmark ?? null,
      coordinatesWgs84: listing?.coordinatesWgs84 ?? null,
      coordinatesGcj02: listing?.coordinatesGcj02 ?? null,
      trustLevel: listing?.trustLevel ?? 'unclaimed',
      lastCheckedAt: listing?.lastCheckedAt ?? null
    };
  });

  return {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    tripId: trip.id,
    id: trip.id,
    title: trip.title,
    startDate: trip.startDate,
    endDate: trip.endDate,
    items: stages,
    stages
  };
}
