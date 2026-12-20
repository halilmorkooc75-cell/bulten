import { and, desc, eq, exists, gte, inArray, isNotNull, or, sql, type SQL } from "drizzle-orm";
import { foldSearchText } from "@bulten/config/companies";
import { schema, type Database } from "@bulten/database";

const { issueItems, issues, rawItems, stories, storySummaries, storyTags, tags } = schema;

/** Sitede görünen durumlar: editör onayladı ya da bültende yayınlandı. */
const PUBLIC_STATUSES = ["approved", "published"] as const;
export const FEED_PAGE_SIZE = 30;

// Özeti olmayan hikâye sitede gösterilmez (editör onayından önce kart yazılmamış olabilir).
export const isPublic = and(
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
  summaries: {
    where: inArray(storySummaries.lang, ["tr", "en"]),
    orderBy: desc(storySummaries.lang),
  },
  storyTags: { with: { tag: true } },
  // Kartta "Hikâye · N gelişme" bağlantısı için.
  thread: { columns: { slug: true, storyCount: true } },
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

/** "Senin için" sırasının adayları: son günlerde yayınlanan haberler, en yeniden eskiye. */
export async function listRecentStories(
  db: Database,
  options: { days?: number; limit?: number } = {},
) {
  const since = new Date(Date.now() - (options.days ?? 7) * 86_400_000);
  return db.query.stories.findMany({
    where: and(isPublic, gte(stories.publishedAt, since)),
    orderBy: [desc(stories.publishedAt)],
    limit: options.limit ?? 200,
    with: cardRelations,
  });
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

/** SQL tarafında foldSearchText'in karşılığı: Türkçe harfler sadeleşir, küçük harfe iner. */
function foldSql(expr: SQL) {
  return sql`lower(translate(${expr}, 'ıİIçÇğĞöÖşŞüÜâÂîÎûÛ', 'iiicCgGoOsSuUaAiIuU'))`;
}

/**
 * Türkçe tam metin arama; kullanıcı girdisi websearch_to_tsquery ile güvenle
 * ayrıştırılır. Türkçe harf farkı sonucu değiştirmesin diye ("nvıdıa" ↔
 * "NVIDIA", "cip" ↔ "çip") sorgu bir de sadeleştirilmiş haliyle aranır ve 3+
 * harfli her kelime sadeleştirilmiş metinde parça olarak da aranır.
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
  const folded = foldSearchText(q);
  const tsQuery = sql`websearch_to_tsquery('turkish', ${q})`;
  const tsFolded = sql`websearch_to_tsquery('turkish', ${folded})`;
  const words = folded
    .replace(/["'()|!&:*<>\\-]/g, " ")
    .split(" ")
    .filter((w) => w.length >= 3 && w !== "or")
    .slice(0, 8);
  const haystack = foldSql(
    sql`${storySummaries.title} || ' ' || ${storySummaries.whatHappened} || ' ' || ${storySummaries.whyItMatters}`,
  );
  const textMatch =
    words.length > 0
      ? and(...words.map((w) => sql`${haystack} like ${`%${escapeLike(w)}%`}`))
      : undefined;
  const matchers = [
    sql`${storySummaries.searchVector} @@ ${tsQuery}`,
    sql`${storySummaries.searchVector} @@ ${tsFolded}`,
    ...(textMatch ? [textMatch] : []),
  ];
  const matches = await db
    .select({ id: stories.id })
    .from(storySummaries)
    .innerJoin(stories, eq(storySummaries.storyId, stories.id))
    .where(
      and(
        isPublic,
        or(
          eq(storySummaries.lang, "tr"),
          and(
            eq(storySummaries.lang, "en"),
            exists(
              sql`(select 1 from story_summaries original where original.story_id = ${stories.id} and original.lang='tr' and original.updated_at <= ${storySummaries.updatedAt})`,
            ),
          ),
        ),
        or(...matchers),
        options.aliases?.length ? mentions(options.aliases) : undefined,
      ),
    )
    .groupBy(stories.id, stories.publishedAt)
    .orderBy(
      desc(
        sql`max(greatest(ts_rank(${storySummaries.searchVector}, ${tsQuery}), ts_rank(${storySummaries.searchVector}, ${tsFolded})))`,
      ),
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

/** LIKE içinde % ve _ joker sayılmasın. */
function escapeLike(text: string) {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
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

/** Üyenin kaydettiği, hâlâ yayında olan haberler; en son kaydedilen önce. */
export async function listSavedStories(db: Database, subscriberId: string, limit = 100) {
  const saved = await db
    .select({ id: schema.savedStories.storyId })
    .from(schema.savedStories)
    .innerJoin(stories, eq(schema.savedStories.storyId, stories.id))
    .where(and(eq(schema.savedStories.subscriberId, subscriberId), isPublic))
    .orderBy(desc(schema.savedStories.createdAt))
    .limit(limit);
  if (saved.length === 0) return [];
  const ids = saved.map((s) => s.id);
  const rows = await db.query.stories.findMany({
    where: inArray(stories.id, ids),
    with: cardRelations,
  });
  return ids.flatMap((id) => rows.filter((row) => row.id === id));
}

/** Verilen slug'lardaki yayında haberler, kart bilgileriyle (sıra korunmaz). */
export async function listPublicStoriesBySlugs(db: Database, slugs: string[]) {
  if (slugs.length === 0) return [];
  return db.query.stories.findMany({
    where: and(isPublic, inArray(stories.slug, slugs)),
    with: cardRelations,
  });
}

/**
 * Hisse grafiğindeki haber işaretleri için: şirketi anan, verilen tarihten
 * sonra yayımlanmış haberlerin yalnız başlığı, bağlantısı ve önem bilgisi.
 */
export async function listCompanyNewsMarks(
  db: Database,
  aliases: string[],
  since: Date,
  limit = 400,
) {
  if (aliases.length === 0) return [];
  const pattern = aliasPattern(aliases);
  const rows = await db
    .select({
      slug: stories.slug,
      title: storySummaries.title,
      publishedAt: stories.publishedAt,
      marketMoving: storySummaries.marketMoving,
    })
    .from(storySummaries)
    .innerJoin(stories, eq(storySummaries.storyId, stories.id))
    .where(
      and(
        isPublic,
        eq(storySummaries.lang, "tr"),
        gte(stories.publishedAt, since),
        sql`(${storySummaries.title} ~ ${pattern} or ${storySummaries.whatHappened} ~ ${pattern})`,
      ),
    )
    .orderBy(desc(stories.publishedAt))
    .limit(limit);
  return rows.flatMap((row) =>
    row.publishedAt
      ? [
          {
            slug: row.slug,
            title: row.title,
            publishedAt: row.publishedAt.getTime(),
            marketMoving: row.marketMoving,
          },
        ]
      : [],
  );
}
