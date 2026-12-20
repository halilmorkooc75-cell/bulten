import { randomUUID } from "node:crypto";
import { eq, inArray, like, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, schema, type DatabaseConnection } from "@bulten/database";
import { runMigrations } from "@bulten/database/migrate";
import { seedDatabase } from "@bulten/database/seed";
import {
  buildThreadPrompt,
  parseVerdicts,
  type ThreadJudge,
  type ThreadPair,
} from "../src/ai/threads";
import {
  assignStoryThreads,
  findCandidates,
  inverseDocumentFrequency,
  planThreads,
  threadTokens,
  type ThreadCandidate,
} from "../src/pipeline/threads";

describe("threadTokens", () => {
  it("folds Turkish letters, strips suffixes after apostrophes and stems words", () => {
    const tokens = threadTokens([
      "ABD Senatosu çip ihracat kontrollerini onayladı",
      "DeepSeek'ten GPT-5",
    ]);
    expect(tokens).toContain("senat");
    expect(tokens).toContain("cip");
    expect(tokens).toContain("ihrac");
    expect(tokens).toContain("deeps");
    expect(tokens).toContain("gpt-5");
    expect(tokens).not.toContain("deepseek'ten");
  });

  it("drops words every AI story shares", () => {
    const tokens = threadTokens(["Yapay Zekâ modeli için yeni AI model launch"]);
    expect([...tokens]).toEqual([]);
  });
});

describe("candidates and planning", () => {
  const at = (h: number) => new Date(Date.UTC(2026, 11, 18, h));
  const make = (id: string, text: string, h: number, threadId: string | null = null) =>
    ({ id, publishedAt: at(h), threadId, tokens: threadTokens([text]) }) as ThreadCandidate;

  const pool = [
    make("a", "ABD Senatosu yeni çip ihracat kontrollerini kabul etti", 1),
    make("b", "ABD Senatosu Nvidia skandalının ardından çip ihracat kısıtlamalarını onayladı", 5),
    make("c", "Hyundai Saemangeum veri merkezi yatırımı", 2),
    make("d", "Gemini sohbet başlıkları canlı akış", 3),
  ];

  it("finds lexically similar stories as candidates only", () => {
    const idf = inverseDocumentFrequency(pool.map((p) => p.tokens));
    expect(findCandidates(pool[1]!, pool, idf).map((c) => c.id)).toEqual(["a"]);
    expect(findCandidates(pool[3]!, pool, idf)).toEqual([]);
  });

  it("creates a thread for two loose stories and joins later ones", () => {
    const plans = planThreads(pool, new Map([["b", ["a"]]]));
    expect(plans).toEqual([{ storyId: "b", action: "create", withStoryId: "a" }]);

    const withThread = pool.map((p) => (p.id === "a" ? { ...p, threadId: "t1" } : p));
    expect(planThreads(withThread, new Map([["b", ["a"]]]))).toEqual([
      { storyId: "b", action: "join", threadId: "t1" },
    ]);
  });

  it("chains a third story onto a thread created in the same run", () => {
    const extra = [...pool, make("e", "Senato çip ihracat yasası imzalandı", 9)];
    const plans = planThreads(
      extra,
      new Map([
        ["b", ["a"]],
        ["e", ["b"]],
      ]),
    );
    expect(plans).toEqual([
      { storyId: "b", action: "create", withStoryId: "a" },
      { storyId: "e", action: "join", threadId: "pending:a" },
    ]);
  });
});

