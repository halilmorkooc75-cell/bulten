import "server-only";
import { createHash } from "node:crypto";
import { and, between, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { Redis } from "ioredis";
import { parseEnv } from "@bulten/config/env";
import { schema, type Database } from "@bulten/database";
import { extractText } from "./ask-company-core";
import {
  buildComparePrompt,
  COMPARE_JSON_SCHEMA,
  COMPARE_MAX_SOURCES,
  excerpt,
  findSameEvent,
  parseComparison,
  type Comparison,
  type Coverage,
  type CoverageDoc,
} from "./source-compare-core";

export * from "./source-compare-core";

const { rawItems, sources, stories, storySummaries } = schema;

/** Aynı olayın başka kaynaklardaki haberleri bu kadar saat önce/sonra aranır. */
const WINDOW_HOURS = 48;
/** Karşılaştırmaya giren kaynak türleri: haber siteleri ve Hacker News (GitHub depoları, makaleler değil). */
const NEWS_SOURCE_TYPES = ["rss", "hackernews"] as const;

interface Row {
  storyId: string;
  slug: string;
  summaryTitle: string;
  itemId: string;
  itemTitle: string;
  url: string;
  publishedAt: Date | null;
  fetchedAt: Date;
  content: string | null;
  sourceId: string;
  sourceName: string;
}

/**
 * Haber sayfasındaki "Kaynak karşılaştırması" sütunları: önce haberin kendi
 * kaynakları, sonra aynı olayı anlatan başka BÜLTEN haberlerinin kaynakları.
 * Her kaynak bir kez görünür. Tek kaynak kalırsa boş liste döner (karşılaştırılacak bir şey yok).
 */
export async function getSourceComparison(
  db: Database,
  story: { id: string; publishedAt: Date | null; firstSeenAt: Date },
): Promise<Coverage[]> {
  const center = story.publishedAt ?? story.firstSeenAt;
  const from = new Date(center.getTime() - WINDOW_HOURS * 3_600_000);
  const to = new Date(center.getTime() + WINDOW_HOURS * 3_600_000);

  const rows: Row[] = await db
    .select({
      storyId: stories.id,
      slug: stories.slug,
      summaryTitle: storySummaries.title,
      itemId: rawItems.id,
      itemTitle: rawItems.title,
      url: rawItems.url,
      publishedAt: rawItems.publishedAt,
      fetchedAt: rawItems.fetchedAt,
      content: sql<string | null>`left(${rawItems.content}, 1200)`,
      sourceId: sources.id,
      sourceName: sources.name,
    })
    .from(stories)
    .innerJoin(
      storySummaries,
      and(eq(storySummaries.storyId, stories.id), eq(storySummaries.lang, "tr")),
    )
    .innerJoin(rawItems, eq(rawItems.storyId, stories.id))
    .innerJoin(sources, eq(sources.id, rawItems.sourceId))
    .where(
      and(
        inArray(stories.status, ["approved", "published"]),
        isNotNull(stories.publishedAt),
        between(stories.publishedAt, from, to),
        inArray(sources.type, [...NEWS_SOURCE_TYPES]),
      ),
    )
    .limit(3000);

  const byStory = new Map<string, Row[]>();
  for (const row of rows) {
    const list = byStory.get(row.storyId) ?? [];
    list.push(row);
    byStory.set(row.storyId, list);
  }
  const own = byStory.get(story.id);
  if (!own) return [];

  const docs: CoverageDoc[] = [...byStory.entries()].map(([id, list]) => ({
    id,
    texts: [list[0]!.summaryTitle, ...list.map((r) => r.itemTitle)],
  }));
  const target = docs.find((doc) => doc.id === story.id)!;
  const matches = findSameEvent(
    target,
    docs.filter((doc) => doc.id !== story.id),
  );

  const columns: Coverage[] = [];
  const seenSources = new Set<string>();
  const add = (row: Row, isOwn: boolean) => {
    if (seenSources.has(row.sourceId)) return;
    seenSources.add(row.sourceId);
    columns.push({
      id: row.itemId,
      storyId: row.storyId,
      storySlug: isOwn ? null : row.slug,
      storyTitle: isOwn ? null : row.summaryTitle,
      sourceName: row.sourceName,
      url: row.url,
      title: row.itemTitle,
      excerpt: excerpt(row.content),
      publishedAt: row.publishedAt ?? row.fetchedAt,
    });
  };
  for (const row of own) add(row, true);
  for (const match of matches) {
    for (const row of byStory.get(match.id) ?? []) add(row, false);
  }
  const limited = columns.slice(0, COMPARE_MAX_SOURCES);
  return limited.length >= 2 ? limited : [];
}

// --- "Yapay zekâ ile karşılaştır" -------------------------------------------

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const API_REVISION = "2026-05-20";
const CACHE_SECONDS = 24 * 60 * 60;
/** Kişi başı saatlik ve site geneli günlük sınır (Gemini ücretsiz kotası korunur). */
export const COMPARE_PER_HOUR = 10;
export const COMPARE_DAILY_TOTAL = 200;

export type CompareResult =
  | { ok: true; comparison: Comparison; cached: boolean }
  | { ok: false; error: "invalid" | "limit" | "busy" | "unavailable"; message: string };

const globalForRedis = globalThis as unknown as { bultenCompareRedis?: Redis };

function redis(): Redis {
  if (!globalForRedis.bultenCompareRedis) {
    const { REDIS_URL } = parseEnv(["REDIS_URL"]);
    globalForRedis.bultenCompareRedis = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 5_000,
    });
  }
  return globalForRedis.bultenCompareRedis;
}

