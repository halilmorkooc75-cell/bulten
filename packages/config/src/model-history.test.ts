import { describe, expect, it } from "vitest";
import { modelHistory, modelKey } from "./model-history";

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
    const keys = modelHistory.map((r) => r[1] + modelKey(r[3]));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("21 Aralık 2026 çıkışlarını içerir", () => {
    const names = modelHistory.filter((r) => r[0] === "2026-12-21").map((r) => r[3]);
    expect(names).toEqual(expect.arrayContaining(["Claude Opus 5.6", "Claude Sonnet 5.6"]));
  });

  it("yazım farklarını tek anahtarda eşler", () => {
    expect(modelKey("GPT‑6.3 Astra")).toBe(modelKey("GPT-6.3 astra"));
    expect(modelKey("Command A")).not.toBe(modelKey("Command A+"));
  });
});
