import OpeningHours from 'opening_hours';
import type { Coordinates, OpeningStatus } from '@marshrut/shared';

export interface OpeningEvaluation {
  status: OpeningStatus;
  label: string;
  raw?: string;
}

/**
 * Честная оценка часов работы OSM через библиотеку opening_hours.
 * Если тег отсутствует или не распознан — не выдумываем статус.
 */
export function evaluateOpeningHours(
  openingHoursRaw: string | undefined,
  coordinates: Coordinates,
  atDate: Date
): OpeningEvaluation {
  if (!openingHoursRaw || openingHoursRaw.trim().length === 0) {
    return {
      status: 'unknown',
      label: 'Часы работы не указаны',
    };
  }

  const trimmed = openingHoursRaw.trim();
  if (trimmed === '24/7') {
    return {
      status: 'open',
      label: 'Открыто круглосуточно',
      raw: trimmed,
    };
  }

  try {
    const oh = new OpeningHours(trimmed, {
      lat: String(coordinates.lat),
      lon: String(coordinates.lon),
      address: { country_code: 'ru', state: '' },
    });

    const isOpen = oh.getState(atDate);
    if (isOpen) {
      const nextChange = oh.getNextChange(atDate);
      if (nextChange) {
        const diffMin = Math.round((nextChange.getTime() - atDate.getTime()) / 60_000);
        if (diffMin > 0 && diffMin <= 90) {
          return {
            status: 'open',
            label: `Открыто (закроется через ~${diffMin} мин)`,
            raw: trimmed,
          };
        }
        const hh = String(nextChange.getHours()).padStart(2, '0');
        const mm = String(nextChange.getMinutes()).padStart(2, '0');
        return {
          status: 'open',
          label: `Открыто сейчас · до ${hh}:${mm}`,
          raw: trimmed,
        };
      }
      return {
        status: 'open',
        label: 'Открыто сейчас',
        raw: trimmed,
      };
    }

    const nextOpen = oh.getNextChange(atDate);
    if (nextOpen) {
      const hh = String(nextOpen.getHours()).padStart(2, '0');
      const mm = String(nextOpen.getMinutes()).padStart(2, '0');
      return {
        status: 'closed',
        label: `Закрыто сейчас · откроется в ${hh}:${mm}`,
        raw: trimmed,
      };
    }
    return {
      status: 'closed',
      label: 'Закрыто сейчас',
      raw: trimmed,
    };
  } catch {
    return {
      status: 'unknown',
      label: 'Часы работы не указаны',
      raw: trimmed,
    };
  }
}
