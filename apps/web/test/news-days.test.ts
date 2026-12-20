import { describe, expect, it } from "vitest";
import { markNewsDays, sessionDayFor, type NewsMark } from "@/lib/site/news-days";

// Günlük çubuklar seansın açılışıyla (New York 09:30 = 14:30 UTC, kışın) damgalanır.
const bar = (day: string, c: number) => ({ t: Date.parse(`${day}T14:30:00Z`), c });
const story = (iso: string, slug: string, marketMoving = false): NewsMark => ({
  slug,
  title: slug,
  publishedAt: Date.parse(iso),
  marketMoving,
});

describe("hisse grafiğinde haber günleri", () => {
  it("seans kapandıktan sonraki haberi ertesi güne yazar", () => {
    expect(sessionDayFor(Date.parse("2026-12-15T15:00:00Z"))).toBe("2026-12-15");
    // 21:30 UTC = New York 16:30, borsa kapalı.
    expect(sessionDayFor(Date.parse("2026-12-15T21:30:00Z"))).toBe("2026-12-16");
  });

  it("haberleri işlem günlerine yerleştirir, hafta sonunu pazartesiye kaydırır", () => {
    const points = [
      bar("2026-12-10", 100),
      bar("2026-12-11", 110),
      bar("2026-12-14", 99),
      bar("2026-12-15", 101),
    ];
    const days = markNewsDays(points, [
      story("2026-12-01T12:00:00Z", "eski"),
      story("2026-12-11T15:00:00Z", "cuma"),
      story("2026-12-13T10:00:00Z", "pazar"),
      story("2026-12-14T16:00:00Z", "pazartesi", true),
      story("2026-12-16T15:00:00Z", "gelecek"),
    ]);
    expect(days.map((d) => d.index)).toEqual([1, 2]);
    expect(days[0]).toMatchObject({ close: 110, marketMoving: false });
    expect(days[0]!.change).toBeCloseTo(10);
    expect(days[1]!.stories.map((s) => s.slug)).toEqual(["pazartesi", "pazar"]);
    expect(days[1]!.marketMoving).toBe(true);
    expect(days[1]!.change).toBeCloseTo(-10);
  });

  it("boş girdide boş döner", () => {
    expect(markNewsDays([], [story("2026-12-11T15:00:00Z", "a")])).toEqual([]);
    expect(markNewsDays([bar("2026-12-10", 1)], [])).toEqual([]);
  });
});
