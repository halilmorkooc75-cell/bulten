import { and, desc, eq, exists, inArray, isNotNull, sql, type SQL } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";

const { issueItems, issues, rawItems, stories, storySummaries, storyTags, tags } = schema;

/** Sitede görünen durumlar: editör onayladı ya da bültende yayınlandı. */
const PUBLIC_STATUSES = ["approved", "published"] as const;
export const FEED_PAGE_SIZE = 30;

// Özeti olmayan hikâye sitede gösterilmez (editör onayından önce kart yazılmamış olabilir).
const isPublic = and(
  inArray(stories.status, [...PUBLIC_STATUSES]),
  isNotNull(stories.publishedAt),
  exists(
    // Sütunlar düz yazılır: ilişkisel sorgular tablo takma adlarını yeniden yazar.
    sql`(select 1 from story_summaries ss where ss.story_id = ${stories.id} and ss.lang = 'tr')`,
  ),
)!;

/** Hikâyenin kategorisi bu slug olsun. */
function inCategory(db: Database, slug: string): SQL {
  return exists(
    db
      .select({ one: sql`1` })
      .from(storyTags)
      .innerJoin(tags, eq(storyTags.tagId, tags.id))
      .where(and(eq(storyTags.storyId, stories.id), eq(tags.slug, slug))),
  );
}

/** Takma adları Postgres düzenli ifadesi olarak tam kelime (\m ... \M) kalıbına çevirir. */
function aliasPattern(aliases: string[]): string {
  const escaped = aliases.map((a) => a.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return `\\m(${escaped.join("|")})\\M`;
}

/** Hikâyenin Türkçe başlığı ya da "ne oldu" özeti bu şirketi ansın. */
function mentions(aliases: string[]): SQL {
  const pattern = aliasPattern(aliases);
  return exists(
    sql`(select 1 from story_summaries ss where ss.story_id = ${stories.id} and ss.lang = 'tr' and (ss.title ~ ${pattern} or ss.what_happened ~ ${pattern}))`,
  );
}

const cardRelations = {
  summaries: { where: eq(storySummaries.lang, "tr") },
  storyTags: { with: { tag: true } },
  // Kartta "Kaynak: ..." satırı için ana linkin hangi kaynaktan geldiği.
  rawItems: {
    columns: { id: true, url: true },
    with: { source: { columns: { name: true, type: true } } },
    orderBy: desc(rawItems.publishedAt),
    limit: 5,
  },
} as const;

export type FeedStory = Awaited<ReturnType<typeof listFeed>>["stories"][number];

/** En yeni onaylı haberler; sayfa 1'den başlar. */
export async function listFeed(
  db: Database,
  options: { category?: string; companyAliases?: string[]; page?: number } = {},
) {
  const page = Math.max(1, Math.floor(options.page ?? 1));
  const conditions = [isPublic];
  if (options.category) conditions.push(inCategory(db, options.category));
  if (options.companyAliases?.length) conditions.push(mentions(options.companyAliases));

  const rows = await db.query.stories.findMany({
    where: and(...conditions),
    orderBy: [desc(stories.publishedAt), desc(stories.importanceScore)],
    limit: FEED_PAGE_SIZE + 1,
    offset: (page - 1) * FEED_PAGE_SIZE,
    with: cardRelations,
  });
  return {
    stories: rows.slice(0, FEED_PAGE_SIZE),
    hasMore: rows.length > FEED_PAGE_SIZE,
    page,
  };
}

export async function getPublicStory(db: Database, slug: string) {
  return db.query.stories.findFirst({
    where: and(eq(stories.slug, slug), isPublic),
    with: {
      ...cardRelations,
      rawItems: {
        columns: { id: true, title: true, url: true, publishedAt: true, fetchedAt: true },
        with: { source: { columns: { name: true, type: true } } },
        orderBy: desc(rawItems.publishedAt),
      },
    },
  });
}

export async function listPublicCategories(db: Database) {
  return db.query.tags.findMany({ where: eq(tags.isCategory, true), orderBy: tags.sortOrder });
}

export async function getCategory(db: Database, slug: string) {
  return db.query.tags.findFirst({ where: and(eq(tags.slug, slug), eq(tags.isCategory, true)) });
}

/**
 * Türkçe tam metin arama; kullanıcı girdisi websearch_to_tsquery ile güvenle ayrıştırılır.
 * `aliases` verilirse yalnız o şirketi anan haberler döner (şirket sayfasındaki arama).
 */
export async function searchStories(
  db: Database,
  query: string,
  limit = 30,
  options: { aliases?: string[] } = {},
) {
  const q = query.trim().slice(0, 200);
  if (!q) return [];
  const tsQuery = sql`websearch_to_tsquery('turkish', ${q})`;
  const matches = await db
    .select({ id: stories.id })
    .from(storySummaries)
    .innerJoin(stories, eq(storySummaries.storyId, stories.id))
    .where(
      and(
        isPublic,
        eq(storySummaries.lang, "tr"),
        sql`${storySummaries.searchVector} @@ ${tsQuery}`,
        options.aliases?.length ? mentions(options.aliases) : undefined,
      ),
    )
    .orderBy(
      desc(sql`ts_rank(${storySummaries.searchVector}, ${tsQuery})`),
      desc(stories.publishedAt),
    )
    .limit(limit);
  if (matches.length === 0) return [];

  const ids = matches.map((m) => m.id);
  const rows = await db.query.stories.findMany({
    where: inArray(stories.id, ids),
    with: cardRelations,
  });
  // Sıralamayı arama alakasına göre koru.
  return ids.flatMap((id) => rows.filter((row) => row.id === id));
}

/** Gönderilmiş bültenler, en yeniden eskiye. */
export async function listSentIssues(db: Database) {
  return db.query.issues.findMany({
    where: eq(issues.status, "sent"),
    orderBy: desc(issues.number),
    columns: { id: true, number: true, slug: true, title: true, intro: true, sentAt: true },
  });
}

export async function getSentIssue(db: Database, slug: string) {
  return db.query.issues.findFirst({
    where: and(eq(issues.slug, slug), eq(issues.status, "sent")),
    with: {
      items: {
        orderBy: issueItems.position,
        with: { story: { with: cardRelations } },
      },
    },
  });
}

/** Site haritası için yayındaki tüm hikâye adresleri. */
export async function listSitemapStories(db: Database) {
  return db
    .select({ slug: stories.slug, updatedAt: stories.updatedAt })
    .from(stories)
    .where(isPublic)
    .orderBy(desc(stories.publishedAt))
    .limit(10_000);
}

/**
 * Şirketi anan son yayınlanmış haberler. Takma adlar Postgres düzenli
 * ifadesiyle tam kelime (\m ... \M) olarak başlıkta ve özette aranır.
 */
export async function listStoriesMentioning(db: Database, aliases: string[], limit = 8) {
  if (aliases.length === 0) return [];
  const pattern = aliasPattern(aliases);
  const matches = await db
    .select({ id: stories.id })
    .from(storySummaries)
    .innerJoin(stories, eq(storySummaries.storyId, stories.id))
    .where(
      and(
        isPublic,
        eq(storySummaries.lang, "tr"),
        sql`(${storySummaries.title} ~ ${pattern} or ${storySummaries.whatHappened} ~ ${pattern})`,
      ),
    )
    .orderBy(desc(stories.publishedAt))
    .limit(limit);
  if (matches.length === 0) return [];
  const ids = matches.map((m) => m.id);
  const rows = await db.query.stories.findMany({
    where: inArray(stories.id, ids),
    with: cardRelations,
  });
  return ids.flatMap((id) => rows.filter((row) => row.id === id));
}
