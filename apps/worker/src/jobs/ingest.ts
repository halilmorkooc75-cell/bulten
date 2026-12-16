import { eq } from "drizzle-orm";
import { Queue, Worker, type ConnectionOptions, type Job } from "bullmq";
import { schema, type Database } from "@bulten/database";
import { ingestItems } from "../pipeline/ingest";
import { rescoreStory } from "../pipeline/rescore";
import { adapterFor, type FetchLike } from "../sources";
import type { SummarizeJobData } from "./summarize";

export const INGEST_QUEUE = "ingest";

/** Yeni hikâye özetlenmeden önce diğer kaynakların da aynı haberi getirmesi için beklenen süre. */
export const SUMMARIZE_DELAY_MS = 10 * 60 * 1000;
/** Bu kadar süredir veri gelmeyen kaynak için uyarı yazılır. */
const STALE_SOURCE_HOURS = 24;

export interface FetchSourceJobData {
  sourceId: string;
}

interface IngestDeps {
  db: Database;
  connection: ConnectionOptions;
  /** Yeni hikâyeler buraya bırakılır; tek seferlik çalışmada boş bir yer tutucu olabilir. */
  summarizeQueue: Pick<Queue<SummarizeJobData>, "add">;
  fetchIntervalMinutes: number;
  fetch?: FetchLike;
}

/** Bir kaynağı çeker, kayıtları hikâyelere bağlar ve yeni hikâyeleri özet kuyruğuna bırakır. */
export async function fetchSource(
  deps: Pick<IngestDeps, "db" | "summarizeQueue" | "fetch">,
  sourceId: string,
  now = new Date(),
) {
  const { db } = deps;
  const source = await db.query.sources.findFirst({ where: eq(schema.sources.id, sourceId) });
  if (!source || !source.isActive) return { skipped: true as const };

  const adapter = adapterFor(source.type);
  if (!adapter) return { skipped: true as const };

  try {
    const items = await adapter(source, { fetch: deps.fetch ?? fetch, now });
    const result = await ingestItems(db, source, items, now);

    for (const storyId of result.touchedStoryIds) {
      await rescoreStory(db, storyId, now);
    }
    for (const storyId of result.newStoryIds) {
      await rescoreStory(db, storyId, now);
      await deps.summarizeQueue.add(
        "summarize",
        { storyId },
        { jobId: `summarize-${storyId}`, delay: SUMMARIZE_DELAY_MS },
      );
    }

    await db
      .update(schema.sources)
      .set({ lastFetchedAt: now, lastError: null })
      .where(eq(schema.sources.id, source.id));

    return { skipped: false as const, fetched: items.length, ...result };
  } catch (error) {
    await db
      .update(schema.sources)
      .set({ lastError: error instanceof Error ? error.message : String(error) })
      .where(eq(schema.sources.id, source.id));
    throw error;
  }
}

export async function startIngestJobs(deps: IngestDeps) {
  const { db, connection, fetchIntervalMinutes } = deps;
  const queue = new Queue<FetchSourceJobData>(INGEST_QUEUE, { connection });
  const intervalMs = fetchIntervalMinutes * 60 * 1000;

  await queue.upsertJobScheduler(
    "fetch-all",
    { every: intervalMs },
    { name: "fetch-all", opts: { removeOnComplete: 50, removeOnFail: 50 } },
  );

  const worker = new Worker(
    INGEST_QUEUE,
    async (job: Job) => {
      if (job.name === "fetch-all") {
        const now = new Date();
        const active = await db.query.sources.findMany({
          where: eq(schema.sources.isActive, true),
        });
        const bucket = Math.floor(now.getTime() / intervalMs);
        for (const source of active) {
          await queue.add(
            "fetch-source",
            { sourceId: source.id },
            {
              jobId: `fetch-${source.id}-${bucket}`,
              attempts: 3,
              backoff: { type: "exponential", delay: 60_000 },
              removeOnComplete: 200,
              removeOnFail: 200,
            },
          );
          const lastOk = source.lastFetchedAt?.getTime() ?? 0;
          if (lastOk && now.getTime() - lastOk > STALE_SOURCE_HOURS * 3_600_000) {
            console.warn(`[ingest] ${source.slug}: ${STALE_SOURCE_HOURS} saattir veri yok`);
          }
        }
        return { queued: active.length };
      }

      if (job.name === "fetch-source") {
        const { sourceId } = job.data as FetchSourceJobData;
        const result = await fetchSource(deps, sourceId);
        if (!result.skipped) {
          console.log(
            `[ingest] ${sourceId}: ${result.fetched} kayıt, ${result.inserted} yeni, ${result.newStoryIds.length} yeni hikâye`,
          );
        }
        return result;
      }

      throw new Error(`Bilinmeyen iş: ${job.name}`);
    },
    { connection, concurrency: 4 },
  );

  worker.on("failed", (job, error) => {
    console.error(`[ingest] ${job?.name ?? "?"} başarısız: ${error.message}`);
  });

  return {
    queue,
    close: async () => {
      await worker.close();
      await queue.close();
    },
  };
}
