import { UnrecoverableError, Worker, type ConnectionOptions, type Job } from "bullmq";
import { ISSUE_INTRO_QUEUE, type IssueIntroJobData } from "@bulten/config/queues";
import type { Database } from "@bulten/database";
import type { IntroWriter } from "../ai/intro";
import { SummaryRejectedError } from "../ai/types";
import { writeIssueIntro } from "../pipeline/intro";

/** Admin panelindeki "Giriş taslağı yaz" düğmesinin bıraktığı işleri yürütür. */
export function startIssueIntroWorker(deps: {
  db: Database;
  connection: ConnectionOptions;
  writer: IntroWriter;
  dailyBudgetUsd: number;
}) {
  const worker = new Worker<IssueIntroJobData>(
    ISSUE_INTRO_QUEUE,
    async (job: Job<IssueIntroJobData>) => {
      try {
        const outcome = await writeIssueIntro(deps.db, deps.writer, job.data.issueId, {
          dailyBudgetUsd: deps.dailyBudgetUsd,
        });
        if (outcome.status === "skipped") {
          console.warn(`[issue-intro] ${job.data.issueId} atlandı: ${outcome.reason}`);
        }
        return outcome;
      } catch (error) {
        if (error instanceof SummaryRejectedError) throw new UnrecoverableError(error.message);
        throw error;
      }
    },
    { connection: deps.connection, concurrency: 1 },
  );

  worker.on("failed", (job, error) => {
    console.error(`[issue-intro] ${job?.data.issueId ?? "?"} başarısız: ${error.message}`);
  });

  return { close: () => worker.close() };
}
