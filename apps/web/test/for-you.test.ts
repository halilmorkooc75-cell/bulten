import { describe, expect, it } from "vitest";
import { rankForYou, relevance, type Profile } from "@/lib/site/for-you";
import { addReading, parseInterests, serializeInterests } from "@/lib/site/interests";

const empty: Profile = { companies: [], categories: [], keywords: [], interests: {} };
const now = new Date("2026-12-19T12:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);
const story = (
  title: string,
  categories: string[] = [],
  extra: { importanceScore?: number; publishedAt?: Date } = {},
) => ({
  title,
  body: "",
  categories: categories.map((slug) => ({ slug, name: slug.toUpperCase() })),
  importanceScore: extra.importanceScore ?? 1,
  publishedAt: extra.publishedAt ?? hoursAgo(1),
});

describe("okuma sayacı çerezi", () => {
  it("bozuk parçaları atlar, kapalı değeri boş sayar", () => {
    expect(parseInterests("llm:3,<script>:2,donanim:x,yatirim:1")).toEqual({ llm: 3, yatirim: 1 });
    expect(parseInterests("kapali")).toEqual({});
    expect(parseInterests(undefined)).toEqual({});
  });

  it("okunan kategorileri sayar ve çoktan aza yazar", () => {
    const next = addReading(addReading({}, ["llm", "donanim"]), ["llm", "llm"]);
    expect(next).toEqual({ llm: 2, donanim: 1 });
    expect(serializeInterests(next)).toBe("llm:2,donanim:1");
  });

  it("toplam büyüyünce eski okumalar yarıya iner", () => {
    const next = addReading({ llm: 60 }, ["donanim"]);
    expect(next).toEqual({ llm: 30 });
  });
});

describe("relevance", () => {
  it("takip edilen şirketi, konuyu ve anahtar kelimeyi gerekçesiyle sayar", () => {
    const profile: Profile = {
      ...empty,
      companies: ["nvidia"],
      categories: ["donanim"],
      keywords: ["çip"],
    };
    const result = relevance(story("NVIDIA yeni çip duyurdu", ["donanim"]), profile);
    expect(result.score).toBe(7);
    expect(result.reasons).toEqual(["NVIDIA takipte", "Konunuz: DONANIM", "“çip” geçiyor"]);
  });

  it("takip edilmeyen şirket puan getirmez", () => {
    expect(
      relevance(story("AMD yeni çip duyurdu"), { ...empty, companies: ["nvidia"] }).score,
    ).toBe(0);
  });

  it("tek bir okuma sırayı etkilemez, birkaç okumadan sonra etkiler", () => {
    expect(relevance(story("x", ["llm"]), { ...empty, interests: { llm: 1 } }).score).toBe(0);
    const result = relevance(story("x", ["llm"]), { ...empty, interests: { llm: 4 } });
    expect(result.score).toBe(2);
    expect(result.reasons).toEqual(["Sık okuduğunuz: LLM"]);
  });
});

describe("rankForYou", () => {
  it("uyanları öne, uymayanları önem sırasıyla ayrı listeye koyar", () => {
    const a = story("Genel haber", [], { importanceScore: 9 });
    const b = story("Microsoft Copilot güncellendi");
    const c = story("Az önemli haber", [], { importanceScore: 0 });
    const { picks, others } = rankForYou([a, b, c], { ...empty, companies: ["microsoft"] }, now);
    expect(picks.map((p) => p.story)).toEqual([b]);
    expect(others).toEqual([a, c]);
  });

  it("eski haber yeni haberin gerisine düşer", () => {
    const old = story("NVIDIA eski", [], { publishedAt: hoursAgo(96) });
    const fresh = story("NVIDIA yeni", [], { publishedAt: hoursAgo(2) });
    const { picks } = rankForYou([old, fresh], { ...empty, companies: ["nvidia"] }, now);
    expect(picks.map((p) => p.story)).toEqual([fresh, old]);
  });
});
