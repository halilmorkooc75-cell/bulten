import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, schema, type DatabaseConnection } from "@bulten/database";
import { getVapidKeys } from "@bulten/database/push";
import { runMigrations } from "@bulten/database/migrate";
import { FALLBACK_SUMMARY_MODEL } from "../src/pipeline/fallback";
import {
  sendPushAlerts,
  shorten,
  type PushPayload,
  type PushTarget,
} from "../src/pipeline/send-push";

const SITE = "https://ornek.com";

describe("bildirim metni", () => {
  it("uzun metni kelime sınırında kısaltır", () => {
    const text = "kelime ".repeat(50);
    const short = shorten(text, 40);
    expect(short.length).toBeLessThanOrEqual(41);
    expect(short.endsWith("…")).toBe(true);
    expect(shorten("Kısa metin.")).toBe("Kısa metin.");
  });
});

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("Çok önemli haber bildirimleri", () => {
  let conn: DatabaseConnection;
  const storyIds: string[] = [];
  const endpoints: string[] = [];

  beforeAll(async () => {
    conn = createDatabase(url!, { max: 2 });
    await runMigrations(conn.db);
    // Önceki çalışmalardan kalan bildirilmemiş "çok önemli" haberler sonucu bozmasın.
    await conn.db.execute(sql`
      insert into push_sent_stories (story_id)
      select story_id from story_summaries where market_moving
      on conflict do nothing`);
  });

  afterAll(async () => {
    if (storyIds.length > 0) {
      await conn?.db.delete(schema.stories).where(inArray(schema.stories.id, storyIds));
    }
    if (endpoints.length > 0) {
      await conn?.db
        .delete(schema.pushSubscriptions)
        .where(inArray(schema.pushSubscriptions.endpoint, endpoints));
    }
    await conn?.close();
  });

  async function makeStory(
    title: string,
    values: { marketMoving: boolean; model?: string; publishedAt?: Date },
  ) {
    const [story] = await conn.db
      .insert(schema.stories)
      .values({
        slug: `bildirim-${randomUUID()}`,
        primaryUrl: "https://example.com/haber",
        status: "approved",
        publishedAt: values.publishedAt ?? new Date(),
      })
      .returning();
    storyIds.push(story!.id);
    await conn.db.insert(schema.storySummaries).values({
      storyId: story!.id,
      title,
      whatHappened: "Nvidia beklentileri aştı.",
      whyItMatters: "Önemli.",
      marketMoving: values.marketMoving,
      model: values.model,
    });
    return story!;
  }

  async function makeSubscription() {
    const endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`;
    endpoints.push(endpoint);
    await conn.db.insert(schema.pushSubscriptions).values({ endpoint, p256dh: "p", auth: "a" });
    return endpoint;
  }

  it("yalnız çok önemli haberleri, her birini bir kez bildirir; geçersiz kaydı siler", async () => {
    const important = await makeStory("Nvidia rekor kırdı", { marketMoving: true });
    await makeStory("Sıradan haber", { marketMoving: false });
    await makeStory("Geçici kart", { marketMoving: true, model: FALLBACK_SUMMARY_MODEL });
    await makeStory("Eski haber", {
      marketMoving: true,
      publishedAt: new Date(Date.now() - 24 * 3_600_000),
    });
    const live = await makeSubscription();
    const removed = await makeSubscription();

    const sent: { target: PushTarget; payload: PushPayload }[] = [];
    const sender = async (target: PushTarget, payload: PushPayload) => {
      if (target.endpoint === removed) {
        throw Object.assign(new Error("gone"), { statusCode: 410 });
      }
      sent.push({ target, payload });
    };

    const report = await sendPushAlerts(conn.db, sender, { siteUrl: SITE });
    expect(report.stories).toBe(1);
    const mine = sent.filter((s) => s.target.endpoint === live);
    expect(mine).toHaveLength(1);
    expect(mine[0]!.payload.title).toBe("Çok önemli: Nvidia rekor kırdı");
    expect(mine[0]!.payload.url).toBe(`${SITE}/haber/${important.slug}`);
    expect(report.removed).toBeGreaterThanOrEqual(1);

    const left = await conn.db
      .select({ endpoint: schema.pushSubscriptions.endpoint })
      .from(schema.pushSubscriptions)
      .where(inArray(schema.pushSubscriptions.endpoint, [live, removed]));
    expect(left.map((r) => r.endpoint)).toEqual([live]);

    // İkinci çalışmada aynı haber yeniden bildirilmez.
    const again = await sendPushAlerts(conn.db, sender, { siteUrl: SITE });
    expect(again.stories).toBe(0);
    const [row] = await conn.db
      .select()
      .from(schema.pushSentStories)
      .where(eq(schema.pushSentStories.storyId, important.id));
    expect(row?.recipients).toBeGreaterThanOrEqual(1);
  });

  it("VAPID anahtarlarını bir kez üretir ve hep aynısını döndürür", async () => {
    const [a, b] = await Promise.all([getVapidKeys(conn.db), getVapidKeys(conn.db)]);
    expect(a).toEqual(b);
    expect(Buffer.from(a.publicKey, "base64url")).toHaveLength(65);
    expect(Buffer.from(a.privateKey, "base64url")).toHaveLength(32);
  });
});
