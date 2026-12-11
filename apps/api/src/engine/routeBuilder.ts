import crypto from 'node:crypto';
import {
  CATEGORY_META,
  THEME_CATALOG,
  getCuisineById,
  getThemeById,
  type Coordinates,
  type CuisineType,
  type GeneratedRoute,
  type ParsedIntent,
  type ReplaceStopRequest,
  type ReplaceStopResponse,
  type RouteStop,
  type SlotCategory,
  type ThemeDefinition,
  type WeatherContext,
} from '@marshrut/shared';
import type { IPoiProvider, RawPoi } from '../clients/overpass';
import type { IWalkingRouter } from '../clients/osrm';
import type { IWeatherProvider } from '../clients/weather';
import type { IMediaEnricher } from '../clients/wikimedia';
import { haversineMeters } from './geo';
import { matchesCategory, scoreCandidate, type ScoredCandidate } from './scoring';

interface PlannedSlot {
  id: string;
  label: string;
  category: SlotCategory;
  cuisine?: CuisineType;
  preferKeywords?: string[];
  stayMinutes: number;
  fixedOrder?: 'first' | 'last';
  isExtra?: boolean;
}

export interface RouteBuilderDeps {
  poiProvider: IPoiProvider;
  walkingRouter: IWalkingRouter;
  weatherProvider: IWeatherProvider;
  mediaEnricher: IMediaEnricher;
}

export interface BuildRouteParams {
  origin: Coordinates;
  originLabel?: string;
  parsedIntent: ParsedIntent;
  atDate: Date;
}

export class RouteBuilder {
  constructor(private readonly deps: RouteBuilderDeps) {}

