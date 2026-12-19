import { describe, expect, it } from "vitest";
import {
  buildEarnings,
  CONFIRMED_EARNINGS,
  estimateNext,
  filingUrl,
  resultsFilings,
} from "@/lib/site/earnings";

describe("bilanço takvimi", () => {
  it("yalnız Item 2.02 içeren 8-K'ları alır, aynı çeyrekte sonuncusunu bırakır", () => {
    const recent = {
      form: ["8-K", "10-Q", "8-K", "8-K", "8-K", "8-K"],
      filingDate: [
        "2026-10-21",
        "2026-10-22",
        "2026-10-02",
        "2026-09-01",
        "2026-07-22",
        "2023-01-25",
      ],
      accessionNumber: ["a1", "a2", "a3", "a4", "a5", "a6"],
      items: ["2.02,9.01", "", "2.02", "5.02", "2.02,9.01", "2.02"],
    };
    expect(resultsFilings(recent, "2024-01-01")).toEqual([
      { date: "2026-10-21", accession: "a1" },
      { date: "2026-07-22", accession: "a5" },
    ]);
  });

  it("SEC bağlantısı formun dizin sayfasına gider", () => {
    expect(filingUrl(1045810, "0001045810-26-000088")).toBe(
      "https://www.sec.gov/Archives/edgar/data/1045810/000104581026000088/0001045810-26-000088-index.htm",
    );
  });

  it("tahmin geçen yılki açıklamanın 52 hafta sonrasıdır ve yakın gelecekle sınırlıdır", () => {
    // 2026-02-25 Çarşamba → 2027-02-24 Çarşamba
    expect(estimateNext(["2026-11-17", "2026-02-25"], "2026-12-19")).toBe("2027-02-24");
    expect(estimateNext(["2026-11-17"], "2026-12-19")).toBeNull();
    expect(estimateNext(["2025-06-01"], "2026-12-19")).toBeNull();
  });

  it("resmî tarih varsa o çeyrek için tahmin göstermez; Alphabet takvimde Google olur", () => {
    const reported = new Map([
      ["asml", [{ date: "2026-01-28", url: "https://example.com/a" }]],
      ["alphabet", [{ date: "2026-02-04", url: "https://example.com/g" }]],
    ]);
    const events = buildEarnings(reported, "2026-12-19", [
      ["2027-01-27", "asml", "https://example.com/asml"],
    ]);
    const asml = events.filter((e) => e.slug === "asml");
    expect(asml.map((e) => e.kind)).toEqual(["reported", "confirmed"]);
    const google = events.filter((e) => e.slug === "alphabet");
    expect(google.map((e) => [e.name, e.kind, e.date])).toEqual([
      ["Google", "reported", "2026-02-04"],
      ["Google", "estimated", "2027-02-03"],
    ]);
  });

  it("elle girilen resmî tarihler geçerli ve https kaynaklıdır", () => {
    for (const [date, , url] of CONFIRMED_EARNINGS) {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(url.startsWith("https://")).toBe(true);
    }
  });
});
