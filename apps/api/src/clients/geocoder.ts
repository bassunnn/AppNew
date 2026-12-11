import type { Coordinates, GeocodeResult } from '@marshrut/shared';
import type { LayeredCache } from '../cache/layeredCache';
import { APP_CONFIG } from '../config';
import { fetchJsonWithTimeout } from './http';

interface PhotonResponse {
  features?: Array<{
    geometry?: { coordinates?: [number, number] };
    properties?: {
      osm_id?: number;
      osm_type?: string;
      osm_key?: string;
      osm_value?: string;
      name?: string;
      street?: string;
      housenumber?: string;
      district?: string;
      city?: string;
      state?: string;
      country?: string;
    };
  }>;
}

interface NominatimItem {
  place_id: number;
  lat: string;
  lon: string;
  display_name: string;
  class?: string;
  type?: string;
  name?: string;
  address?: {
    road?: string;
    house_number?: string;
    suburb?: string;
    city_district?: string;
    city?: string;
    town?: string;
    station?: string;
    subway?: string;
  };
}

function detectKind(osmKey?: string, osmValue?: string, label?: string): GeocodeResult['kind'] {
  const lower = (label ?? '').toLowerCase();
  if (
    osmValue === 'subway' ||
    osmValue === 'station' ||
    osmKey === 'railway' ||
    lower.includes('метро') ||
    lower.includes('ст. м.')
  ) {
    return 'metro';
  }
  if (osmValue === 'suburb' || osmValue === 'district' || osmValue === 'quarter' || osmValue === 'city') {
    return 'district';
  }
  if (osmKey === 'highway' || osmKey === 'place' || osmValue === 'house') {
    return 'address';
  }
  return 'place';
}

export class GeocoderClient {
  constructor(private readonly cache: LayeredCache) {}

  async search(query: string, bias?: Coordinates): Promise<GeocodeResult[]> {
    const trimmed = query.trim();
    if (trimmed.length < 2) return [];

    const cacheKey = `geocode:search:v1:${trimmed.toLowerCase()}:${
      bias ? `${bias.lat.toFixed(1)},${bias.lon.toFixed(1)}` : 'none'
    }`;
    const cached = await this.cache.get<GeocodeResult[]>(cacheKey);
    if (cached) return cached;

    let results = await this.searchPhoton(trimmed, bias);
    if (results.length === 0) {
      results = await this.searchNominatim(trimmed);
    }

    if (results.length > 0) {
      await this.cache.set(cacheKey, results, APP_CONFIG.cacheTtlMs.geocode);
    }
    return results;
  }

  async reverse(coords: Coordinates): Promise<string | null> {
    const cacheKey = `geocode:rev:v1:${coords.lat.toFixed(4)},${coords.lon.toFixed(4)}`;
    const cached = await this.cache.get<string>(cacheKey);
    if (cached) return cached;

    try {
      const url =
        `${APP_CONFIG.nominatimEndpoint}/reverse?format=jsonv2` +
        `&lat=${coords.lat.toFixed(5)}&lon=${coords.lon.toFixed(5)}&accept-language=ru`;
      const data = await fetchJsonWithTimeout<NominatimItem>(url, {
        timeoutMs: APP_CONFIG.timeoutsMs.geocode,
      });

      const addr = data.address;
      const parts: string[] = [];
      if (addr?.road) {
        parts.push(addr.house_number ? `${addr.road}, ${addr.house_number}` : addr.road);
      } else if (data.name) {
        parts.push(data.name);
      }
      const area = addr?.suburb ?? addr?.city_district ?? addr?.city ?? addr?.town;
      if (area) parts.push(area);

      const label = parts.length > 0 ? parts.join(', ') : data.display_name.split(',').slice(0, 2).join(', ');
      if (label) {
        await this.cache.set(cacheKey, label, APP_CONFIG.cacheTtlMs.geocode);
        return label;
      }
      return null;
    } catch {
      return null;
    }
  }

  private async searchPhoton(query: string, bias?: Coordinates): Promise<GeocodeResult[]> {
    try {
      const params = new URLSearchParams({
        q: query,
        lang: 'default',
        limit: '7',
      });
      if (bias) {
        params.set('lat', bias.lat.toFixed(4));
        params.set('lon', bias.lon.toFixed(4));
      }

      const data = await fetchJsonWithTimeout<PhotonResponse>(
        `${APP_CONFIG.photonEndpoint}?${params.toString()}`,
        { timeoutMs: APP_CONFIG.timeoutsMs.geocode }
      );

      const results: GeocodeResult[] = [];
      for (const feature of data.features ?? []) {
        const coords = feature.geometry?.coordinates;
        const props = feature.properties;
        if (!coords || !props) continue;

        const mainParts = [props.name, props.street, props.housenumber].filter(Boolean);
        const label = mainParts.length > 0 ? Array.from(new Set(mainParts)).join(', ') : props.city;
        if (!label) continue;

        const subParts = [props.district, props.city, props.country].filter(
          (v) => v && v !== label
        );
        const kind = detectKind(props.osm_key, props.osm_value, label);

        results.push({
          id: `photon:${props.osm_type ?? 'n'}:${props.osm_id ?? results.length}`,
          label,
          sublabel: subParts.length > 0 ? subParts.join(', ') : undefined,
          kind,
          coordinates: { lat: coords[1], lon: coords[0] },
        });
      }
      return results;
    } catch {
      return [];
    }
  }

  private async searchNominatim(query: string): Promise<GeocodeResult[]> {
    try {
      const params = new URLSearchParams({
        format: 'jsonv2',
        q: query,
        'accept-language': 'ru',
        limit: '7',
        addressdetails: '1',
      });

      const data = await fetchJsonWithTimeout<NominatimItem[]>(
        `${APP_CONFIG.nominatimEndpoint}/search?${params.toString()}`,
        { timeoutMs: APP_CONFIG.timeoutsMs.geocode }
      );

      return data.map((item) => {
        const parts = item.display_name.split(',').map((s) => s.trim());
        const label = item.name || parts[0] || item.display_name;
        const sublabel = parts.slice(1, 3).join(', ') || undefined;
        return {
          id: `nom:${item.place_id}`,
          label,
          sublabel,
          kind: detectKind(item.class, item.type, label),
          coordinates: {
            lat: Number(item.lat),
            lon: Number(item.lon),
          },
        };
      });
    } catch {
      return [];
    }
  }
}
