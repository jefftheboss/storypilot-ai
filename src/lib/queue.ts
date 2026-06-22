import { Queue, Worker, Job, QueueEvents } from "bullmq";
import Redis from "ioredis";
import { logger } from "./logger";

function getBullConnection(): Redis | { host: string; port: number } {
  const url = process.env.REDIS_URL;
  if (url) {
    const isTls = url.startsWith("rediss://");
    return new Redis(url, {
      maxRetriesPerRequest: null,
      enableReadyCheck: false,
      ...(isTls && { tls: {} }),
    });
  }
  return {
    host: process.env.REDIS_HOST || "localhost",
    port: parseInt(process.env.REDIS_PORT || "6379", 10),
  };
}

const connection = getBullConnection();

export const QUEUE_NAMES = {
  STORY_GENERATION: "story-generation",
  AI_REVIEW: "ai-review",
  THUMBNAIL: "thumbnail-generation",
  VOICE: "voice-generation",
  VIDEO_RENDER: "video-render",
  TREND_DISCOVERY: "trend-discovery",
  PUBLISH: "publish",
  ANALYTICS_SYNC: "analytics-sync",
  WORKFLOW: "workflow",
  NOTIFICATION: "notification",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];

const queues = new Map<string, Queue>();

export function getQueue(name: QueueName): Queue {
  if (!queues.has(name)) {
    queues.set(
      name,
      new Queue(name, {
        connection,
        defaultJobOptions: {
          attempts: 3,
          backoff: { type: "exponential", delay: 5000 },
          removeOnComplete: { count: 1000 },
          removeOnFail: { count: 5000 },
        },
      })
    );
  }
  return queues.get(name)!;
}

export interface JobData {
  userId: string;
  storyId?: string;
  channelId?: string;
  workflowId?: string;
  [key: string]: unknown;
}

export async function addJob<T extends JobData>(
  queueName: QueueName,
  jobName: string,
  data: T,
  options?: { priority?: number; delay?: number }
): Promise<Job<T>> {
  const queue = getQueue(queueName);
  const job = await queue.add(jobName, data, {
    priority: options?.priority,
    delay: options?.delay,
  });
  logger.info(`Job added to ${queueName}`, { jobId: job.id, jobName });
  return job as Job<T>;
}

export function createWorker<T extends JobData>(
  queueName: QueueName,
  processor: (job: Job<T>) => Promise<unknown>,
  concurrency = parseInt(process.env.WORKER_CONCURRENCY || "5", 10)
): Worker<T> {
  const worker = new Worker<T>(queueName, processor, {
    connection,
    concurrency,
  });

  worker.on("completed", (job) => {
    logger.info(`Job completed: ${queueName}`, { jobId: job.id });
  });

  worker.on("failed", (job, err) => {
    logger.error(`Job failed: ${queueName}`, {
      jobId: job?.id,
      error: err.message,
    });
  });

  return worker;
}

export function createQueueEvents(queueName: QueueName): QueueEvents {
  return new QueueEvents(queueName, { connection });
}

export async function getQueueStats(queueName: QueueName) {
  const queue = getQueue(queueName);
  const [waiting, active, completed, failed, delayed] = await Promise.all([
    queue.getWaitingCount(),
    queue.getActiveCount(),
    queue.getCompletedCount(),
    queue.getFailedCount(),
    queue.getDelayedCount(),
  ]);
  return { waiting, active, completed, failed, delayed };
}

export async function getAllQueueStats() {
  const stats: Record<string, Awaited<ReturnType<typeof getQueueStats>>> = {};
  for (const name of Object.values(QUEUE_NAMES)) {
    stats[name] = await getQueueStats(name);
  }
  return stats;
}