  async generateRoute(params: BuildRouteParams): Promise<GeneratedRoute> {
    const { origin, originLabel, parsedIntent, atDate } = params;
    const theme = getThemeById(parsedIntent.themeId) ?? THEME_CATALOG[0]!;
    const notices: string[] = [];

    // Параллельно запрашиваем погоду и первичные POI
    const initialRadius = parsedIntent.radiusMeters;
    const [weather, initialPois] = await Promise.all([
      this.deps.weatherProvider.getCurrentWeather(origin),
      this.deps.poiProvider.fetchNearbyPois(origin, initialRadius),
    ]);

    const isBadWeather = Boolean(weather?.isBadWeather);
    if (weather?.advisoryBanner && (theme.outdoorHeavy || parsedIntent.preferIndoor)) {
      notices.push(weather.advisoryBanner);
    }

    // 1. Формируем список слотов с учётом доп. пожеланий, алкоголя и погоды
    const slots = this.buildSlotPlan(theme, parsedIntent, isBadWeather, notices);

    // 2. Подбираем кандидатов; если не хватает — мягко расширяем радиус
    let effectiveRadius = initialRadius;
    let radiusWasExpanded = false;
    let pois = initialPois;

    let selected = this.selectCandidatesForSlots({
      slots,
      pois,
      origin,
      maxRadiusMeters: effectiveRadius,
      preferIndoor: parsedIntent.preferIndoor,
      isBadWeather,
      atDate,
      excludedIds: new Set<string>(),
    });

    if (selected.length < Math.min(3, slots.length) && effectiveRadius < 3200) {
      effectiveRadius = Math.min(3500, Math.round(effectiveRadius * 1.7));
      radiusWasExpanded = true;
      pois = await this.deps.poiProvider.fetchNearbyPois(origin, effectiveRadius);
      selected = this.selectCandidatesForSlots({
        slots,
        pois,
        origin,
        maxRadiusMeters: effectiveRadius,
        preferIndoor: parsedIntent.preferIndoor,
        isBadWeather,
        atDate,
        excludedIds: new Set<string>(),
      });
      notices.push(
        `В радиусе ${initialRadius} м мест оказалось маловато — мягко расширили поиск до ${(
          effectiveRadius / 1000
        ).toFixed(1)} км.`
      );
    }

    if (selected.length === 0) {
      throw new Error(
        'Рядом с выбранной точкой не нашлось подходящих мест в OpenStreetMap. Попробуй сдвинуть пин ближе к центру района или увеличить радиус.'
      );
    }

    // 3. Оптимизируем порядок точек по географии с сохранением смысловых якорей (first/last)
    const ordered = this.optimizeOrder(origin, selected);

    // Проверка на наличие вынужденных сетей или закрытых заведений
    if (ordered.some((item) => item.candidate.isChain)) {
      notices.push(
        'Рядом не хватило независимых мест для одного из слотов, поэтому временно добавили сетевую точку — её можно заменить в одно касание.'
      );
    }
    if (ordered.some((item) => item.candidate.opening.status === 'closed')) {
      notices.push(
        'Часть мест в этом районе сейчас может быть закрыта — проверь статус на карточках или нажми «Заменить место».'
      );
    }

    // 4. Параллельно обогащаем выбранные 3–4 точки фото/описаниями Wikimedia и строим пеший маршрут
    const [enrichments, segments] = await Promise.all([
      Promise.all(
        ordered.map((item) => this.deps.mediaEnricher.enrichFromOsmTags(item.candidate.poi.tags))
      ),
      this.deps.walkingRouter.buildSegments([
        origin,
        ...ordered.map((item) => item.candidate.poi.coordinates),
      ]),
    ]);

    const stops: RouteStop[] = ordered.map((item, idx) => {
      const enrich = enrichments[idx];
      const meta = CATEGORY_META[item.candidate.category];
      const whyHere = this.buildWhyHere(item.slot, item.candidate);

      return {
        id: item.candidate.poi.id,
        slotIndex: idx,
        slotId: item.slot.id,
        slotLabel: item.slot.label,
        category: item.candidate.category,
        name: item.candidate.poi.name,
        address: item.candidate.address,
        coordinates: item.candidate.poi.coordinates,
        openingStatus: item.candidate.opening.status,
        openingHoursRaw: item.candidate.opening.raw,
        openingStatusLabel: item.candidate.opening.label,
        estimatedStayMinutes: item.slot.stayMinutes || meta.defaultStayMinutes,
        tags: item.candidate.tagsRu,
        description: enrich?.description,
        whyHere,
        imageUrl: enrich?.imageUrl,
        website: item.candidate.poi.tags.website ?? item.candidate.poi.tags['contact:website'],
        isChain: item.candidate.isChain,
        isIndoor: item.candidate.isIndoor,
        score: item.candidate.score,
        alternativesAvailable: item.alternativesCount,
      };
    });

    const totalWalkMeters = segments.reduce((acc, s) => acc + s.distanceMeters, 0);
    const totalWalkMinutes = segments.reduce((acc, s) => acc + s.durationMinutes, 0);
    const totalStayMinutes = stops.reduce((acc, s) => acc + s.estimatedStayMinutes, 0);

    return {
      id: `rt_${crypto.randomBytes(5).toString('hex')}`,
      themeId: theme.id,
      themeTitle: theme.title,
      summary: this.buildSummary(theme, stops, parsedIntent, totalWalkMinutes, totalWalkMeters),
      origin,
      originLabel,
      stops,
      segments,
      totalWalkMeters,
      totalWalkMinutes,
      totalDurationMinutes: totalWalkMinutes + totalStayMinutes,
      effectiveRadiusMeters: effectiveRadius,
      radiusWasExpanded,
      notices: Array.from(new Set(notices)),
      weather,
      parsedIntent,
      createdAtIso: atDate.toISOString(),
    };
  }

