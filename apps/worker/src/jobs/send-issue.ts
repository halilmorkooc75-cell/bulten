import { Queue, Worker, type ConnectionOptions, type Job } from "bullmq";
import { SEND_ISSUE_QUEUE, SEND_TEST_JOB, type SendIssueJobData } from "@bulten/config/queues";
import type { Database } from "@bulten/database";
import type { Mailer } from "../email/mailer";
import { sendInstantAlerts } from "../pipeline/send-instant";
import { claimDueIssues, sendIssue, sendTestIssue } from "../pipeline/send-issue";

const DISPATCH_JOB = "dispatch-due-issues";
/** Anlık haber e-postaları: yeni yayınlanan haberler filtreye uyan abonelere. */
const INSTANT_JOB = "send-instant-alerts";

/**
 * Her dakika zamanı gelen bültenleri arar ve gönderim işine çevirir.
 * Gönderim işi hata alırsa artan aralıklarla yeniden denenir; zaten
 * gönderilmiş alıcılar atlanır.
 */
export async function startSendIssueJobs(deps: {
  db: Database;
  connection: ConnectionOptions;
  mailer: Mailer;
  siteUrl: string;
}) {
  const queue = new Queue<SendIssueJobData>(SEND_ISSUE_QUEUE, { connection: deps.connection });
  await queue.upsertJobScheduler(DISPATCH_JOB, { every: 60_000 }, { name: DISPATCH_JOB });
  await queue.upsertJobScheduler(INSTANT_JOB, { every: 10 * 60_000 }, { name: INSTANT_JOB });

  const worker = new Worker<SendIssueJobData>(
    SEND_ISSUE_QUEUE,
    async (job: Job<SendIssueJobData>) => {
      if (job.name === DISPATCH_JOB) {
        const ids = await claimDueIssues(deps.db);
        for (const issueId of ids) {
          await queue.add(
            "send",
            { issueId },
            {
              jobId: `send-${issueId}`,
              attempts: 8,
              backoff: { type: "exponential", delay: 30_000 },
              removeOnComplete: 100,
              removeOnFail: 100,
            },
          );
          console.log(`[send-issue] ${issueId} gönderim kuyruğuna alındı`);
        }
        return { claimed: ids.length };
      }

      if (job.name === INSTANT_JOB) {
        const report = await sendInstantAlerts(deps.db, deps.mailer, {
          siteUrl: deps.siteUrl,
          batchDelayMs: 600,
        });
        if (report.emails || report.failed) {
          console.log(`[instant] ${JSON.stringify(report)}`);
        }
        return report;
      }

      if (job.name === SEND_TEST_JOB) {
        const to = job.data.testRecipient;
        if (!to) return { sent: false };
        const sent = await sendTestIssue(deps.db, deps.mailer, job.data.issueId, to, {
          siteUrl: deps.siteUrl,
        });
        console.log(
          `[send-issue] ${job.data.issueId} test e-postası: ${sent ? "gönderildi" : "haber yok"}`,
        );
        return { sent };
      }

      const outcome = await sendIssue(deps.db, deps.mailer, job.data.issueId, {
        siteUrl: deps.siteUrl,
        batchDelayMs: 600,
      });
      console.log(`[send-issue] ${job.data.issueId}: ${JSON.stringify(outcome)}`);
      return outcome;
    },
    // Tek gönderim aynı anda: hız sınırı tek yerden yönetilir.
    { connection: deps.connection, concurrency: 1 },
  );

  worker.on("failed", (job, error) => {
    console.error(
      `[send-issue] ${job?.data.issueId ?? job?.name ?? "?"} başarısız (deneme ${job?.attemptsMade}): ${error.message}`,
    );
  });

  return {
    close: async () => {
      await worker.close();
      await queue.close();
    },
  };
}
