import { Queue, UnrecoverableError, Worker, type ConnectionOptions, type Job } from "bullmq";
import type { Database } from "@bulten/database";
import { SummaryRejectedError, type Summarizer } from "../ai/types";
import { startOfUtcDay, summarizeStory } from "../pipeline/summarize";

export const SUMMARIZE_QUEUE = "summarize";

export interface SummarizeJobData {
  storyId: string;
}

export function createSummarizeQueue(connection: ConnectionOptions) {
  return new Queue<SummarizeJobData>(SUMMARIZE_QUEUE, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: "exponential", delay: 2 * 60_000 },
      removeOnComplete: 500,
      removeOnFail: 500,
    },
  });
}

interface SummarizeDeps {
  db: Database;
  connection: ConnectionOptions;
  queue: Queue<SummarizeJobData>;
  summarizer: Summarizer;
  dailyBudgetUsd: number;
  autoPublish: boolean;
}

export function startSummarizeWorker(deps: SummarizeDeps) {
  const worker = new Worker<SummarizeJobData>(
    SUMMARIZE_QUEUE,
    async (job: Job<SummarizeJobData>) => {
      const { storyId } = job.data;
      try {
        const outcome = await summarizeStory(deps.db, deps.summarizer, storyId, {
          dailyBudgetUsd: deps.dailyBudgetUsd,
          autoPublish: deps.autoPublish,
        });

        if (outcome.status === "skipped" && outcome.reason === "budget_exceeded") {
          // Günlük tavan doldu: hikâyeyi ertesi gün (UTC) yeniden dene.
          const tomorrow = startOfUtcDay(new Date()).getTime() + 86_400_000;
          await deps.queue.add(
            "summarize",
            { storyId },
            {
              jobId: `summarize-${storyId}-${tomorrow}`,
              delay: tomorrow - Date.now() + Math.floor(Math.random() * 600_000),
            },
          );
          console.warn(`[summarize] günlük bütçe doldu, ${storyId} yarına ertelendi`);
        }
        return outcome;
      } catch (error) {
        if (error instanceof SummaryRejectedError) throw new UnrecoverableError(error.message);
        throw error;
      }
    },
    {
      connection: deps.connection,
      concurrency: 2,
      // API hız sınırlarına takılmamak için dakikada en çok 30 özet.
      limiter: { max: 30, duration: 60_000 },
    },
  );

  worker.on("failed", (job, error) => {
    console.error(`[summarize] ${job?.data.storyId ?? "?"} başarısız: ${error.message}`);
  });

  return { close: () => worker.close() };
}
