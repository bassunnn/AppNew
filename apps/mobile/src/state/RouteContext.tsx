import React, { createContext, useCallback, useContext, useState } from 'react';
import type { GeneratedRoute, RouteGenerateRequest } from '@marshrut/shared';
import { generateRouteApi, replaceStopApi } from '../services/api';

interface RouteContextValue {
  route: GeneratedRoute | null;
  isGenerating: boolean;
  replacingIndex: number | null;
  error: string | null;
  lastNotice: string | null;
  selectedStopIndex: number | null;
  setSelectedStopIndex: (idx: number | null) => void;
  generate: (req: RouteGenerateRequest) => Promise<boolean>;
  replaceStop: (stopIndex: number) => Promise<void>;
  clearError: () => void;
}

const RouteContext = createContext<RouteContextValue | null>(null);

export function RouteProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<GeneratedRoute | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [replacingIndex, setReplacingIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastNotice, setLastNotice] = useState<string | null>(null);
  const [selectedStopIndex, setSelectedStopIndex] = useState<number | null>(null);
  const [excludedBySlot, setExcludedBySlot] = useState<Record<string, string[]>>({});

  const generate = useCallback(async (req: RouteGenerateRequest): Promise<boolean> => {
    setIsGenerating(true);
    setError(null);
    setLastNotice(null);
    setSelectedStopIndex(null);

    try {
      const generated = await generateRouteApi(req);
      setRoute(generated);
      setExcludedBySlot({});
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось построить маршрут');
      return false;
    } finally {
      setIsGenerating(false);
    }
  }, []);

  const replaceStop = useCallback(
    async (stopIndex: number) => {
      if (!route) return;
      const target = route.stops[stopIndex];
      if (!target) return;

      setReplacingIndex(stopIndex);
      setError(null);

      try {
        const slotKey = target.slotId;
        const prevExcluded = excludedBySlot[slotKey] ?? [];
        const nextExcluded = Array.from(new Set([...prevExcluded, target.id]));

        const res = await replaceStopApi({
          origin: route.origin,
          originLabel: route.originLabel,
          parsedIntent: route.parsedIntent,
          currentStops: route.stops,
          stopIndex,
          excludedIds: nextExcluded,
          radiusMeters: route.effectiveRadiusMeters,
        });

        setExcludedBySlot((prev) => ({
          ...prev,
          [slotKey]: [...nextExcluded, res.newStopId],
        }));
        setRoute(res.route);
        setSelectedStopIndex(stopIndex);
        if (res.notice) {
          setLastNotice(res.notice);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Не удалось заменить место');
      } finally {
        setReplacingIndex(null);
      }
    },
    [route, excludedBySlot]
  );

  const clearError = useCallback(() => setError(null), []);

  return (
    <RouteContext.Provider
      value={{
        route,
        isGenerating,
        replacingIndex,
        error,
        lastNotice,
        selectedStopIndex,
        setSelectedStopIndex,
        generate,
        replaceStop,
        clearError,
      }}
    >
      {children}
    </RouteContext.Provider>
  );
}

export function useRouteState(): RouteContextValue {
  const ctx = useContext(RouteContext);
  if (!ctx) {
    throw new Error('useRouteState must be used inside RouteProvider');
  }
  return ctx;
}
