import { randomBytes } from "node:crypto";
import { and, desc, eq, exists, gte, inArray, sql, type SQL } from "drizzle-orm";
import { schema, type Database, type DbExecutor } from "@bulten/database";

const { rawItems, sources, stories, storySummaries, storyTags, tags } = schema;

export type StoryStatus = (typeof schema.storyStatus.enumValues)[number];

/** Bu puanın altındaki hikâyeler gelen kutusunda varsayılan olarak gizlenir. */
export const LOW_SCORE_THRESHOLD = 20;
export const INBOX_PAGE_SIZE = 50;

export interface InboxFilter {
  status: StoryStatus;
  category?: string;
  includeLowScore?: boolean;
}

export async function listInbox(db: Database, filter: InboxFilter) {
  const conditions: SQL[] = [eq(stories.status, filter.status)];
  if (!filter.includeLowScore) conditions.push(gte(stories.importanceScore, LOW_SCORE_THRESHOLD));
  if (filter.category) {
    conditions.push(
      exists(
        db
          .select({ one: sql`1` })
          .from(storyTags)
          .innerJoin(tags, eq(storyTags.tagId, tags.id))
          .where(and(eq(storyTags.storyId, stories.id), eq(tags.slug, filter.category))),
      ),
    );
  }

  return db.query.stories.findMany({
    where: and(...conditions),
    orderBy: [desc(stories.importanceScore), desc(stories.firstSeenAt)],
    limit: INBOX_PAGE_SIZE,
    with: {
      summaries: { where: eq(storySummaries.lang, "tr") },
      storyTags: { with: { tag: true } },
      rawItems: {
        columns: { id: true, title: true, url: true },
        with: { source: { columns: { name: true } } },
        orderBy: desc(rawItems.fetchedAt),
      },
    },
  });
}

export async function inboxCounts(db: Database): Promise<Record<StoryStatus, number>> {
  const rows = await db
    .select({ status: stories.status, count: sql<number>`count(*)::int` })
    .from(stories)
    .groupBy(stories.status);
  const counts = { new: 0, summarized: 0, approved: 0, rejected: 0, published: 0 };
  for (const row of rows) counts[row.status] = row.count;
  return counts;
}

export async function getStoryForEdit(db: Database, id: string) {
  return db.query.stories.findFirst({
    where: eq(stories.id, id),
    with: {
      summaries: { where: eq(storySummaries.lang, "tr") },
      storyTags: { with: { tag: true } },
      rawItems: {
        with: { source: { columns: { name: true, slug: true } } },
        orderBy: desc(rawItems.fetchedAt),
      },
    },
  });
}

export async function listCategories(db: Database) {
  return db.query.tags.findMany({
    where: eq(tags.isCategory, true),
    orderBy: tags.sortOrder,
  });
}

export async function setStoryStatus(
  db: Database,
  ids: string[],
  status: Extract<StoryStatus, "approved" | "rejected" | "summarized">,
  now = new Date(),
) {
  if (ids.length === 0) return;
  await db
    .update(stories)
    .set({
      status,
      // Onaylanan hikâye web sitesinde yayınlanır; geri alınırsa yayından kalkar.
      publishedAt:
        status === "approved"
          ? sql`coalesce(${stories.publishedAt}, ${now.toISOString()}::timestamptz)`
          : null,
    })
    .where(inArray(stories.id, ids));
}

export interface StoryCardInput {
  title: string;
  whatHappened: string;
  whyItMatters: string;
  categories: string[];
}

async function replaceCategories(db: DbExecutor, storyId: string, slugs: string[]) {
  await db.delete(storyTags).where(eq(storyTags.storyId, storyId));
  if (slugs.length === 0) return;
  const rows = await db.select({ id: tags.id }).from(tags).where(inArray(tags.slug, slugs));
  if (rows.length > 0) {
    await db.insert(storyTags).values(rows.map((tag) => ({ storyId, tagId: tag.id })));
  }
}

/** Editörün düzenlediği kart; işaretlendiği için worker bir daha üzerine yazmaz. */
export async function saveStoryCard(db: Database, storyId: string, input: StoryCardInput) {
  await db.transaction(async (tx) => {
    const values = {
      title: input.title,
      whatHappened: input.whatHappened,
      whyItMatters: input.whyItMatters,
      editedByEditor: true,
    };
    await tx
      .insert(storySummaries)
      .values({ storyId, lang: "tr", ...values })
      .onConflictDoUpdate({
        target: [storySummaries.storyId, storySummaries.lang],
        set: values,
      });
    await replaceCategories(tx, storyId, input.categories);
    // Elle yazılmış kart özet bekleyen bir hikâyeyi "özetlendi" durumuna taşır.
    await tx
      .update(stories)
      .set({ status: "summarized" })
      .where(and(eq(stories.id, storyId), eq(stories.status, "new")));
  });
}

function slugify(title: string): string {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
  const base = title
    .toLocaleLowerCase("tr")
    .replace(/[çğıöşü]/g, (ch) => map[ch] ?? ch)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  const suffix = randomBytes(3).toString("hex");
  return base ? `${base}-${suffix}` : suffix;
}

/** Editörün elle eklediği haber: doğrudan onaylı ve yayında başlar. */
export async function createManualStory(
  db: Database,
  input: StoryCardInput & { url: string },
  now = new Date(),
): Promise<string> {
  const editorSource = await db.query.sources.findFirst({ where: eq(sources.slug, "editor") });
  if (!editorSource) throw new Error('"editor" kaynağı yok; önce `pnpm db:seed` çalıştırın.');

  return db.transaction(async (tx) => {
    const [story] = await tx
      .insert(stories)
      .values({
        slug: slugify(input.title),
        primaryUrl: input.url,
        status: "approved",
        importanceScore: 50,
        firstSeenAt: now,
        publishedAt: now,
      })
      .returning({ id: stories.id });
    const storyId = story!.id;

    await tx.insert(rawItems).values({
      sourceId: editorSource.id,
      url: input.url,
      canonicalUrl: input.url,
      title: input.title,
      fetchedAt: now,
      publishedAt: now,
      storyId,
    });
    await tx.insert(storySummaries).values({
      storyId,
      lang: "tr",
      title: input.title,
      whatHappened: input.whatHappened,
      whyItMatters: input.whyItMatters,
      editedByEditor: true,
    });
    await replaceCategories(tx, storyId, input.categories);
    return storyId;
  });
}
