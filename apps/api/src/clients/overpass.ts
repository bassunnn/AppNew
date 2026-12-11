import type { Coordinates } from '@marshrut/shared';
import type { LayeredCache } from '../cache/layeredCache';
import { APP_CONFIG } from '../config';
import { geoCellKey, haversineMeters } from '../engine/geo';
import { fetchJsonWithTimeout } from './http';

export interface RawPoi {
  id: string;
  name: string;
  coordinates: Coordinates;
  tags: Record<string, string>;
}

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  nodes?: number[];
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
}

const RELEVANT_AMENITIES = new Set([
  'cafe',
  'restaurant',
  'bar',
  'pub',
  'arts_centre',
  'library',
]);
const RELEVANT_SHOPS = new Set(['books', 'coffee', 'bakery', 'pastry', 'tea', 'wine']);
const RELEVANT_LEISURE = new Set(['park', 'garden']);
const RELEVANT_TOURISM = new Set(['artwork', 'gallery', 'museum', 'viewpoint']);

function isRelevantPoiTags(tags: Record<string, string>): boolean {
  if (tags.amenity && RELEVANT_AMENITIES.has(tags.amenity)) return true;
  if (tags.shop && RELEVANT_SHOPS.has(tags.shop)) return true;
  if (tags.leisure && RELEVANT_LEISURE.has(tags.leisure) && tags.name) return true;
  if (tags.tourism && RELEVANT_TOURISM.has(tags.tourism)) return true;
  if (tags.historic === 'monument' && tags.name) return true;
  return false;
}

export interface IPoiProvider {
  fetchNearbyPois(center: Coordinates, radiusMeters: number): Promise<RawPoi[]>;
}

function buildCombinedOverpassQuery(center: Coordinates, radiusMeters: number): string {
  const r = Math.min(Math.max(Math.round(radiusMeters), 500), 3000);
  const around = `around:${r},${center.lat.toFixed(5)},${center.lon.toFixed(5)}`;

  return `
[out:json][timeout:12];
(
  nw["amenity"~"^(cafe|restaurant|bar|pub|arts_centre|library)$"](${around});
  nw["shop"~"^(books|coffee|bakery|pastry|tea|wine)$"](${around});
  nw["leisure"~"^(park|garden)$"]["name"](${around});
  nw["tourism"~"^(artwork|gallery|museum|viewpoint)$"](${around});
  nw["historic"="monument"]["name"](${around});
);
out center tags 450;
`.trim();
}

function extractPoiName(tags: Record<string, string>): string | null {
  const raw = tags['name:ru'] ?? tags.name ?? tags['name:en'] ?? tags.alt_name;
  if (raw && raw.trim().length > 0) {
    return raw.trim();
  }
  // Для стрит-арта / смотровых допускаем аккуратное имя из тегов описания/художника
  if (tags.tourism === 'artwork') {
    const artist = tags.artist_name ?? tags['artist_name:ru'];
    if (artist) return `Арт-объект (${artist})`;
    if (tags.artwork_type === 'mural') return 'Городской мурал';
    if (tags.artwork_type === 'graffiti') return 'Уличное граффити';
    return 'Уличный арт-объект';
  }
  if (tags.tourism === 'viewpoint') {
    return 'Смотровая точка';
  }
  return null;
}

export class OverpassClient implements IPoiProvider {
  constructor(private readonly cache: LayeredCache) {}

