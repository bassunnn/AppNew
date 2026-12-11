import { describe, expect, it } from 'vitest';
import type { Coordinates, RouteSegment, WeatherContext } from '@marshrut/shared';
import { buildApp } from '../app';
import type { IPoiProvider, RawPoi } from '../clients/overpass';
import type { IWalkingRouter } from '../clients/osrm';
import type { IWeatherProvider } from '../clients/weather';
import type { IMediaEnricher } from '../clients/wikimedia';
import { estimateWalkingSegment } from './geo';

const ORIGIN: Coordinates = { lat: 55.7601, lon: 37.6186 };

const MOCK_POIS: RawPoi[] = [
  {
    id: 'node/cafe-indie',
    name: 'Кооператив Чёрный',
    coordinates: { lat: 55.7615, lon: 37.621 },
    tags: {
      amenity: 'cafe',
      cuisine: 'coffee_shop',
      opening_hours: 'Mo-Su 08:00-22:00',
      website: 'https://chernyi.ru',
    },
  },
  {
    id: 'node/cafe-alt',
    name: 'Флоу Кофе',
    coordinates: { lat: 55.762, lon: 37.6225 },
    tags: { amenity: 'cafe', opening_hours: 'Mo-Su 08:00-22:00' },
  },
  {
    id: 'node/cafe-chain',
    name: 'Cofix',
    coordinates: { lat: 55.7604, lon: 37.619 },
    tags: { amenity: 'cafe', opening_hours: 'Mo-Su 07:00-23:00' },
  },
  {
    id: 'node/book-indie',
    name: 'Фаланстер',
    coordinates: { lat: 55.7632, lon: 37.6065 },
    tags: { shop: 'books', second_hand: 'yes', opening_hours: 'Mo-Su 11:00-21:00' },
  },
  {
    id: 'node/book-alt',
    name: 'Ходасевич',
    coordinates: { lat: 55.7622, lon: 37.638 },
    tags: { shop: 'books', opening_hours: 'Mo-Su 11:00-21:00' },
  },
  {
    id: 'node/park-1',
    name: 'Сад Эрмитаж',
    coordinates: { lat: 55.7706, lon: 37.609 },
    tags: { leisure: 'park', name: 'Сад Эрмитаж' },
  },
  {
    id: 'node/ramen-1',
    name: 'Ку Рамен',
    coordinates: { lat: 55.7652, lon: 37.6152 },
    tags: {
      amenity: 'restaurant',
      cuisine: 'japanese;ramen',
      opening_hours: 'Mo-Su 12:00-23:00',
      'addr:street': 'Улица Петровка',
      'addr:housenumber': '19',
    },
  },
  {
    id: 'node/ramen-chain',
    name: 'Тануки',
    coordinates: { lat: 55.761, lon: 37.618 },
    tags: { amenity: 'restaurant', cuisine: 'japanese', opening_hours: 'Mo-Su 11:00-23:00' },
  },
  {
    id: 'node/tea-1',
    name: 'Чайная высота',
    coordinates: { lat: 55.764, lon: 37.624 },
    tags: { amenity: 'cafe', cuisine: 'tea', opening_hours: 'Mo-Su 10:00-22:00' },
  },
  {
    id: 'node/tea-2',
    name: 'Нитка Чайная',
    coordinates: { lat: 55.763, lon: 37.628 },
    tags: { shop: 'tea', opening_hours: 'Mo-Su 10:00-21:00' },
  },
  {
    id: 'node/tea-3',
    name: 'Мойчай Клуб',
    coordinates: { lat: 55.765, lon: 37.631 },
    tags: { shop: 'tea', opening_hours: 'Mo-Su 11:00-22:00' },
  },
];

const mockPoiProvider: IPoiProvider = {
  async fetchNearbyPois() {
    return MOCK_POIS;
  },
};

const mockWalkingRouter: IWalkingRouter = {
  async buildSegments(waypoints): Promise<RouteSegment[]> {
    const out: RouteSegment[] = [];
    for (let i = 0; i < waypoints.length - 1; i++) {
      const est = estimateWalkingSegment(waypoints[i]!, waypoints[i + 1]!);
      out.push({
        fromIndex: i,
        toIndex: i + 1,
        distanceMeters: est.distanceMeters,
        durationMinutes: est.durationMinutes,
        geometry: [waypoints[i]!, waypoints[i + 1]!],
        source: 'fallback',
      });
    }
    return out;
  },
};

