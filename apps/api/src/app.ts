import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import { LayeredCache } from './cache/layeredCache';
import { GeocoderClient } from './clients/geocoder';
import { OsrmClient, type IWalkingRouter } from './clients/osrm';
import { OverpassClient, type IPoiProvider } from './clients/overpass';
import { WeatherClient, type IWeatherProvider } from './clients/weather';
import { WikimediaClient, type IMediaEnricher } from './clients/wikimedia';
import { APP_CONFIG } from './config';
import { RouteBuilder } from './engine/routeBuilder';
import { LocalIntentParser } from './nlu/localIntentParser';
import type { IIntentParser } from './nlu/types';
import { registerGeocodeRoutes } from './routes/geocode';
import { registerRouteEndpoints } from './routes/route';
import { registerThemeRoutes } from './routes/themes';

export interface AppDependencies {
  cache?: LayeredCache;
  poiProvider?: IPoiProvider;
  walkingRouter?: IWalkingRouter;
  weatherProvider?: IWeatherProvider;
  mediaEnricher?: IMediaEnricher;
  geocoder?: GeocoderClient;
  intentParser?: IIntentParser;
}

export async function buildApp(customDeps: AppDependencies = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false,
  });

  await app.register(cors, {
    origin: true,
  });

  const cache =
    customDeps.cache ??
    new LayeredCache({
      maxMemoryEntries: 600,
      diskDir: APP_CONFIG.cacheDir,
    });

  const poiProvider = customDeps.poiProvider ?? new OverpassClient(cache);
  const walkingRouter = customDeps.walkingRouter ?? new OsrmClient(cache);
  const weatherProvider = customDeps.weatherProvider ?? new WeatherClient(cache);
  const mediaEnricher = customDeps.mediaEnricher ?? new WikimediaClient(cache);
  const geocoder = customDeps.geocoder ?? new GeocoderClient(cache);
  const intentParser = customDeps.intentParser ?? new LocalIntentParser();

  const routeBuilder = new RouteBuilder({
    poiProvider,
    walkingRouter,
    weatherProvider,
    mediaEnricher,
  });

  app.get('/health', async () => ({
    status: 'ok',
    service: 'marshrut-api',
    timestamp: new Date().toISOString(),
  }));

  await registerThemeRoutes(app);
  await registerGeocodeRoutes(app, geocoder);
  await registerRouteEndpoints(app, { intentParser, routeBuilder });

  return app;
}
