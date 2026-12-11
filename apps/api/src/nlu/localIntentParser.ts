import {
  CUISINE_CATALOG,
  THEME_CATALOG,
  getCuisineById,
  getThemeById,
  type CompanyType,
  type CuisineType,
  type ExtraSlotIntent,
  type ParsedIntent,
} from '@marshrut/shared';
import type { IIntentParser, IntentInput } from './types';

function normalizeRussianText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[«»"'`’.,!?;:()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function detectCompany(normalized: string, fallbackThemeId: string): CompanyType {
  if (/(свидан|девушк|парн|вдвоем|романт|женой|мужем)/.test(normalized)) {
    return 'date';
  }
  if (/(друз|компан|ребят|коллег|тусов|вечерин)/.test(normalized)) {
    return 'friends';
  }
  if (/(?:^|\s)(один|одна|одному|одной|сам|сама)(?:\s|$)|в одиночк/.test(normalized)) {
    return 'solo';
  }
  if (fallbackThemeId === 'unconventional_date') return 'date';
  if (fallbackThemeId === 'craft_bar_hopping') return 'friends';
  return 'solo';
}

function detectDurationMinutes(normalized: string): number | undefined {
  if (/(полчаса|30 мин|тридцать мин)/.test(normalized)) return 45;
  if (/(на час|за час|1 час|один час|около часа)/.test(normalized)) return 60;
  if (/(полтора часа|1\.5 час|1,5 час)/.test(normalized)) return 90;
  if (/(пара часов|пару часов|2 часа|два часа|2-3 часа|2–3 часа)/.test(normalized)) return 135;
  if (/(3 часа|три часа|полдня|весь вечер)/.test(normalized)) return 180;

  const minMatch = normalized.match(/(\d{2,3})\s*мин/);
  if (minMatch?.[1]) {
    const val = Number(minMatch[1]);
    if (val >= 30 && val <= 360) return val;
  }
  const hourMatch = normalized.match(/(\d)\s*час/);
  if (hourMatch?.[1]) {
    const val = Number(hourMatch[1]) * 60;
    if (val >= 60 && val <= 360) return val;
  }
  return undefined;
}

function detectRadiusMeters(normalized: string): number | undefined {
  const kmMatch = normalized.match(/(\d(?:[.,]\d)?)\s*км/);
  if (kmMatch?.[1]) {
    const km = Number(kmMatch[1].replace(',', '.'));
    if (km >= 0.3 && km <= 5) return Math.round(km * 1000);
  }
  const mMatch = normalized.match(/(\d{3,4})\s*м(?:етр[а-я]*)?(?:\s|$)/);
  if (mMatch?.[1]) {
    const m = Number(mMatch[1]);
    if (m >= 300 && m <= 5000) return m;
  }
  if (/(совсем рядом|поблизости|недалеко|компактн)/.test(normalized)) {
    return 900;
  }
  return undefined;
}

function detectNoAlcohol(normalized: string): boolean {
  return /(без алкогол|не пью|трезв|безалкогол|без бар|без пив|без вин)/.test(normalized);
}

function detectPreferIndoor(normalized: string): boolean {
  return /(от дожд|дожд|крыт|в помещен|внутри|холодн|мороз|не на улиц|погреться|тепл)/.test(
    normalized
  );
}

function detectCuisineFromText(normalized: string): CuisineType | undefined {
  // Сначала ищем конкретную кухню (все кроме 'any')
  for (const cuisine of CUISINE_CATALOG) {
    if (cuisine.id === 'any') continue;
    for (const kw of cuisine.keywords) {
      if (normalized.includes(kw.replace(/ё/g, 'е'))) {
        return cuisine.id;
      }
    }
  }
  // Если конкретной кухни нет, но явно просят поесть/ресторан
  const anyCuisine = getCuisineById('any');
  for (const kw of anyCuisine.keywords) {
    if (normalized.includes(kw)) {
      return 'any';
    }
  }
  return undefined;
}

