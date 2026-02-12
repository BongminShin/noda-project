import type { FastifyInstance } from 'fastify';
import { eq, or, sql } from 'drizzle-orm';
import { randomUUID } from 'crypto';
import { db, schema } from '../../db/index.js';
import { requireAuth, getUserId } from '../middleware/auth.js';
import { workflowSchema } from '@noda/shared';
import { logAudit } from '../../auth/index.js';

export async function workflowRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireAuth);

  // ── List Workflows ──
  app.get('/workflows', async (request) => {
    const { page = 1, pageSize = 20 } = request.query as {
      page?: number;
      pageSize?: number;
    };
    const userId = getUserId(request);
    const offset = (page - 1) * pageSize;

    const whereClause = or(
      eq(schema.workflows.createdBy, userId),
      eq(schema.workflows.isTemplate, true)
    );

    const [data, countResult] = await Promise.all([
      db
        .select()
        .from(schema.workflows)
        .where(whereClause)
        .limit(pageSize)
        .offset(offset)
        .orderBy(schema.workflows.updatedAt),
      db
        .select({ count: sql<number>`count(*)` })
        .from(schema.workflows)
        .where(whereClause),
    ]);

    return {
      data,
      total: Number(countResult[0]?.count || 0),
      page,
      pageSize,
    };
  });

  // ── Get Workflow ──
  app.get('/workflows/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const [workflow] = await db
      .select()
      .from(schema.workflows)
      .where(eq(schema.workflows.id, id))
      .limit(1);
    if (!workflow) return reply.code(404).send({ error: 'Not Found' });
    return workflow;
  });

  // ── Create Workflow ──
  app.post('/workflows', async (request, reply) => {
    const body = workflowSchema.parse(request.body);
    const userId = getUserId(request);

    const [workflow] = await db
      .insert(schema.workflows)
      .values({
        name: body.name,
        description: body.description,
        steps: body.steps as unknown as Record<string, unknown>[],
        createdBy: userId,
        isTemplate: body.isTemplate,
        tags: body.tags,
      })
      .returning();

    await logAudit(userId, 'create', 'workflow', workflow.id);
    return reply.code(201).send(workflow);
  });

  // ── Update Workflow ──
  app.put('/workflows/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = workflowSchema.partial().parse(request.body);
    const userId = getUserId(request);

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (body.name !== undefined) updates.name = body.name;
    if (body.description !== undefined) updates.description = body.description;
    if (body.steps !== undefined) updates.steps = body.steps;
    if (body.isTemplate !== undefined) updates.isTemplate = body.isTemplate;
    if (body.tags !== undefined) updates.tags = body.tags;

    const [workflow] = await db
      .update(schema.workflows)
      .set(updates)
      .where(eq(schema.workflows.id, id))
      .returning();

    if (!workflow) return reply.code(404).send({ error: 'Not Found' });

    await logAudit(userId, 'update', 'workflow', id);
    return workflow;
  });

  // ── Delete Workflow ──
  app.delete('/workflows/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = getUserId(request);

    await db.delete(schema.workflows).where(eq(schema.workflows.id, id));
    await logAudit(userId, 'delete', 'workflow', id);
    return reply.code(204).send();
  });

  // ── Duplicate Workflow ──
  app.post('/workflows/:id/duplicate', async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = getUserId(request);

    const [original] = await db
      .select()
      .from(schema.workflows)
      .where(eq(schema.workflows.id, id))
      .limit(1);
    if (!original) return reply.code(404).send({ error: 'Not Found' });

    const [duplicate] = await db
      .insert(schema.workflows)
      .values({
        name: `${original.name} (Copy)`,
        description: original.description,
        steps: original.steps,
        createdBy: userId,
        isTemplate: false,
        tags: original.tags,
      })
      .returning();

    await logAudit(userId, 'duplicate', 'workflow', duplicate.id, { originalId: id });
    return reply.code(201).send(duplicate);
  });
}