  async replaceStop(req: ReplaceStopRequest): Promise<ReplaceStopResponse> {
    const atDate = req.clientTimeIso ? new Date(req.clientTimeIso) : new Date();
    const targetStop = req.currentStops[req.stopIndex];
    if (!targetStop) {
      throw new Error('Указанная точка маршрута не найдена.');
    }

    const radiusMeters = req.radiusMeters ?? req.parsedIntent.radiusMeters;
    const [weather, pois] = await Promise.all([
      this.deps.weatherProvider.getCurrentWeather(req.origin),
      this.deps.poiProvider.fetchNearbyPois(req.origin, radiusMeters),
    ]);

    const excluded = new Set<string>([
      ...req.excludedIds,
      ...req.currentStops.map((s) => s.id),
    ]);

    const prevCoord =
      req.stopIndex > 0 ? req.currentStops[req.stopIndex - 1]!.coordinates : req.origin;

    const matchingExtra = req.parsedIntent.extraSlots.find(
      (e) => e.category === targetStop.category
    );

    const candidates = this.findRankedCandidates({
      pois,
      category: targetStop.category,
      cuisine: matchingExtra?.cuisine,
      anchor: prevCoord,
      origin: req.origin,
      maxRadiusMeters: radiusMeters,
      preferIndoor: req.parsedIntent.preferIndoor,
      isBadWeather: Boolean(weather?.isBadWeather),
      atDate,
      excludedIds: excluded,
    });

    const nextBest = candidates[0];
    if (!nextBest) {
      throw new Error(
        `Других подходящих мест категории «${targetStop.slotLabel}» в этом радиусе пока не нашлось.`
      );
    }

    const enrichment = await this.deps.mediaEnricher.enrichFromOsmTags(nextBest.poi.tags);
    const meta = CATEGORY_META[nextBest.category];

    const newStop: RouteStop = {
      id: nextBest.poi.id,
      slotIndex: req.stopIndex,
      slotId: targetStop.slotId,
      slotLabel: targetStop.slotLabel,
      category: nextBest.category,
      name: nextBest.poi.name,
      address: nextBest.address,
      coordinates: nextBest.poi.coordinates,
      openingStatus: nextBest.opening.status,
      openingHoursRaw: nextBest.opening.raw,
      openingStatusLabel: nextBest.opening.label,
      estimatedStayMinutes: targetStop.estimatedStayMinutes || meta.defaultStayMinutes,
      tags: nextBest.tagsRu,
      description: enrichment.description,
      whyHere: this.buildWhyHere(
        {
          id: targetStop.slotId,
          label: targetStop.slotLabel,
          category: targetStop.category,
          cuisine: matchingExtra?.cuisine,
          stayMinutes: targetStop.estimatedStayMinutes,
        },
        nextBest
      ),
      imageUrl: enrichment.imageUrl,
      website: nextBest.poi.tags.website ?? nextBest.poi.tags['contact:website'],
      isChain: nextBest.isChain,
      isIndoor: nextBest.isIndoor,
      score: nextBest.score,
      alternativesAvailable: Math.max(0, candidates.length - 1),
    };

    const updatedStops = req.currentStops.map((s, i) =>
      i === req.stopIndex ? newStop : { ...s, slotIndex: i }
    );

    const segments = await this.deps.walkingRouter.buildSegments([
      req.origin,
      ...updatedStops.map((s) => s.coordinates),
    ]);

    const totalWalkMeters = segments.reduce((acc, s) => acc + s.distanceMeters, 0);
    const totalWalkMinutes = segments.reduce((acc, s) => acc + s.durationMinutes, 0);
    const totalStayMinutes = updatedStops.reduce((acc, s) => acc + s.estimatedStayMinutes, 0);
    const theme = getThemeById(req.parsedIntent.themeId) ?? THEME_CATALOG[0]!;

    const route: GeneratedRoute = {
      id: `rt_${crypto.randomBytes(5).toString('hex')}`,
      themeId: theme.id,
      themeTitle: theme.title,
      summary: this.buildSummary(theme, updatedStops, req.parsedIntent, totalWalkMinutes, totalWalkMeters),
      origin: req.origin,
      originLabel: req.originLabel,
      stops: updatedStops,
      segments,
      totalWalkMeters,
      totalWalkMinutes,
      totalDurationMinutes: totalWalkMinutes + totalStayMinutes,
      effectiveRadiusMeters: radiusMeters,
      radiusWasExpanded: false,
      notices: [],
      weather,
      parsedIntent: req.parsedIntent,
      createdAtIso: atDate.toISOString(),
    };

    return {
      route,
      replacedStopId: targetStop.id,
      newStopId: newStop.id,
      notice: `Заменили «${targetStop.name}» на «${newStop.name}» и пересчитали пеший путь.`,
    };
  }

