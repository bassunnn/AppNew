import type { Coordinates, WeatherContext } from '@marshrut/shared';
import type { LayeredCache } from '../cache/layeredCache';
import { APP_CONFIG } from '../config';
import { geoCellKey } from '../engine/geo';
import { fetchJsonWithTimeout } from './http';

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    precipitation?: number;
    weather_code?: number;
    wind_speed_10m?: number;
  };
  daily?: {
    sunset?: string[];
  };
}

export interface IWeatherProvider {
  getCurrentWeather(coords: Coordinates): Promise<WeatherContext | null>;
}

function describeWeatherCode(code: number): { label: string; precipitationAlert: boolean } {
  if (code === 0) return { label: 'Ясно', precipitationAlert: false };
  if (code === 1 || code === 2) return { label: 'Переменная облачность', precipitationAlert: false };
  if (code === 3) return { label: 'Пасмурно', precipitationAlert: false };
  if (code === 45 || code === 48) return { label: 'Туман', precipitationAlert: false };
  if (code >= 51 && code <= 57) return { label: 'Морось', precipitationAlert: true };
  if (code >= 61 && code <= 67) return { label: 'Дождь', precipitationAlert: true };
  if (code >= 71 && code <= 77) return { label: 'Снег', precipitationAlert: true };
  if (code >= 80 && code <= 82) return { label: 'Ливень', precipitationAlert: true };
  if (code >= 85 && code <= 86) return { label: 'Снегопад', precipitationAlert: true };
  if (code >= 95) return { label: 'Гроза', precipitationAlert: true };
  return { label: 'Умеренная погода', precipitationAlert: false };
}

export class WeatherClient implements IWeatherProvider {
  constructor(private readonly cache: LayeredCache) {}

  async getCurrentWeather(coords: Coordinates): Promise<WeatherContext | null> {
    const key = `weather:v1:${geoCellKey(coords, 0.05)}`;
    const cached = await this.cache.get<WeatherContext>(key);
    if (cached) return cached;

    try {
      const url =
        `${APP_CONFIG.openMeteoEndpoint}` +
        `?latitude=${coords.lat.toFixed(4)}&longitude=${coords.lon.toFixed(4)}` +
        `&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m` +
        `&daily=sunset&timezone=auto&forecast_days=1`;

      const data = await fetchJsonWithTimeout<OpenMeteoResponse>(url, {
        timeoutMs: APP_CONFIG.timeoutsMs.weather,
      });

      const current = data.current;
      if (!current || typeof current.temperature_2m !== 'number') {
        return null;
      }

      const temperatureC = Math.round(current.temperature_2m);
      const feelsLikeC =
        typeof current.apparent_temperature === 'number'
          ? Math.round(current.apparent_temperature)
          : undefined;
      const precipitationMm = Number((current.precipitation ?? 0).toFixed(1));
      const windSpeedKmh = Math.round(current.wind_speed_10m ?? 0);
      const weatherCode = Math.round(current.weather_code ?? 0);
      const { label, precipitationAlert } = describeWeatherCode(weatherCode);

      const isCold = temperatureC <= -10;
      const isWindy = windSpeedKmh >= 36;
      const isWet = precipitationAlert || precipitationMm >= 0.3;
      const isBadWeather = isWet || isCold || isWindy;

      let advisoryBanner: string | undefined;
      if (isWet) {
        advisoryBanner = `Сейчас ${label.toLowerCase()} (${temperatureC > 0 ? '+' : ''}${temperatureC}°C) — сделали акцент на уютные места внутри`;
      } else if (isCold) {
        advisoryBanner = `На улице морозно (${temperatureC}°C) — отдали приоритет тёплым крытым точкам`;
      } else if (isWindy) {
        advisoryBanner = `Сильный ветер (${windSpeedKmh} км/ч) — лучше делать короткие переходы между тёплыми местами`;
      }

      const weather: WeatherContext = {
        temperatureC,
        feelsLikeC,
        precipitationMm,
        windSpeedKmh,
        weatherCode,
        conditionLabel: label,
        isBadWeather,
        sunsetIso: data.daily?.sunset?.[0],
        advisoryBanner,
      };

      await this.cache.set(key, weather, APP_CONFIG.cacheTtlMs.weather);
      return weather;
    } catch {
      // Падение погоды никогда не ломает построение маршрута
      return null;
    }
  }
}
