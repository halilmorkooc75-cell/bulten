import "server-only";
import { parseEnv } from "@bulten/config/env";
import {
  callGemini,
  normalizeQuestion,
  overLimit,
  QUESTION_MAX,
  QUESTION_MIN,
  redis,
  sha,
} from "./ask-company";
import {
  buildStoryAskPrompt,
  STORY_ASK_DAILY_TOTAL,
  STORY_ASK_PER_DAY,
  STORY_ASK_PER_HOUR,
  type StoryAskAnswer,
  type StoryContext,
} from "./ask-story-core";

export * from "./ask-story-core";

/** Aynı haber + aynı soru bu süre önbellekten verilir (Gemini kotası korunur). */
const CACHE_SECONDS = 24 * 60 * 60;

export type StoryAskResult =
  | { ok: true; answer: StoryAskAnswer; cached: boolean }
  | { ok: false; error: "invalid" | "limit" | "busy" | "unavailable"; message: string };

/**
 * Haber hakkındaki soruyu Gemini'ye sorar. Sınırlar ve IP özeti şirket
 * sayfasındaki "Yapay zekâya sor" ile aynı yöntemle Redis'te tutulur
 * (ayrı sayaçlarla); IP adresi açık saklanmaz.
 */
export async function askAboutStory(
  storyId: string,
  story: StoryContext,
  rawQuestion: string,
  ip: string | null,
  now = new Date(),
): Promise<StoryAskResult> {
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
    return { ok: false, error: "unavailable", message: "Yapay zekâ yanıtları şu an kapalı." };
  }

  const client = redis();
  const cacheKey = `bulten:habersor:v1:${storyId}:${sha(question.toLocaleLowerCase("tr-TR"))}`;
  const cached = await client.get(cacheKey).catch(() => null);
  if (cached) return { ok: true, answer: JSON.parse(cached) as StoryAskAnswer, cached: true };

  const day = now.toISOString().slice(0, 10);
  const hour = now.toISOString().slice(0, 13);
  const who = sha(`bulten-habersor:${ip ?? "bilinmiyor"}`);
  if (
    (await overLimit(client, `bulten:habersor:ip:${who}:${hour}`, STORY_ASK_PER_HOUR, 3_600)) ||
    (await overLimit(client, `bulten:habersor:ip:${who}:${day}`, STORY_ASK_PER_DAY, 86_400))
  ) {
    return {
      ok: false,
      error: "limit",
      message: `Çok sık soru sordunuz (saatte en çok ${STORY_ASK_PER_HOUR}, günde ${STORY_ASK_PER_DAY}). Biraz sonra yeniden deneyin.`,
    };
  }
  if (await overLimit(client, `bulten:habersor:gun:${day}`, STORY_ASK_DAILY_TOTAL, 86_400)) {
    return {
      ok: false,
      error: "limit",
      message: "Bugünkü ücretsiz soru hakkı doldu. Yarın yeniden deneyebilirsiniz.",
    };
  }

  const models = GEMINI_SEARCH_MODELS.split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  for (const model of models) {
    try {
      const result = await callGemini(GEMINI_API_KEY, {
        model,
        ...buildStoryAskPrompt(story, question),
        generation_config: { max_output_tokens: 1200 },
      });
      const answer: StoryAskAnswer = {
        text: result.text,
        model: result.model,
        answeredAt: now.toISOString(),
      };
      await client.set(cacheKey, JSON.stringify(answer), "EX", CACHE_SECONDS).catch(() => {});
      return { ok: true, answer, cached: false };
    } catch (error) {
      console.warn(`[haber-sor] ${(error as Error).message}`);
    }
  }
  return {
    ok: false,
    error: "busy",
    message: "Yapay zekâ şu an yanıt veremiyor (yoğunluk ya da günlük kota). Biraz sonra deneyin.",
  };
}
