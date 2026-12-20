import type { Database } from "@bulten/database";
import { listRecentStories, type FeedStory } from "./stories";

/** "5 dakikada bugün" sayfasında gösterilen haber sayısı. */
export const TODAY_COUNT = 5;

/** Kaynak metninden hazırlanan geçici kartların model adı (worker'daki sabitle aynı). */
const FALLBACK_SUMMARY_MODEL = "kaynak-metni";

const HOUR_MS = 3_600_000;

type Candidate = {
  importanceScore: number;
  publishedAt: Date | null;
  summaries: { lang: string; marketMoving: boolean; model: string | null }[];
};

function trSummary(story: Candidate) {
  return story.summaries.find((row) => row.lang === "tr");
}

/** Önce "Çok önemli", sonra önem puanı, eşitse daha yeni haber. */
function compare(a: Candidate, b: Candidate): number {
  const moving = Number(trSummary(b)?.marketMoving) - Number(trSummary(a)?.marketMoving);
  if (moving !== 0) return moving;
  if (b.importanceScore !== a.importanceScore) return b.importanceScore - a.importanceScore;
  return (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0);
}

/**
 * Günün en önemli haberlerini seçer: son 24 saatteki özetli haberler önem
 * sırasıyla; 24 saatte yeterli haber yoksa liste son 48 saatten tamamlanır.
 * Geçici (yapay zekâ özeti henüz yazılmamış) kartlar yalnız boşluk kalırsa girer.
 * Sonuç önem sırasındadır; ilk kart günün en önemli haberidir.
 */
export function pickTodayTop<T extends Candidate>(
  stories: T[],
  now: Date = new Date(),
  count = TODAY_COUNT,
): T[] {
  const age = (story: T) => now.getTime() - (story.publishedAt?.getTime() ?? 0);
  const usable = stories.filter((story) => trSummary(story) && age(story) <= 48 * HOUR_MS);
  const isFallback = (story: T) => trSummary(story)?.model === FALLBACK_SUMMARY_MODEL;
  const groups = [
    usable.filter((s) => !isFallback(s) && age(s) <= 24 * HOUR_MS),
    usable.filter((s) => !isFallback(s) && age(s) > 24 * HOUR_MS),
    usable.filter((s) => isFallback(s) && age(s) <= 24 * HOUR_MS),
  ];
  const picked: T[] = [];
  for (const group of groups) {
    for (const story of [...group].sort(compare)) {
      if (picked.length >= count) return picked;
      picked.push(story);
    }
  }
  return picked;
}

/** Tahmini okuma süresi (dakika, en az 1); dakikada ~180 kelime. */
export function readingMinutes(texts: (string | null | undefined)[]): number {
  const words = texts
    .filter(Boolean)
    .join(" ")
    .split(/\s+/)
    .filter((w) => w.length > 0).length;
  return Math.max(1, Math.round(words / 180));
}

export async function listTodayTop(db: Database, now: Date = new Date()): Promise<FeedStory[]> {
  const recent = await listRecentStories(db, { days: 2, limit: 300 });
  return pickTodayTop(recent, now);
}
