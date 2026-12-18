import "server-only";
import { createHash } from "node:crypto";
import { Redis } from "ioredis";
import type { Company } from "@bulten/config/companies";
import { parseEnv } from "@bulten/config/env";
import {
  ASK_DAILY_TOTAL,
  ASK_PER_DAY,
  ASK_PER_HOUR,
  buildAskPrompt,
  buildKeywordPrompt,
  buildNewsQueries,
  extractText,
  normalizeQuestion,
  parseNewsResults,
  parseWikipediaResults,
  QUESTION_MAX,
  QUESTION_MIN,
  type AskAnswer,
  type AskSource,
} from "./ask-company-core";

export * from "./ask-company-core";

/**
 * Şirket sayfasındaki "Yapay zekâya sor" kutusu. Soru önce İngilizce arama
 * kelimelerine çevrilir, Hacker News (Algolia) haber aramasında (son 12 ay) ve
 * İngilizce Vikipedi'de aranır,
 * bulunan başlıklar Gemini'ye (ücretsiz katman) verilir ve yanıt bu haberlere
 * [1], [2] diye atıfla döner. Gemini'nin Google Arama aracı ücretsiz katmanda
 * kapalı (429), bu yüzden kullanılmıyor.
 * Kotayı korumak için aynı soru 6 saat önbellekten verilir ve ziyaretçi ile
 * site geneli için istek sınırı uygulanır. Sayaçlar Redis'te (Upstash) kısa
 * süreli tutulur; IP adresi açık saklanmaz, yalnız geri döndürülemez özeti.
 */

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const API_REVISION = "2026-05-20";
const CACHE_SECONDS = 6 * 60 * 60;

export type AskResult =
  | { ok: true; answer: AskAnswer; cached: boolean }
  | { ok: false; error: "invalid" | "limit" | "busy" | "unavailable"; message: string };

const globalForRedis = globalThis as unknown as { bultenAskRedis?: Redis };

function redis(): Redis {
  if (!globalForRedis.bultenAskRedis) {
    const { REDIS_URL } = parseEnv(["REDIS_URL"]);
    globalForRedis.bultenAskRedis = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 5_000,
    });
  }
  return globalForRedis.bultenAskRedis;
}

const sha = (value: string) => createHash("sha256").update(value).digest("hex");

/** Sayacı bir artırır; süre dolunca kendiliğinden silinir. Sınır aşıldıysa true. */
async function overLimit(client: Redis, key: string, limit: number, ttlSeconds: number) {
  const [[, value]] = (await client.multi().incr(key).expire(key, ttlSeconds, "NX").exec()) as [
    [Error | null, number],
  ];
  return value > limit;
}

async function callGemini(apiKey: string, body: Record<string, unknown>) {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
      "api-revision": API_REVISION,
    },
    body: JSON.stringify({ store: false, ...body }),
    signal: AbortSignal.timeout(25_000),
  });
  const raw: unknown = await response.json().catch(() => ({}));
  const data = Array.isArray(raw) ? raw[0] : raw;
  if (response.status !== 200) {
    const message = (data as { error?: { message?: string } })?.error?.message;
    throw new Error(`${String(body.model)} hata ${response.status}: ${message ?? "bilinmiyor"}`);
  }
  const out = extractText(data);
  if (!out) throw new Error(`${String(body.model)} boş ya da tamamlanmamış yanıt`);
  return { text: out.text, model: out.model ?? String(body.model) };
}

const USER_AGENT = "BultenBot/1.0 (https://bulten-ecru.vercel.app)";

/** Hacker News (Algolia) haber araması: son 12 ay, ücretsiz ve anahtarsız. */
async function searchNewsOnce(query: string, since: number): Promise<AskSource[]> {
  const url = new URL("https://hn.algolia.com/api/v1/search");
  url.search = new URLSearchParams({
    query,
    tags: "story",
    hitsPerPage: "20",
    numericFilters: `created_at_i>${since}`,
  }).toString();
  try {
    const response = await fetch(url, {
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(8_000),
    });
    return parseNewsResults(await response.json(), 6);
  } catch (error) {
    console.warn(`[sor] haber araması başarısız (${query}): ${(error as Error).message}`);
    return [];
  }
}

/** Sorguları sırayla dener; en az 3 haber bulununca durur. */
async function searchNews(queries: string[], now: Date): Promise<AskSource[]> {
  const since = Math.floor(now.getTime() / 1000) - 365 * 24 * 60 * 60;
  const found: AskSource[] = [];
  for (const query of queries) {
    for (const hit of await searchNewsOnce(query, since)) {
      if (found.length < 6 && !found.some((f) => f.url === hit.url)) found.push(hit);
    }
    if (found.length >= 3) break;
  }
  return found;
}

