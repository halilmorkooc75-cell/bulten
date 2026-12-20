import { and, desc, eq, gte, inArray } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";
import { isPublic } from "./stories";

const { stories, storySummaries, storyThreads } = schema;

const memberColumns = {
  columns: { id: true, slug: true, threadId: true, publishedAt: true, sourceCount: true },
  with: {
    summaries: {
      where: eq(storySummaries.lang, "tr"),
      columns: { title: true, whatHappened: true, marketMoving: true },
    },
  },
} as const;

/** Hikâyenin yayındaki haberleri, en eskiden en yeniye (zaman çizelgesi sırası). */
async function threadStories(db: Database, threadId: string) {
  const rows = await db.query.stories.findMany({
    where: and(eq(stories.threadId, threadId), isPublic),
    orderBy: [stories.publishedAt],
    ...memberColumns,
  });
  return rows.flatMap((row) => {
    const summary = row.summaries[0];
    return summary && row.publishedAt ? [{ ...row, publishedAt: row.publishedAt, summary }] : [];
  });
}

export type ThreadStory = Awaited<ReturnType<typeof threadStories>>[number];

/** Haberin hikâyesi; hikâyede yayında en az iki haber yoksa null. */
export async function getThreadOfStory(db: Database, threadId: string | null) {
  if (!threadId) return null;
  const thread = await db.query.storyThreads.findFirst({ where: eq(storyThreads.id, threadId) });
  if (!thread) return null;
  const items = await threadStories(db, thread.id);
  return items.length >= 2 ? { ...thread, items } : null;
}

export async function getThreadBySlug(db: Database, slug: string) {
  const thread = await db.query.storyThreads.findFirst({ where: eq(storyThreads.slug, slug) });
  if (!thread) return null;
  const items = await threadStories(db, thread.id);
  return items.length >= 2 ? { ...thread, items } : null;
}

/** Son gelişmesi en yeni olan hikâyeler, her birinin en son haberiyle. */
export async function listThreads(db: Database, options: { days?: number; limit?: number } = {}) {
  const since = new Date(Date.now() - (options.days ?? 30) * 86_400_000);
  const threads = await db.query.storyThreads.findMany({
    where: and(gte(storyThreads.lastAt, since), gte(storyThreads.storyCount, 2)),
    orderBy: desc(storyThreads.lastAt),
    limit: options.limit ?? 60,
  });
  if (threads.length === 0) return [];
  const rows = await db.query.stories.findMany({
    where: and(
      inArray(
        stories.threadId,
        threads.map((t) => t.id),
      ),
      isPublic,
    ),
    orderBy: desc(stories.publishedAt),
    ...memberColumns,
  });
  return threads.flatMap((thread) => {
    const members = rows.filter((row) => row.threadId === thread.id && row.summaries[0]);
    if (members.length < 2) return [];
    const latest = members[0]!;
    return [
      { ...thread, count: members.length, latest: { ...latest, summary: latest.summaries[0]! } },
    ];
  });
}
