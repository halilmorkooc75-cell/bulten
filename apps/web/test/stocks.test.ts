import { describe, expect, it } from "vitest";
import {
  boardChanges,
  heatColor,
  isBoardPeriod,
  isStockRange,
  parseYahooChart,
  priceEarnings,
} from "@/lib/site/stocks";

describe("hisse verisi", () => {
  it("Yahoo yanıtını ayrıştırır, boş noktaları atlar", () => {
    const chart = parseYahooChart(
      {
        chart: {
          result: [
            {
              meta: {
                currency: "USD",
                fullExchangeName: "NasdaqGS",
                regularMarketPrice: 140,
                chartPreviousClose: 130,
                regularMarketTime: 1_800_000_000,
              },
              timestamp: [1, 2, 3],
              indicators: { quote: [{ close: [120, null, 140] }] },
            },
          ],
        },
      },
      "NVDA",
      "1g",
    );
    expect(chart).toMatchObject({
      ticker: "NVDA",
      price: 140,
      previousClose: 130,
      exchange: "NasdaqGS",
      marketTime: 1_800_000_000_000,
      points: [
        { t: 1000, c: 120 },
        { t: 3000, c: 140 },
      ],
    });
    expect(parseYahooChart({ chart: { result: [], error: null } }, "X", "1y")).toBeNull();
  });

  it("F/K'yı yalnız aynı para biriminde ve kârda hesaplar", () => {
    expect(priceEarnings(150, "USD", 5, "USD")).toEqual({ value: 30 });
    expect(priceEarnings(150, "USD", 5, "TWD").reason).toBe("currency");
    expect(priceEarnings(150, "USD", -1, "USD").reason).toBe("loss");
    expect(priceEarnings(150, "USD", null, null).reason).toBe("missing");
  });

  it("aralık adlarını doğrular", () => {
    expect(isStockRange("1g")).toBe(true);
    expect(isStockRange("10y")).toBe(false);
    expect(isStockRange(null)).toBe(false);
  });
});

describe("hisse panosu", () => {
  const HOUR = 60 * 60 * 1000;
  const day = (n: number) => n * 24 * HOUR;
  const base = {
    ticker: "NVDA",
    currency: "USD",
    exchange: "NasdaqGS",
    previousClose: null,
    range: "1a" as const,
  };

  it("bugünkü çubuğu ayırıp günlük, haftalık ve aylık değişimi hesaplar", () => {
    const marketTime = day(10) + 6.5 * HOUR;
    // 7 seans: 100, 101, ..., 106 (son çubuk bugünün açılışında damgalı)
    const points = [0, 1, 2, 3, 4, 5, 6].map((i) => ({ t: day(4 + i), c: 100 + i }));
    const changes = boardChanges({
      ...base,
      price: 110,
      marketTime,
      rangeStartClose: 88,
      points,
    });
    expect(changes["1g"]).toBeCloseTo(((110 - 105) / 105) * 100);
    expect(changes["1h"]).toBeCloseTo(((110 - 101) / 101) * 100);
    expect(changes["1a"]).toBeCloseTo(25);
  });

  it("yeterli veri yoksa null döner", () => {
    const changes = boardChanges({
      ...base,
      price: 50,
      marketTime: day(1),
      rangeStartClose: null,
      points: [],
    });
    expect(changes).toEqual({ "1g": null, "1h": null, "1a": null });
  });

  it("ısı rengi sıfırda gri, ölçekte koyu yeşil/kırmızı", () => {
    expect(heatColor(0, 3)).toBe("rgb(65, 69, 84)");
    expect(heatColor(5, 3)).toBe("rgb(21, 128, 61)");
    expect(heatColor(-3, 3)).toBe("rgb(185, 28, 28)");
    expect(heatColor(null, 3)).toBe("rgb(107, 114, 128)");
    expect(isBoardPeriod("1h")).toBe(true);
    expect(isBoardPeriod("2y")).toBe(false);
  });
});
