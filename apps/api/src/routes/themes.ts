import type { FastifyInstance } from 'fastify';
import { CUISINE_CATALOG, getThemeSummaries } from '@marshrut/shared';

export async function registerThemeRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/themes', async () => {
    return {
      themes: getThemeSummaries(),
      cuisines: CUISINE_CATALOG.filter((c) => c.id !== 'any').map((c) => ({
        id: c.id,
        label: c.label,
        chipLabel: c.chipLabel,
      })),
    };
  });
}
