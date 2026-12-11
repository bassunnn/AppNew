import { describe, expect, it } from 'vitest';
import { LocalIntentParser } from './localIntentParser';

describe('LocalIntentParser', () => {
  const parser = new LocalIntentParser();

  it('разбирает запрос про кофе, книгу и японский ресторан', async () => {
    const intent = await parser.parse({
      query: 'хочу тему Кофе и книга, но ещё покушать в японском ресторане',
    });

    expect(intent.themeId).toBe('coffee_and_book');
    expect(intent.parserSource).toBe('local-nlu');
    expect(intent.extraSlots).toHaveLength(1);
    expect(intent.extraSlots[0]?.category).toBe('restaurant');
    expect(intent.extraSlots[0]?.cuisine).toBe('japanese');
  });

  it('извлекает компанию, длительность, рамен и одиночную прогулку', async () => {
    const intent = await parser.parse({
      query: 'спокойно погулять одному, кофе, книжный и рамен на пару часов',
    });

    expect(intent.themeId).toBe('coffee_and_book');
    expect(intent.company).toBe('solo');
    expect(intent.durationMinutes).toBe(135);
    expect(intent.extraSlots[0]?.cuisine).toBe('japanese');
  });

  it('учитывает ограничения без алкоголя и крытые места от дождя', async () => {
    const intent = await parser.parse({
      query: 'свидание с девушкой без алкоголя, идёт дождь, хочу места внутри и пиццу',
    });

    expect(intent.themeId).toBe('unconventional_date');
    expect(intent.company).toBe('date');
    expect(intent.excludeAlcohol).toBe(true);
    expect(intent.preferIndoor).toBe(true);
    expect(intent.extraSlots[0]?.cuisine).toBe('italian');
  });

  it('извлекает радиус и формат для бар-хоппинга с друзьями', async () => {
    const intent = await parser.parse({
      query: 'крафтовые бары с друзьями на час в радиусе 800 м',
    });

    expect(intent.themeId).toBe('craft_bar_hopping');
    expect(intent.company).toBe('friends');
    expect(intent.durationMinutes).toBe(60);
    expect(intent.radiusMeters).toBe(800);
  });

  it('даёт приоритет явным модификаторам UI над текстом', async () => {
    const intent = await parser.parse({
      themeId: 'street_art_hour',
      query: 'просто погулять',
      modifiers: {
        addFood: true,
        cuisine: 'georgian',
        noAlcohol: true,
        radiusMeters: 1200,
      },
    });

    expect(intent.themeId).toBe('street_art_hour');
    expect(intent.radiusMeters).toBe(1200);
    expect(intent.excludeAlcohol).toBe(true);
    expect(intent.extraSlots[0]?.cuisine).toBe('georgian');
  });
});
