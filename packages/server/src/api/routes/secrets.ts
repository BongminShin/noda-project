import type { FastifyInstance } from 'fastify';
import { eq, and } from 'drizzle-orm';
import { db, schema } from '../../db/index.js';
import { requireAuth, getUserId } from '../middleware/auth.js';
import { secretSchema } from '@noda/shared';
import { encryptSecret, logAudit } from '../../auth/index.js';

export async function secretRoutes(app: FastifyInstance) {
  app.addHook('onRequest', requireAuth);

  // ── List Secrets (names only) ──
  app.get('/secrets', async (request) => {
    const userId = getUserId(request);
    const secrets = await db
      .select({
        id: schema.userSecrets.id,
        name: schema.userSecrets.name,
        provider: schema.userSecrets.provider,
        createdAt: schema.userSecrets.createdAt,
      })
      .from(schema.userSecrets)
      .where(eq(schema.userSecrets.userId, userId));
    return secrets;
  });

  // ── Store Secret ──
  app.post('/secrets', async (request, reply) => {
    const body = secretSchema.parse(request.body);
    const userId = getUserId(request);

    const { encrypted, iv, authTag } = encryptSecret(body.value);

    const [secret] = await db
      .insert(schema.userSecrets)
      .values({
        userId,
        name: body.name,
        provider: body.provider,
        encryptedValue: encrypted,
        iv,
        authTag,
      })
      .returning({
        id: schema.userSecrets.id,
        name: schema.userSecrets.name,
        provider: schema.userSecrets.provider,
        createdAt: schema.userSecrets.createdAt,
      });

    await logAudit(userId, 'create', 'secret', secret.id);
    return reply.code(201).send(secret);
  });

  // ── Delete Secret ──
  app.delete('/secrets/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const userId = getUserId(request);

    await db
      .delete(schema.userSecrets)
      .where(and(eq(schema.userSecrets.id, id), eq(schema.userSecrets.userId, userId)));

    await logAudit(userId, 'delete', 'secret', id);
    return reply.code(204).send();
  });
}
