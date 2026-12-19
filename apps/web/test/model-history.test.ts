import { describe, expect, it } from "vitest";
import { modelHistory } from "@/lib/site/model-history";

describe("model geçmişi", () => {
  it("GPT-2'den başlar, ChatGPT'yi içerir ve tarih sırasındadır", () => {
    expect(modelHistory[0]![3]).toBe("GPT-2");
    expect(modelHistory.some((r) => r[3] === "ChatGPT" && r[0] === "2022-11-30")).toBe(true);
    const dates = modelHistory.map((r) => r[0]);
    expect([...dates].sort()).toEqual(dates);
  });

  it("her kayıt geçerli tarih, tekil model ve https kaynak taşır", () => {
    for (const [date, , , , url] of modelHistory) {
      expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(date))).toBe(false);
      expect(url.startsWith("https://")).toBe(true);
    }
    const keys = modelHistory.map((r) => r[1] + r[3]);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
