import type { FastifyInstance } from 'fastify';
import { eq, or, sql } from 'drizzle-orm';
import { db, schema } from '../../db/index.js';
import { requireAuth, getUserId } from '../middleware/auth.js';
import { roleSchema } from '@noda/shared';
import { logAudit } from '../../auth/index.js';

export async function roleRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireAuth);

  // ── List Roles ──
  app.get('/roles', async (request) => {
    const { page = 1, pageSize = 20, templateOnly } = request.query as {
      page?: number;
      pageSize?: number;
      templateOnly?: boolean;
    };
    const userId = getUserId(request);
    const offset = (page - 1) * pageSize;

    const whereClause = templateOnly
      ? eq(schema.roles.isTemplate, true)
      : or(eq(schema.roles.createdBy, userId), eq(schema.roles.isTemplate, true));

    const [data, countResult] = await Promise.all([
      db
        .select()
        .from(schema.roles)
        .where(whereClause)
        .limit(pageSize)
        .offset(offset)
        .orderBy(schema.roles.createdAt),
      db
        .select({ count: sql<number>`count(*)` })
        .from(schema.roles)
        .where(whereClause),
    ]);

    return {
      data,
      total: Number(countResult[0]?.count || 0),
      page,
      pageSize,
    };
  });

  // ── Get Role ──
  app.get('/roles/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const [role] = await db.select().from(schema.roles).where(eq(schema.roles.id, id)).limit(1);
    if (!role) return reply.code(404).send({ error: 'Not Found' });
    return role;
  });

  // ── Create Role ──
  app.post('/roles', async (request, reply) => {
    const body = roleSchema.parse(request.body);
    const userId = getUserId(request);

    const [role] = await db
      .insert(schema.roles)
      .values({ ...body, createdBy: userId })
      .returning();

    await logAudit(userId, 'create', 'role', role.id);
    return reply.code(201).send(role);
  });

  // ── Update Role ──
  app.put('/roles/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = roleSchema.partial().parse(request.body);
    const userId = getUserId(request);

    const [role] = await db
      .update(schema.roles)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(schema.roles.id, id))
      .returning();

    if (!role) return reply.code(404).send({ error: 'Not Found' });

    await logAudit(userId, 'update', 'role', id);
    return role;
  });

  // ── Delete Role ──
  app.delete('/roles/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = getUserId(request);

    await db.delete(schema.roles).where(eq(schema.roles.id, id));
    await logAudit(userId, 'delete', 'role', id);
    return reply.code(204).send();
  });
}
