import {
  CATEGORY_META,
  getCuisineById,
  isMassChain,
  type Coordinates,
  type CuisineType,
  type SlotCategory,
} from '@marshrut/shared';
import type { RawPoi } from '../clients/overpass';
import { haversineMeters } from './geo';
import { evaluateOpeningHours, type OpeningEvaluation } from './openingHours';

export interface ScoredCandidate {
  poi: RawPoi;
  category: SlotCategory;
  score: number;
  isChain: boolean;
  isIndoor: boolean;
  opening: OpeningEvaluation;
  cuisineMatched: boolean;
  tagsRu: string[];
  address?: string;
}

export function matchesCategory(poi: RawPoi, category: SlotCategory): boolean {
  const tags = poi.tags;
  const meta = CATEGORY_META[category];

  for (const clause of meta.osmQueries) {
    const clauseMatched = clause.every((rule) => {
      const val = tags[rule.key];
      if (val === undefined) return false;
      if (!rule.value) return true;
      if (rule.regex) {
        return new RegExp(`^(${rule.value})$`, 'i').test(val);
      }
      return val.toLowerCase() === rule.value.toLowerCase();
    });
    if (clauseMatched) return true;
  }

  return false;
}

export function matchesCuisine(poi: RawPoi, cuisine: CuisineType | undefined): boolean {
  if (!cuisine || cuisine === 'any') return true;
  const def = getCuisineById(cuisine);
  const rawCuisine = (poi.tags.cuisine ?? '').toLowerCase();
  const rawName = (poi.name + ' ' + (poi.tags.description ?? '')).toLowerCase().replace(/ё/g, 'е');

  for (const osmVal of def.osmValues) {
    if (rawCuisine.includes(osmVal)) return true;
  }
  for (const kw of def.keywords) {
    if (rawName.includes(kw.replace(/ё/g, 'е'))) return true;
  }
  return false;
}

export function formatOsmAddress(tags: Record<string, string>): string | undefined {
  const street = tags['addr:street'] ?? tags['addr:place'];
  const house = tags['addr:housenumber'];
  if (street && house) return `${street}, ${house}`;
  if (street) return street;
  if (tags['addr:full']) return tags['addr:full'];
  return undefined;
}

export function extractHumanTags(tags: Record<string, string>, category: SlotCategory): string[] {
  const result: string[] = [];

  if (tags.cuisine) {
    const first = tags.cuisine.split(';')[0]?.trim().toLowerCase();
    const map: Record<string, string> = {
      japanese: 'Японская кухня',
      ramen: 'Рамен',
      sushi: 'Суши',
      italian: 'Итальянская кухня',
      pizza: 'Пицца',
      georgian: 'Грузинская кухня',
      asian: 'Азиатская кухня',
      chinese: 'Китайская кухня',
      vietnamese: 'Вьетнамская кухня',
      korean: 'Корейская кухня',
      russian: 'Русская кухня',
      european: 'Европейская кухня',
      french: 'Французская кухня',
      coffee_shop: 'Кофе',
      tea: 'Чай',
      bakery: 'Выпечка',
      burger: 'Бургеры',
      vegetarian: 'Вегетарианское',
      vegan: 'Веган',
    };
    if (first && map[first]) {
      result.push(map[first]!);
    }
  }

  if (tags.craft_beer === 'yes' || tags['drink:craft_beer'] === 'yes') {
    result.push('Крафтовое пиво');
  }
  if (tags['drink:wine'] === 'yes' || category === 'wine_bar') {
    result.push('Винная карта');
  }
  if (tags.second_hand === 'yes' || tags.second_hand === 'only') {
    result.push('Букинистика');
  }
  if (tags.artwork_type === 'mural') result.push('Мурал');
  if (tags.artwork_type === 'graffiti') result.push('Граффити');
  if (tags.outdoor_seating === 'yes') result.push('Летняя веранда');
  if (tags.internet_access === 'wlan' || tags.internet_access === 'yes') {
    result.push('Wi-Fi');
  }
  if (tags['diet:vegetarian'] === 'yes' || tags['diet:vegan'] === 'yes') {
    result.push('Вег-опции');
  }
  if (tags.wheelchair === 'yes') {
    result.push('Безбарьерный вход');
  }
  if (tags.wikidata || tags.wikipedia) {
    result.push('Знаковое место');
  }

  return Array.from(new Set(result)).slice(0, 4);
}

export interface ScoreOptions {
  anchor: Coordinates;
  origin: Coordinates;
  maxRadiusMeters: number;
  category: SlotCategory;
  cuisine?: CuisineType;
  preferKeywords?: string[];
  preferIndoor: boolean;
  isBadWeather: boolean;
  atDate: Date;
}

