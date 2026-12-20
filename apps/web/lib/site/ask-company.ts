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
  buildNewsQuery,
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
 * kelimelerine çevrilir, GDELT'in ücretsiz haber arşivinde (son 12 ay) aranır,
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

export function redis(): Redis {
  if (!globalForRedis.bultenAskRedis) {
    const { REDIS_URL } = parseEnv(["REDIS_URL"]);
    globalForRedis.bultenAskRedis = new Redis(REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 5_000,
    });
  }
  return globalForRedis.bultenAskRedis;
}

export const sha = (value: string) => createHash("sha256").update(value).digest("hex");

/** Sayacı bir artırır; süre dolunca kendiliğinden silinir. Sınır aşıldıysa true. */
export async function overLimit(client: Redis, key: string, limit: number, ttlSeconds: number) {
  const [[, value]] = (await client.multi().incr(key).expire(key, ttlSeconds, "NX").exec()) as [
    [Error | null, number],
  ];
  return value > limit;
}

const GDELT = "https://api.gdeltproject.org/api/v2/doc/doc";

export async function callGemini(apiKey: string, body: Record<string, unknown>) {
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
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** GDELT haber arşivinde arar (5 sn'de bir istek sınırı: bir kez bekleyip yeniden dener). */
async function searchNews(query: string): Promise<AskSource[]> {
  const url = new URL(GDELT);
  url.search = new URLSearchParams({
    query,
    mode: "artlist",
    format: "json",
    maxrecords: "20",
    sort: "hybridrel",
    timespan: "12m",
  }).toString();
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": USER_AGENT },
        signal: AbortSignal.timeout(20_000),
      });
      if (response.status === 429 && attempt === 0) {
        await sleep(5_500);
        continue;
      }
      // GDELT hata durumunda düz metin döndürür; JSON.parse atar.
      return parseNewsResults(JSON.parse(await response.text()), 6);
    } catch (error) {
      console.warn(`[sor] haber araması başarısız (${query}): ${(error as Error).message}`);
      return [];
    }
  }
  console.warn(`[sor] haber araması istek sınırına takıldı (${query})`);
  return [];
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

async function searchWeb(query: string): Promise<AskSource[]> {
  const [news, wiki] = await Promise.all([searchNews(query), searchWikipedia(query)]);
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
  const cacheKey = `bulten:sor:v2:${company.slug}:${sha(question.toLocaleLowerCase("tr-TR"))}`;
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
    news = await searchWeb(buildNewsQuery(company, keywords.text));
  } catch (error) {
    console.warn(`[sor] anahtar kelime çıkarılamadı: ${(error as Error).message}`);
    news = await searchWeb(buildNewsQuery(company, null));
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
