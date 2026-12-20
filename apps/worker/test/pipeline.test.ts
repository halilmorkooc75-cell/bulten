import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, schema, type DatabaseConnection } from "@bulten/database";
import { runMigrations } from "@bulten/database/migrate";
import { seedDatabase } from "@bulten/database/seed";
import {
  RateLimitedError,
  type BatchSummarizer,
  type Summarizer,
  type SummaryInput,
} from "../src/ai/types";
import { ingestItems } from "../src/pipeline/ingest";
import { summarizeStoriesInBatches, summarizeStory } from "../src/pipeline/summarize";
import {
  FALLBACK_SUMMARY_MODEL,
  publishWithoutSummary,
  upgradeFallbackSummaries,
} from "../src/pipeline/fallback";
import type { Source } from "../src/sources";

const url = process.env.DATABASE_URL;

class FakeSummarizer implements Summarizer {
  readonly model = "claude-haiku-5-5";
  calls: SummaryInput[] = [];

  async summarize(input: SummaryInput) {
    this.calls.push(input);
    return {
      output: {
        title: `Özet: ${input.items[0]!.title}`,
        whatHappened: "Bir şey oldu.",
        whyItMatters: "Önemli çünkü.",
        aiBrief: "Kısaca bir şey oldu.",
        aiOpinion: "Etkisi zamanla görülecek.",
        marketMoving: false,
        companySentiments: [{ name: "Nvidia", score: 1 }],
        categories: ["llm" as const, "acik-kaynak" as const],
        importance: 4,
      },
      model: this.model,
      usage: { inputTokens: 1000, outputTokens: 200 },
    };
  }
}

