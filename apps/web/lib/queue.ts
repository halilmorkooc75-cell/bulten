import "server-only";
import { Queue } from "bullmq";
import { parseEnv } from "@bulten/config/env";
import {
  ISSUE_INTRO_QUEUE,
  SEND_ISSUE_QUEUE,
  SEND_TEST_JOB,
  type IssueIntroJobData,
  type SendIssueJobData,
} from "@bulten/config/queues";

const globalForQueue = globalThis as unknown as { bultenQueues?: Map<string, Queue> };

function queue<T>(name: string): Queue<T> {
  globalForQueue.bultenQueues ??= new Map();
  let q = globalForQueue.bultenQueues.get(name);
  if (!q) {
    const { REDIS_URL } = parseEnv(["REDIS_URL"]);
    q = new Queue(name, {
      connection: { url: REDIS_URL, maxRetriesPerRequest: null },
      defaultJobOptions: { attempts: 2, removeOnComplete: 50, removeOnFail: 50 },
    });
    globalForQueue.bultenQueues.set(name, q);
  }
  return q as Queue<T>;
}

/** Web uygulaması LLM çağırmaz; işi kuyruğa bırakır, worker yazar. */
export async function requestIssueIntro(issueId: string): Promise<void> {
  // Aynı bülten için üst üste basılan düğme tek iş üretsin.
  await queue<IssueIntroJobData>(ISSUE_INTRO_QUEUE).add(
    "issue-intro",
    { issueId },
    { deduplication: { id: `issue-intro-${issueId}`, ttl: 60_000 } },
  );
}

/** Bültenin test kopyasını editörün adresine gönderir (worker çizer ve gönderir). */
export async function requestTestSend(issueId: string, to: string): Promise<void> {
  await queue<SendIssueJobData>(SEND_ISSUE_QUEUE).add(
    SEND_TEST_JOB,
    { issueId, testRecipient: to },
    { deduplication: { id: `test-${issueId}-${to}`, ttl: 30_000 } },
  );
}
