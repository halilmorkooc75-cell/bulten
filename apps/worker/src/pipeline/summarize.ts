import { and, desc, eq, gte, inArray, sum } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";
import { costUsd } from "../ai/pricing";
import type { Summarizer } from "../ai/types";
import { rescoreStory } from "./rescore";

const { llmUsage, rawItems, sources, stories, storySummaries, storyTags, tags } = schema;

/** Özete en çok bu kadar kayıt girer; fazlası maliyet artırır, kaliteyi artırmaz. */
const MAX_ITEMS_PER_SUMMARY = 4;

export type SummarizeOutcome =
  | { status: "summarized"; score: number; costUsd: number }
  | { status: "skipped"; reason: "not_found" | "not_new" | "budget_exceeded" };

export function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export async function spentTodayUsd(db: Database, now = new Date()): Promise<number> {
  const [row] = await db
    .select({ total: sum(llmUsage.costUsd).mapWith(Number) })
    .from(llmUsage)
    .where(gte(llmUsage.createdAt, startOfUtcDay(now)));
  return row?.total ?? 0;
}

/**
 * Yeni bir hikâyeyi özetler, kategorilerini bağlar ve puanını günceller.
 * Editörün elle düzenlediği bir özet asla ezilmez.
 */
export async function summarizeStory(
  db: Database,
  summarizer: Summarizer,
  storyId: string,
  options: { dailyBudgetUsd: number; now?: Date },
): Promise<SummarizeOutcome> {
  const now = options.now ?? new Date();
  const story = await db.query.stories.findFirst({ where: eq(stories.id, storyId) });
  if (!story) return { status: "skipped", reason: "not_found" };
  if (story.status !== "new") return { status: "skipped", reason: "not_new" };

  if ((await spentTodayUsd(db, now)) >= options.dailyBudgetUsd) {
    return { status: "skipped", reason: "budget_exceeded" };
  }

  const items = await db
    .select({
      sourceName: sources.name,
      title: rawItems.title,
      url: rawItems.url,
      content: rawItems.content,
    })
    .from(rawItems)
    .innerJoin(sources, eq(rawItems.sourceId, sources.id))
    .where(eq(rawItems.storyId, storyId))
    .orderBy(desc(sources.trustScore), desc(rawItems.fetchedAt))
    .limit(MAX_ITEMS_PER_SUMMARY);
  if (items.length === 0) return { status: "skipped", reason: "not_found" };

  const result = await summarizer.summarize({ items });
  const cost = costUsd(result.model, result.usage.inputTokens, result.usage.outputTokens);

  await db.transaction(async (tx) => {
    await tx.insert(llmUsage).values({
      storyId,
      purpose: "summarize",
      model: result.model,
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      costUsd: cost,
    });

    const summary = {
      title: result.output.title,
      whatHappened: result.output.whatHappened,
      whyItMatters: result.output.whyItMatters,
      model: result.model,
    };
    const [existing] = await tx
      .select({ id: storySummaries.id, editedByEditor: storySummaries.editedByEditor })
      .from(storySummaries)
      .where(and(eq(storySummaries.storyId, storyId), eq(storySummaries.lang, "tr")));
    if (!existing) {
      await tx.insert(storySummaries).values({ storyId, lang: "tr", ...summary });
    } else if (!existing.editedByEditor) {
      await tx.update(storySummaries).set(summary).where(eq(storySummaries.id, existing.id));
    }

    const tagRows = await tx
      .select({ id: tags.id })
      .from(tags)
      .where(inArray(tags.slug, result.output.categories));
    if (tagRows.length > 0) {
      await tx
        .insert(storyTags)
        .values(tagRows.map((tag) => ({ storyId, tagId: tag.id })))
        .onConflictDoNothing();
    }

    await tx
      .update(stories)
      .set({ status: "summarized", llmImportance: result.output.importance })
      .where(eq(stories.id, storyId));
  });

  const score = await rescoreStory(db, storyId, now);
  return { status: "summarized", score, costUsd: cost };
}