// Gerçek Postgres ister (yerelde docker compose, CI'da servis konteyneri).
describe.skipIf(!url)("ingest and summarize pipeline", () => {
  let conn: DatabaseConnection;
  let blog: Source;
  let hn: Source;
  // Her çalıştırmada benzersiz içerik: testler tekrar çalıştırılabilir.
  const run = randomUUID().slice(0, 8);
  // Başlıklar da benzersiz olmalı; yoksa önceki çalıştırmaların hikâyeleriyle trigram benzerliğinden gruplanır.
  // Her başlık kendi etiketini alır; aynı etiket yalnızca aynı hikâyedeki kayıtlarda paylaşılır.
  const uniq = () => `${randomUUID()}${randomUUID()}`;
  const tag = uniq();
  const now = new Date();

  beforeAll(async () => {
    conn = createDatabase(url!, { max: 2 });
    await runMigrations(conn.db);
    await seedDatabase(conn.db);
    const rows = await conn.db.query.sources.findMany({
      where: inArray(schema.sources.slug, ["openai-news", "hacker-news-ai"]),
    });
    blog = rows.find((s) => s.slug === "openai-news")!;
    hn = rows.find((s) => s.slug === "hacker-news-ai")!;
  });

  afterAll(async () => {
    await conn?.close();
  });

  it("groups the same URL from two sources and near-identical titles into one story", async () => {
    const first = await ingestItems(
      conn.db,
      blog,
      [
        {
          url: `https://example.com/${run}/model-launch?utm_source=rss`,
          title: `${tag} Acme launches Orion reasoning model`,
          content: "<p>Orion is out.</p>",
        },
      ],
      now,
    );
    expect(first.inserted).toBe(1);
    expect(first.newStoryIds).toHaveLength(1);
    const storyId = first.newStoryIds[0]!;

    const second = await ingestItems(
      conn.db,
      hn,
      [
        {
          externalId: `hn-${run}`,
          url: `https://www.example.com/${run}/model-launch/`,
          title: "Discussion thread",
          metrics: { hnPoints: 250 },
        },
        {
          url: `https://another.example/${run}/orion`,
          title: `${tag} Acme launches Orion reasoning model today`,
        },
      ],
      now,
    );
    expect(second.inserted).toBe(2);
    expect(second.newStoryIds).toEqual([]);
    expect(second.touchedStoryIds).toEqual([storyId]);

    const story = await conn.db.query.stories.findFirst({ where: eq(schema.stories.id, storyId) });
    expect(story?.sourceCount).toBe(2);
  });

  it("updates signals instead of duplicating a repeated item", async () => {
    const item = { url: `https://example.com/${run}/repeat`, title: `${uniq()} repeat item` };
    await ingestItems(conn.db, hn, [{ ...item, metrics: { hnPoints: 10 } }], now);
    const again = await ingestItems(conn.db, hn, [{ ...item, metrics: { hnPoints: 90 } }], now);
    expect(again).toMatchObject({ inserted: 0, updated: 1, newStoryIds: [] });

    const rows = await conn.db.query.rawItems.findMany({
      where: eq(schema.rawItems.canonicalUrl, `https://example.com/${run}/repeat`),
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.metrics).toEqual({ hnPoints: 90 });
  });

  it("ignores items with an invalid URL or an old publication date", async () => {
    const result = await ingestItems(
      conn.db,
      blog,
      [
        { url: "nope", title: "Bad" },
        {
          url: `https://example.com/${run}/archive`,
          title: `${uniq()} archived post`,
          publishedAt: new Date(now.getTime() - 30 * 86_400_000),
        },
      ],
      now,
    );
    expect(result).toMatchObject({ inserted: 0, ignored: 2 });
  });

  it("summarizes a new story, tags it, records cost and raises its score", async () => {
    const summaryTag = uniq();
    const { newStoryIds } = await ingestItems(
      conn.db,
      blog,
      [{ url: `https://example.com/${run}/summarize-me`, title: `${summaryTag} summarize me` }],
      now,
    );
    const storyId = newStoryIds[0]!;
    const before = await conn.db.query.stories.findFirst({ where: eq(schema.stories.id, storyId) });

    const summarizer = new FakeSummarizer();
    const outcome = await summarizeStory(conn.db, summarizer, storyId, {
      dailyBudgetUsd: 1000,
      now,
    });

    expect(outcome.status).toBe("summarized");
    expect(summarizer.calls[0]!.items[0]).toMatchObject({ sourceName: "OpenAI News" });

    const story = await conn.db.query.stories.findFirst({
      where: eq(schema.stories.id, storyId),
      with: { summaries: true, storyTags: { with: { tag: true } } },
    });
    expect(story?.status).toBe("summarized");
    expect(story?.llmImportance).toBe(4);
    expect(story!.importanceScore).toBeGreaterThan(before!.importanceScore);
    expect(story?.summaries[0]).toMatchObject({
      lang: "tr",
      title: `Özet: ${summaryTag} summarize me`,
      model: "claude-haiku-5-5",
    });
    expect(story?.storyTags.map((t) => t.tag.slug).sort()).toEqual(["acik-kaynak", "llm"]);

    const usage = await conn.db.query.llmUsage.findMany({
      where: eq(schema.llmUsage.storyId, storyId),
    });
    expect(usage).toHaveLength(1);
    expect(usage[0]!.costUsd).toBeCloseTo((1000 * 0.1 + 200 * 0.5) / 1e6, 8);

    // İkinci çağrı hiçbir şey yapmaz: hikâye artık "new" değil.
    expect(
      await summarizeStory(conn.db, summarizer, storyId, { dailyBudgetUsd: 1000, now }),
    ).toEqual({
      status: "skipped",
      reason: "not_new",
    });
    expect(summarizer.calls).toHaveLength(1);
  });

  it("publishes a summarized story right away when autoPublish is on", async () => {
    const { newStoryIds } = await ingestItems(
      conn.db,
      blog,
      [{ url: `https://example.com/${run}/auto-publish`, title: `${uniq()} auto publish` }],
      now,
    );
    const storyId = newStoryIds[0]!;
    const outcome = await summarizeStory(conn.db, new FakeSummarizer(), storyId, {
      dailyBudgetUsd: 1000,
      autoPublish: true,
      now,
    });
    expect(outcome.status).toBe("summarized");
    const story = await conn.db.query.stories.findFirst({ where: eq(schema.stories.id, storyId) });
    expect(story?.status).toBe("approved");
    expect(story?.publishedAt?.getTime()).toBe(now.getTime());
  });

  it("stops at the daily budget", async () => {
    const { newStoryIds } = await ingestItems(
      conn.db,
      blog,
      [{ url: `https://example.com/${run}/over-budget`, title: `${uniq()} over budget` }],
      now,
    );
    // Bugünkü harcamayı tavanın üstüne çıkar.
    await conn.db.insert(schema.llmUsage).values({
      purpose: "test",
      model: "claude-haiku-5-5",
      inputTokens: 0,
      outputTokens: 0,
      costUsd: 1,
    });
    const summarizer = new FakeSummarizer();
    const outcome = await summarizeStory(conn.db, summarizer, newStoryIds[0]!, {
      dailyBudgetUsd: 0.5,
      now,
    });
    expect(outcome).toEqual({ status: "skipped", reason: "budget_exceeded" });
    expect(summarizer.calls).toHaveLength(0);
  });
  it("summarizes in batches, leaves skipped cards new and stops on rate limit", async () => {
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) {
      const { newStoryIds } = await ingestItems(
        conn.db,
        blog,
        [{ url: `https://example.com/${run}/batch-${i}`, title: `${uniq()} batch ${i}` }],
        now,
      );
      ids.push(newStoryIds[0]!);
    }

    const calls: number[] = [];
    const fake = new FakeSummarizer();
    const batcher: BatchSummarizer = {
      async summarizeMany(inputs) {
        calls.push(inputs.length);
        if (calls.length === 3) throw new RateLimitedError("kota");
        const results = await Promise.all(inputs.map((input) => fake.summarize(input)));
        // İlk grubun ikinci kartı "atlanmış" gibi davran.
        return results.map((r, i) => (calls.length === 1 && i === 1 ? null : r));
      },
    };

    // Önceki testin harcaması tavanı etkilemesin diye yüksek tavan.
    const report = await summarizeStoriesInBatches(conn.db, batcher, [...ids, ids[0]!], {
      dailyBudgetUsd: 1000,
      batchSize: 2,
      now,
    });

    // Gruplar: [0,1] -> 1 kart null; [2,3] -> ikisi; [4, 0(artık özetli)] -> sadece 4, kota hatası.
    expect(calls).toEqual([2, 2, 1]);
    expect(report).toEqual({ summarized: 3, failed: 1, stoppedEarly: "rate_limited" });

    const rows = await conn.db.query.stories.findMany({ where: inArray(schema.stories.id, ids) });
    const status = Object.fromEntries(rows.map((r) => [r.id, r.status]));
    expect(ids.map((id) => status[id])).toEqual([
      "summarized",
      "new",
      "summarized",
      "summarized",
      "new",
    ]);
  });

  it("publishes a long-unsummarized story from its source text, then upgrades it", async () => {
    const title = `${uniq()} fallback story`;
    const { newStoryIds } = await ingestItems(
      conn.db,
      blog,
      [
        {
          url: `https://example.com/${run}/fallback`,
          title,
          content: "<p>First sentence of the source.</p> <p>Second &amp; last.</p>",
        },
      ],
      now,
    );
    const storyId = newStoryIds[0]!;
    const later = new Date(now.getTime() + 60 * 60_000);

    // Henüz süresi dolmadı: dokunulmaz.
    await publishWithoutSummary(conn.db, {
      olderThanMs: 2 * 60 * 60_000,
      lookbackMs: 86_400_000,
      limit: 1000,
      now: later,
    });
    let story = await conn.db.query.stories.findFirst({ where: eq(schema.stories.id, storyId) });
    expect(story?.status).toBe("new");

    await publishWithoutSummary(conn.db, {
      olderThanMs: 30 * 60_000,
      lookbackMs: 86_400_000,
      limit: 1000,
      now: later,
    });
    story = await conn.db.query.stories.findFirst({ where: eq(schema.stories.id, storyId) });
    expect(story?.status).toBe("approved");
    expect(story?.publishedAt?.getTime()).toBe(later.getTime());
    let summary = await conn.db.query.storySummaries.findFirst({
      where: eq(schema.storySummaries.storyId, storyId),
    });
    expect(summary).toMatchObject({
      title,
      whatHappened: "First sentence of the source. Second & last.",
      model: FALLBACK_SUMMARY_MODEL,
    });

    const fake = new FakeSummarizer();
    const batcher: BatchSummarizer = {
      summarizeMany: (inputs) => Promise.all(inputs.map((input) => fake.summarize(input))),
    };
    const upgraded = await upgradeFallbackSummaries(conn.db, batcher, {
      lookbackMs: 86_400_000,
      limit: 1000,
      now: later,
    });
    expect(upgraded).toBeGreaterThanOrEqual(1);
    summary = await conn.db.query.storySummaries.findFirst({
      where: eq(schema.storySummaries.storyId, storyId),
    });
    expect(summary).toMatchObject({
      title: `Özet: ${title}`,
      model: fake.model,
      companySentiments: [{ name: "Nvidia", score: 1 }],
    });
    story = await conn.db.query.stories.findFirst({ where: eq(schema.stories.id, storyId) });
    expect(story?.status).toBe("approved");
    expect(story?.publishedAt?.getTime()).toBe(later.getTime());
    expect(story?.llmImportance).toBe(4);
  });
  it("keeps a Korean-titled story off the feed and re-translates a card left in Korean", async () => {
    const title = `${uniq()} 부산시, 공무원 개발 AI 서비스로 행정 혁신 추진`;
    const { newStoryIds } = await ingestItems(
      conn.db,
      blog,
      [{ url: `https://example.com/${run}/korean`, title, content: "<p>부산광역시 공무원</p>" }],
      now,
    );
    const storyId = newStoryIds[0]!;
    const later = new Date(now.getTime() + 60 * 60_000);

    await publishWithoutSummary(conn.db, {
      olderThanMs: 30 * 60_000,
      lookbackMs: 86_400_000,
      limit: 1000,
      now: later,
    });
    let story = await conn.db.query.stories.findFirst({ where: eq(schema.stories.id, storyId) });
    expect(story?.status).toBe("new");

    // Eski hata: model başlığı Korece bıraktı ve kart yayımlandı.
    await summarizeStory(conn.db, new FakeSummarizer(), storyId, {
      dailyBudgetUsd: 1000,
      autoPublish: true,
      now: later,
    });

    const turkish: BatchSummarizer = {
      summarizeMany: async (inputs) =>
        Promise.all(
          inputs.map(async (input) => {
            const result = await new FakeSummarizer().summarize(input);
            return { ...result, output: { ...result.output, title: "Busan'da yapay zekâ" } };
          }),
        ),
    };
    const upgraded = await upgradeFallbackSummaries(conn.db, turkish, {
      lookbackMs: 86_400_000,
      limit: 1000,
      now: later,
    });
    expect(upgraded).toBeGreaterThanOrEqual(1);
    const summary = await conn.db.query.storySummaries.findFirst({
      where: eq(schema.storySummaries.storyId, storyId),
    });
    expect(summary?.title).toBe("Busan'da yapay zekâ");
    story = await conn.db.query.stories.findFirst({ where: eq(schema.stories.id, storyId) });
    expect(story?.status).toBe("approved");
  });
});
