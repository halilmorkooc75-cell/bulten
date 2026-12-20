import { describe, expect, it } from "vitest";
import { buildStoryAskPrompt, STORY_PRESET_QUESTIONS } from "@/lib/site/ask-story-core";

describe("haber sayfası: bu ne anlama geliyor?", () => {
  const story = {
    title: "Yeni model çıktı",
    whatHappened: "Bir şirket yeni bir yapay zekâ modeli duyurdu.",
    whyItMatters: "Rekabet artıyor.",
    aiBrief: null,
    sourceTitles: ["Company launches model", "Model is out"],
    publishedAt: "2026-12-20T10:00:00.000Z",
  };

  it("istem haberin özetini ve soruyu içerir, boş alanları atlar", () => {
    const prompt = buildStoryAskPrompt(story, "Bu ne anlama geliyor?");
    expect(prompt.input).toContain("Başlık: Yeni model çıktı");
    expect(prompt.input).toContain("Yayın tarihi: 2026-12-20");
    expect(prompt.input).toContain("Kaynak başlıkları: Company launches model | Model is out");
    expect(prompt.input).not.toContain("Ek anlatım");
    expect(prompt.input.endsWith("Ziyaretçinin sorusu: Bu ne anlama geliyor?")).toBe(true);
    expect(prompt.system_instruction).toContain("Yatırım tavsiyesi verme");
  });

  it("ilk hazır soru 'Bu ne anlama geliyor?'", () => {
    expect(STORY_PRESET_QUESTIONS[0]).toBe("Bu ne anlama geliyor?");
  });
});
