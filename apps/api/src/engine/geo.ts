import type { Coordinates } from '@marshrut/shared';

const EARTH_RADIUS_M = 6_371_000;
const CITY_GRID_FACTOR = 1.3;
const WALKING_SPEED_M_PER_MIN = 75; // 4.5 км/ч

export function haversineMeters(a: Coordinates, b: Coordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);

  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(EARTH_RADIUS_M * c);
}

export function estimateWalkingSegment(a: Coordinates, b: Coordinates): {
  distanceMeters: number;
  durationMinutes: number;
} {
  const straight = haversineMeters(a, b);
  const distanceMeters = Math.max(10, Math.round(straight * CITY_GRID_FACTOR));
  const durationMinutes = Math.max(1, Math.round(distanceMeters / WALKING_SPEED_M_PER_MIN));
  return { distanceMeters, durationMinutes };
}

/**
 * Округляет координаты в гео-ячейку (~600-800 м) для эффективного кэширования POI.
 */
export function geoCellKey(coords: Coordinates, precision = 0.006): string {
  const latBucket = Math.round(coords.lat / precision) * precision;
  const lonBucket = Math.round(coords.lon / precision) * precision;
  return `${latBucket.toFixed(3)}:${lonBucket.toFixed(3)}`;
}
