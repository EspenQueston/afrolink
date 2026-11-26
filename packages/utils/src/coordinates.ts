export interface GeoPoint {
  lat: number;
  lng: number;
}

const PI = Math.PI;
const KRASOVSKY_A = 6378245.0;
const KRASOVSKY_EE = 0.006693421622965943;

/**
 * Vérifie grossièrement si un point se situe en Chine continentale (dont Guangzhou/Foshan).
 */
export function isInsideMainlandChinaBounds({ lat, lng }: GeoPoint): boolean {
  return lng >= 72.004 && lng <= 137.8347 && lat >= 0.8293 && lat <= 55.8271;
}

function transformLat(x: number, y: number): number {
  let ret =
    -100.0 +
    2.0 * x +
    3.0 * y +
    0.2 * y * y +
    0.1 * x * y +
    0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}

function transformLng(x: number, y: number): number {
  let ret =
    300.0 +
    x +
    2.0 * y +
    0.1 * x * x +
    0.1 * x * y +
    0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
  return ret;
}

/**
 * Convertit une coordonnée canonique PostGIS WGS-84 (EPSG:4326) en GCJ-02
 * pour affichage sans décalage sur les cartes chinoises (Amap/Gaode, Tencent).
 */
export function wgs84ToGcj02(point: GeoPoint): GeoPoint {
  if (!isInsideMainlandChinaBounds(point)) {
    return { ...point };
  }
  let dLat = transformLat(point.lng - 105.0, point.lat - 35.0);
  let dLng = transformLng(point.lng - 105.0, point.lat - 35.0);
  const radLat = (point.lat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - KRASOVSKY_EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((KRASOVSKY_A * (1 - KRASOVSKY_EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((KRASOVSKY_A / sqrtMagic) * Math.cos(radLat) * PI);
  return {
    lat: Number((point.lat + dLat).toFixed(6)),
    lng: Number((point.lng + dLng).toFixed(6))
  };
}

/**
 * Convertit une coordonnée saisie depuis une carte chinoise GCJ-02 vers WGS-84 pour PostGIS.
 */
export function gcj02ToWgs84(point: GeoPoint): GeoPoint {
  if (!isInsideMainlandChinaBounds(point)) {
    return { ...point };
  }
  const displaced = wgs84ToGcj02(point);
  return {
    lat: Number((point.lat * 2 - displaced.lat).toFixed(6)),
    lng: Number((point.lng * 2 - displaced.lng).toFixed(6))
  };
}

/**
 * Distance approximative (Haversine) en mètres pour l'affichage client hors requête SQL.
 */
export function approximateDistanceMeters(a: GeoPoint, b: GeoPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return Math.round(2 * R * Math.asin(Math.min(1, Math.sqrt(h))));
}
