import type { CuisineType, SlotCategory, ThemeSummary } from './schemas';

export interface OsmTagQuery {
  key: string;
  value?: string;
  regex?: boolean;
}

export interface CategoryMeta {
  id: SlotCategory;
  label: string;
  shortLabel: string;
  isIndoor: boolean;
  isAlcohol: boolean;
  defaultStayMinutes: number;
  cardBg: string;
  cardAccent: string;
  iconName: string;
  osmQueries: OsmTagQuery[][];
  fallbackCategories: SlotCategory[];
  whyTemplates: string[];
}

export const CATEGORY_META: Record<SlotCategory, CategoryMeta> = {
  cafe: {
    id: 'cafe',
    label: 'Кофейня',
    shortLabel: 'Кофе',
    isIndoor: true,
    isAlcohol: false,
    defaultStayMinutes: 30,
    cardBg: '#F4EAE0',
    cardAccent: '#A65B3A',
    iconName: 'cafe-outline',
    osmQueries: [
      [{ key: 'amenity', value: 'cafe' }],
      [{ key: 'shop', value: 'coffee' }],
    ],
    fallbackCategories: ['bakery', 'tea_house'],
    whyTemplates: [
      'Уютная точка для хорошего кофе и неспешного старта прогулки',
      'Независимая кофейня по пути — удобно сделать паузу и перезагрузиться',
    ],
  },
  bookshop: {
    id: 'bookshop',
    label: 'Книжный и букинистика',
    shortLabel: 'Книги',
    isIndoor: true,
    isAlcohol: false,
    defaultStayMinutes: 30,
    cardBg: '#EFE7DA',
    cardAccent: '#7A5C3E',
    iconName: 'book-outline',
    osmQueries: [
      [{ key: 'shop', value: 'books' }],
      [{ key: 'amenity', value: 'library' }],
    ],
    fallbackCategories: ['gallery', 'cafe'],
    whyTemplates: [
      'Книжное пространство, где легко найти редкое издание или новую историю',
      'Спокойная остановка полистать книги и выбрать спутника для прогулки',
    ],
  },
  park: {
    id: 'park',
    label: 'Парк или сквер',
    shortLabel: 'Парк',
    isIndoor: false,
    isAlcohol: false,
    defaultStayMinutes: 25,
    cardBg: '#E6EEE4',
    cardAccent: '#4C6B47',
    iconName: 'leaf-outline',
    osmQueries: [
      [{ key: 'leisure', value: 'park' }],
      [{ key: 'leisure', value: 'garden' }],
    ],
    fallbackCategories: ['viewpoint', 'cafe'],
    whyTemplates: [
      'Зелёное место с тишиной и лавочками — идеально замедлиться',
      'Приятный городской сквер для передышки на свежем воздухе',
    ],
  },
  street_art: {
    id: 'street_art',
    label: 'Стрит-арт и мурал',
    shortLabel: 'Стрит-арт',
    isIndoor: false,
    isAlcohol: false,
    defaultStayMinutes: 10,
    cardBg: '#F4E5DF',
    cardAccent: '#C85A32',
    iconName: 'color-palette-outline',
    osmQueries: [
      [
        { key: 'tourism', value: 'artwork' },
        { key: 'artwork_type', value: 'mural|graffiti|street_art|painting', regex: true },
      ],
      [{ key: 'tourism', value: 'artwork' }],
      [{ key: 'historic', value: 'monument' }],
    ],
    fallbackCategories: ['gallery', 'viewpoint'],
    whyTemplates: [
      'Яркий городской арт-объект — добавляет маршруту визуальный характер',
      'Точка уличного искусства прямо в живой ткани города',
    ],
  },
  wine_bar: {
    id: 'wine_bar',
    label: 'Винный бар',
    shortLabel: 'Вино',
    isIndoor: true,
    isAlcohol: true,
    defaultStayMinutes: 45,
    cardBg: '#F3E4E6',
    cardAccent: '#8F3A4B',
    iconName: 'wine-outline',
    osmQueries: [
      [{ key: 'amenity', value: 'bar' }, { key: 'drink:wine', value: 'yes' }],
      [{ key: 'amenity', value: 'bar' }],
      [{ key: 'shop', value: 'wine' }],
    ],
    fallbackCategories: ['cafe', 'restaurant'],
    whyTemplates: [
      'Камерная атмосфера для неспешного разговора и хорошего бокала',
      'Атмосферное место с характером вместо шаблонных сетевых заведений',
    ],
  },
  gallery: {
    id: 'gallery',
    label: 'Галерея и арт-пространство',
    shortLabel: 'Галерея',
    isIndoor: true,
    isAlcohol: false,
    defaultStayMinutes: 40,
    cardBg: '#EBE8F2',
    cardAccent: '#5C507A',
    iconName: 'images-outline',
    osmQueries: [
      [{ key: 'tourism', value: 'gallery' }],
      [{ key: 'amenity', value: 'arts_centre' }],
      [{ key: 'tourism', value: 'museum' }],
    ],
    fallbackCategories: ['museum', 'bookshop'],
    whyTemplates: [
      'Культурная остановка с выставками и живой городской повесткой',
      'Небанальное арт-пространство, которое задаёт тон всей прогулке',
    ],
  },
  viewpoint: {
    id: 'viewpoint',
    label: 'Смотровая площадка',
    shortLabel: 'Вид',
    isIndoor: false,
    isAlcohol: false,
    defaultStayMinutes: 20,
    cardBg: '#E4ECF2',
    cardAccent: '#3D647D',
    iconName: 'eye-outline',
    osmQueries: [
      [{ key: 'tourism', value: 'viewpoint' }],
      [{ key: 'man_made', value: 'observation_tower' }],
      [{ key: 'waterway', value: 'embankment' }],
    ],
    fallbackCategories: ['park', 'gallery'],
    whyTemplates: [
      'Точка с панорамным видом — эффектная кульминация прогулки',
      'Красивый городской ракурс, где приятно остановиться на закате',
    ],
  },
  craft_bar: {
    id: 'craft_bar',
    label: 'Крафтовый бар',
    shortLabel: 'Крафт',
    isIndoor: true,
    isAlcohol: true,
    defaultStayMinutes: 40,
    cardBg: '#F2E8D8',
    cardAccent: '#A96628',
    iconName: 'beer-outline',
    osmQueries: [
      [{ key: 'amenity', value: 'pub' }],
      [{ key: 'amenity', value: 'bar' }],
    ],
    fallbackCategories: ['wine_bar', 'restaurant'],
    whyTemplates: [
      'Локальный бар с авторскими сортами и живой атмосферой',
      'Отличная остановка в бар-хоппинге в нескольких минутах ходьбы',
    ],
  },
  restaurant: {
    id: 'restaurant',
    label: 'Ресторан',
    shortLabel: 'Еда',
    isIndoor: true,
    isAlcohol: false,
    defaultStayMinutes: 50,
    cardBg: '#F5EAE2',
    cardAccent: '#B95333',
    iconName: 'restaurant-outline',
    osmQueries: [
      [{ key: 'amenity', value: 'restaurant' }],
      [{ key: 'amenity', value: 'cafe' }],
    ],
    fallbackCategories: ['cafe', 'bakery'],
    whyTemplates: [
      'Полноценная гастрономическая пауза под твоё пожелание по кухне',
      'Независимое место с кухней, которое органично встраивается в маршрут',
    ],
  },
  bakery: {
    id: 'bakery',
    label: 'Пекарня и кондитерская',
    shortLabel: 'Выпечка',
    isIndoor: true,
    isAlcohol: false,
    defaultStayMinutes: 20,
    cardBg: '#F5EDE0',
    cardAccent: '#B57435',
    iconName: 'nutrition-outline',
    osmQueries: [
      [{ key: 'shop', value: 'bakery' }],
      [{ key: 'shop', value: 'pastry' }],
    ],
    fallbackCategories: ['cafe', 'restaurant'],
    whyTemplates: [
      'Свежая выпечка и тёплый аромат — приятное дополнение к прогулке',
      'Небольшая локальная пекарня по пути',
    ],
  },
  tea_house: {
    id: 'tea_house',
    label: 'Чайная',
    shortLabel: 'Чай',
    isIndoor: true,
    isAlcohol: false,
    defaultStayMinutes: 35,
    cardBg: '#E9EFE5',
    cardAccent: '#54704D',
    iconName: 'cafe-outline',
    osmQueries: [
      [{ key: 'amenity', value: 'cafe' }, { key: 'cuisine', value: 'tea', regex: true }],
      [{ key: 'shop', value: 'tea' }],
      [{ key: 'amenity', value: 'cafe' }],
    ],
    fallbackCategories: ['cafe', 'bakery'],
    whyTemplates: [
      'Спокойная чайная пауза вдали от городской суеты',
      'Тёплая безалкогольная альтернатива с камерной атмосферой',
    ],
  },
  museum: {
    id: 'museum',
    label: 'Музей',
    shortLabel: 'Музей',
    isIndoor: true,
    isAlcohol: false,
    defaultStayMinutes: 45,
    cardBg: '#EAE7EF',
    cardAccent: '#615375',
    iconName: 'business-outline',
    osmQueries: [
      [{ key: 'tourism', value: 'museum' }],
      [{ key: 'tourism', value: 'gallery' }],
    ],
    fallbackCategories: ['gallery', 'bookshop'],
    whyTemplates: [
      'Камерный музей, который раскрывает характер района',
      'Погружение в локальную историю и культуру в пешей доступности',
    ],
  },
};

