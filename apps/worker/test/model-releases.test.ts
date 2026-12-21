import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createDatabase, schema, type DatabaseConnection } from "@bulten/database";
import { runMigrations } from "@bulten/database/migrate";
import {
  buildReleasePrompt,
  parseReleases,
  type OfficialPost,
  type ReleaseJudge,
} from "../src/ai/model-releases";
import { updateModelReleases } from "../src/pipeline/model-releases";
import {
  OFFICIAL_LISTINGS,
  extractLinks,
  readPostPage,
  titleFromUrl,
  type OfficialListing,
} from "../src/sources/official-listings";

describe("resmî duyuru listeleri", () => {
  it("anahtarlar tekil", () => {
    const keys = OFFICIAL_LISTINGS.map((l) => l.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("site haritası ve sayfa bağlantılarından yalnız yazıları alır", () => {
    const anthropic = OFFICIAL_LISTINGS.find((l) => l.key === "anthropic")!;
    if (anthropic.kind !== "links") throw new Error("links bekleniyordu");
    const body = `
      <loc>https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6</loc>
      <loc>https://www.anthropic.com/news/claude-opus-5</loc>
      <loc>https://www.anthropic.com/careers</loc>
      <loc>https://baska.example/news/x</loc>
      <a href="/news/claude-opus-5">tekrar</a>`;
    expect(extractLinks(body, anthropic.url, anthropic.path)).toEqual([
      "https://www.anthropic.com/claude-opus-5-6-and-sonnet-5-6",
      "https://www.anthropic.com/news/claude-opus-5",
    ]);
  });

  it("başlığı ve günü sayfadan, olmazsa adresten okur", () => {
    expect(titleFromUrl("https://x.ai/news/grok-4-8")).toBe("grok 4 8");
    expect(
      readPostPage(
        `<title>Introducing Grok 4.8 &amp; more</title><meta name="description" content="Yeni model"><script>{\\"datePublished\\":\\"2026-12-21T00:00:00Z\\"}</script>`,
      ),
    ).toEqual({
      title: "Introducing Grok 4.8 & more",
      summary: "Yeni model",
      publishedOn: "2026-12-21",
    });
  });
});

describe("yapay zekâ yanıtı", () => {
  it("eksik yazıyı null bırakır, model adlarını temizler", () => {
    expect(
      parseReleases(
        '```json\n{"posts":[{"no":1,"kind":"release","models":[" Claude Opus 5.6 ",""]},{"no":3,"kind":"usage","models":["Gemini 4"]}]}\n```',
        3,
      ),
    ).toEqual([["Claude Opus 5.6"], null, []]);
  });

  it("bilinen modelleri ve yazıları isteme koyar", () => {
    const prompt = buildReleasePrompt(
      [{ company: "xAI", title: "<b>Grok", summary: null, url: "https://x.ai/news/g" }],
      ["Grok 4.7"],
    );
    expect(prompt).toContain("Grok 4.7");
    expect(prompt).not.toContain("<b>");
  });
});

const url = process.env.DATABASE_URL;

describe.skipIf(!url)("takvime otomatik ekleme", () => {
  let conn: DatabaseConnection;
  const now = new Date("2026-12-22T09:00:00Z");
  const site = "https://lab.example";
  const listings: OfficialListing[] = [
    {
      key: "test-links",
      company: "anthropic",
      kind: "links",
      url: `${site}/news`,
      path: /^\/news\/[a-z0-9-]+$/,
    },
    { key: "test-rss", company: "openai", kind: "rss", url: `${site}/rss` },
  ];
  let links: string[] = [];
  let feed = "";
  const fetchFn = async (target: string) => {
    if (target === `${site}/news`)
      return new Response(links.map((l) => `<a href="/news/${l}">x</a>`).join(""));
    if (target === `${site}/rss`) return new Response(`<rss><channel>${feed}</channel></rss>`);
    return new Response("yok", { status: 404 });
  };
  const item = (slug: string, title: string, day: string) =>
    `<item><title>${title}</title><link>${site}/${slug}</link><pubDate>${new Date(day).toUTCString()}</pubDate></item>`;

  class FakeJudge implements ReleaseJudge {
    asked: string[] = [];
    constructor(private readonly answer: (post: OfficialPost) => string[] | null) {}
    async judge(posts: OfficialPost[]) {
      this.asked.push(...posts.map((p) => p.title));
      return posts.map(this.answer);
    }
  }
  const run = (judge: ReleaseJudge | null) =>
    updateModelReleases(conn.db, { judge, fetch: fetchFn, listings, now });
  const read = async (slug: string) =>
    (
      await conn.db
        .select()
        .from(schema.officialPosts)
        .where(eq(schema.officialPosts.url, `${site}/${slug}`))
    )[0];

  beforeAll(async () => {
    conn = createDatabase(url!, { max: 2 });
    await runMigrations(conn.db);
  });
  beforeEach(async () => {
    await conn.db.delete(schema.officialPosts);
    links = ["eski-yazi"];
    feed = item("eski", "Introducing GPT-Eski", "2026-11-01");
  });
  afterAll(async () => {
    await conn.db.delete(schema.officialPosts);
    await conn.close();
  });

  it("ilk okumada arşivi çıkış saymaz, sonraki yeni yazıyı ekler", async () => {
    const judge = new FakeJudge(() => ["Claude Test 9", "Claude Test 9 Mini"]);
    expect(await run(judge)).toMatchObject({ newPosts: 1, asked: 0, added: [], failed: [] });
    expect(await read("eski")).toBeUndefined();

    links.push("claude-test-9");
    const report = await run(judge);
    expect(judge.asked).toEqual(["claude test 9"]);
    expect(report.added).toEqual(["Claude Test 9", "Claude Test 9 Mini"]);
    expect(await read("news/claude-test-9")).toMatchObject({
      companySlug: "anthropic",
      publishedOn: "2026-12-22",
      models: ["Claude Test 9", "Claude Test 9 Mini"],
    });
    // Aynı yazı bir daha sorulmaz.
    expect((await run(judge)).asked).toBe(0);
  });

  it("yapay zekâ yanıt vermezse yazı kaybolmaz, sonra yeniden sorulur", async () => {
    feed += item("gpt-test", "Introducing GPT-Test 9", "2026-12-21");
    const broken: ReleaseJudge = {
      judge: async () => {
        throw new Error("yoğun");
      },
    };
    await expect(run(broken)).rejects.toThrow("yoğun");
    expect((await read("gpt-test"))?.models).toBeNull();
    await run(new FakeJudge(() => null));
    expect((await read("gpt-test"))?.models).toBeNull();
    expect((await run(new FakeJudge(() => ["GPT-Test 9"]))).added).toEqual(["GPT-Test 9"]);
    expect((await read("gpt-test"))?.publishedOn).toBe("2026-12-21");
  });

  it("listede olan ya da daha önce eklenen modeli yinelemez", async () => {
    feed +=
      item("a", "GPT-Test 9", "2026-12-20") +
      item("b", "GPT-Test 9 herkese açık", "2026-12-21") +
      item("c", "GPT-6.3 Astra", "2026-12-21");
    const judge = new FakeJudge((p) =>
      p.title.includes("6.3") ? ["GPT‑6.3 Astra"] : ["GPT-Test 9"],
    );
    expect((await run(judge)).added).toEqual(["GPT-Test 9"]);
    expect((await read("a"))?.models).toEqual(["GPT-Test 9"]);
    expect((await read("b"))?.models).toEqual([]);
  });

  it("okunamayan bir sayfa diğerlerini durdurmaz ve rapora yazılır", async () => {
    links = [];
    feed += item("gpt-test", "Introducing GPT-Test 9", "2026-12-21");
    const report = await run(new FakeJudge(() => ["GPT-Test 9"]));
    expect(report.failed).toHaveLength(1);
    expect(report.failed[0]).toContain("test-links");
    expect(report.added).toEqual(["GPT-Test 9"]);
  });
});
