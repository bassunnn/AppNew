import type { CuisineType } from './schemas';

export interface CuisineDefinition {
  id: CuisineType;
  label: string;
  chipLabel: string;
  osmValues: string[];
  keywords: string[];
}

export const CUISINE_CATALOG: CuisineDefinition[] = [
  {
    id: 'japanese',
    label: 'Японская кухня',
    chipLabel: 'Японская',
    osmValues: ['japanese', 'ramen', 'sushi', 'izakaya', 'udon', 'noodle'],
    keywords: ['японск', 'рамен', 'рамэн', 'суши', 'ролл', 'изакая', 'идзакая', 'удон', 'матча', 'онигири', 'гёдза'],
  },
  {
    id: 'italian',
    label: 'Итальянская кухня',
    chipLabel: 'Итальянская',
    osmValues: ['italian', 'pizza', 'pasta'],
    keywords: ['итальянск', 'пицц', 'паст', 'ризотто', 'траттори', 'остери'],
  },
  {
    id: 'georgian',
    label: 'Грузинская кухня',
    chipLabel: 'Грузинская',
    osmValues: ['georgian', 'caucasian'],
    keywords: ['грузинск', 'хинкал', 'хачапур', 'кавказск', 'шашлык', 'пхали'],
  },
  {
    id: 'asian',
    label: 'Паназиатская кухня',
    chipLabel: 'Азиатская',
    osmValues: ['asian', 'chinese', 'vietnamese', 'thai', 'korean', 'noodle', 'pan_asian'],
    keywords: ['азиатск', 'панази', 'китайск', 'вьетнамск', 'фо бо', 'фобо', 'тайск', 'том ям', 'корейск', 'вок', 'димсам', 'кимчи'],
  },
  {
    id: 'russian',
    label: 'Русская кухня',
    chipLabel: 'Русская',
    osmValues: ['russian', 'pelmeni', 'pancake', 'regional'],
    keywords: ['русск', 'пельмен', 'блин', 'борщ', 'вареник', 'пирог'],
  },
  {
    id: 'european',
    label: 'Европейское бистро',
    chipLabel: 'Европейская',
    osmValues: ['european', 'french', 'bistro', 'mediterranean', 'greek', 'spanish'],
    keywords: ['европейск', 'французск', 'бистро', 'средиземномор', 'греческ', 'испанск', 'тапас'],
  },
  {
    id: 'burger',
    label: 'Бургерная',
    chipLabel: 'Бургеры',
    osmValues: ['burger', 'american', 'steak_house'],
    keywords: ['бургер', 'стейк', 'гриль', 'ребрышк', 'рёбрышк'],
  },
  {
    id: 'bakery',
    label: 'Выпечка и завтраки',
    chipLabel: 'Выпечка',
    osmValues: ['bakery', 'pastry', 'breakfast', 'cake', 'dessert'],
    keywords: ['выпечк', 'круассан', 'пекарн', 'булочн', 'десерт', 'торт', 'завтрак', 'брускет'],
  },
  {
    id: 'vegetarian',
    label: 'Вегетарианская кухня',
    chipLabel: 'Вегетарианская',
    osmValues: ['vegetarian', 'vegan', 'healthy', 'salad', 'falafel'],
    keywords: ['вегетариан', 'веган', 'фалафел', 'зож', 'боул', 'салат'],
  },
  {
    id: 'seafood',
    label: 'Морепродукты',
    chipLabel: 'Морепродукты',
    osmValues: ['seafood', 'fish', 'oyster'],
    keywords: ['морепродукт', 'рыб', 'устриц', 'креветк', 'мидии'],
  },
  {
    id: 'street_food',
    label: 'Стритфуд',
    chipLabel: 'Стритфуд',
    osmValues: ['street_food', 'shawarma', 'kebab', 'mexican', 'tacos'],
    keywords: ['стритфуд', 'шаурм', 'шаверм', 'тако', 'мексиканск', 'буррито', 'кебаб'],
  },
  {
    id: 'any',
    label: 'Поесть по пути',
    chipLabel: 'Любая кухня',
    osmValues: [],
    keywords: ['поесть', 'покушать', 'перекусить', 'поужинать', 'пообедать', 'еда', 'ресторан', 'голодн'],
  },
];

export function getCuisineById(cuisine: CuisineType): CuisineDefinition {
  return CUISINE_CATALOG.find((c) => c.id === cuisine) ?? CUISINE_CATALOG[CUISINE_CATALOG.length - 1]!;
}
