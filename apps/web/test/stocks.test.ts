import { describe, expect, it } from "vitest";
import { isStockRange, parseYahooChart, priceEarnings } from "@/lib/site/stocks";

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
