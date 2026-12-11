import type { Coordinates, RouteSegment } from '@marshrut/shared';
import type { LayeredCache } from '../cache/layeredCache';
import { APP_CONFIG } from '../config';
import { estimateWalkingSegment } from '../engine/geo';
import { fetchJsonWithTimeout } from './http';

interface OsrmRouteResponse {
  code: string;
  routes?: Array<{
    distance: number;
    duration: number;
    geometry?: {
      type: string;
      coordinates: Array<[number, number]>;
    };
    legs?: Array<{
      distance: number;
      duration: number;
      steps?: Array<{
        geometry?: {
          coordinates: Array<[number, number]>;
        };
      }>;
    }>;
  }>;
}

export interface IWalkingRouter {
  buildSegments(waypoints: Coordinates[]): Promise<RouteSegment[]>;
}

export class OsrmClient implements IWalkingRouter {
  constructor(private readonly cache: LayeredCache) {}

  async buildSegments(waypoints: Coordinates[]): Promise<RouteSegment[]> {
    if (waypoints.length < 2) return [];

    const key =
      'osrm:v1:' +
      waypoints.map((w) => `${w.lat.toFixed(4)},${w.lon.toFixed(4)}`).join('|');

    const cached = await this.cache.get<RouteSegment[]>(key);
    if (cached) return cached;

    const coordStr = waypoints
      .map((w) => `${w.lon.toFixed(5)},${w.lat.toFixed(5)}`)
      .join(';');

    for (const endpoint of APP_CONFIG.osrmEndpoints) {
      try {
        const url = `${endpoint}/${coordStr}?overview=full&geometries=geojson&steps=true`;
        const data = await fetchJsonWithTimeout<OsrmRouteResponse>(url, {
          timeoutMs: APP_CONFIG.timeoutsMs.osrm,
        });

        const route = data.routes?.[0];
        if (data.code === 'Ok' && route?.legs && route.legs.length === waypoints.length - 1) {
          const segments: RouteSegment[] = route.legs.map((leg, idx) => {
            const geometry: Coordinates[] = [];
            for (const step of leg.steps ?? []) {
              for (const pair of step.geometry?.coordinates ?? []) {
                const pt = { lat: pair[1], lon: pair[0] };
                const prev = geometry[geometry.length - 1];
                if (!prev || prev.lat !== pt.lat || prev.lon !== pt.lon) {
                  geometry.push(pt);
                }
              }
            }
            if (geometry.length < 2) {
              geometry.push(waypoints[idx]!, waypoints[idx + 1]!);
            }
            const distanceMeters = Math.max(10, Math.round(leg.distance));
            // Пересчитываем по комфортному прогулочному темпу, если OSRM вернул авто-профиль
            const rawMinutes = Math.round(leg.duration / 60);
            const walkMinutes = Math.max(1, Math.round(distanceMeters / 75));
            const durationMinutes =
              rawMinutes > 0 && rawMinutes >= Math.round(walkMinutes * 0.6)
                ? rawMinutes
                : walkMinutes;

            return {
              fromIndex: idx,
              toIndex: idx + 1,
              distanceMeters,
              durationMinutes,
              geometry,
              source: 'osrm',
            };
          });

          await this.cache.set(key, segments, APP_CONFIG.cacheTtlMs.osrm);
          return segments;
        }
      } catch {
        // Пробуем следующий сервер или уходим в математический fallback
      }
    }

    return this.buildFallbackSegments(waypoints);
  }

  buildFallbackSegments(waypoints: Coordinates[]): RouteSegment[] {
    const segments: RouteSegment[] = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
      const from = waypoints[i]!;
      const to = waypoints[i + 1]!;
      const est = estimateWalkingSegment(from, to);
      segments.push({
        fromIndex: i,
        toIndex: i + 1,
        distanceMeters: est.distanceMeters,
        durationMinutes: est.durationMinutes,
        geometry: [from, to],
        source: 'fallback',
      });
    }
    return segments;
  }
}
