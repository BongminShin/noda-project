import type { FastifyInstance } from 'fastify';
import { eq, and, sql } from 'drizzle-orm';
import { db, schema } from '../../db/index.js';
import { requireAuth, getUserId } from '../middleware/auth.js';
import { runCreateSchema } from '@noda/shared';
import { enqueueWorkflowRun, cancelJob } from '../../queue/index.js';
import { logAudit } from '../../auth/index.js';

export async function runRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireAuth);

  // ── Start Run (async) ──
  app.post('/workflows/:workflowId/runs', async (request, reply) => {
    const { workflowId } = request.params as { workflowId: string };
    const body = runCreateSchema.parse(request.body);
    const userId = getUserId(request);

    // Verify workflow exists
    const [workflow] = await db
      .select({ id: schema.workflows.id })
      .from(schema.workflows)
      .where(eq(schema.workflows.id, workflowId))
      .limit(1);

    if (!workflow) {
      return reply.code(404).send({ error: 'Not Found', message: 'Workflow not found' });
    }

    // Idempotency check
    if (body.idempotencyKey) {
      const [existing] = await db
        .select()
        .from(schema.runs)
        .where(eq(schema.runs.idempotencyKey, body.idempotencyKey))
        .limit(1);

      if (existing) {
        return reply.code(200).send({ runId: existing.id, status: existing.status });
      }
    }

    // Create run record
    const [run] = await db
      .insert(schema.runs)
      .values({
        workflowId,
        userId,
        status: 'queued',
        inputs: body.inputs as Record<string, unknown>,
        idempotencyKey: body.idempotencyKey,
      })
      .returning();

    // Enqueue for async execution
    await enqueueWorkflowRun(run.id);

    await logAudit(userId, 'start_run', 'run', run.id, { workflowId });

    // Fire telemetry
    await db.insert(schema.telemetryEvents).values({
      event: 'workflow_run_started',
      userId,
      metadata: { workflowId, runId: run.id },
    });

    return reply.code(202).send({ runId: run.id, status: 'queued' });
  });

  // ── List Runs for Workflow ──
  app.get('/workflows/:workflowId/runs', async (request) => {
    const { workflowId } = request.params as { workflowId: string };
    const userId = getUserId(request);
    const { page = 1, pageSize = 20 } = request.query as {
      page?: number;
      pageSize?: number;
    };
    const offset = (page - 1) * pageSize;

    const whereClause = and(
      eq(schema.runs.workflowId, workflowId),
      eq(schema.runs.userId, userId)
    );

    const [data, countResult] = await Promise.all([
      db
        .select()
        .from(schema.runs)
        .where(whereClause)
        .limit(pageSize)
        .offset(offset)
        .orderBy(sql`${schema.runs.createdAt} DESC`),
      db
        .select({ count: sql<number>`count(*)` })
        .from(schema.runs)
        .where(whereClause),
    ]);

    return {
      data,
      total: Number(countResult[0]?.count || 0),
      page,
      pageSize,
    };
  });

  // ── Get Run Detail ──
  app.get('/runs/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const [run] = await db.select().from(schema.runs).where(eq(schema.runs.id, id)).limit(1);
    if (!run) return reply.code(404).send({ error: 'Not Found' });
    return run;
  });

  // ── Cancel Run ──
  app.post('/runs/:id/cancel', async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = getUserId(request);

    const [run] = await db.select().from(schema.runs).where(eq(schema.runs.id, id)).limit(1);
    if (!run) return reply.code(404).send({ error: 'Not Found' });

    if (run.status === 'completed' || run.status === 'failed' || run.status === 'cancelled') {
      return reply.code(400).send({ error: 'Bad Request', message: `Run already ${run.status}` });
    }

    await cancelJob(id);
    await db.update(schema.runs).set({ status: 'cancelled' }).where(eq(schema.runs.id, id));
    await logAudit(userId, 'cancel_run', 'run', id);

    return { status: 'cancelled' };
  });
}
