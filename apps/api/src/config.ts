import path from 'node:path';

export const APP_CONFIG = {
  port: Number(process.env.PORT ?? 3001),
  host: process.env.HOST ?? '0.0.0.0',
  userAgent: 'MarshrutCityGuide/0.1 (non-commercial walking guide; contact: local-dev@marshrut.app)',
  cacheDir: process.env.CACHE_DIR ?? path.resolve(process.cwd(), '.cache'),
  overpassMirrors: [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
  ],
  osmApiFallbackEndpoint: 'https://api.openstreetmap.org/api/0.6/map.json',
  osrmEndpoints: [
    'https://routing.openstreetmap.de/routed-foot/route/v1/foot',
    'https://router.project-osrm.org/route/v1/foot',
  ],
  photonEndpoint: 'https://photon.komoot.io/api',
  nominatimEndpoint: 'https://nominatim.openstreetmap.org',
  openMeteoEndpoint: 'https://api.open-meteo.com/v1/forecast',
  timeoutsMs: {
    overpass: 14_000,
    osrm: 5_000,
    weather: 4_000,
    geocode: 5_000,
    wikimedia: 2_500,
  },
  cacheTtlMs: {
    overpass: 18 * 60 * 60 * 1000,   // 18 часов
    weather: 20 * 60 * 1000,         // 20 минут
    geocode: 24 * 60 * 60 * 1000,    // 24 часа
    wikimedia: 7 * 24 * 60 * 60 * 1000, // 7 дней
    osrm: 6 * 60 * 60 * 1000,        // 6 часов
  },
} as const;