export function scoreCandidate(poi: RawPoi, options: ScoreOptions): ScoredCandidate {
  const meta = CATEGORY_META[options.category];
  const tags = poi.tags;
  const isChain = isMassChain({ ...tags, name: tags.name ?? poi.name });
  const opening = evaluateOpeningHours(tags.opening_hours, poi.coordinates, options.atDate);
  const cuisineMatched = matchesCuisine(poi, options.cuisine);

  let score = 50;

  // 1. Анти-сетевая эвристика
  if (isChain) {
    score -= 45;
  } else {
    score += 10;
  }

  // 2. Часы работы «прямо сейчас»
  if (opening.status === 'open') {
    score += 22;
  } else if (opening.status === 'closed') {
    score -= 65;
  } else {
    // Честная неопределённость: чуть ниже точно открытых, но намного выше закрытых
    score += 2;
  }

  // 3. Совпадение кухни (если запрошена конкретная)
  if (options.cuisine && options.cuisine !== 'any') {
    if (cuisineMatched) {
      score += 36;
    } else {
      score -= 35;
    }
  }

  // 4. Специфичные теги и предпочтения слота
  const haystack = `${poi.name} ${tags.description ?? ''} ${tags.cuisine ?? ''} ${tags.artwork_type ?? ''}`
    .toLowerCase()
    .replace(/ё/g, 'е');

  for (const kw of options.preferKeywords ?? []) {
    if (haystack.includes(kw.toLowerCase().replace(/ё/g, 'е'))) {
      score += 10;
    }
  }

  if (options.category === 'cafe' && !options.cuisine) {
    const rawCuisine = (tags.cuisine ?? '').toLowerCase();
    const isCoffeeTagged =
      tags.shop === 'coffee' ||
      /(coffee|tea|bakery|pastry|cake|dessert)/.test(rawCuisine) ||
      /(кофе|coffee|roast|обжар|espresso|эспрессо|матча|какао|кофейн)/.test(haystack);
    const isHeavyMealCafe =
      /(georgian|khinkali|kebab|shawarma|burger|pizza|sushi|uzbek|caucasian|grill|steak|bbq|chinese|vietnamese)/.test(
        rawCuisine
      ) || /(хинкал|шаурм|шаверм|шашлык|пицц|суши|столов|пельмен|чебурек)/.test(haystack);

    if (isCoffeeTagged) score += 16;
    if (isHeavyMealCafe) score -= 24;
  }
  if (options.category === 'craft_bar' && (tags.craft_beer === 'yes' || tags.amenity === 'pub')) {
    score += 12;
  }
  if (options.category === 'bookshop' && (tags.second_hand === 'yes' || tags.second_hand === 'only')) {
    score += 14;
  }
  if (options.category === 'street_art' && tags.artwork_type === 'mural') {
    score += 14;
  }

  // 5. Полнота карточки в OSM (прокси качества и «живости» места)
  if (tags.website || tags['contact:website']) score += 6;
  if (tags.description) score += 5;
  if (tags.wikidata || tags.wikipedia || tags.wikimedia_commons || tags.image) score += 10;
  if (tags.outdoor_seating === 'yes' && !options.isBadWeather) score += 4;
  if (tags['addr:street']) score += 3;

  // 6. Погода и предпочтение крытых локаций
  if (options.preferIndoor || options.isBadWeather) {
    if (meta.isIndoor) {
      score += 12;
    } else {
      score -= options.preferIndoor ? 35 : 15;
    }
  }

  // 7. География: умеренная близость к предыдущей точке (anchor) и радиус от старта
  const distFromAnchor = haversineMeters(options.anchor, poi.coordinates);
  const distFromOrigin = haversineMeters(options.origin, poi.coordinates);

  // Комфортный шаг между точками: 120–750 м
  if (distFromAnchor >= 100 && distFromAnchor <= 750) {
    score += 12;
  } else if (distFromAnchor < 100) {
    score += 4;
  } else {
    const excessKm = (distFromAnchor - 750) / 1000;
    score -= Math.min(28, Math.round(excessKm * 18));
  }

  if (distFromOrigin > options.maxRadiusMeters) {
    const overKm = (distFromOrigin - options.maxRadiusMeters) / 1000;
    score -= Math.min(35, Math.round(overKm * 25));
  }

  return {
    poi,
    category: options.category,
    score: Math.round(score * 10) / 10,
    isChain,
    isIndoor: meta.isIndoor,
    opening,
    cuisineMatched,
    tagsRu: extractHumanTags(tags, options.category),
    address: formatOsmAddress(tags),
  };
}
