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
  normalizeQuestion,
  parseGroundedAnswer,
  QUESTION_MAX,
  QUESTION_MIN,
  type AskAnswer,
} from "./ask-company-core";

export * from "./ask-company-core";

/**
 * Şirket sayfasındaki "Yapay zekâya sor" kutusu. Soru, Google Arama destekli
 * Gemini'ye (ücretsiz katman) gönderilir; yanıt kaynak bağlantılarıyla döner.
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

async function callGemini(
  apiKey: string,
  model: string,
  company: Company,
  question: string,
  search: boolean,
) {
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-goog-api-key": apiKey,
      "api-revision": API_REVISION,
    },
    body: JSON.stringify({
      model,
      store: false,
      ...buildAskPrompt(company, question, search),
      ...(search ? { tools: [{ type: "google_search" }] } : {}),
      generation_config: { max_output_tokens: 2000 },
    }),
    signal: AbortSignal.timeout(25_000),
  });
  const data: unknown = await response.json().catch(() => ({}));
  return { status: response.status, data: Array.isArray(data) ? data[0] : data };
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
  const cacheKey = `bulten:sor:v1:${company.slug}:${sha(question.toLocaleLowerCase("tr-TR"))}`;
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
  // Önce Google Arama ile; hiçbir model aramayla yanıt veremezse aramasız (uyarıyla).
  const attempts = [
    ...models.map((model) => ({ model, search: true })),
    ...models.map((model) => ({ model, search: false })),
  ];
  for (const { model, search } of attempts) {
    const label = `${model}${search ? " + Google Arama" : " (aramasız)"}`;
    let result: { status: number; data: unknown };
    try {
      result = await callGemini(GEMINI_API_KEY, model, company, question, search);
    } catch (error) {
      console.warn(`[sor] ${label} yanıt vermedi: ${(error as Error).message}`);
      continue;
    }
    if (result.status === 200) {
      const answer = parseGroundedAnswer(result.data, now, search);
      if (!answer) {
        console.warn(`[sor] ${label} boş ya da tamamlanmamış yanıt döndürdü`);
        continue;
      }
      await client.set(cacheKey, JSON.stringify(answer), "EX", CACHE_SECONDS).catch(() => {});
      return { ok: true, answer, cached: false };
    }
    const message = (result.data as { error?: { message?: string } })?.error?.message;
    console.warn(`[sor] ${label} hata ${result.status}: ${message ?? "bilinmiyor"}`);
  }
  return {
    ok: false,
    error: "busy",
    message: "Yapay zekâ şu an yanıt veremiyor (yoğunluk ya da günlük kota). Biraz sonra deneyin.",
  };
}
