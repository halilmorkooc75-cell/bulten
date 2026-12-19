import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schema, type DatabaseConnection } from "@bulten/database";
import { listSavedStoryIds, setStorySaved } from "@/lib/saved";
import { listSavedStories } from "@/lib/site/stories";
import { connectTestDatabase, databaseUrl } from "./helpers";

describe.skipIf(!databaseUrl)("haber kaydetme", () => {
  let conn: DatabaseConnection;
  let subscriberId: string;
  const storyIds: string[] = [];
  const email = `kaydet-${randomUUID()}@example.com`;

  beforeAll(async () => {
    conn = await connectTestDatabase();
    const [subscriber] = await conn.db
      .insert(schema.subscribers)
      .values({ email, status: "active", unsubscribeToken: randomUUID() })
      .returning({ id: schema.subscribers.id });
    subscriberId = subscriber!.id;
    for (const [i, status] of (["approved", "approved", "new"] as const).entries()) {
      const slug = `kaydet-${i}-${randomUUID()}`;
      const [story] = await conn.db
        .insert(schema.stories)
        .values({
          slug,
          primaryUrl: `https://example.com/${slug}`,
          status,
          publishedAt: status === "approved" ? new Date() : null,
        })
        .returning({ id: schema.stories.id });
      storyIds.push(story!.id);
      await conn.db.insert(schema.storySummaries).values({
        storyId: story!.id,
        title: `Haber ${i}`,
        whatHappened: "Bir şey oldu.",
        whyItMatters: "Önemli.",
      });
    }
  });

  afterAll(async () => {
    await conn?.db.delete(schema.subscribers).where(eq(schema.subscribers.email, email));
    if (storyIds.length) {
      await conn?.db.delete(schema.stories).where(inArray(schema.stories.id, storyIds));
    }
    await conn?.close();
  });

  it("kaydeder, listeler, çıkarır; yayında olmayanı listede göstermez", async () => {
    const [first, second, hidden] = storyIds as [string, string, string];
    expect(await setStorySaved(conn.db, subscriberId, first, true)).toBe("saved");
    expect(await setStorySaved(conn.db, subscriberId, first, true)).toBe("saved");
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(await setStorySaved(conn.db, subscriberId, second, true)).toBe("saved");
    expect(await setStorySaved(conn.db, subscriberId, hidden, true)).toBe("saved");
    expect(await setStorySaved(conn.db, subscriberId, randomUUID(), true)).toBe("not_found");

    expect((await listSavedStoryIds(conn.db, subscriberId)).sort()).toEqual(
      [first, second, hidden].sort(),
    );
    const listed = await listSavedStories(conn.db, subscriberId);
    expect(listed.map((story) => story.id)).toEqual([second, first]);

    expect(await setStorySaved(conn.db, subscriberId, second, false)).toBe("removed");
    expect(await listSavedStoryIds(conn.db, subscriberId)).not.toContain(second);
  });

  it("abone silinince kayıtları da silinir", async () => {
    await conn.db.delete(schema.subscribers).where(eq(schema.subscribers.id, subscriberId));
    const rows = await conn.db
      .select()
      .from(schema.savedStories)
      .where(eq(schema.savedStories.subscriberId, subscriberId));
    expect(rows).toEqual([]);
  });
});
