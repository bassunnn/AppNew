/**
 * Словарь массовых сетевых брендов РФ и СНГ для анти-сетевой эвристики.
 * Все значения в нижнем регистре; проверяются по name / brand / operator из OSM.
 */
export const MASS_CHAIN_BRANDS: readonly string[] = [
  // Фастфуд
  'вкусно — и точка',
  'вкусно и точка',
  'mcdonald',
  'макдоналдс',
  'burger king',
  'бургер кинг',
  'kfc',
  'rostic',
  'ростикс',
  'subway',
  'сабвей',
  'додо пицца',
  'dodo pizza',
  'теремок',
  'крошка картошка',
  'ташир пицца',
  'папа джонс',
  'papa john',
  'domino',
  'доминос',
  'блэк стар бургер',
  'black star burger',
  'фарш',
  'му-му',
  'грабли',
  'елки-палки',
  'ёлки-палки',

  // Массовые кофейни и кондитерские
  'шоколадница',
  'кофе хауз',
  'coffee house',
  'cofix',
  'кофикс',
  'one price coffee',
  'one bucks coffee',
  'stars coffee',
  'starbucks',
  'старбакс',
  'coffee like',
  'кофе лайк',
  'surf coffee',
  'даблби',
  'doubleb',
  'буше',
  'хлеб насущный',
  'французская пекарня',
  'люди любят',
  'цех 85',
  'цех85',
  'булочные ф. вольчека',
  'вольчека',
  'krispy kreme',
  'dunkin',
  'costa coffee',
  'cinnabon',
  'синнабон',
  'брусника',

  // Сетевые рестораны
  'якитория',
  'тануки',
  'суши вок',
  'sushi wok',
  'сушишоп',
  'суши маркет',
  'ебидоеби',
  'il патио',
  'иль патио',
  'планета суши',
  'чайхона №1',
  'чайхона',
  'урюк',
  'tgi fridays',
  'шоколадница',
  'андерсон',
  'васильчуки',
  'токио-city',
  'токио сити',
  'евразия',
  'две палочки',
  'хачапури и вино',
  'мята lounge',
  'мята лаунж',
  'killfish',
  'киллфиш',
  'harats',
  "harat's",
  'кружка',
  'вобла',
  'spb bar',

  // Сетевые книжные / ретейл (отделяем от независимых книжных и букинистов)
  'читай-город',
  'читай город',
  'буквоед',
  'лабиринт',
  'республика',
  'дом книги',
  'фикс прайс',
  'fix price',
  'пятёрочка',
  'пятерочка',
  'магнит',
  'перекрёсток',
  'перекресток',
  'вкусвилл',
  'красное&белое',
  'красное и белое',
  'бристоль',
  'ароматный мир',
  'винлаб',
  'лента',
  'ашан',
  'дикси',
  'верный',
  'спар',
  'spar',
];

export function normalizeBrandText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[«»"'`’.,!?()]/g, ' ')
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .trim();
}

const NORMALIZED_CHAINS = MASS_CHAIN_BRANDS.map(normalizeBrandText);

export function isMassChain(tags: Record<string, string | undefined>): boolean {
  const candidates = [
    tags.name,
    tags['name:ru'],
    tags['name:en'],
    tags.brand,
    tags['brand:ru'],
    tags['brand:en'],
    tags.operator,
  ].filter((v): v is string => typeof v === 'string' && v.trim().length > 0);

  if (candidates.length === 0) {
    return false;
  }

  for (const raw of candidates) {
    const normalized = normalizeBrandText(raw);
    for (const chain of NORMALIZED_CHAINS) {
      if (normalized === chain || normalized.includes(chain)) {
        return true;
      }
    }
  }

  // Явный тег brand:wikidata часто (но не всегда) указывает на крупную сеть,
  // если при этом указан и brand — считаем потенциальной сетью для фастфуда/кофеен
  if (tags['brand:wikidata'] && (tags.amenity === 'fast_food' || tags.shop === 'supermarket')) {
    return true;
  }

  return false;
}