  private buildSlotPlan(
    theme: ThemeDefinition,
    intent: ParsedIntent,
    isBadWeather: boolean,
    notices: string[]
  ): PlannedSlot[] {
    let slots: PlannedSlot[] = theme.slots.map((s) => ({
      id: s.id,
      label: s.label,
      category: s.category,
      cuisine: s.cuisine,
      preferKeywords: s.preferKeywords,
      stayMinutes: s.stayMinutes ?? CATEGORY_META[s.category].defaultStayMinutes,
      fixedOrder: s.fixedOrder,
    }));

    // 1. Обработка модификатора «Без алкоголя»
    if (intent.excludeAlcohol) {
      let replacedAlcohol = false;
      slots = slots.map((slot) => {
        if (CATEGORY_META[slot.category].isAlcohol) {
          replacedAlcohol = true;
          return {
            ...slot,
            category: 'tea_house',
            label: 'Чайная или атмосферная кофейня',
            stayMinutes: 35,
          };
        }
        return slot;
      });
      if (replacedAlcohol) {
        notices.push('Учли пожелание «без алкоголя» — заменили бары на уютные безалкогольные точки.');
      }
    }

    // 2. Обработка «Крытое от дождя»
    if (intent.preferIndoor || (isBadWeather && theme.outdoorHeavy)) {
      let replacedOutdoor = false;
      slots = slots.map((slot) => {
        if (!CATEGORY_META[slot.category].isIndoor && intent.preferIndoor) {
          replacedOutdoor = true;
          const indoorAlt: SlotCategory =
            slot.category === 'street_art' || slot.category === 'viewpoint' ? 'gallery' : 'cafe';
          return {
            ...slot,
            category: indoorAlt,
            label: indoorAlt === 'gallery' ? 'Арт-пространство внутри' : 'Уютная кофейня внутри',
            stayMinutes: CATEGORY_META[indoorAlt].defaultStayMinutes,
          };
        }
        return slot;
      });
      if (replacedOutdoor) {
        notices.push('Подобрали полностью крытый маршрут без долгих уличных остановок.');
      }
    }

    // 3. Вставка пользовательских доп. слотов (например, японский ресторан)
    for (const extra of intent.extraSlots) {
      const extraSlot: PlannedSlot = {
        id: `extra_${extra.category}_${extra.cuisine ?? 'any'}`,
        label: extra.label,
        category: extra.category,
        cuisine: extra.cuisine,
        stayMinutes: CATEGORY_META[extra.category].defaultStayMinutes,
        fixedOrder: extra.preferredPosition === 'end' ? 'last' : undefined,
        isExtra: true,
      };

      // Сохраняем формулу 3–4 мест: если слотов уже 4, компактно заменяем один повторяющийся слот
      if (slots.length >= 4) {
        const duplicateIdx = slots.findIndex(
          (s, i) => i > 0 && s.category === slots[i - 1]?.category
        );
        if (duplicateIdx >= 0) {
          slots.splice(duplicateIdx, 1);
        } else {
          slots.pop();
        }
      }

      if (extra.preferredPosition === 'end') {
        // Снимаем fixedOrder='last' с предыдущих, если еда должна быть финалом
        slots = slots.map((s) => (s.fixedOrder === 'last' ? { ...s, fixedOrder: undefined } : s));
        slots.push(extraSlot);
      } else if (extra.preferredPosition === 'start') {
        slots.unshift(extraSlot);
      } else {
        const midIdx = Math.max(1, Math.floor(slots.length / 2));
        slots.splice(midIdx, 0, extraSlot);
      }
    }

    return slots.slice(0, 4);
  }

  private selectCandidatesForSlots(params: {
    slots: PlannedSlot[];
    pois: RawPoi[];
    origin: Coordinates;
    maxRadiusMeters: number;
    preferIndoor: boolean;
    isBadWeather: boolean;
    atDate: Date;
    excludedIds: Set<string>;
  }): Array<{ slot: PlannedSlot; candidate: ScoredCandidate; alternativesCount: number }> {
    const usedIds = new Set<string>(params.excludedIds);
    const chosen: Array<{
      slot: PlannedSlot;
      candidate: ScoredCandidate;
      alternativesCount: number;
    }> = [];
    let anchor = params.origin;

    for (const slot of params.slots) {
      const ranked = this.findRankedCandidates({
        pois: params.pois,
        category: slot.category,
        cuisine: slot.cuisine,
        preferKeywords: slot.preferKeywords,
        anchor,
        origin: params.origin,
        maxRadiusMeters: params.maxRadiusMeters,
        preferIndoor: params.preferIndoor,
        isBadWeather: params.isBadWeather,
        atDate: params.atDate,
        excludedIds: usedIds,
      });

      const winner = ranked[0];
      if (!winner) continue;

      usedIds.add(winner.poi.id);
      anchor = winner.poi.coordinates;
      chosen.push({
        slot,
        candidate: winner,
        alternativesCount: Math.max(0, ranked.length - 1),
      });
    }

    return chosen;
  }

