import { and, desc, eq, gte, inArray, sql, sum } from "drizzle-orm";
import { modelKey } from "@bulten/config/model-releases";
import { schema, type Database } from "@bulten/database";
import { costUsd } from "../ai/pricing";
import {
  RateLimitedError,
  type BatchSummarizer,
  type SummaryInput,
  type SummaryResult,
  type Summarizer,
} from "../ai/types";
import { rescoreStory } from "./rescore";
import { englishCopy } from "./english";

const { llmUsage, modelReleases, rawItems, sources, stories, storySummaries, storyTags, tags } =
  schema;

type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Türkiye saatiyle gün, YYYY-MM-DD. */
export function istanbulDay(now: Date): string {
  return now.toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
}

/**
 * Özette yakalanan model çıkışını takvime yazar. Aynı model zaten varsa
 * yalnızca "duyuruldu" kaydı "çıktı"ya çevrilir ya da tarihi netleşir; çıkmış
 * bir kayıt değiştirilmez.
 */
async function saveModelRelease(
  tx: Tx,
  storyId: string,
  release: NonNullable<SummaryResult["output"]["modelRelease"]>,
  now: Date,
): Promise<void> {
  const key = modelKey(release.model).slice(0, 80);
  if (!key) return;
  const [source] = await tx
    .select({ url: rawItems.url })
    .from(rawItems)
    .innerJoin(sources, eq(rawItems.sourceId, sources.id))
    .where(eq(rawItems.storyId, storyId))
    .orderBy(desc(sources.trustScore), desc(rawItems.fetchedAt))
    .limit(1);
  if (!source) return;
  // Kaynak gün yazmıyorsa "çıktı" haberi haberin geldiği gün sayılır.
  const releaseDate = release.date ?? (release.status === "released" ? istanbulDay(now) : null);
  const row = {
    companySlug: release.company,
    model: release.model,
    modelKey: key,
    status: release.status,
    releaseDate,
    expected: releaseDate ? null : release.expected,
    sourceUrl: source.url,
    storyId,
  };
  await tx
    .insert(modelReleases)
    .values(row)
    .onConflictDoUpdate({
      target: [modelReleases.companySlug, modelReleases.modelKey],
      set: {
        status: row.status,
        releaseDate: sql`coalesce(excluded.release_date, ${modelReleases.releaseDate})`,
        expected: sql`coalesce(excluded.expected, ${modelReleases.expected})`,
        sourceUrl: row.sourceUrl,
        storyId,
        updatedAt: sql`now()`,
      },
      setWhere: eq(modelReleases.status, "announced"),
    });
}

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

type Prepared =
  { status: "ready"; input: SummaryInput } | { status: "skipped"; reason: "not_found" | "not_new" };

/** Hikâyenin özetlenebilir olduğunu doğrular ve modele gidecek kaynakları toplar. */
export async function prepareStory(
  db: Database,
  storyId: string,
  options: { allowPublished?: boolean } = {},
): Promise<Prepared> {
  const story = await db.query.stories.findFirst({ where: eq(stories.id, storyId) });
  if (!story) return { status: "skipped", reason: "not_found" };
  if (story.status !== "new" && !options.allowPublished) {
    return { status: "skipped", reason: "not_new" };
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
  return { status: "ready", input: { items } };
}

/** Model çıktısını kaydeder: kullanım, özet, kategoriler, durum ve puan. */
export async function saveSummary(
  db: Database,
  storyId: string,
  result: SummaryResult,
  now: Date,
  autoPublish: boolean,
  /** Yayındaki geçici kartı güncellerken durum ve yayın zamanı değişmez. */
  options: { keepStatus?: boolean } = {},
): Promise<SummarizeOutcome> {
  const cost = costUsd(result.model, result.usage.inputTokens, result.usage.outputTokens);
  const en = autoPublish || options.keepStatus ? await englishCopy(result.output) : undefined;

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
      aiBrief: result.output.aiBrief,
      aiOpinion: result.output.aiOpinion,
      marketMoving: result.output.marketMoving,
      model: result.model,
    };
    const [existing] = await tx
      .select({ id: storySummaries.id, editedByEditor: storySummaries.editedByEditor })
      .from(storySummaries)
      .where(and(eq(storySummaries.storyId, storyId), eq(storySummaries.lang, "tr")));
    if (!existing) {
      await tx.insert(storySummaries).values({ storyId, lang: "tr", ...summary });
    } else if (!existing.editedByEditor) {
      await tx
        .update(storySummaries)
        .set({ ...summary, updatedAt: sql`now()` })
        .where(eq(storySummaries.id, existing.id));
    }

    if (en && !existing?.editedByEditor) {
      const translated = { ...en, marketMoving: summary.marketMoving, updatedAt: sql`now()` };
      await tx
        .insert(storySummaries)
        .values({ storyId, ...translated })
        .onConflictDoUpdate({
          target: [storySummaries.storyId, storySummaries.lang],
          set: translated,
          setWhere: and(
            eq(storySummaries.model, en.model),
            eq(storySummaries.editedByEditor, false),
          ),
        });
    }
    if (result.output.modelRelease) {
      await saveModelRelease(tx, storyId, result.output.modelRelease, now);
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
      .set(
        options.keepStatus
          ? { llmImportance: result.output.importance }
          : autoPublish
            ? {
                status: "approved",
                llmImportance: result.output.importance,
                publishedAt: sql`coalesce(${stories.publishedAt}, ${now.toISOString()}::timestamptz)`,
              }
            : { status: "summarized", llmImportance: result.output.importance },
      )
      .where(eq(stories.id, storyId));
  });

  const score = await rescoreStory(db, storyId, now);
  return { status: "summarized", score, costUsd: cost };
}