function detectThemeFromText(normalized: string, excludeAlcohol: boolean): string {
  let bestThemeId = 'coffee_and_book';
  let bestScore = 0;

  for (const theme of THEME_CATALOG) {
    let score = 0;
    for (const kw of theme.keywords) {
      if (normalized.includes(kw.replace(/ё/g, 'е'))) {
        score += 2;
      }
    }
    if (normalized.includes(theme.title.toLowerCase().replace(/ё/g, 'е'))) {
      score += 6;
    }
    if (excludeAlcohol && theme.hasAlcohol) {
      score -= 3;
    }
    if (score > bestScore) {
      bestScore = score;
      bestThemeId = theme.id;
    }
  }

  return bestThemeId;
}

export class LocalIntentParser implements IIntentParser {
  async parse(input: IntentInput): Promise<ParsedIntent> {
    const rawQuery = input.query?.trim() || undefined;
    const normalized = rawQuery ? normalizeRussianText(rawQuery) : '';
    const mod = input.modifiers;

    const excludeAlcohol = mod?.noAlcohol ?? detectNoAlcohol(normalized);
    const preferIndoor = mod?.indoorOnly ?? detectPreferIndoor(normalized);

    // Определение темы: явный выбор UI имеет приоритет, затем текст, затем базовая тема
    const chosenThemeId =
      input.themeId && getThemeById(input.themeId)
        ? input.themeId
        : normalized.length > 0
          ? detectThemeFromText(normalized, excludeAlcohol)
          : 'coffee_and_book';

    const theme = getThemeById(chosenThemeId) ?? THEME_CATALOG[0]!;

    const company = mod?.company ?? detectCompany(normalized, theme.id);
    const textDuration = normalized ? detectDurationMinutes(normalized) : undefined;
    const durationMinutes = mod?.durationMinutes ?? textDuration ?? theme.defaultDurationMinutes;

    const textRadius = normalized ? detectRadiusMeters(normalized) : undefined;
    let radiusMeters = mod?.radiusMeters ?? textRadius ?? theme.defaultRadiusMeters;

    // Если пользователь явно задал короткую прогулку (<= 65 мин), сужаем радиус по умолчанию
    if (!mod?.radiusMeters && !textRadius && durationMinutes <= 65) {
      radiusMeters = Math.min(radiusMeters, 1100);
    } else if (!mod?.radiusMeters && !textRadius && durationMinutes >= 150) {
      radiusMeters = Math.max(radiusMeters, 2000);
    }

    const extraSlots: ExtraSlotIntent[] = [];
    const textCuisine = normalized ? detectCuisineFromText(normalized) : undefined;
    const desiredCuisine = mod?.cuisine ?? textCuisine;
    const wantsFood = Boolean(mod?.addFood || mod?.cuisine || textCuisine);

    if (wantsFood) {
      const cuisineId = desiredCuisine ?? 'any';
      const cuisineMeta = getCuisineById(cuisineId);
      const isBakery = cuisineId === 'bakery';
      extraSlots.push({
        category: isBakery ? 'bakery' : 'restaurant',
        cuisine: cuisineId,
        label: cuisineId === 'any' ? 'Ресторан или бистро' : cuisineMeta.label,
        preferredPosition: isBakery ? 'middle' : 'end',
      });
    }

    // Если пользователь просит музей/галерею поверх не-галерейной темы
    if (
      normalized &&
      /(музей|выставк|галере)/.test(normalized) &&
      !theme.slots.some((s) => s.category === 'gallery' || s.category === 'museum') &&
      extraSlots.length === 0
    ) {
      extraSlots.push({
        category: 'gallery',
        label: 'Галерея или музей',
        preferredPosition: 'middle',
      });
    }

    const explanationParts: string[] = [`Тема «${theme.title}»`];
    if (extraSlots.length > 0) {
      explanationParts.push(`+ ${extraSlots.map((s) => s.label.toLowerCase()).join(', ')}`);
    }
    if (excludeAlcohol) {
      explanationParts.push('без алкоголя');
    }
    if (preferIndoor) {
      explanationParts.push('акцент на места внутри');
    }

    const keywords = normalized
      ? normalized
          .split(' ')
          .filter((w) => w.length >= 3)
          .slice(0, 12)
      : [];

    return {
      themeId: theme.id,
      company,
      durationMinutes,
      radiusMeters,
      extraSlots,
      excludeAlcohol,
      preferIndoor,
      keywords,
      rawQuery,
      parserSource: 'local-nlu',
      explanation: explanationParts.join(' · '),
    };
  }
}