/** İngilizce Vikipedi'de arar (ücretsiz, anahtarsız); hata olursa boş liste. */
async function searchWikipedia(query: string): Promise<AskSource[]> {
  const url = new URL("https://en.wikipedia.org/w/api.php");
  url.search = new URLSearchParams({
    action: "query",
    list: "search",
    srsearch: query.replace(/"/g, ""),
    srlimit: "3",
    format: "json",
  }).toString();
  try {
    const response = await fetch(url, {
      headers: { "user-agent": USER_AGENT },
      signal: AbortSignal.timeout(8_000),
    });
    return parseWikipediaResults(await response.json(), 2);
  } catch (error) {
    console.warn(`[sor] Vikipedi araması başarısız (${query}): ${(error as Error).message}`);
    return [];
  }
}

async function searchWeb(queries: string[], now: Date): Promise<AskSource[]> {
  const [news, wiki] = await Promise.all([searchNews(queries, now), searchWikipedia(queries[0]!)]);
  return [...news, ...wiki];
}

export async function askAboutCompany(
  company: Company,
  rawQuestion: string,
  ip: string | null,
  now = new Date(),
): Promise<AskResult> {
  const question = normalizeQuestion(rawQuestion);
  if (!question) {
    return {
      ok: false,
      error: "invalid",
      message: `Lütfen ${QUESTION_MIN} ile ${QUESTION_MAX} karakter arası bir soru yazın.`,
    };
  }
  const { GEMINI_API_KEY, GEMINI_SEARCH_MODELS } = parseEnv([
    "GEMINI_API_KEY",
    "GEMINI_SEARCH_MODELS",
  ]);
  if (!GEMINI_API_KEY) {
    return {
      ok: false,
      error: "unavailable",
      message: "Yapay zekâ ile arama şu an kapalı. Yukarıdaki haber aramasını kullanabilirsiniz.",
    };
  }

  const client = redis();
  const cacheKey = `bulten:sor:v3:${company.slug}:${sha(question.toLocaleLowerCase("tr-TR"))}`;
  const cached = await client.get(cacheKey).catch(() => null);
  if (cached) return { ok: true, answer: JSON.parse(cached) as AskAnswer, cached: true };

  const day = now.toISOString().slice(0, 10);
  const hour = now.toISOString().slice(0, 13);
  const who = sha(`bulten-sor:${ip ?? "bilinmiyor"}`);
  if (
    (await overLimit(client, `bulten:sor:ip:${who}:${hour}`, ASK_PER_HOUR, 3_600)) ||
    (await overLimit(client, `bulten:sor:ip:${who}:${day}`, ASK_PER_DAY, 86_400))
  ) {
    return {
      ok: false,
      error: "limit",
      message: `Çok sık soru sordunuz (saatte en çok ${ASK_PER_HOUR}, günde ${ASK_PER_DAY}). Biraz sonra yeniden deneyin.`,
    };
  }
  if (await overLimit(client, `bulten:sor:gun:${day}`, ASK_DAILY_TOTAL, 86_400)) {
    return {
      ok: false,
      error: "limit",
      message: "Bugünkü ücretsiz soru hakkı doldu. Yarın yeniden deneyebilirsiniz.",
    };
  }

  const models = GEMINI_SEARCH_MODELS.split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  let news: AskSource[];
  try {
    const keywords = await callGemini(GEMINI_API_KEY, {
      model: models[0],
      ...buildKeywordPrompt(company, question),
    });
    news = await searchWeb(buildNewsQueries(company, keywords.text), now);
  } catch (error) {
    console.warn(`[sor] anahtar kelime çıkarılamadı: ${(error as Error).message}`);
    news = await searchWeb(buildNewsQueries(company, null), now);
  }

  for (const model of models) {
    try {
      const result = await callGemini(GEMINI_API_KEY, {
        model,
        ...buildAskPrompt(company, question, news),
        generation_config: { max_output_tokens: 2000 },
      });
      const answer: AskAnswer = {
        text: result.text,
        sources: news,
        model: result.model,
        answeredAt: now.toISOString(),
        grounded: news.length > 0,
      };
      await client.set(cacheKey, JSON.stringify(answer), "EX", CACHE_SECONDS).catch(() => {});
      return { ok: true, answer, cached: false };
    } catch (error) {
      console.warn(`[sor] ${(error as Error).message}`);
    }
  }
  return {
    ok: false,
    error: "busy",
    message: "Yapay zekâ şu an yanıt veremiyor (yoğunluk ya da günlük kota). Biraz sonra deneyin.",
  };
}
