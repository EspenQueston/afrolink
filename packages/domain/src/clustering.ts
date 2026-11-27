import type { GeoPoint } from '@afrolink/utils';

export interface MapMarkerInput {
  id: string;
  slug: string;
  title: string;
  point: GeoPoint;
  categoryKey: string;
  trustLevel: string;
}

export interface MapCluster {
  clusterId: string;
  center: GeoPoint;
  count: number;
  isCluster: boolean;
  markers: MapMarkerInput[];
}

/**
 * Regroupe les marqueurs proches en clusters visuels à forte densité pour l'affichage carte/liste synchronisé.
 */
export function clusterMapPoints(
  markers: readonly MapMarkerInput[],
  gridDegrees = 0.035
): MapCluster[] {
  const buckets = new Map<string, MapMarkerInput[]>();
  for (const marker of markers) {
    const gx = Math.floor(marker.point.lat / gridDegrees);
    const gy = Math.floor(marker.point.lng / gridDegrees);
    const key = `${gx}:${gy}`;
    const list = buckets.get(key) ?? [];
    list.push(marker);
    buckets.set(key, list);
  }

  const clusters: MapCluster[] = [];
  for (const [key, group] of buckets.entries()) {
    const avgLat = group.reduce((acc, m) => acc + m.point.lat, 0) / group.length;
    const avgLng = group.reduce((acc, m) => acc + m.point.lng, 0) / group.length;
    clusters.push({
      clusterId: `cluster-${key}`,
      center: { lat: Number(avgLat.toFixed(6)), lng: Number(avgLng.toFixed(6)) },
      count: group.length,
      isCluster: group.length > 1,
      markers: group
    });
  }
  return clusters;
}
