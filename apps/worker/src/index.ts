import Anthropic from "@anthropic-ai/sdk";
import { sql } from "drizzle-orm";
import { createDatabase } from "@bulten/database";
import { ClaudeSummarizer } from "./ai/claude";
import { ClaudeIntroWriter } from "./ai/intro";
import { env } from "./env";
import { startIngestJobs } from "./jobs/ingest";
import { startIssueIntroWorker } from "./jobs/issue-intro";
import { createSummarizeQueue, startSummarizeWorker } from "./jobs/summarize";
import { startSystemJobs } from "./jobs/system";

const { db, close: closeDb } = createDatabase(env.DATABASE_URL);

// Açılışta veritabanına ulaşılamıyorsa hemen ve anlaşılır biçimde dur.
await db.execute(sql`select 1`);

const connection = { url: env.REDIS_URL, maxRetriesPerRequest: null };
const summarizeQueue = createSummarizeQueue(connection);

const closers: (() => Promise<void>)[] = [];
closers.push((await startSystemJobs(db, connection)).close);
closers.push(
  (
    await startIngestJobs({
      db,
      connection,
      summarizeQueue,
      fetchIntervalMinutes: env.FETCH_INTERVAL_MINUTES,
    })
  ).close,
);

if (env.ANTHROPIC_API_KEY) {
  const anthropic = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  const summarizer = new ClaudeSummarizer(anthropic, env.SUMMARY_MODEL);
  closers.push(
    startSummarizeWorker({
      db,
      connection,
      queue: summarizeQueue,
      summarizer,
      dailyBudgetUsd: env.LLM_DAILY_BUDGET_USD,
    }).close,
  );
  closers.push(
    startIssueIntroWorker({
      db,
      connection,
      writer: new ClaudeIntroWriter(anthropic, env.INTRO_MODEL),
      dailyBudgetUsd: env.LLM_DAILY_BUDGET_USD,
    }).close,
  );
  console.log(
    `[worker] özetleme açık: ${env.SUMMARY_MODEL}, günlük tavan $${env.LLM_DAILY_BUDGET_USD}`,
  );
} else {
  console.warn("[worker] ANTHROPIC_API_KEY yok: haberler toplanır ama özetlenmez.");
}
closers.push(() => summarizeQueue.close());

console.log("[worker] çalışıyor: veritabanı ve Redis bağlantıları hazır.");

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[worker] ${signal} alındı, kapanıyor...`);
  for (const close of closers) await close();
  await closeDb();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
