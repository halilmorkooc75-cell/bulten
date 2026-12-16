import { and, asc, eq, isNull, or } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";
import type { IntroWriter } from "../ai/intro";
import { costUsd } from "../ai/pricing";
import { spentTodayUsd } from "./summarize";

const { issueItems, issues, llmUsage, storySummaries } = schema;

export type IntroOutcome =
  | { status: "written"; costUsd: number }
  | { status: "skipped"; reason: "not_found" | "has_intro" | "no_stories" | "budget_exceeded" };

/** Editör giriş yazısını boş bıraktıysa bültenin kartlarından bir taslak yazar. */
export async function writeIssueIntro(
  db: Database,
  writer: IntroWriter,
  issueId: string,
  options: { dailyBudgetUsd: number; now?: Date },
): Promise<IntroOutcome> {
  const issue = await db.query.issues.findFirst({
    where: eq(issues.id, issueId),
    with: {
      items: {
        orderBy: asc(issueItems.position),
        with: { story: { with: { summaries: { where: eq(storySummaries.lang, "tr") } } } },
      },
    },
  });
  if (!issue) return { status: "skipped", reason: "not_found" };
  if (issue.intro?.trim()) return { status: "skipped", reason: "has_intro" };

  const stories = issue.items.flatMap((item) => item.story.summaries.slice(0, 1));
  if (stories.length === 0) return { status: "skipped", reason: "no_stories" };

  if ((await spentTodayUsd(db, options.now)) >= options.dailyBudgetUsd) {
    return { status: "skipped", reason: "budget_exceeded" };
  }

  const result = await writer.write({ issueTitle: issue.title, stories });
  const cost = costUsd(result.model, result.usage.inputTokens, result.usage.outputTokens);

  await db.transaction(async (tx) => {
    await tx.insert(llmUsage).values({
      purpose: "issue_intro",
      model: result.model,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      costUsd: cost,
    });
    // Editör bu sırada kendisi yazdıysa onun metni kalır.
    await tx
      .update(issues)
      .set({ intro: result.text })
      .where(and(eq(issues.id, issueId), or(isNull(issues.intro), eq(issues.intro, ""))));
  });

  return { status: "written", costUsd: cost };
}
