import { sql } from "drizzle-orm";
import { Queue, Worker, type ConnectionOptions, type Job } from "bullmq";
import type { Database } from "@bulten/database";

export const SYSTEM_QUEUE = "system";

/**
 * Faz 1'deki tek iş: altyapının ayakta olduğunu düzenli aralıkla doğrular.
 * Faz 2'de toplama ve özetleme kuyrukları bu dosyanın yanına eklenecek.
 */
export async function startSystemJobs(db: Database, connection: ConnectionOptions) {
  const queue = new Queue(SYSTEM_QUEUE, { connection });

  await queue.upsertJobScheduler(
    "heartbeat",
    { every: 5 * 60 * 1000 },
    { name: "heartbeat", opts: { removeOnComplete: 100, removeOnFail: 100 } },
  );

  const worker = new Worker(
    SYSTEM_QUEUE,
    async (job: Job) => {
      if (job.name !== "heartbeat") throw new Error(`Bilinmeyen iş: ${job.name}`);
      await db.execute(sql`select 1`);
      return { ok: true, at: new Date().toISOString() };
    },
    { connection },
  );

  worker.on("failed", (job, error) => {
    console.error(`[worker] ${job?.name ?? "?"} başarısız: ${error.message}`);
  });

  return {
    close: async () => {
      await worker.close();
      await queue.close();
    },
  };
}