const sunnyWeather: WeatherContext = {
  temperatureC: 19,
  precipitationMm: 0,
  windSpeedKmh: 8,
  weatherCode: 1,
  conditionLabel: 'Переменная облачность',
  isBadWeather: false,
};

const mockWeatherProvider: IWeatherProvider = {
  async getCurrentWeather() {
    return sunnyWeather;
  },
};

const mockMediaEnricher: IMediaEnricher = {
  async enrichFromOsmTags() {
    return {};
  },
};

describe('RouteBuilder + HTTP API', () => {
  it('собирает маршрут «Кофе и книга» + японский ресторан без сетей и позволяет заменить одну точку', async () => {
    const app = await buildApp({
      poiProvider: mockPoiProvider,
      walkingRouter: mockWalkingRouter,
      weatherProvider: mockWeatherProvider,
      mediaEnricher: mockMediaEnricher,
    });

    const genRes = await app.inject({
      method: 'POST',
      url: '/api/routes/generate',
      payload: {
        origin: ORIGIN,
        originLabel: 'м. Трубная',
        query: 'хочу кофе и книгу, и ещё покушать в японском ресторане',
        clientTimeIso: '2026-06-15T14:00:00.000Z',
      },
    });

    expect(genRes.statusCode).toBe(200);
    const route = genRes.json();
    expect(route.themeId).toBe('coffee_and_book');
    expect(route.stops).toHaveLength(4);
    expect(route.stops.map((s: { id: string }) => s.id)).toContain('node/cafe-indie');
    expect(route.stops.map((s: { id: string }) => s.id)).toContain('node/book-indie');
    expect(route.stops.map((s: { id: string }) => s.id)).toContain('node/ramen-1');
    // Массовые сети не должны победить независимые места
    expect(route.stops.map((s: { id: string }) => s.id)).not.toContain('node/cafe-chain');
    expect(route.stops.map((s: { id: string }) => s.id)).not.toContain('node/ramen-chain');
    expect(route.segments).toHaveLength(4);

    // Заменяем первую кофейню (индекс 0) без сброса остальных точек
    const cafeIdx = route.stops.findIndex((s: { id: string }) => s.id === 'node/cafe-indie');
    const replaceRes = await app.inject({
      method: 'POST',
      url: '/api/routes/replace-stop',
      payload: {
        origin: ORIGIN,
        originLabel: 'м. Трубная',
        parsedIntent: route.parsedIntent,
        currentStops: route.stops,
        stopIndex: cafeIdx,
        excludedIds: ['node/cafe-indie'],
        clientTimeIso: '2026-06-15T14:00:00.000Z',
      },
    });

    expect(replaceRes.statusCode).toBe(200);
    const replaced = replaceRes.json();
    expect(replaced.replacedStopId).toBe('node/cafe-indie');
    expect(replaced.newStopId).toBe('node/cafe-alt');
    expect(replaced.route.stops[cafeIdx].id).toBe('node/cafe-alt');
    // Остальные точки остались прежними
    expect(replaced.route.stops.map((s: { id: string }) => s.id)).toContain('node/book-indie');
    expect(replaced.route.stops.map((s: { id: string }) => s.id)).toContain('node/ramen-1');

    await app.close();
  });

  it('заменяет алкогольные слоты при модификаторе без алкоголя', async () => {
    const app = await buildApp({
      poiProvider: mockPoiProvider,
      walkingRouter: mockWalkingRouter,
      weatherProvider: mockWeatherProvider,
      mediaEnricher: mockMediaEnricher,
    });

    const genRes = await app.inject({
      method: 'POST',
      url: '/api/routes/generate',
      payload: {
        origin: ORIGIN,
        themeId: 'craft_bar_hopping',
        modifiers: { noAlcohol: true },
        clientTimeIso: '2026-06-15T15:00:00.000Z',
      },
    });

    expect(genRes.statusCode).toBe(200);
    const route = genRes.json();
    expect(route.notices.some((n: string) => n.includes('без алкоголя'))).toBe(true);
    expect(route.stops.every((s: { category: string }) => s.category !== 'craft_bar')).toBe(true);

    await app.close();
  });
});