/**
 * Yeni bir hikâyeyi özetler, kategorilerini bağlar ve puanını günceller.
 * Editörün elle düzenlediği bir özet asla ezilmez.
 */
export async function summarizeStory(
  db: Database,
  summarizer: Summarizer,
  storyId: string,
  options: { dailyBudgetUsd: number; autoPublish?: boolean; now?: Date },
): Promise<SummarizeOutcome> {
  const now = options.now ?? new Date();
  const prepared = await prepareStory(db, storyId);
  if (prepared.status === "skipped") return prepared;

  if ((await spentTodayUsd(db, now)) >= options.dailyBudgetUsd) {
    return { status: "skipped", reason: "budget_exceeded" };
  }

  const result = await summarizer.summarize(prepared.input);
  return saveSummary(db, storyId, result, now, options.autoPublish ?? false);
}

export interface BatchSummaryReport {
  summarized: number;
  failed: number;
  /** Günlük bütçe ya da sağlayıcının hız/kota sınırı yüzünden erken durdu. */
  stoppedEarly: "budget_exceeded" | "rate_limited" | null;
}

/**
 * Hikâyeleri gruplar hâlinde tek istekte özetler. Ücretsiz katmanlarda
 * günlük istek sayısı sınırlı olduğu için bir istekte birden çok kart üretilir.
 */
export async function summarizeStoriesInBatches(
  db: Database,
  summarizer: BatchSummarizer,
  storyIds: string[],
  options: { dailyBudgetUsd: number; batchSize: number; autoPublish?: boolean; now?: Date },
): Promise<BatchSummaryReport> {
  const report: BatchSummaryReport = { summarized: 0, failed: 0, stoppedEarly: null };

  for (let i = 0; i < storyIds.length; i += options.batchSize) {
    const now = options.now ?? new Date();
    if ((await spentTodayUsd(db, now)) >= options.dailyBudgetUsd) {
      report.stoppedEarly = "budget_exceeded";
      break;
    }

    const ready: { storyId: string; input: SummaryInput }[] = [];
    for (const storyId of storyIds.slice(i, i + options.batchSize)) {
      const prepared = await prepareStory(db, storyId);
      if (prepared.status === "ready") ready.push({ storyId, input: prepared.input });
    }
    if (ready.length === 0) continue;

    let results: (SummaryResult | null)[];
    try {
      results = await summarizer.summarizeMany(ready.map((r) => r.input));
    } catch (error) {
      if (error instanceof RateLimitedError) {
        report.stoppedEarly = "rate_limited";
        break;
      }
      report.failed += ready.length;
      console.warn(`[summarize] grup başarısız: ${(error as Error).message}`);
      continue;
    }

    for (const [index, { storyId }] of ready.entries()) {
      const result = results[index];
      if (!result) {
        // Model bu kartı atladı ya da bozuk döndürdü; hikâye "yeni" kalır, sonra yeniden denenir.
        report.failed++;
        continue;
      }
      await saveSummary(db, storyId, result, now, options.autoPublish ?? false);
      report.summarized++;
    }
  }
  return report;
}
