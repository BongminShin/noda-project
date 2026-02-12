import type { FastifyInstance } from 'fastify';
import { eq, and, gt } from 'drizzle-orm';
import { db, schema } from '../../db/index.js';
import { requireAuth, getUserId } from '../middleware/auth.js';
import { syncPushSchema } from '@noda/shared';
import type { SyncChange } from '@noda/shared';

export async function syncRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireAuth);

  // ── Push local changes ──
  app.post('/sync/push', async (request) => {
    const body = syncPushSchema.parse(request.body);
    const userId = getUserId(request);

    let applied = 0;
    const conflicts: SyncChange[] = [];

    for (const change of body.changes) {
      try {
        await db.insert(schema.syncQueue).values({
          userId,
          tableName: change.table,
          operation: change.operation,
          data: change.data as Record<string, unknown>,
          localTimestamp: new Date(change.localTimestamp),
          applied: true,
        });

        // Apply change to the actual table
        await applyChange(change, userId);
        applied++;
      } catch {
        conflicts.push(change);
      }
    }

    return { applied, conflicts };
  });

  // ── Pull server changes since timestamp ──
  app.get('/sync/pull', async (request) => {
    const { since } = request.query as { since: string };
    const userId = getUserId(request);
    const sinceDate = new Date(since);

    // Pull updated roles
    const updatedRoles = await db
      .select()
      .from(schema.roles)
      .where(
        and(
          eq(schema.roles.createdBy, userId),
          gt(schema.roles.updatedAt, sinceDate)
        )
      );

    // Pull updated workflows
    const updatedWorkflows = await db
      .select()
      .from(schema.workflows)
      .where(
        and(
          eq(schema.workflows.createdBy, userId),
          gt(schema.workflows.updatedAt, sinceDate)
        )
      );

    return {
      roles: updatedRoles,
      workflows: updatedWorkflows,
      serverTimestamp: new Date().toISOString(),
    };
  });
}

async function applyChange(change: SyncChange, userId: string): Promise<void> {
  const { table, operation, data } = change;

  switch (table) {
    case 'roles':
      if (operation === 'insert') {
        await db.insert(schema.roles).values({
          ...(data as Record<string, unknown>),
          createdBy: userId,
        } as typeof schema.roles.$inferInsert);
      } else if (operation === 'update' && data.id) {
        await db
          .update(schema.roles)
          .set({ ...(data as Record<string, unknown>), updatedAt: new Date() })
          .where(eq(schema.roles.id, data.id as string));
      } else if (operation === 'delete' && data.id) {
        await db.delete(schema.roles).where(eq(schema.roles.id, data.id as string));
      }
      break;

    case 'workflows':
      if (operation === 'insert') {
        await db.insert(schema.workflows).values({
          ...(data as Record<string, unknown>),
          createdBy: userId,
        } as typeof schema.workflows.$inferInsert);
      } else if (operation === 'update' && data.id) {
        await db
          .update(schema.workflows)
          .set({ ...(data as Record<string, unknown>), updatedAt: new Date() })
          .where(eq(schema.workflows.id, data.id as string));
      } else if (operation === 'delete' && data.id) {
        await db.delete(schema.workflows).where(eq(schema.workflows.id, data.id as string));
      }
      break;
  }
}
