import { describe, expect, it } from "vitest";
import { pickTodayTop, readingMinutes } from "@/lib/site/today";

const now = new Date("2026-12-20T12:00:00Z");
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000);
const story = (
  id: string,
  extra: {
    hours?: number;
    score?: number;
    moving?: boolean;
    model?: string | null;
    noTr?: boolean;
  } = {},
) => ({
  id,
  importanceScore: extra.score ?? 1,
  publishedAt: hoursAgo(extra.hours ?? 1),
  summaries: extra.noTr
    ? [{ lang: "en", marketMoving: false, model: null }]
    : [{ lang: "tr", marketMoving: extra.moving ?? false, model: extra.model ?? "gemini" }],
});
const ids = (list: { id: string }[]) => list.map((s) => s.id);

describe("pickTodayTop", () => {
  it("önce Çok önemli, sonra önem puanı, eşitse yeni haber", () => {
    const list = [
      story("a", { score: 5 }),
      story("b", { score: 9 }),
      story("c", { score: 1, moving: true }),
      story("d", { score: 5, hours: 3 }),
    ];
    expect(ids(pickTodayTop(list, now))).toEqual(["c", "b", "a", "d"]);
  });

  it("en fazla 5 haber seçer", () => {
    const list = Array.from({ length: 8 }, (_, i) => story(`s${i}`, { score: i }));
    expect(ids(pickTodayTop(list, now))).toEqual(["s7", "s6", "s5", "s4", "s3"]);
  });

  it("24 saat yetmezse 48 saatten tamamlar, daha eskisini almaz", () => {
    const list = [
      story("yeni", { score: 1 }),
      story("dun", { hours: 30, score: 9 }),
      story("eski", { hours: 60, score: 10 }),
    ];
    expect(ids(pickTodayTop(list, now))).toEqual(["yeni", "dun"]);
  });

  it("geçici kartları yalnız boşluk kalırsa, Türkçe özetsizleri hiç almaz", () => {
    const list = [
      story("gecici", { score: 10, model: "kaynak-metni" }),
      story("normal", { score: 1 }),
      story("ingilizce", { score: 10, noTr: true }),
    ];
    expect(ids(pickTodayTop(list, now))).toEqual(["normal", "gecici"]);
  });
});

describe("readingMinutes", () => {
  it("dakikada ~180 kelime, en az 1", () => {
    expect(readingMinutes(["kısa metin", null])).toBe(1);
    expect(readingMinutes([Array(900).fill("kelime").join(" ")])).toBe(5);
  });
});
