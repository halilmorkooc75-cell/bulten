import { describe, expect, it } from "vitest";
import { canonicalizeUrl, cleanText, slugify } from "../src/pipeline/normalize";
import { computeImportance } from "../src/pipeline/score";

describe("canonicalizeUrl", () => {
  it.each([
    [
      "http://www.Example.com/blog/post/?utm_source=rss&b=2&a=1#comments",
      "https://example.com/blog/post?a=1&b=2",
    ],
    ["https://example.com/?fbclid=abc", "https://example.com/"],
    ["https://example.com:443/path/", "https://example.com/path"],
    ["http://arxiv.org/abs/2612.01234v2", "https://arxiv.org/abs/2612.01234"],
    ["https://arxiv.org/pdf/2612.01234v1.pdf", "https://arxiv.org/abs/2612.01234"],
    ["https://news.ycombinator.com/item?id=43", "https://news.ycombinator.com/item?id=43"],
  ])("%s -> %s", (input, expected) => {
    expect(canonicalizeUrl(input)).toBe(expected);
  });

  it("throws on something that is not a URL", () => {
    expect(() => canonicalizeUrl("not a url")).toThrow();
  });
});

describe("cleanText", () => {
  it("strips tags, scripts and entities", () => {
    expect(cleanText("<p>Fast &amp; <b>cheap</b></p><script>x()</script> &#8217;ok&#x21;")).toBe(
      "Fast & cheap ’ok!",
    );
  });

  it("truncates long text", () => {
    expect(cleanText("a".repeat(50), 10)).toBe(`${"a".repeat(9)}…`);
  });

  it("returns undefined for empty input", () => {
    expect(cleanText("  <br/> ")).toBeUndefined();
  });
});

describe("slugify", () => {
  it("transliterates Turkish characters", () => {
    expect(slugify("Çağdaş Işık: Yeni Öğrenme Şeması!", "abc123")).toBe(
      "cagdas-isik-yeni-ogrenme-semasi-abc123",
    );
  });

  it("falls back to the suffix", () => {
    expect(slugify("!!!", "abc123")).toBe("abc123");
  });
});

describe("computeImportance", () => {
  const base = { trustScores: [80], sourceCount: 1, ageHours: 0 };

  it("rises with spread, community signals and LLM importance", () => {
    const plain = computeImportance(base);
    expect(computeImportance({ ...base, sourceCount: 3 })).toBeGreaterThan(plain);
    expect(computeImportance({ ...base, hnPoints: 500 })).toBeGreaterThan(plain);
    expect(computeImportance({ ...base, llmImportance: 5 })).toBeGreaterThan(
      computeImportance({ ...base, llmImportance: 2 }),
    );
  });

  it("halves every 72 hours", () => {
    const fresh = computeImportance({ ...base, llmImportance: 4 });
    expect(computeImportance({ ...base, llmImportance: 4, ageHours: 72 })).toBeCloseTo(
      fresh / 2,
      0,
    );
  });

  it("stays within 0-100", () => {
    const max = computeImportance({
      trustScores: [100],
      sourceCount: 10,
      hnPoints: 1e6,
      githubStarsInPeriod: 1e6,
      llmImportance: 5,
      ageHours: 0,
    });
    expect(max).toBe(100);
    expect(computeImportance({ trustScores: [], sourceCount: 0, ageHours: 0 })).toBe(0);
  });
});
