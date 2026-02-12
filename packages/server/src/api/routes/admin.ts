import type { FastifyInstance } from 'fastify';
import { eq, sql, desc } from 'drizzle-orm';
import { db, schema } from '../../db/index.js';
import { requireAdmin } from '../middleware/auth.js';
import { getQueueStats, getJobs } from '../../queue/index.js';

export async function adminRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireAdmin);

  // ── Dashboard Stats ──
  app.get('/admin/dashboard', async () => {
    const [[usersCount], [workflowsCount], [runsCount], recentRuns, [failedCount], [avgDuration]] =
      await Promise.all([
        db.select({ count: sql<number>`count(*)` }).from(schema.users),
        db.select({ count: sql<number>`count(*)` }).from(schema.workflows),
        db.select({ count: sql<number>`count(*)` }).from(schema.runs),
        db
          .select()
          .from(schema.runs)
          .orderBy(desc(schema.runs.createdAt))
          .limit(10),
        db
          .select({ count: sql<number>`count(*)` })
          .from(schema.runs)
          .where(eq(schema.runs.status, 'failed')),
        db
          .select({
            avg: sql<number>`COALESCE(AVG(EXTRACT(EPOCH FROM (completed_at - started_at)) * 1000), 0)`,
          })
          .from(schema.runs)
          .where(eq(schema.runs.status, 'completed')),
      ]);

    const totalRuns = Number(runsCount?.count || 0);
    const totalFailed = Number(failedCount?.count || 0);

    return {
      totalUsers: Number(usersCount?.count || 0),
      totalWorkflows: Number(workflowsCount?.count || 0),
      totalRuns,
      recentRuns,
      failureRate: totalRuns > 0 ? totalFailed / totalRuns : 0,
      avgDurationMs: Number(avgDuration?.avg || 0),
      queue: await getQueueStats(),
    };
  });

  // ── Audit Log ──
  app.get('/admin/audit-log', async (request) => {
    const { page = 1, pageSize = 50, userId, action } = request.query as {
      page?: number;
      pageSize?: number;
      userId?: string;
      action?: string;
    };
    const offset = (page - 1) * pageSize;

    let query = db.select().from(schema.auditLog).orderBy(desc(schema.auditLog.timestamp));

    if (userId) {
      query = query.where(eq(schema.auditLog.userId, userId)) as typeof query;
    }
    if (action) {
      query = query.where(eq(schema.auditLog.action, action)) as typeof query;
    }

    const data = await query.limit(pageSize).offset(offset);
    return { data, page, pageSize };
  });

  // ── Queue Jobs ──
  app.get('/admin/jobs', async (request) => {
    const { status = 'active' } = request.query as { status?: string };
    const jobs = await getJobs(status as 'waiting' | 'active' | 'completed' | 'failed');
    return jobs.map((j) => ({
      id: j.id,
      name: j.name,
      data: j.data,
      progress: j.progress,
      timestamp: j.timestamp,
      attemptsMade: j.attemptsMade,
    }));
  });
}
