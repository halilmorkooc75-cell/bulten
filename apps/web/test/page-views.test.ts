import { randomUUID } from "node:crypto";
import { eq, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { schema, type DatabaseConnection } from "@bulten/database";
import { createManualStory } from "@/lib/admin/stories";
import {
  isBotUserAgent,
  normalizePagePath,
  pageViewStats,
  recordPageView,
  topPages,
} from "@/lib/page-views";
import { formatReads, mostReadStories, periodFromParam } from "@/lib/site/most-read";
import { connectTestDatabase, databaseUrl } from "./helpers";

describe("en çok okunanlar", () => {
  it("dönem parametresini çözer, bilinmeyende haftaya döner", () => {
    expect(periodFromParam(undefined)).toBe("hafta");
    expect(periodFromParam("gun")).toBe("gun");
    expect(periodFromParam("ay")).toBe("ay");
    expect(periodFromParam("toString")).toBe("hafta");
    expect(formatReads(1234)).toBe("1.234 okunma");
  });
});

describe("görüntülenme yolu", () => {
  it("sorgu dizesini ve sondaki eğik çizgiyi atar", () => {
    expect(normalizePagePath("/ara?q=gizli")).toBe("/ara");
    expect(normalizePagePath("/haber/abc/#x")).toBe("/haber/abc");
    expect(normalizePagePath("/")).toBe("/");
    expect(normalizePagePath("/sirketler/%C3%B6rnek")).toBe("/sirketler/örnek");
  });

  it("admin, API ve geçersiz yolları saymaz", () => {
    expect(normalizePagePath("/admin")).toBeNull();
    expect(normalizePagePath("/admin/aboneler")).toBeNull();
    expect(normalizePagePath("/api/health")).toBeNull();
    expect(normalizePagePath("https://kotu.example/")).toBeNull();
    expect(normalizePagePath("//kotu.example")).toBeNull();
    expect(normalizePagePath("/a b")).toBeNull();
    expect(normalizePagePath(`/${"a".repeat(300)}`)).toBeNull();
    expect(normalizePagePath(42)).toBeNull();
    expect(normalizePagePath("/administrator")).toBe("/administrator");
  });

  it("botları ayırır", () => {
    expect(isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBotUserAgent("curl/8.0")).toBe(true);
    expect(isBotUserAgent(null)).toBe(true);
    expect(
      isBotUserAgent(
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
      ),
    ).toBe(false);
  });
});

describe.skipIf(!databaseUrl)("görüntülenme sayaçları", () => {
  let conn: DatabaseConnection;

  beforeAll(async () => {
    conn = await connectTestDatabase();
    await conn.db.delete(schema.pageViews);
  });

  afterAll(async () => {
    await conn?.db.delete(schema.pageViews);
    await conn?.close();
  });

  it("günlük sayacı artırır, özetler ve haber başlığını bulur", async () => {
    const id = randomUUID();
    const storyId = await createManualStory(conn.db, {
      url: `https://example.com/goruntulenme/${id}`,
      title: `Görüntülenme deneme haberi ${id.slice(0, 8)}`,
      whatHappened: "Bir şey oldu ve bu deneme için yazıldı.",
      whyItMatters: "Sayaçları sınamak için önemli.",
      categories: [],
    });
    const [story] = await conn.db
      .select({ slug: schema.stories.slug })
      .from(schema.stories)
      .where(eq(schema.stories.id, storyId));
    const storyPath = `/haber/${story!.slug}`;

    await recordPageView(conn.db, "/");
    await recordPageView(conn.db, storyPath);
    await recordPageView(conn.db, storyPath);
    // Dünden kalan bir kayıt.
    await conn.db.insert(schema.pageViews).values({
      day: new Date(Date.now() - 86_400_000).toLocaleDateString("en-CA", {
        timeZone: "Europe/Istanbul",
      }),
      path: "/",
      views: 5,
    });

    const rows = await conn.db
      .select()
      .from(schema.pageViews)
      .where(like(schema.pageViews.path, "/haber/%"));
    expect(rows).toHaveLength(1);
    expect(rows[0]!.views).toBe(2);

    const stats = await pageViewStats(conn.db);
    expect(stats.today).toBe(3);
    expect(stats.yesterday).toBe(5);
    expect(stats.last7Days).toBe(8);
    expect(stats.allTime).toBe(8);
    expect(stats.daily).toHaveLength(14);
    expect(stats.daily.at(-1)!.views).toBe(3);
    expect(stats.daily.at(-2)!.views).toBe(5);

    const top = await topPages(conn.db, { days: 7, limit: 10 });
    expect(top[0]).toEqual({ path: "/", views: 6, title: null });
    expect(top[1]!.title).toContain("Görüntülenme deneme haberi");

    const onlyStories = await topPages(conn.db, { days: 7, limit: 10, onlyStories: true });
    expect(onlyStories.map((p) => p.path)).toEqual([storyPath]);

    const mostRead = await mostReadStories(conn.db, { days: 7, limit: 10 });
    expect(mostRead).toHaveLength(1);
    expect(mostRead[0]!.story.slug).toBe(story!.slug);
    expect(mostRead[0]!.views).toBe(2);
  });
});
