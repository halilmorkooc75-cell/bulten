import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";

const { pageViews, stories, storySummaries } = schema;

/** Görüntülenme günleri Türkiye saatine göre ayrılır. */
const TODAY = sql`(now() at time zone 'Europe/Istanbul')::date`;

const MAX_PATH_LENGTH = 200;

/** Sayılmayan yollar: yönetim paneli, API ve Next'in kendi dosyaları. */
const IGNORED_PREFIXES = ["/admin", "/api", "/_next"];

/**
 * Ziyaretçinin bildirdiği yolu sayılabilir hale getirir; geçersizse null.
 * Sorgu dizesi ve # kısmı atılır (arama metni gibi bilgiler saklanmaz).
 */
export function normalizePagePath(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let path = input.split(/[?#]/)[0] ?? "";
  if (!path.startsWith("/") || path.startsWith("//")) return null;
  try {
    path = decodeURI(path);
  } catch {
    return null;
  }
  if (path.length > 1) path = path.replace(/\/+$/, "");
  if (path.length > MAX_PATH_LENGTH) return null;
  // Yalnız harf, rakam ve yol karakterleri; boşluk veya kontrol karakteri olan yol sayılmaz.
  if (!/^\/[\p{L}\p{N}\-_./]*$/u.test(path)) return null;
  if (IGNORED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`))) return null;
  return path;
}

const BOT_PATTERN =
  /bot|crawl|spider|slurp|facebookexternalhit|embedly|preview|headless|lighthouse|curl|wget|python|axios|node-fetch|go-http|java\//i;

/** Arama motoru botları ve otomatik araçlar sayılmaz. */
export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return true;
  return BOT_PATTERN.test(userAgent);
}

/** Bugünün sayacını bir artırır. */
export async function recordPageView(db: Database, path: string): Promise<void> {
  await db
    .insert(pageViews)
    .values({ day: TODAY, path, views: 1 })
    .onConflictDoUpdate({
      target: [pageViews.day, pageViews.path],
      set: { views: sql`${pageViews.views} + 1` },
    });
}

export interface PageViewStats {
  today: number;
  yesterday: number;
  last7Days: number;
  last30Days: number;
  allTime: number;
  /** Son 14 gün, eskiden yeniye; görüntülenme olmayan günler 0. */
  daily: { day: string; views: number }[];
}

export async function pageViewStats(db: Database): Promise<PageViewStats> {
  const [totals] = await db
    .select({
      today: sql<number>`coalesce(sum(${pageViews.views}) filter (where ${pageViews.day} = ${TODAY}), 0)::int`,
      yesterday: sql<number>`coalesce(sum(${pageViews.views}) filter (where ${pageViews.day} = ${TODAY} - 1), 0)::int`,
      last7Days: sql<number>`coalesce(sum(${pageViews.views}) filter (where ${pageViews.day} > ${TODAY} - 7), 0)::int`,
      last30Days: sql<number>`coalesce(sum(${pageViews.views}) filter (where ${pageViews.day} > ${TODAY} - 30), 0)::int`,
      allTime: sql<number>`coalesce(sum(${pageViews.views}), 0)::int`,
    })
    .from(pageViews);

  const daily = await db.execute<{ day: string; views: number }>(sql`
    select to_char(d, 'YYYY-MM-DD') as day, coalesce(sum(${pageViews.views}), 0)::int as views
    from generate_series(${TODAY} - 13, ${TODAY}, interval '1 day') as d
    left join ${pageViews} on ${pageViews.day} = d::date
    group by d order by d
  `);

  return {
    today: totals?.today ?? 0,
    yesterday: totals?.yesterday ?? 0,
    last7Days: totals?.last7Days ?? 0,
    last30Days: totals?.last30Days ?? 0,
    allTime: totals?.allTime ?? 0,
    daily: [...daily].map((r) => ({ day: r.day, views: Number(r.views) })),
  };
}

export interface TopPage {
  path: string;
  views: number;
  /** /haber/... sayfaları için haberin başlığı. */
  title: string | null;
}

/** Son `days` gün içinde en çok görüntülenen sayfalar. */
export async function topPages(
  db: Database,
  { days, limit, onlyStories = false }: { days: number; limit: number; onlyStories?: boolean },
): Promise<TopPage[]> {
  const total = sql<number>`sum(${pageViews.views})::int`;
  const rows = await db
    .select({ path: pageViews.path, views: total })
    .from(pageViews)
    .where(
      and(
        gte(pageViews.day, sql`${TODAY} - ${days - 1}::int`),
        onlyStories ? sql`${pageViews.path} like '/haber/%'` : undefined,
      ),
    )
    .groupBy(pageViews.path)
    .orderBy(desc(total), pageViews.path)
    .limit(limit);

  const slugs = rows
    .filter((r) => r.path.startsWith("/haber/"))
    .map((r) => r.path.slice("/haber/".length));
  const titles = new Map<string, string>();
  if (slugs.length > 0) {
    const found = await db
      .select({ slug: stories.slug, title: storySummaries.title })
      .from(stories)
      .innerJoin(
        storySummaries,
        and(eq(storySummaries.storyId, stories.id), eq(storySummaries.lang, "tr")),
      )
      .where(inArray(stories.slug, slugs));
    for (const row of found) titles.set(row.slug, row.title);
  }

  return rows.map((r) => ({
    path: r.path,
    views: Number(r.views),
    title: r.path.startsWith("/haber/") ? (titles.get(r.path.slice(7)) ?? null) : null,
  }));
}
