import type { FastifyInstance } from 'fastify';
import { loginSchema, registerSchema } from '@noda/shared';
import {
  createUser,
  findUserByEmail,
  verifyPassword,
  generateTokens,
  storeRefreshToken,
  validateRefreshToken,
  revokeRefreshToken,
  logAudit,
} from '../../auth/index.js';

export async function authRoutes(app: FastifyInstance) {
  // ── Register ──
  app.post('/auth/register', async (request, reply) => {
    const body = registerSchema.parse(request.body);

    const existing = await findUserByEmail(body.email);
    if (existing) {
      return reply.code(409).send({ error: 'Conflict', message: 'Email already registered' });
    }

    const user = await createUser(body.email, body.password, body.name);
    const { accessToken, refreshToken } = generateTokens(app, user.id, user.role);
    await storeRefreshToken(user.id, refreshToken);

    await logAudit(user.id, 'register', 'user', user.id);

    return reply.code(201).send({
      accessToken,
      refreshToken,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });
  });

  // ── Login ──
  app.post('/auth/login', async (request, reply) => {
    const body = loginSchema.parse(request.body);

    const user = await findUserByEmail(body.email);
    if (!user) {
      return reply.code(401).send({ error: 'Unauthorized', message: 'Invalid credentials' });
    }

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      return reply.code(401).send({ error: 'Unauthorized', message: 'Invalid credentials' });
    }

    const { accessToken, refreshToken } = generateTokens(app, user.id, user.role);
    await storeRefreshToken(user.id, refreshToken);

    await logAudit(user.id, 'login', 'user', user.id);

    return reply.code(200).send({ accessToken, refreshToken });
  });

  // ── Refresh ──
  app.post('/auth/refresh', async (request, reply) => {
    const { refreshToken } = request.body as { refreshToken: string };
    if (!refreshToken) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Missing refresh token' });
    }

    const tokenRow = await validateRefreshToken(refreshToken);
    if (!tokenRow) {
      return reply.code(401).send({ error: 'Unauthorized', message: 'Invalid refresh token' });
    }

    // Rotate tokens
    await revokeRefreshToken(refreshToken);
    const { accessToken: newAccess, refreshToken: newRefresh } = generateTokens(
      app,
      tokenRow.userId,
      'user'
    );
    await storeRefreshToken(tokenRow.userId, newRefresh);

    return reply.code(200).send({ accessToken: newAccess, refreshToken: newRefresh });
  });
}
