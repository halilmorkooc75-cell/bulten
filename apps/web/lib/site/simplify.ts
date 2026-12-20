import "server-only";
import { parseEnv } from "@bulten/config/env";
import { callGemini, overLimit, redis, sha } from "./ask-company";
import {
  buildSimplifyPrompt,
  cleanSimpleText,
  SIMPLIFY_DAILY_TOTAL,
  SIMPLIFY_PER_DAY,
  SIMPLIFY_PER_HOUR,
  type SimpleSummary,
  type SimplifyInput,
} from "./simplify-core";

export * from "./simplify-core";

/** Özet değişmedikçe kolay dil metni aynı kalır; 30 gün önbellekte tutulur. */
const CACHE_SECONDS = 30 * 24 * 60 * 60;

export type SimplifyResult =
  | { ok: true; summary: SimpleSummary; cached: boolean }
  | { ok: false; error: "limit" | "busy" | "unavailable"; message: string };

/**
 * Haberin kolay dil özetini döndürür: önbellekte varsa oradan, yoksa Gemini'ye
 * yazdırıp önbelleğe koyar. Sayaçlar yalnız yeni üretimde işler; IP adresi
 * açık saklanmaz (geri döndürülemez özeti, en çok 24 saat).
 */
export async function simplifyStory(
  cacheId: string,
  story: SimplifyInput,
  ip: string | null,
  now = new Date(),
): Promise<SimplifyResult> {
  const client = redis();
  const cacheKey = `bulten:kolaydil:v1:${cacheId}`;
  const cached = await client.get(cacheKey).catch(() => null);
  if (cached) return { ok: true, summary: JSON.parse(cached) as SimpleSummary, cached: true };

  const { GEMINI_API_KEY, GEMINI_SEARCH_MODELS } = parseEnv([
    "GEMINI_API_KEY",
    "GEMINI_SEARCH_MODELS",
  ]);
  if (!GEMINI_API_KEY) {
    return { ok: false, error: "unavailable", message: "Kolay dil özelliği şu an kapalı." };
  }

  const day = now.toISOString().slice(0, 10);
  const hour = now.toISOString().slice(0, 13);
  const who = sha(`bulten-kolaydil:${ip ?? "bilinmiyor"}`);
  if (
    (await overLimit(client, `bulten:kolaydil:ip:${who}:${hour}`, SIMPLIFY_PER_HOUR, 3_600)) ||
    (await overLimit(client, `bulten:kolaydil:ip:${who}:${day}`, SIMPLIFY_PER_DAY, 86_400))
  ) {
    return {
      ok: false,
      error: "limit",
      message: "Çok sık istekte bulundunuz. Biraz sonra yeniden deneyin.",
    };
  }
  if (await overLimit(client, `bulten:kolaydil:gun:${day}`, SIMPLIFY_DAILY_TOTAL, 86_400)) {
    return {
      ok: false,
      error: "limit",
      message: "Bugünkü ücretsiz kolay dil hakkı doldu. Yarın yeniden deneyebilirsiniz.",
    };
  }

  const models = GEMINI_SEARCH_MODELS.split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  for (const model of models) {
    try {
      const result = await callGemini(GEMINI_API_KEY, {
        model,
        ...buildSimplifyPrompt(story),
        generation_config: { max_output_tokens: 800 },
      });
      const text = cleanSimpleText(result.text);
      if (!text) continue;
      const summary: SimpleSummary = { text, model: result.model, createdAt: now.toISOString() };
      await client.set(cacheKey, JSON.stringify(summary), "EX", CACHE_SECONDS).catch(() => {});
      return { ok: true, summary, cached: false };
    } catch (error) {
      console.warn(`[kolay-dil] ${(error as Error).message}`);
    }
  }
  return {
    ok: false,
    error: "busy",
    message: "Yapay zekâ şu an yanıt veremiyor (yoğunluk ya da günlük kota). Biraz sonra deneyin.",
  };
}
