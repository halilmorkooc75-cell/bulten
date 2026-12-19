import { and, count, eq } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";

const { savedStories, stories } = schema;

/** Bir üyenin kaydedebileceği en çok haber sayısı. */
export const MAX_SAVED_STORIES = 500;

/** Üyenin kaydettiği haberlerin kimlikleri. */
export async function listSavedStoryIds(db: Database, subscriberId: string): Promise<string[]> {
  const rows = await db
    .select({ id: savedStories.storyId })
    .from(savedStories)
    .where(eq(savedStories.subscriberId, subscriberId))
    .limit(MAX_SAVED_STORIES);
  return rows.map((row) => row.id);
}

export type SaveResult = "saved" | "removed" | "full" | "not_found";

/** Haberi kaydeder ya da kayıttan çıkarır. */
export async function setStorySaved(
  db: Database,
  subscriberId: string,
  storyId: string,
  save: boolean,
): Promise<SaveResult> {
  if (!save) {
    await db
      .delete(savedStories)
      .where(and(eq(savedStories.subscriberId, subscriberId), eq(savedStories.storyId, storyId)));
    return "removed";
  }
  const [story] = await db
    .select({ id: stories.id })
    .from(stories)
    .where(eq(stories.id, storyId))
    .limit(1);
  if (!story) return "not_found";
  const [row] = await db
    .select({ total: count() })
    .from(savedStories)
    .where(eq(savedStories.subscriberId, subscriberId));
  if ((row?.total ?? 0) >= MAX_SAVED_STORIES) return "full";
  await db.insert(savedStories).values({ subscriberId, storyId }).onConflictDoNothing();
  return "saved";
}
