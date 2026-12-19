import { schema } from "@bulten/database";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DatabaseConnection } from "@bulten/database";
import { createManualStory, getStoryForEdit, setStoryStatus } from "@/lib/admin/stories";
import { getPublicStory, listFeed, searchStories } from "@/lib/site/stories";
import { connectTestDatabase, databaseUrl } from "./helpers";

describe.skipIf(!databaseUrl)("web sitesi sorguları", () => {
  let conn: DatabaseConnection;
  // Arama testi için yalnızca harflerden oluşan benzersiz bir kelime.
  const word = `zq${randomUUID()
    .replace(/[^a-f]/g, "")
    .slice(0, 10)}x`;

  const create = (n: number, categories: string[]) =>
    createManualStory(conn.db, {
      url: `https://example.com/${word}/${n}`,
      title: `Site testi ${word} ${n}`,
      whatHappened: `Yeni bir ${word} aracı duyuruldu.`,
      whyItMatters: "Geliştiriciler için işleri hızlandırıyor.",
      categories,
    });

  beforeAll(async () => {
    conn = await connectTestDatabase();
  });

  afterAll(async () => {
    await conn?.close();
  });

  it("akışta yalnızca onaylı haberler görünür, kategori süzgeci çalışır", async () => {
    const llm = await create(1, ["llm"]);
    const tools = await create(2, ["araclar"]);
    const rejected = await create(3, ["llm"]);
    await setStoryStatus(conn.db, [rejected], "rejected");

    const feed = await listFeed(conn.db);
    const ids = feed.stories.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining([llm, tools]));
    expect(ids).not.toContain(rejected);

    const llmFeed = (await listFeed(conn.db, { category: "llm" })).stories.map((s) => s.id);
    expect(llmFeed).toContain(llm);
    expect(llmFeed).not.toContain(tools);

    const slugOf = async (id: string) => (await getStoryForEdit(conn.db, id))!.slug;
    expect((await getPublicStory(conn.db, await slugOf(llm)))?.rawItems).toHaveLength(1);
    expect(await getPublicStory(conn.db, await slugOf(rejected))).toBeUndefined();
  });

  it("Türkçe tam metin arama yalnızca yayındaki haberleri bulur", async () => {
    const results = await searchStories(conn.db, word);
    expect(results.length).toBe(2);
    expect(results.every((s) => s.status === "approved")).toBe(true);
    // websearch sözdizimi kullanıcı girdisinde hata vermez.
    await expect(searchStories(conn.db, `"${word}" -yok OR ('`)).resolves.toBeDefined();
    expect(await searchStories(conn.db, "   ")).toEqual([]);
  });

  it("İki dilde arama sonucu tekrarlanmaz, Türkçe ilk sıradadır", async () => {
    const story = (await searchStories(conn.db, word))[0]!;
    await conn.db
      .insert(schema.storySummaries)
      .values({
        storyId: story.id,
        lang: "en",
        title: word + " spacecraft",
        whatHappened: "English",
        whyItMatters: "Science",
      });
    const matches = await searchStories(conn.db, word + " spacecraft");
    expect(matches.map((m) => m.id)).toEqual([story.id]);
    expect(matches[0]?.summaries.map((s) => s.lang)).toEqual(["tr", "en"]);
    expect(await searchStories(conn.db, word)).toHaveLength(2);
  });
  it("aramada Türkçe harf farkı önemsizdir (i/ı/İ, ç/c…)", async () => {
    // Metinde "aracı" ve "Geliştiriciler" yazıyor; ı/i ve büyük İ farkı sonucu değiştirmez.
    expect((await searchStories(conn.db, `${word} ARACI`)).length).toBe(2);
    expect((await searchStories(conn.db, `${word} araci`)).length).toBe(2);
    expect((await searchStories(conn.db, `${word.toUpperCase()} gelıştırıcıler`)).length).toBe(2);
    expect((await searchStories(conn.db, `${word} İÇİN`)).length).toBe(2);
    expect(await searchStories(conn.db, `${word} olmayankelime`)).toEqual([]);
  });
});
