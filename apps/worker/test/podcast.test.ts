import { randomInt, randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, schema, type DatabaseConnection } from "@bulten/database";
import { runMigrations } from "@bulten/database/migrate";
import {
  buildPodcastScript,
  ensureDailyPodcast,
  speakable,
  spokenDate,
  type Synthesizer,
} from "../src/pipeline/podcast";

describe("sesli bülten metni", () => {
  it("tarihi Türkçe okur", () => {
    expect(spokenDate("2026-12-19")).toBe("19 Aralık 2026 Cumartesi");
  });

  it("bağlantıları ve biçim işaretlerini temizler", () => {
    expect(speakable("**Önemli**\nhttps://example.com/x  haber")).toBe("Önemli haber");
  });

  it("giriş, sıralı haberler ve yasal uyarıyla kapanış", () => {
    const script = buildPodcastScript("2026-12-19", [
      { title: "OpenAI yeni model tanıttı", whatHappened: "Model çıktı", whyItMatters: "Rekabet" },
      {
        title: "NVIDIA rekor kırdı",
        whatHappened: "Hisseler yükseldi.",
        whyItMatters: "",
        sourceName: "Reuters",
      },
    ]);
    const paragraphs = script.split("\n\n");
    expect(paragraphs[0]).toContain("19 Aralık 2026 Cumartesi");
    expect(paragraphs[1]).toContain("2 haberi");
    expect(paragraphs[2]).toBe(
      "Birinci haber. OpenAI yeni model tanıttı. Model çıktı. Neden önemli? Rekabet.",
    );
    expect(paragraphs[3]).toBe(
      "İkinci haber. NVIDIA rekor kırdı. Hisseler yükseldi. Kaynak: Reuters.",
    );
    expect(script).toContain("yatırım tavsiyesi değildir");
  });
});

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("günlük sesli bülten üretimi", () => {
  let conn: DatabaseConnection;
  const storyIds: string[] = [];
  // Diğer çalışmalarla çakışmasın diye uzak bir yılda, 08:10 TR.
  const now = new Date(Date.UTC(2100 + randomInt(0, 800), randomInt(0, 12), 10, 5, 10));
  const date = now.toISOString().slice(0, 10);
  const word = `zpd${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    conn = createDatabase(url!, { max: 2 });
    await runMigrations(conn.db);
  });

  afterAll(async () => {
    if (!conn) return;
    await conn.db
      .delete(schema.podcastEpisodes)
      .where(eq(schema.podcastEpisodes.episodeDate, date));
    if (storyIds.length > 0) {
      await conn.db.delete(schema.stories).where(inArray(schema.stories.id, storyIds));
    }
    await conn.close();
  });

  it("08:00'den sonra günde bir kez, en önemli 5 haberle üretir", async () => {
    for (let i = 1; i <= 6; i++) {
      const [story] = await conn.db
        .insert(schema.stories)
        .values({
          slug: `sesli-${randomUUID()}`,
          primaryUrl: "https://example.com/haber",
          status: "approved",
          importanceScore: i,
          publishedAt: new Date(now.getTime() - 3_600_000),
        })
        .returning();
      storyIds.push(story!.id);
      await conn.db.insert(schema.storySummaries).values({
        storyId: story!.id,
        title: `${word} haber ${i}`,
        whatHappened: "Bir şey oldu.",
        whyItMatters: "Önemli.",
      });
    }

    const texts: string[] = [];
    const synthesize: Synthesizer = async (text, voice) => {
      texts.push(text);
      expect(voice).toBe("tr-TR-EmelNeural");
      return Buffer.alloc(60_000, 1);
    };
    const deps = { siteUrl: "https://ornek.com" };

    const early = await ensureDailyPodcast(conn.db, synthesize, {
      ...deps,
      now: new Date(now.getTime() - 3_600_000),
    });
    expect(early.status).toBe("not_due");

    const first = await ensureDailyPodcast(conn.db, synthesize, { ...deps, now });
    expect(first).toMatchObject({ status: "created", date, stories: 5, seconds: 10 });
    expect(texts).toHaveLength(1);
    expect(texts[0]).toContain(`${word} haber 6`);
    expect(texts[0]).not.toContain(`${word} haber 1.`);

    const again = await ensureDailyPodcast(conn.db, synthesize, { ...deps, now });
    expect(again.status).toBe("exists");
    expect(texts).toHaveLength(1);

    const [episode] = await conn.db
      .select()
      .from(schema.podcastEpisodes)
      .where(eq(schema.podcastEpisodes.episodeDate, date));
    expect(episode!.bytes).toBe(60_000);
    expect(episode!.audio.length).toBe(60_000);
    expect(episode!.storyIds).toHaveLength(5);
    expect(episode!.description.split("\n")[0]).toBe(`1. ${word} haber 6`);
  });
});
