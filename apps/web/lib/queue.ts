import "server-only";
import { Queue } from "bullmq";
import { parseEnv } from "@bulten/config/env";
import { ISSUE_INTRO_QUEUE, type IssueIntroJobData } from "@bulten/config/queues";

const globalForQueue = globalThis as unknown as { issueIntroQueue?: Queue<IssueIntroJobData> };

function issueIntroQueue(): Queue<IssueIntroJobData> {
  if (!globalForQueue.issueIntroQueue) {
    const { REDIS_URL } = parseEnv(["REDIS_URL"]);
    globalForQueue.issueIntroQueue = new Queue<IssueIntroJobData>(ISSUE_INTRO_QUEUE, {
      connection: { url: REDIS_URL, maxRetriesPerRequest: null },
      defaultJobOptions: { attempts: 2, removeOnComplete: 50, removeOnFail: 50 },
    });
  }
  return globalForQueue.issueIntroQueue;
}

/** Web uygulaması LLM çağırmaz; işi kuyruğa bırakır, worker yazar. */
export async function requestIssueIntro(issueId: string): Promise<void> {
  // Aynı bülten için üst üste basılan düğme tek iş üretsin.
  await issueIntroQueue().add(
    "issue-intro",
    { issueId },
    { deduplication: { id: `issue-intro-${issueId}`, ttl: 60_000 } },
  );
}
