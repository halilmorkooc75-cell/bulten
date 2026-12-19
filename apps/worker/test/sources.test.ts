import { describe, expect, it } from "vitest";
import { arxivAdapter, buildArxivUrl } from "../src/sources/arxiv";
import { parseTrending } from "../src/sources/github-trending";
import { hackerNewsAdapter } from "../src/sources/hackernews";
import { keywordMatcher, parseFeed, rssAdapter } from "../src/sources/rss";
import type { FetchLike, Source } from "../src/sources";
import { ARXIV_FEED, ATOM_FEED, RSS_FEED, TRENDING_HTML } from "./fixtures/feeds";

function source(overrides: Partial<Source>): Source {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    slug: "test",
    name: "Test",
    type: "rss",
    url: "https://example.com/feed",
    trustScore: 50,
    isActive: true,
    config: {},
    lastFetchedAt: null,
    lastError: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

/** İstenen URL'leri kaydeden ve sırayla cevap veren sahte fetch. */
function fakeFetch(bodies: string[]): FetchLike & { urls: string[] } {
  const urls: string[] = [];
  const fn = (async (url: string) => {
    urls.push(url);
    return new Response(bodies[urls.length - 1] ?? bodies.at(-1) ?? "", { status: 200 });
  }) as FetchLike & { urls: string[] };
  fn.urls = urls;
  return fn;
}

describe("parseFeed", () => {
  it("reads RSS 2.0 items and drops items without a link", () => {
    const items = parseFeed(RSS_FEED);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      externalId: "post-123",
      title: "Introducing Example Model 2",
      author: "Research Team",
      url: "https://www.example.com/blog/example-model-2/?utm_source=rss&utm_medium=feed",
    });
    expect(items[0]!.content).toContain("<strong>faster</strong>");
    expect(items[0]!.publishedAt?.toISOString()).toBe("2026-12-15T16:00:00.000Z");
  });

  it("reads Atom entries and picks the alternate link", () => {
    const [item] = parseFeed(ATOM_FEED);
    expect(item).toMatchObject({
      url: "https://example.org/2026/Dec/15/open-weights/",
      title: "Notes on a new open-weights model",
      author: "Jane Writer",
    });
  });
});

describe("rssAdapter filters", () => {
  const feed = `<?xml version="1.0"?><rss version="2.0"><channel>
    <item><title>Samsung unveils new AI chip</title><link>https://a.example/1</link><pubDate>Sat, 19 Dec 2026 06:00:00 GMT</pubDate></item>
    <item><title>Snowstorm hits Tokyo</title><link>https://a.example/2</link><pubDate>Sat, 19 Dec 2026 06:00:00 GMT</pubDate></item>
    <item><title>Old AI story</title><link>https://a.example/3</link><pubDate>Mon, 14 Dec 2026 06:00:00 GMT</pubDate></item>
  </channel></rss>`;
  const now = new Date("2026-12-19T08:00:00Z");

  it("keeps every item when no filter is set", async () => {
    const items = await rssAdapter(source({}), { fetch: fakeFetch([feed]), now });
    expect(items).toHaveLength(3);
  });

  it("keeps only recent items whose title has a keyword", async () => {
    const items = await rssAdapter(source({ config: { keywords: ["AI"], maxAgeHours: 36 } }), {
      fetch: fakeFetch([feed]),
      now,
    });
    expect(items.map((i) => i.url)).toEqual(["https://a.example/1"]);
  });

  it("matches whole words only, ignoring case", () => {
    const matches = keywordMatcher(["AI", "A.I.", "large language model"]);
    expect(matches("AI-powered robots")).toBe(true);
    expect(matches("Alibaba's ai push")).toBe(true);
    expect(matches("Why A.I. matters")).toBe(true);
    expect(matches("A new Large Language Model")).toBe(true);
    expect(matches("Taiwan said rain")).toBe(false);
    expect(matches("Mumbai airport")).toBe(false);
  });
});

describe("arxivAdapter", () => {
  it("builds a category query sorted by submission date", () => {
    const url = new URL(
      buildArxivUrl("https://export.arxiv.org/api/query", {
        categories: ["cs.AI", "cs.CL"],
        maxResultsPerRun: 50,
      }),
    );
    expect(url.searchParams.get("search_query")).toBe("cat:cs.AI OR cat:cs.CL");
    expect(url.searchParams.get("sortBy")).toBe("submittedDate");
    expect(url.searchParams.get("max_results")).toBe("50");
  });

  it("strips the version from ids and collapses whitespace in titles", async () => {
    const fetch = fakeFetch([ARXIV_FEED]);
    const items = await arxivAdapter(
      source({
        type: "arxiv",
        url: "https://export.arxiv.org/api/query",
        config: { categories: ["cs.AI"] },
      }),
      { fetch, now: new Date() },
    );
    expect(items[0]).toMatchObject({
      externalId: "2612.01234",
      title: "Scaling Laws for Tiny Reasoners",
      url: "http://arxiv.org/abs/2612.01234v2",
    });
  });
});

describe("hackerNewsAdapter", () => {
  it("queries each keyword, merges duplicates and keeps points", async () => {
    const hit = {
      objectID: "42",
      title: "Show HN: A new agent framework",
      url: "https://example.com/agents",
      author: "pg",
      points: 321,
      num_comments: 99,
      created_at_i: 1_765_800_000,
    };
    const askHn = { ...hit, objectID: "43", title: "Ask HN: Which LLM?", url: null, points: 80 };
    const fetch = fakeFetch([
      JSON.stringify({ hits: [hit, askHn] }),
      JSON.stringify({ hits: [hit] }),
    ]);

    const items = await hackerNewsAdapter(
      source({
        type: "hackernews",
        url: "https://hn.algolia.com/api/v1/search_by_date",
        config: { keywords: ["AI", "LLM"], minPoints: 50 },
      }),
      { fetch, now: new Date("2026-12-16T00:00:00Z") },
    );

    expect(fetch.urls).toHaveLength(2);
    expect(new URL(fetch.urls[0]!).searchParams.get("numericFilters")).toMatch(
      /^points>=50,created_at_i>=\d+$/,
    );
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      externalId: "42",
      metrics: { hnPoints: 321, hnComments: 99 },
    });
    expect(items[1]!.url).toBe("https://news.ycombinator.com/item?id=43");
  });
});

describe("parseTrending", () => {
  it("reads repository name, description, stars and stars in period", () => {
    const items = parseTrending(TRENDING_HTML);
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      externalId: "acme/agent-kit",
      url: "https://github.com/acme/agent-kit",
      content: "A toolkit for building AI agents.",
      metrics: { githubStars: 12345, githubStarsInPeriod: 1234 },
      raw: { language: "Python" },
    });
    expect(items[1]).toMatchObject({
      externalId: "solo/tiny-llm",
      content: undefined,
      metrics: { githubStars: 87, githubStarsInPeriod: 1 },
    });
  });

  it("returns nothing when the page layout changes", () => {
    expect(parseTrending("<html><body><div>new layout</div></body></html>")).toEqual([]);
  });
});
