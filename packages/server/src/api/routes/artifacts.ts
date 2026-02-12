import type { FastifyInstance } from 'fastify';
import { eq, sql } from 'drizzle-orm';
import { db, schema } from '../../db/index.js';
import { requireAuth, getUserId } from '../middleware/auth.js';
import { artifactSchema } from '@noda/shared';

export async function artifactRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireAuth);

  // ── List Artifacts ──
  app.get('/artifacts', async (request) => {
    const userId = getUserId(request);
    const { page = 1, pageSize = 20 } = request.query as {
      page?: number;
      pageSize?: number;
    };
    const offset = (page - 1) * pageSize;

    const [data, countResult] = await Promise.all([
      db
        .select()
        .from(schema.artifacts)
        .where(eq(schema.artifacts.userId, userId))
        .limit(pageSize)
        .offset(offset)
        .orderBy(sql`${schema.artifacts.createdAt} DESC`),
      db
        .select({ count: sql<number>`count(*)` })
        .from(schema.artifacts)
        .where(eq(schema.artifacts.userId, userId)),
    ]);

    return {
      data,
      total: Number(countResult[0]?.count || 0),
      page,
      pageSize,
    };
  });

  // ── Get Artifact ──
  app.get('/artifacts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const [artifact] = await db
      .select()
      .from(schema.artifacts)
      .where(eq(schema.artifacts.id, id))
      .limit(1);
    if (!artifact) return reply.code(404).send({ error: 'Not Found' });
    return artifact;
  });

  // ── Save Artifact ──
  app.post('/artifacts', async (request, reply) => {
    const body = artifactSchema.parse(request.body);
    const userId = getUserId(request);

    const [artifact] = await db
      .insert(schema.artifacts)
      .values({ ...body, userId })
      .returning();

    return reply.code(201).send(artifact);
  });

  // ── Delete Artifact ──
  app.delete('/artifacts/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    await db.delete(schema.artifacts).where(eq(schema.artifacts.id, id));
    return reply.code(204).send();
  });
}
