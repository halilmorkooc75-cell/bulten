import { sql } from "drizzle-orm";
import { createDatabase } from "@bulten/database";
import { createAiProvider } from "./ai/provider";
import { emailTransport } from "@bulten/config/email";
import { createMailer, LogMailer } from "./email/mailer";
import { env } from "./env";
import { startIngestJobs } from "./jobs/ingest";
import { startIssueIntroWorker } from "./jobs/issue-intro";
import { startSendIssueJobs } from "./jobs/send-issue";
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

const ai = createAiProvider(env);
if (ai) {
  const { summarizer } = ai;
  closers.push(
    startSummarizeWorker({
      db,
      connection,
      queue: summarizeQueue,
      summarizer,
      dailyBudgetUsd: env.LLM_DAILY_BUDGET_USD,
      autoPublish: env.AUTO_PUBLISH,
    }).close,
  );
  closers.push(
    startIssueIntroWorker({
      db,
      connection,
      writer: ai.introWriter,
      dailyBudgetUsd: env.LLM_DAILY_BUDGET_USD,
    }).close,
  );
  console.log(
    `[worker] özetleme açık: ${ai.name} ${ai.summaryModel}, günlük tavan $${env.LLM_DAILY_BUDGET_USD}`,
  );
} else {
  console.warn("[worker] GEMINI_API_KEY/ANTHROPIC_API_KEY yok: haberler toplanır ama özetlenmez.");
}
closers.push(() => summarizeQueue.close());

const transport = emailTransport(env);
if (env.NODE_ENV === "production" && !transport) {
  // Üretimde bültenin "gönderildi" sayılıp aslında gitmemesini engelle.
  throw new Error(
    "Üretimde GMAIL_USER/GMAIL_APP_PASSWORD ya da RESEND_API_KEY/EMAIL_FROM tanımlı olmalı.",
  );
}
const mailer = createMailer(transport) ?? new LogMailer();
closers.push((await startSendIssueJobs({ db, connection, mailer, siteUrl: env.SITE_URL })).close);
if (mailer instanceof LogMailer) {
  console.warn("[worker] e-posta servisi ayarlı değil: bültenler gönderilmez, konsola yazılır.");
}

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