const sha = (value: string) => createHash("sha256").update(value).digest("hex");

async function overLimit(client: Redis, key: string, limit: number, ttlSeconds: number) {
  const [[, value]] = (await client.multi().incr(key).expire(key, ttlSeconds, "NX").exec()) as [
    [Error | null, number],
  ];
  return value > limit;
}

/**
 * Kaynakların aynı olaya bakışını Gemini (ücretsiz katman) ile karşılaştırır.
 * Aynı kaynak kümesi için sonuç 24 saat önbellekte tutulur; yani bir haber
 * için çoğu zaman tek istek yapılır, sonraki ziyaretçiler önbellekten okur.
 */
export async function compareSources(
  columns: Coverage[],
  ip: string | null,
  now = new Date(),
): Promise<CompareResult> {
  if (columns.length < 2) {
    return { ok: false, error: "invalid", message: "Karşılaştırılacak ikinci bir kaynak yok." };
  }
  const { GEMINI_API_KEY, GEMINI_SEARCH_MODELS } = parseEnv([
    "GEMINI_API_KEY",
    "GEMINI_SEARCH_MODELS",
  ]);
  if (!GEMINI_API_KEY) {
    return { ok: false, error: "unavailable", message: "Yapay zekâ karşılaştırması şu an kapalı." };
  }

  const client = redis();
  const cacheKey = `bulten:karsilastir:v1:${sha(
    columns
      .map((c) => c.id)
      .sort()
      .join(","),
  )}`;
  const cached = await client.get(cacheKey).catch(() => null);
  if (cached) return { ok: true, comparison: JSON.parse(cached) as Comparison, cached: true };

  const day = now.toISOString().slice(0, 10);
  const hour = now.toISOString().slice(0, 13);
  const who = sha(`bulten-karsilastir:${ip ?? "bilinmiyor"}`);
  if (await overLimit(client, `bulten:karsilastir:ip:${who}:${hour}`, COMPARE_PER_HOUR, 3_600)) {
    return {
      ok: false,
      error: "limit",
      message: `Çok sık karşılaştırma istediniz (saatte en çok ${COMPARE_PER_HOUR}). Biraz sonra yeniden deneyin.`,
    };
  }
  if (await overLimit(client, `bulten:karsilastir:gun:${day}`, COMPARE_DAILY_TOTAL, 86_400)) {
    return {
      ok: false,
      error: "limit",
      message: "Bugünkü ücretsiz karşılaştırma hakkı doldu. Yarın yeniden deneyebilirsiniz.",
    };
  }

  const models = GEMINI_SEARCH_MODELS.split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  for (const model of models) {
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": GEMINI_API_KEY,
          "api-revision": API_REVISION,
        },
        body: JSON.stringify({
          store: false,
          model,
          ...buildComparePrompt(columns),
          generation_config: { max_output_tokens: 2000 },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: COMPARE_JSON_SCHEMA,
          },
        }),
        signal: AbortSignal.timeout(25_000),
      });
      const raw: unknown = await response.json().catch(() => ({}));
      const data = Array.isArray(raw) ? raw[0] : raw;
      if (response.status !== 200) {
        const message = (data as { error?: { message?: string } })?.error?.message;
        throw new Error(`${model} hata ${response.status}: ${message ?? "bilinmiyor"}`);
      }
      const out = extractText(data);
      const parsed = out && parseComparison(out.text, columns);
      if (!parsed) throw new Error(`${model} geçersiz yanıt`);
      const comparison: Comparison = {
        ...parsed,
        model: out.model ?? model,
        comparedAt: now.toISOString(),
      };
      await client.set(cacheKey, JSON.stringify(comparison), "EX", CACHE_SECONDS).catch(() => {});
      return { ok: true, comparison, cached: false };
    } catch (error) {
      console.warn(`[karsilastir] ${(error as Error).message}`);
    }
  }
  return {
    ok: false,
    error: "busy",
    message: "Yapay zekâ şu an yanıt veremiyor (yoğunluk ya da günlük kota). Biraz sonra deneyin.",
  };
}