  private findRankedCandidates(params: {
    pois: RawPoi[];
    category: SlotCategory;
    cuisine?: CuisineType;
    preferKeywords?: string[];
    anchor: Coordinates;
    origin: Coordinates;
    maxRadiusMeters: number;
    preferIndoor: boolean;
    isBadWeather: boolean;
    atDate: Date;
    excludedIds: Set<string>;
  }): ScoredCandidate[] {
    const tryCategories: SlotCategory[] = [
      params.category,
      ...CATEGORY_META[params.category].fallbackCategories,
    ];

    for (let idx = 0; idx < tryCategories.length; idx++) {
      const currentCategory = tryCategories[idx]!;
      const isFallback = idx > 0;

      const filtered = params.pois.filter(
        (poi) => !params.excludedIds.has(poi.id) && matchesCategory(poi, currentCategory)
      );
      if (filtered.length === 0) continue;

      const scored = filtered.map((poi) =>
        scoreCandidate(poi, {
          anchor: params.anchor,
          origin: params.origin,
          maxRadiusMeters: params.maxRadiusMeters,
          category: currentCategory,
          cuisine: params.cuisine,
          preferKeywords: params.preferKeywords,
          preferIndoor: params.preferIndoor,
          isBadWeather: params.isBadWeather,
          atDate: params.atDate,
        })
      );

      // Если задана конкретная кухня и среди основных кандидатов есть точные совпадения, предпочитаем их
      if (!isFallback && params.cuisine && params.cuisine !== 'any') {
        const exactCuisine = scored.filter((c) => c.cuisineMatched);
        if (exactCuisine.length > 0) {
          return exactCuisine.sort((a, b) => b.score - a.score);
        }
      }

      scored.sort((a, b) => b.score - a.score);
      if (scored.length > 0) {
        return scored;
      }
    }

    return [];
  }

  /**
   * Оптимизирует порядок 3–4 точек по минимальной пешей длине,
   * уважая закреплённые позиции (first / last).
   */
  private optimizeOrder<T extends { slot: PlannedSlot; candidate: ScoredCandidate }>(
    origin: Coordinates,
    items: T[]
  ): T[] {
    if (items.length <= 2) return items;

    const first = items.find((i) => i.slot.fixedOrder === 'first');
    const last = items.find((i) => i.slot.fixedOrder === 'last' && i !== first);
    const middle = items.filter((i) => i !== first && i !== last);

    const perms = permutations(middle);
    let bestOrder = items;
    let bestDistance = Number.POSITIVE_INFINITY;

    for (const perm of perms) {
      const candidateOrder: T[] = [
        ...(first ? [first] : []),
        ...perm,
        ...(last ? [last] : []),
      ];

      let dist = 0;
      let prev = origin;
      for (const item of candidateOrder) {
        dist += haversineMeters(prev, item.candidate.poi.coordinates);
        prev = item.candidate.poi.coordinates;
      }

      if (dist < bestDistance) {
        bestDistance = dist;
        bestOrder = candidateOrder;
      }
    }

    return bestOrder;
  }

  private buildWhyHere(slot: PlannedSlot, candidate: ScoredCandidate): string {
    if (slot.cuisine && slot.cuisine !== 'any') {
      const cuisineMeta = getCuisineById(slot.cuisine);
      if (candidate.cuisineMatched) {
        return `Подобрали под твоё пожелание: ${cuisineMeta.label.toLowerCase()} в пешей доступности.`;
      }
      return `Ближайшая достойная гастро-точка по маршруту (точных совпадений по «${cuisineMeta.chipLabel}» рядом оказалось мало).`;
    }
    const templates = CATEGORY_META[candidate.category].whyTemplates;
    return templates[0] ?? 'Логично дополняет ритм и настроение прогулки.';
  }

  private buildSummary(
    theme: ThemeDefinition,
    stops: RouteStop[],
    intent: ParsedIntent,
    walkMinutes: number,
    walkMeters: number
  ): string {
    const km = (walkMeters / 1000).toFixed(1);
    const extraText =
      intent.extraSlots.length > 0
        ? ` + ${intent.extraSlots.map((s) => s.label.toLowerCase()).join(', ')}`
        : '';
    return `${theme.title}${extraText}: ${stops.length} точки, около ${walkMinutes} мин пешком (${km} км).`;
  }
}

function permutations<T>(arr: T[]): T[][] {
  if (arr.length <= 1) return [arr];
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i++) {
    const current = arr[i]!;
    const remaining = [...arr.slice(0, i), ...arr.slice(i + 1)];
    for (const perm of permutations(remaining)) {
      result.push([current, ...perm]);
    }
  }
  return result;
}
