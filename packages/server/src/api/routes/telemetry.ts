import type { FastifyInstance } from 'fastify';
import { db, schema } from '../../db/index.js';
import { requireAuth, getUserId } from '../middleware/auth.js';
import { telemetrySchema } from '@noda/shared';

export async function telemetryRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireAuth);

  app.post('/telemetry/events', async (request, reply) => {
    const body = telemetrySchema.parse(request.body);
    const userId = getUserId(request);

    const values = body.events.map((evt) => ({
      event: evt.event,
      userId,
      metadata: evt.metadata as Record<string, unknown>,
    }));

    if (values.length > 0) {
      await db.insert(schema.telemetryEvents).values(values);
    }

    return reply.code(202).send({ accepted: values.length });
  });
}
