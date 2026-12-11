import { describe, expect, it } from 'vitest';
import { isMassChain } from '@marshrut/shared';
import type { RawPoi } from '../clients/overpass';
import { evaluateOpeningHours } from './openingHours';
import { scoreCandidate } from './scoring';

const MOSCOW_CENTER = { lat: 55.7558, lon: 37.6173 };

describe('Анти-сети и скоринг', () => {
  it('распознаёт массовые сети РФ и не трогает независимые места', () => {
    expect(isMassChain({ name: 'Шоколадница' })).toBe(true);
    expect(isMassChain({ name: 'Cofix', amenity: 'cafe' })).toBe(true);
    expect(isMassChain({ name: 'Читай-город', shop: 'books' })).toBe(true);
    expect(isMassChain({ name: 'Человек и Пароход', amenity: 'cafe' })).toBe(false);
    expect(isMassChain({ name: 'Фаланстер', shop: 'books' })).toBe(false);
  });

  it('поднимает независимую открытую кофейню выше сетевой и закрытой', () => {
    const midday = new Date('2026-06-15T12:00:00+03:00');
    const indieOpen: RawPoi = {
      id: 'node/1',
      name: 'Сварщица Екатерина',
      coordinates: { lat: 55.758, lon: 37.619 },
      tags: {
        amenity: 'cafe',
        opening_hours: 'Mo-Su 08:00-22:00',
        website: 'https://example.ru',
        outdoor_seating: 'yes',
      },
    };
    const chainOpen: RawPoi = {
      id: 'node/2',
      name: 'Шоколадница',
      coordinates: { lat: 55.758, lon: 37.619 },
      tags: {
        amenity: 'cafe',
        opening_hours: 'Mo-Su 08:00-23:00',
      },
    };
    const indieClosed: RawPoi = {
      id: 'node/3',
      name: 'Ночной Кофе',
      coordinates: { lat: 55.758, lon: 37.619 },
      tags: {
        amenity: 'cafe',
        opening_hours: 'Mo-Su 18:00-23:00',
      },
    };

    const sIndie = scoreCandidate(indieOpen, {
      anchor: MOSCOW_CENTER,
      origin: MOSCOW_CENTER,
      maxRadiusMeters: 1500,
      category: 'cafe',
      preferIndoor: false,
      isBadWeather: false,
      atDate: midday,
    });
    const sChain = scoreCandidate(chainOpen, {
      anchor: MOSCOW_CENTER,
      origin: MOSCOW_CENTER,
      maxRadiusMeters: 1500,
      category: 'cafe',
      preferIndoor: false,
      isBadWeather: false,
      atDate: midday,
    });
    const sClosed = scoreCandidate(indieClosed, {
      anchor: MOSCOW_CENTER,
      origin: MOSCOW_CENTER,
      maxRadiusMeters: 1500,
      category: 'cafe',
      preferIndoor: false,
      isBadWeather: false,
      atDate: midday,
    });

    expect(sIndie.isChain).toBe(false);
    expect(sChain.isChain).toBe(true);
    expect(sIndie.score).toBeGreaterThan(sChain.score);
    expect(sIndie.score).toBeGreaterThan(sClosed.score);
  });
});

describe('evaluateOpeningHours', () => {
  it('честно возвращает unknown при отсутствии opening_hours', () => {
    const res = evaluateOpeningHours(undefined, MOSCOW_CENTER, new Date());
    expect(res.status).toBe('unknown');
    expect(res.label).toBe('Часы работы не указаны');
  });

  it('корректно определяет 24/7 и рабочие/нерабочие часы', () => {
    const res24 = evaluateOpeningHours('24/7', MOSCOW_CENTER, new Date());
    expect(res24.status).toBe('open');

    const noon = new Date('2026-06-15T12:00:00+03:00');
    const night = new Date('2026-06-15T03:00:00+03:00');
    expect(evaluateOpeningHours('Mo-Su 09:00-21:00', MOSCOW_CENTER, noon).status).toBe('open');
    expect(evaluateOpeningHours('Mo-Su 09:00-21:00', MOSCOW_CENTER, night).status).toBe('closed');
  });
});