describe("Gemini thread judge helpers", () => {
  it("numbers pairs and reads verdicts in order, missing ones as false", () => {
    const pair: ThreadPair = { a: { title: "A <x>", text: "a" }, b: { title: "B", text: "b" } };
    const prompt = buildThreadPrompt([pair, pair]);
    expect(prompt).toContain('<cift no="2">');
    expect(prompt).not.toContain("<x>");
    expect(parseVerdicts('```json\n{"pairs":[{"no":2,"ayni":true}]}\n```', 3)).toEqual([
      false,
      true,
      false,
    ]);
  });
});

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("assignStoryThreads", () => {
  let conn: DatabaseConnection;
  let sourceId: string;
  let arxivId: string;
  // Rakam içerdiği için kelime kökü kesilmez; her çalıştırmada benzersiz kalır.
  const tag = `Zx9${randomUUID().slice(0, 6)}`;
  const now = new Date();
  const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);

  async function addStory(title: string, publishedAt: Date, source = sourceId) {
    const [story] = await conn.db
      .insert(schema.stories)
      .values({
        slug: `${tag}-${randomUUID()}`,
        primaryUrl: `https://example.com/${randomUUID()}`,
        status: "approved",
        publishedAt,
      })
      .returning({ id: schema.stories.id });
    await conn.db.insert(schema.storySummaries).values({
      storyId: story!.id,
      lang: "tr",
      title,
      whatHappened: `${title}. İkinci cümle burada.`,
      whyItMatters: "Önemli.",
    });
    const link = `https://example.com/${randomUUID()}`;
    await conn.db.insert(schema.rawItems).values({
      sourceId: source,
      url: link,
      canonicalUrl: link,
      title,
      storyId: story!.id,
    });
    return story!.id;
  }

  /** Yalnız bu testin haberlerinden oluşan ve ikisi de "ihracat" geçen çiftleri onaylar. */
  class FakeJudge implements ThreadJudge {
    pairs: ThreadPair[] = [];
    async judge(pairs: ThreadPair[]) {
      this.pairs.push(...pairs);
      return pairs.map(
        (p) =>
          p.a.title.includes(tag) &&
          p.b.title.includes(tag) &&
          p.a.title.includes("ihracat") &&
          p.b.title.includes("ihracat"),
      );
    }
  }

  /** Paylaşılan test veritabanında başka testlerin bekleyen haberleri de olabilir; hepsi bitene dek çalıştır. */
  async function drain(judge: ThreadJudge) {
    for (let i = 0; i < 20; i++) {
      const report = await assignStoryThreads(conn.db, { judge, now });
      if (report.checked === 0) return;
    }
  }

  beforeAll(async () => {
    conn = createDatabase(url!, { max: 2 });
    await runMigrations(conn.db);
    await seedDatabase(conn.db);
    // Önceki çalıştırmaların aynı başlıklı haberleri adayları doldurmasın.
    await cleanup();
    const rows = await conn.db.query.sources.findMany();
    sourceId = rows.find((s) => s.type === "rss")!.id;
    arxivId = rows.find((s) => s.type === "arxiv")!.id;
  });

  afterAll(async () => {
    await cleanup();
    await conn?.close();
  });

  async function cleanup() {
    await conn.db.delete(schema.stories).where(like(schema.stories.slug, "Zx9%"));
    await conn.db
      .delete(schema.storyThreads)
      .where(
        sql`not exists (select 1 from stories s where s.thread_id = ${schema.storyThreads.id})`,
      );
  }

  it("groups confirmed developments into one thread and leaves the rest alone", async () => {
    const first = await addStory(
      `${tag} Senatosu yeni çip ihracat kontrollerini kabul etti`,
      hoursAgo(20),
    );
    const second = await addStory(
      `${tag} Senatosu Nvidia skandalının ardından çip ihracat kısıtlamalarını onayladı`,
      hoursAgo(10),
    );
    // Kelimeleri benzer ama yapay zekâ "farklı olay" diyor.
    const other = await addStory(`${tag} Senatosu çip fabrikası teşviklerini görüştü`, hoursAgo(5));
    // arXiv makaleleri hikâyeye bağlanmaz.
    const paper = await addStory(`${tag} Senatosu çip ihracat makalesi`, hoursAgo(4), arxivId);

    const judge = new FakeJudge();
    await drain(judge);
    expect(
      judge.pairs.some((p) => p.a.title.includes("makalesi") || p.b.title.includes("makalesi")),
    ).toBe(false);

    const rows = await conn.db.query.stories.findMany({
      where: inArray(schema.stories.id, [first, second, other, paper]),
    });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const threadId = byId.get(first)!.threadId;
    expect(threadId).toBeTruthy();
    expect(byId.get(second)!.threadId).toBe(threadId);
    expect(byId.get(other)!.threadId).toBeNull();
    expect(byId.get(paper)!.threadId).toBeNull();
    expect(rows.every((r) => r.threadCheckedAt)).toBe(true);

    const thread = await conn.db.query.storyThreads.findFirst({
      where: eq(schema.storyThreads.id, threadId!),
    });
    expect(thread?.storyCount).toBe(2);
    expect(thread?.slug.startsWith("gecici-")).toBe(false);
    expect(thread?.firstAt.getTime()).toBe(byId.get(first)!.publishedAt!.getTime());

    // Sonraki gelişme aynı hikâyeye eklenir; denenmiş haberler yeniden sorulmaz.
    const third = await addStory(`${tag} Senatosu çip ihracat yasası imzalandı`, hoursAgo(1));
    const judge2 = new FakeJudge();
    await drain(judge2);
    const asked = judge2.pairs.filter((p) => p.a.title.includes(tag) || p.b.title.includes(tag));
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.every((p) => p.a.title.includes("imzalandı"))).toBe(true);
    const joined = await conn.db.query.stories.findFirst({ where: eq(schema.stories.id, third) });
    expect(joined?.threadId).toBe(threadId);
    const updated = await conn.db.query.storyThreads.findFirst({
      where: eq(schema.storyThreads.id, threadId!),
    });
    expect(updated?.storyCount).toBe(3);
    expect(updated?.slug).toBe(thread?.slug);
  });

  it("retries later when the judge fails", async () => {
    const a = await addStory(`${tag} Quorvex ihracat anlaşması imzalandı Quorvex`, hoursAgo(3));
    const b = await addStory(`${tag} Quorvex ihracat anlaşması onaylandı Quorvex`, hoursAgo(2));
    const failing: ThreadJudge = {
      judge: async () => {
        throw new Error("429");
      },
    };
    await assignStoryThreads(conn.db, { judge: failing, now });
    const rows = await conn.db.query.stories.findMany({
      where: inArray(schema.stories.id, [a, b]),
    });
    expect(rows.every((r) => r.threadCheckedAt === null)).toBe(true);
    await drain(new FakeJudge());
    const after = await conn.db.query.stories.findMany({
      where: inArray(schema.stories.id, [a, b]),
    });
    expect(after[0]!.threadId).toBeTruthy();
    expect(after[0]!.threadId).toBe(after[1]!.threadId);
  });
});
