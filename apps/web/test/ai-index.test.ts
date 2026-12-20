import { describe, expect, it } from "vitest";
import {
  computeAiIndex,
  exchangeDate,
  isAiIndexRange,
  parseYahooDaily,
  sliceIndexRange,
} from "@/lib/site/ai-index";

const series = (ticker: string, closes: [string, number][]) => ({
  ticker,
  closes: closes.map(([date, close]) => ({ date, close })),
});

describe("BÜLTEN AI endeksi", () => {
  it("taban günü 1000 puan, sonra günlük getirilerin ortalamasıyla ilerler", () => {
    const index = computeAiIndex(
      [
        series("AAA", [
          ["2025-12-30", 90],
          ["2025-12-31", 100],
          ["2026-01-02", 110],
          ["2026-01-05", 110],
        ]),
        series("BBB", [
          ["2025-12-31", 50],
          ["2026-01-02", 50],
          ["2026-01-05", 45],
        ]),
      ],
      "2025-12-31",
    )!;
    expect(index.points.map((p) => p.date)).toEqual(["2025-12-31", "2026-01-02", "2026-01-05"]);
    expect(index.points[0]!.value).toBe(1000);
    expect(index.points[1]!.value).toBeCloseTo(1050); // (+%10 + %0) / 2
    expect(index.value).toBeCloseTo(1050 * 0.95); // (0 − %10) / 2
    expect(index.changePercent).toBeCloseTo(-5);
    const bbb = index.components.find((c) => c.ticker === "BBB")!;
    expect(bbb.change).toBeCloseTo(-10);
    expect(bbb.price).toBe(45);
    const total = index.components.reduce((s, c) => s + (c.contribution ?? 0), 0);
    expect(total).toBeCloseTo(index.change!);
  });

  it("sonradan halka arz olan hisse ikinci gününden itibaren girer, geçmiş değişmez", () => {
    const base = series("AAA", [
      ["2025-12-31", 100],
      ["2026-01-02", 100],
      ["2026-01-05", 102],
    ]);
    const ipo = series("NEW", [
      ["2026-01-02", 500],
      ["2026-01-05", 600],
    ]);
    const index = computeAiIndex([base, ipo], "2025-12-31")!;
    expect(index.points[1]!.value).toBe(1000); // NEW'in ilk günü hesaba girmez
    expect(index.value).toBeCloseTo(1000 * (1 + (0.02 + 0.2) / 2));
  });

  it("taban gününden önce veri yoksa hesaplamaz", () => {
    expect(computeAiIndex([series("AAA", [["2026-02-01", 10]])], "2025-12-31")).toBeNull();
  });

  it("dönem dilimi seçilen tarihten önceki son günü de içerir", () => {
    const points = [
      { date: "2025-12-31", value: 1000 },
      { date: "2026-06-30", value: 1100 },
      { date: "2026-11-30", value: 1200 },
      { date: "2026-12-18", value: 1250 },
    ];
    expect(sliceIndexRange(points, "1a").map((p) => p.date)).toEqual([
      "2026-06-30",
      "2026-11-30",
      "2026-12-18",
    ]);
    expect(sliceIndexRange(points, "yb")[0]!.date).toBe("2025-12-31");
    expect(sliceIndexRange(points, "tum")).toHaveLength(4);
    expect(isAiIndexRange("3a")).toBe(true);
    expect(isAiIndexRange("5y")).toBe(false);
  });

  it("Yahoo yanıtını borsa gününe göre ayrıştırır, son günü anlık fiyatla günceller", () => {
    // 2026-12-17 ve 2026-12-18, 09:30 New York (UTC−5)
    const t1 = Date.UTC(2026, 11, 17, 14, 30) / 1000;
    const t2 = Date.UTC(2026, 11, 18, 14, 30) / 1000;
    const parsed = parseYahooDaily(
      {
        chart: {
          result: [
            {
              meta: { regularMarketPrice: 105, regularMarketTime: t2 + 3600, gmtoffset: -18000 },
              timestamp: [t1, t2],
              indicators: { quote: [{ close: [100, 104] }] },
            },
          ],
        },
      },
      "AAA",
    )!;
    expect(parsed.closes).toEqual([
      { date: "2026-12-17", close: 100 },
      { date: "2026-12-18", close: 105 },
    ]);
    expect(exchangeDate(Date.UTC(2026, 11, 18, 2, 0) / 1000, -18000)).toBe("2026-12-17");
  });
});