  async fetchNearbyPois(center: Coordinates, radiusMeters: number): Promise<RawPoi[]> {
    // Округляем радиус вверх до ближайших 500 м (от 1500 м), чтобы кэш переиспользовался при replaceStop
    const queryRadius = Math.max(radiusMeters, 1500);
    const cellKey = `overpass:v2:${geoCellKey(center)}:r${Math.ceil(queryRadius / 500) * 500}`;

    const cached = await this.cache.get<RawPoi[]>(cellKey);
    if (cached) {
      return cached.filter((poi) => haversineMeters(center, poi.coordinates) <= radiusMeters + 150);
    }

    const query = buildCombinedOverpassQuery(center, queryRadius);
    let lastError: unknown = null;

    for (const mirror of APP_CONFIG.overpassMirrors) {
      try {
        const body = `data=${encodeURIComponent(query)}`;
        const data = await fetchJsonWithTimeout<OverpassResponse>(mirror, {
          method: 'POST',
          body,
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          },
          timeoutMs: APP_CONFIG.timeoutsMs.overpass,
        });

        if (!Array.isArray(data.elements)) {
          throw new Error('Unexpected Overpass payload');
        }

        const normalized = this.normalizeElements(data.elements);
        await this.cache.set(cellKey, normalized, APP_CONFIG.cacheTtlMs.overpass);
        return normalized.filter(
          (poi) => haversineMeters(center, poi.coordinates) <= radiusMeters + 150
        );
      } catch (err) {
        lastError = err;
      }
    }

    // Fallback на официальный OpenStreetMap API v0.6 map.json при перегрузке зеркал Overpass
    try {
      const normalized = await this.fetchViaOsmMapFallback(center);
      if (normalized.length > 0) {
        await this.cache.set(cellKey, normalized, APP_CONFIG.cacheTtlMs.overpass);
        return normalized.filter(
          (poi) => haversineMeters(center, poi.coordinates) <= radiusMeters + 150
        );
      }
    } catch (err) {
      lastError = err;
    }

    throw new Error(
      `Не удалось получить точки интереса из OpenStreetMap (Overpass): ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`
    );
  }

  private async fetchViaOsmMapFallback(center: Coordinates): Promise<RawPoi[]> {
    // Компактный bbox (~900 м × 900 м), укладывающийся в лимиты OSM API v0.6
    const dLat = 0.0042;
    const dLon = 0.0068;
    const minLon = (center.lon - dLon).toFixed(5);
    const minLat = (center.lat - dLat).toFixed(5);
    const maxLon = (center.lon + dLon).toFixed(5);
    const maxLat = (center.lat + dLat).toFixed(5);

    const url = `${APP_CONFIG.osmApiFallbackEndpoint}?bbox=${minLon},${minLat},${maxLon},${maxLat}`;
    const data = await fetchJsonWithTimeout<OverpassResponse>(url, {
      timeoutMs: APP_CONFIG.timeoutsMs.overpass,
    });

    const elements = data.elements ?? [];
    const nodeCoords = new Map<number, Coordinates>();
    for (const el of elements) {
      if (el.type === 'node' && el.lat !== undefined && el.lon !== undefined) {
        nodeCoords.set(el.id, { lat: el.lat, lon: el.lon });
      }
    }

    const withCenters: OverpassElement[] = [];
    for (const el of elements) {
      if (!el.tags || !isRelevantPoiTags(el.tags)) continue;
      if (el.type === 'node') {
        withCenters.push(el);
      } else if (el.type === 'way' && el.nodes && el.nodes.length > 0) {
        let sumLat = 0;
        let sumLon = 0;
        let count = 0;
        for (const nid of el.nodes) {
          const c = nodeCoords.get(nid);
          if (c) {
            sumLat += c.lat;
            sumLon += c.lon;
            count++;
          }
        }
        if (count > 0) {
          withCenters.push({
            ...el,
            center: { lat: sumLat / count, lon: sumLon / count },
          });
        }
      }
    }

    return this.normalizeElements(withCenters);
  }

  private normalizeElements(elements: OverpassElement[]): RawPoi[] {
    const seen = new Set<string>();
    const pois: RawPoi[] = [];

    for (const el of elements) {
      const lat = el.lat ?? el.center?.lat;
      const lon = el.lon ?? el.center?.lon;
      if (lat === undefined || lon === undefined || !el.tags) continue;

      const name = extractPoiName(el.tags);
      if (!name) continue;

      const id = `${el.type}/${el.id}`;
      if (seen.has(id)) continue;
      seen.add(id);

      pois.push({
        id,
        name,
        coordinates: { lat, lon },
        tags: el.tags,
      });
    }

    return pois;
  }
}
