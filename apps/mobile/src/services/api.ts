import { Platform } from 'react-native';
import type {
  Coordinates,
  GeneratedRoute,
  GeocodeResult,
  ReplaceStopRequest,
  ReplaceStopResponse,
  RouteGenerateRequest,
  ThemeSummary,
} from '@marshrut/shared';

function resolveApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.replace(/\/+$/, '');
  }
  if (Platform.OS === 'android') {
    return 'http://10.0.2.2:3001';
  }
  return 'http://localhost:3001';
}

export const API_BASE_URL = resolveApiBaseUrl();

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const payload = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(payload.error ?? `Ошибка сервера (${response.status})`);
  }
  return payload;
}

export async function fetchThemes(): Promise<{
  themes: ThemeSummary[];
  cuisines: Array<{ id: string; label: string; chipLabel: string }>;
}> {
  return requestJson('/api/themes');
}

export async function searchLocations(
  query: string,
  bias?: Coordinates
): Promise<GeocodeResult[]> {
  const params = new URLSearchParams({ q: query });
  if (bias) {
    params.set('lat', String(bias.lat));
    params.set('lon', String(bias.lon));
  }
  const data = await requestJson<{ results: GeocodeResult[] }>(
    `/api/geocode/search?${params.toString()}`
  );
  return data.results;
}

export async function reverseGeocode(coords: Coordinates): Promise<string | null> {
  const params = new URLSearchParams({
    lat: String(coords.lat),
    lon: String(coords.lon),
  });
  const data = await requestJson<{ label: string | null }>(
    `/api/geocode/reverse?${params.toString()}`
  );
  return data.label;
}

export async function generateRouteApi(
  payload: RouteGenerateRequest
): Promise<GeneratedRoute> {
  return requestJson<GeneratedRoute>('/api/routes/generate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function replaceStopApi(
  payload: ReplaceStopRequest
): Promise<ReplaceStopResponse> {
  return requestJson<ReplaceStopResponse>('/api/routes/replace-stop', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
