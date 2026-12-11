import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { GeocoderClient } from '../clients/geocoder';

const SearchQuerySchema = z.object({
  q: z.string().trim().min(2).max(160),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lon: z.coerce.number().min(-180).max(180).optional(),
});

const ReverseQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
});

export async function registerGeocodeRoutes(
  app: FastifyInstance,
  geocoder: GeocoderClient
): Promise<void> {
  app.get('/api/geocode/search', async (request, reply) => {
    const parsed = SearchQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Некорректный поисковый запрос',
        details: parsed.error.flatten(),
      });
    }

    const { q, lat, lon } = parsed.data;
    const bias = lat !== undefined && lon !== undefined ? { lat, lon } : undefined;
    const results = await geocoder.search(q, bias);
    return { results };
  });

  app.get('/api/geocode/reverse', async (request, reply) => {
    const parsed = ReverseQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Некорректные координаты',
        details: parsed.error.flatten(),
      });
    }

    const label = await geocoder.reverse({ lat: parsed.data.lat, lon: parsed.data.lon });
    return { label };
  });
}
