import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { executeWorkflow } from '../engine/workflow-runner.js';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';

const connection = new IORedis(REDIS_URL, {
  maxRetriesPerRequest: null,
});

// ─── Workflow Execution Queue ───

export const workflowQueue = new Queue('workflow-execution', {
  connection,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
    removeOnComplete: { count: 1000 },
    removeOnFail: { count: 5000 },
  },
});

// ─── Worker ───

let worker: Worker | null = null;

export function startWorker(concurrency = 3): Worker {
  if (worker) return worker;

  worker = new Worker(
    'workflow-execution',
    async (job) => {
      const { runId } = job.data as { runId: string };
      console.log(`[Worker] Starting workflow run: ${runId}`);

      try {
        await executeWorkflow(runId);
        console.log(`[Worker] Completed run: ${runId}`);
      } catch (error) {
        console.error(`[Worker] Failed run: ${runId}`, error);
        throw error;
      }
    },
    {
      connection,
      concurrency,
      limiter: {
        max: 10,
        duration: 60000, // Max 10 jobs per minute
      },
    }
  );

  worker.on('completed', (job) => {
    console.log(`[Worker] Job ${job.id} completed`);
  });

  worker.on('failed', (job, err) => {
    console.error(`[Worker] Job ${job?.id} failed:`, err.message);
  });

  worker.on('error', (err) => {
    console.error('[Worker] Error:', err);
  });

  return worker;
}

// ─── Queue Helpers ───

export async function enqueueWorkflowRun(runId: string): Promise<string> {
  const job = await workflowQueue.add(
    'execute',
    { runId },
    {
      jobId: runId, // Use runId as jobId for idempotency
    }
  );
  return job.id || runId;
}

export async function cancelJob(runId: string): Promise<boolean> {
  const job = await workflowQueue.getJob(runId);
  if (!job) return false;

  const state = await job.getState();
  if (state === 'active') {
    // For active jobs, we rely on the runner checking the DB status
    return true;
  }
  if (state === 'waiting' || state === 'delayed') {
    await job.remove();
    return true;
  }
  return false;
}

export async function getQueueStats() {
  const [waiting, active, completed, failed] = await Promise.all([
    workflowQueue.getWaitingCount(),
    workflowQueue.getActiveCount(),
    workflowQueue.getCompletedCount(),
    workflowQueue.getFailedCount(),
  ]);
  return { waiting, active, completed, failed };
}

export async function getJobs(status: 'waiting' | 'active' | 'completed' | 'failed', start = 0, end = 20) {
  const statusMap: Record<string, 'wait' | 'active' | 'completed' | 'failed'> = {
    waiting: 'wait',
    active: 'active',
    completed: 'completed',
    failed: 'failed',
  };
  return workflowQueue.getJobs([statusMap[status] || 'wait'], start, end);
}

export async function shutdownWorker(): Promise<void> {
  if (worker) {
    await worker.close();
    worker = null;
  }
  await connection.quit();
}
