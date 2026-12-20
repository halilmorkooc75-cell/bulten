import type { Database } from "@bulten/database";
import { topPages } from "@/lib/page-views";
import { listPublicStoriesBySlugs, type FeedStory } from "@/lib/site/stories";

/** Liste dönemleri: adres parametresi → gün sayısı ve başlık. */
export const MOST_READ_PERIODS = {
  gun: { days: 1, label: "Bugün" },
  hafta: { days: 7, label: "Bu hafta" },
  ay: { days: 30, label: "Son 30 gün" },
} as const;

export type MostReadPeriod = keyof typeof MOST_READ_PERIODS;

export function periodFromParam(value: string | undefined): MostReadPeriod {
  return value && Object.hasOwn(MOST_READ_PERIODS, value) ? (value as MostReadPeriod) : "hafta";
}

export interface MostReadStory {
  story: FeedStory;
  views: number;
}

/**
 * Son `days` gün içinde en çok okunan haberler, okunma sayısına göre.
 * Yalnız günlük toplam sayaçlar kullanılır (kim okudu bilgisi yoktur).
 * Yayından kalkmış haberler atlanır; bu yüzden birkaç fazla aday alınır.
 */
export async function mostReadStories(
  db: Database,
  { days, limit }: { days: number; limit: number },
): Promise<MostReadStory[]> {
  const pages = await topPages(db, { days, limit: limit * 2, onlyStories: true });
  const slugs = pages.map((p) => p.path.slice("/haber/".length));
  const found = await listPublicStoriesBySlugs(db, slugs);
  const bySlug = new Map(found.map((story) => [story.slug, story]));
  const result: MostReadStory[] = [];
  for (const page of pages) {
    const story = bySlug.get(page.path.slice("/haber/".length));
    if (story) result.push({ story, views: page.views });
    if (result.length >= limit) break;
  }
  return result;
}

/** "1.234 okunma" gibi Türkçe sayı biçimi. */
export function formatReads(views: number): string {
  return `${views.toLocaleString("tr-TR")} okunma`;
}
