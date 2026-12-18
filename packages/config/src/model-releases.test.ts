import { describe, expect, it } from "vitest";
import { getCompany } from "./companies";
import {
  MODEL_RELEASES,
  isIsoDay,
  mergeModelReleases,
  modelKey,
  type ModelRelease,
} from "./model-releases";

describe("model çıkış takvimi", () => {
  it("her kayıt kayıtlı bir şirkete, geçerli bir güne ve https kaynağa sahip", () => {
    const keys = new Set<string>();
    for (const r of MODEL_RELEASES) {
      expect(getCompany(r.company), r.company).toBeDefined();
      expect(r.url).toMatch(/^https:\/\//);
      if (r.status === "released") expect(isIsoDay(r.date), r.model).toBe(true);
      if (!r.date) expect(r.expected, r.model).toBeDefined();
      const key = `${r.company}:${modelKey(r.model)}`;
      expect(keys.has(key), key).toBe(false);
      keys.add(key);
    }
  });

  it("model anahtarı yazım farklarını yok sayar", () => {
    expect(modelKey("GPT-6.3 Astra")).toBe(modelKey("gpt 6.3 astra"));
    expect(modelKey("Gemini 3.1 Pro (önizleme)")).toBe("gemini31pro");
  });

  it("geçersiz günleri reddeder", () => {
    expect(isIsoDay("2026-02-30")).toBe(false);
    expect(isIsoDay("2026-12")).toBe(false);
    expect(isIsoDay(null)).toBe(false);
    expect(isIsoDay("2026-12-18")).toBe(true);
  });

  it("birleştirirken editör kaydı kazanır, tarihsizler sona gider", () => {
    const curated: ModelRelease[] = [
      {
        company: "openai",
        model: "GPT-7",
        status: "released",
        date: "2027-01-10",
        url: "https://a",
      },
    ];
    const detected: ModelRelease[] = [
      {
        company: "openai",
        model: "gpt 7",
        status: "released",
        date: "2027-01-11",
        url: "https://b",
      },
      { company: "xai", model: "Grok 6", status: "announced", date: null, url: "https://c" },
      {
        company: "meta",
        model: "Muse X",
        status: "released",
        date: "2027-01-01",
        url: "https://d",
      },
    ];
    const merged = mergeModelReleases(curated, detected);
    expect(merged.map((r) => r.url)).toEqual(["https://d", "https://a", "https://c"]);
  });
});
