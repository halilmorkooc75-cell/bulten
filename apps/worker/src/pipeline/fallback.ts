import { englishCopy } from "./english";
import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";
import type { BatchSummarizer } from "../ai/types";
import { cleanText } from "./normalize";
import { rescoreStory } from "./rescore";
import { prepareStory, saveSummary } from "./summarize";

const { rawItems, sources, stories, storySummaries } = schema;

/**
 * Yapay zekâ özeti yapılamadığında haberin kaynak metninden hazırlanan geçici
 * kartı bu "model" adıyla işaretlenir. Gemini yeniden çalışınca bu kartlar
 * Türkçe özetle değiştirilir; anlık e-postalara geçici kart girmez.
 */
export const FALLBACK_SUMMARY_MODEL = "kaynak-metni";

const FALLBACK_WHY =
  "Bu haberin Türkçe özeti hazırlanıyor; kısa süre içinde güncellenecek. Ayrıntılar için kaynağa bakabilirsiniz.";
const EXCERPT_MAX = 400;

/** HTML'i ve fazla boşlukları temizleyip metnin başından cümle sınırında kısa bir alıntı çıkarır. */
export function excerpt(content: string | null | undefined, max = EXCERPT_MAX): string {
  const text = cleanText(content ?? undefined, Number.MAX_SAFE_INTEGER) ?? "";
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const sentenceEnd = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("! "), cut.lastIndexOf("? "));
  if (sentenceEnd > max / 2) return cut.slice(0, sentenceEnd + 1);
  const wordEnd = cut.lastIndexOf(" ");
  return `${cut.slice(0, wordEnd > 0 ? wordEnd : max)}…`;
}

/**
 * Bu kadar süredir özetlenemeyen yeni hikâyeleri, kaynak başlığı ve metninden
 * hazırlanan geçici bir kartla yayınlar; böylece Gemini uzun süre yoğun olsa
 * bile haber akışı durmaz.
 */
export async function publishWithoutSummary(
  db: Database,
  options: { olderThanMs: number; lookbackMs: number; limit: number; now?: Date },
): Promise<number> {
  const now = options.now ?? new Date();
  const waiting = await db
    .select({ id: stories.id })
    .from(stories)
    .where(
      and(
        eq(stories.status, "new"),
        lt(stories.firstSeenAt, new Date(now.getTime() - options.olderThanMs)),
        gte(stories.firstSeenAt, new Date(now.getTime() - options.lookbackMs)),
      ),
    )
    .orderBy(desc(stories.importanceScore), asc(stories.firstSeenAt))
    .limit(options.limit);

  let published = 0;
  for (const { id } of waiting) {
    const [item] = await db
      .select({ title: rawItems.title, content: rawItems.content })
      .from(rawItems)
      .innerJoin(sources, eq(rawItems.sourceId, sources.id))
      .where(eq(rawItems.storyId, id))
      .orderBy(desc(sources.trustScore), desc(rawItems.fetchedAt))
      .limit(1);
    if (!item) continue;

    const title = item.title.trim();
    const body = excerpt(item.content);
    const en = await englishCopy({
      title,
      whatHappened: body || title,
      whyItMatters: FALLBACK_WHY,
    });
    await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(storySummaries)
        .values({
          storyId: id,
          lang: "tr",
          title,
          whatHappened: body && body !== title ? body : title,
          whyItMatters: FALLBACK_WHY,
          model: FALLBACK_SUMMARY_MODEL,
        })
        .onConflictDoNothing()
        .returning({ id: storySummaries.id });
      if (en && inserted.length)
        await tx
          .insert(storySummaries)
          .values({ storyId: id, ...en })
          .onConflictDoNothing();
      await tx
        .update(stories)
        .set({
          status: "approved",
          publishedAt: sql`coalesce(${stories.publishedAt}, ${now.toISOString()}::timestamptz)`,
        })
        .where(and(eq(stories.id, id), eq(stories.status, "new")));
    });
    await rescoreStory(db, id, now);
    published++;
  }
  return published;
}

/**
 * Geçici kartla yayınlanmış haberleri yapay zekâ ile Türkçe özetler. Editörün
 * elle düzenlediği kartlara dokunulmaz. Sağlayıcı hâlâ yoğunsa hata fırlatır;
 * kartlar bir sonraki turda yeniden denenir.
 */
export async function upgradeFallbackSummaries(
  db: Database,
  summarizer: BatchSummarizer,
  options: { lookbackMs: number; limit: number; now?: Date },
): Promise<number> {
  const now = options.now ?? new Date();
  const rows = await db
    .select({ id: stories.id })
    .from(stories)
    .innerJoin(
      storySummaries,
      and(eq(storySummaries.storyId, stories.id), eq(storySummaries.lang, "tr")),
    )
    .where(
      and(
        eq(storySummaries.model, FALLBACK_SUMMARY_MODEL),
        eq(storySummaries.editedByEditor, false),
        inArray(stories.status, ["approved", "published"]),
        gte(stories.firstSeenAt, new Date(now.getTime() - options.lookbackMs)),
      ),
    )
    .orderBy(desc(stories.importanceScore))
    .limit(options.limit);

  const ready = [];
  for (const { id } of rows) {
    const prepared = await prepareStory(db, id, { allowPublished: true });
    if (prepared.status === "ready") ready.push({ id, input: prepared.input });
  }
  if (ready.length === 0) return 0;

  const results = await summarizer.summarizeMany(ready.map((r) => r.input));
  let upgraded = 0;
  for (const [index, { id }] of ready.entries()) {
    const result = results[index];
    if (!result) continue;
    await saveSummary(db, id, result, now, true, { keepStatus: true });
    upgraded++;
  }
  return upgraded;
}
