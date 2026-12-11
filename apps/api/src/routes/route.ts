import type { FastifyInstance } from 'fastify';
import {
  ModifiersSchema,
  ReplaceStopRequestSchema,
  RouteGenerateRequestSchema,
} from '@marshrut/shared';
import { z } from 'zod';
import type { RouteBuilder } from '../engine/routeBuilder';
import type { IIntentParser } from '../nlu/types';

const IntentParseRequestSchema = z.object({
  themeId: z.string().optional(),
  query: z.string().max(400).optional(),
  modifiers: ModifiersSchema.optional(),
});

export async function registerRouteEndpoints(
  app: FastifyInstance,
  deps: {
    intentParser: IIntentParser;
    routeBuilder: RouteBuilder;
  }
): Promise<void> {
  app.post('/api/intent/parse', async (request, reply) => {
    const parsed = IntentParseRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Некорректные параметры запроса намерения',
        details: parsed.error.flatten(),
      });
    }
    const intent = await deps.intentParser.parse(parsed.data);
    return { intent };
  });

  app.post('/api/routes/generate', async (request, reply) => {
    const parsed = RouteGenerateRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Проверь параметры построения маршрута',
        details: parsed.error.flatten(),
      });
    }

    try {
      const data = parsed.data;
      const intent = await deps.intentParser.parse({
        themeId: data.themeId,
        query: data.query,
        modifiers: data.modifiers,
      });

      const atDate = data.clientTimeIso ? new Date(data.clientTimeIso) : new Date();
      const route = await deps.routeBuilder.generateRoute({
        origin: data.origin,
        originLabel: data.originLabel,
        parsedIntent: intent,
        atDate,
      });

      return route;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Не удалось собрать маршрут. Попробуй ещё раз.';
      return reply.code(422).send({ error: message });
    }
  });

  app.post('/api/routes/replace-stop', async (request, reply) => {
    const parsed = ReplaceStopRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: 'Некорректные данные для замены точки',
        details: parsed.error.flatten(),
      });
    }

    try {
      const result = await deps.routeBuilder.replaceStop(parsed.data);
      return result;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Не удалось подобрать альтернативное место.';
      return reply.code(422).send({ error: message });
    }
  });
}
