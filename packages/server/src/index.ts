import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

import { authRoutes } from './api/routes/auth.js';
import { roleRoutes } from './api/routes/roles.js';
import { workflowRoutes } from './api/routes/workflows.js';
import { runRoutes } from './api/routes/runs.js';
import { artifactRoutes } from './api/routes/artifacts.js';
import { secretRoutes } from './api/routes/secrets.js';
import { syncRoutes } from './api/routes/sync.js';
import { adminRoutes } from './api/routes/admin.js';
import { telemetryRoutes } from './api/routes/telemetry.js';
import { startWorker, shutdownWorker } from './queue/index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

async function main() {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL || 'info',
      transport:
        process.env.NODE_ENV !== 'production'
          ? { target: 'pino-pretty', options: { colorize: true } }
          : undefined,
    },
  });

  // ─── Plugins ───
  await app.register(cors, {
    origin: process.env.CORS_ORIGIN || '*',
    credentials: true,
  });

  await app.register(jwt, {
    secret: process.env.JWT_SECRET || 'noda-dev-secret-change-in-production',
  });

  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
  });

  // Serve admin dashboard static files
  await app.register(fastifyStatic, {
    root: join(__dirname, 'admin', 'public'),
    prefix: '/admin/',
    decorateReply: false,
  });

  // ─── Health Check ───
  app.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }));

  // ─── API Routes (all under /api/v1) ───
  await app.register(
    async (api) => {
      await api.register(authRoutes);
      await api.register(roleRoutes);
      await api.register(workflowRoutes);
      await api.register(runRoutes);
      await api.register(artifactRoutes);
      await api.register(secretRoutes);
      await api.register(syncRoutes);
      await api.register(adminRoutes);
      await api.register(telemetryRoutes);
    },
    { prefix: '/api/v1' }
  );

  // ─── Error Handler ───
  app.setErrorHandler((error: Error & { statusCode?: number }, _request, reply) => {
    app.log.error(error);

    // Zod validation errors
    if (error.name === 'ZodError') {
      return reply.code(400).send({
        error: 'Validation Error',
        message: 'Invalid request data',
        details: error.message,
      });
    }

    const statusCode = error.statusCode ?? 500;
    return reply.code(statusCode).send({
      error: error.name || 'Internal Server Error',
      message: error.message || 'Something went wrong',
      statusCode,
    });
  });

  // ─── Start Worker ───
  const workerConcurrency = parseInt(process.env.WORKER_CONCURRENCY || '3');
  startWorker(workerConcurrency);
  app.log.info(`BullMQ worker started (concurrency: ${workerConcurrency})`);

  // ─── Start Server ───
  const port = parseInt(process.env.PORT || '4000');
  const host = process.env.HOST || '0.0.0.0';

  await app.listen({ port, host });
  app.log.info(`Noda server listening on ${host}:${port}`);

  // ─── Graceful Shutdown ───
  const shutdown = async () => {
    app.log.info('Shutting down...');
    await shutdownWorker();
    await app.close();
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