export interface ThemeSlotDefinition {
  id: string;
  label: string;
  category: SlotCategory;
  preferKeywords?: string[];
  cuisine?: CuisineType;
  fixedOrder?: 'first' | 'last';
  stayMinutes?: number;
}

export interface ThemeDefinition {
  id: string;
  title: string;
  subtitle: string;
  accentColor: string;
  surfaceColor: string;
  defaultDurationMinutes: number;
  defaultRadiusMeters: number;
  hasAlcohol: boolean;
  outdoorHeavy: boolean;
  keywords: string[];
  slots: ThemeSlotDefinition[];
}

export const THEME_CATALOG: ThemeDefinition[] = [
  {
    id: 'coffee_and_book',
    title: 'Кофе и книга',
    subtitle: 'Кофейня → книжный → парк с лавочками',
    accentColor: '#C85A32',
    surfaceColor: '#F5ECE2',
    defaultDurationMinutes: 100,
    defaultRadiusMeters: 1400,
    hasAlcohol: false,
    outdoorHeavy: false,
    keywords: ['кофе', 'книг', 'букинист', 'почитать', 'уют', 'спокойн', 'парк', 'сквер', 'кофейн'],
    slots: [
      {
        id: 'coffee_start',
        label: 'Независимая кофейня',
        category: 'cafe',
        preferKeywords: ['specialty', 'спешелти', 'roast', 'обжар'],
        fixedOrder: 'first',
        stayMinutes: 30,
      },
      {
        id: 'bookshop_mid',
        label: 'Книжный или букинист',
        category: 'bookshop',
        preferKeywords: ['букинист', 'second_hand', 'независим', 'книж'],
        stayMinutes: 30,
      },
      {
        id: 'park_finish',
        label: 'Парк с лавочками',
        category: 'park',
        stayMinutes: 25,
      },
    ],
  },
  {
    id: 'street_art_hour',
    title: 'Стрит-арт за час',
    subtitle: '3 мурала и арт-объекта → кофейня рядом',
    accentColor: '#B84A2C',
    surfaceColor: '#F4E6E0',
    defaultDurationMinutes: 70,
    defaultRadiusMeters: 1500,
    hasAlcohol: false,
    outdoorHeavy: true,
    keywords: ['стрит', 'мурал', 'граффити', 'уличн', 'арт', 'стена', 'рисун', 'фото'],
    slots: [
      {
        id: 'art_1',
        label: 'Арт-объект №1',
        category: 'street_art',
        preferKeywords: ['mural', 'мурал', 'graffiti', 'граффити'],
        stayMinutes: 10,
      },
      {
        id: 'art_2',
        label: 'Арт-объект №2',
        category: 'street_art',
        preferKeywords: ['mural', 'мурал', 'graffiti', 'граффити'],
        stayMinutes: 10,
      },
      {
        id: 'art_3',
        label: 'Арт-объект №3',
        category: 'street_art',
        preferKeywords: ['mural', 'мурал', 'graffiti', 'граффити'],
        stayMinutes: 10,
      },
      {
        id: 'art_coffee_finish',
        label: 'Кофейня после прогулки',
        category: 'cafe',
        fixedOrder: 'last',
        stayMinutes: 25,
      },
    ],
  },
  {
    id: 'unconventional_date',
    title: 'Свидание без банальностей',
    subtitle: 'Винный бар → галерея → смотровая',
    accentColor: '#8F3A4B',
    surfaceColor: '#F3E6E8',
    defaultDurationMinutes: 130,
    defaultRadiusMeters: 1800,
    hasAlcohol: true,
    outdoorHeavy: false,
    keywords: ['свидан', 'романт', 'девушк', 'парн', 'вдвоем', 'вдвоём', 'вино', 'винн', 'галере', 'смотров', 'закат'],
    slots: [
      {
        id: 'date_wine',
        label: 'Винный бар или бистро',
        category: 'wine_bar',
        preferKeywords: ['wine', 'вин', 'bistro', 'бистро'],
        stayMinutes: 45,
      },
      {
        id: 'date_gallery',
        label: 'Галерея или арт-пространство',
        category: 'gallery',
        stayMinutes: 40,
      },
      {
        id: 'date_view',
        label: 'Смотровая площадка',
        category: 'viewpoint',
        fixedOrder: 'last',
        stayMinutes: 20,
      },
    ],
  },
  {
    id: 'craft_bar_hopping',
    title: 'Бар-хоппинг по крафту',
    subtitle: '3 крафтовых бара в радиусе 800 м',
    accentColor: '#A96628',
    surfaceColor: '#F3EAD9',
    defaultDurationMinutes: 140,
    defaultRadiusMeters: 850,
    hasAlcohol: true,
    outdoorHeavy: false,
    keywords: ['крафт', 'бар', 'пив', 'паб', 'хоппинг', 'друзья', 'вечер', 'выпить', 'сидр'],
    slots: [
      {
        id: 'craft_1',
        label: 'Крафтовый бар №1',
        category: 'craft_bar',
        preferKeywords: ['craft', 'крафт', 'taproom', 'тапрум', 'ipa', 'пив', 'сидр', 'pub', 'паб'],
        stayMinutes: 40,
      },
      {
        id: 'craft_2',
        label: 'Крафтовый бар №2',
        category: 'craft_bar',
        preferKeywords: ['craft', 'крафт', 'taproom', 'тапрум', 'ipa', 'пив', 'сидр', 'pub', 'паб'],
        stayMinutes: 40,
      },
      {
        id: 'craft_3',
        label: 'Крафтовый бар №3',
        category: 'craft_bar',
        preferKeywords: ['craft', 'крафт', 'taproom', 'тапрум', 'ipa', 'пив', 'сидр', 'pub', 'паб'],
        stayMinutes: 40,
      },
    ],
  },
];

export function getThemeById(themeId: string): ThemeDefinition | undefined {
  return THEME_CATALOG.find((t) => t.id === themeId);
}

export function getThemeSummaries(): ThemeSummary[] {
  return THEME_CATALOG.map((t) => ({
    id: t.id,
    title: t.title,
    subtitle: t.subtitle,
    accentColor: t.accentColor,
    surfaceColor: t.surfaceColor,
    defaultDurationMinutes: t.defaultDurationMinutes,
    defaultRadiusMeters: t.defaultRadiusMeters,
    hasAlcohol: t.hasAlcohol,
    outdoorHeavy: t.outdoorHeavy,
    slotsPreview: t.slots.map((s) => s.label),
  }));
}
