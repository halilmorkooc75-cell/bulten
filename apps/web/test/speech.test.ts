import { describe, expect, it } from "vitest";
import { speechChunks, speechSections } from "@/lib/site/speech";

const summary = {
  title: "Nvidia yeni çipini tanıttı",
  whatHappened: "Nvidia  yeni çipini duyurdu.\nFiyatı açıklanmadı.",
  whyItMatters: "Rekabet artıyor.",
  aiBrief: "Kısaca yeni çip.",
  aiOpinion: "Talep güçlü görünüyor.",
};

describe("sesli okuma metni", () => {
  it("başlık, Ne oldu, Neden önemli ve yapay zekâ görüşünü sırayla okur", () => {
    const s = speechSections(summary);
    expect(s).toHaveLength(4);
    expect(s[0]).toBe("Nvidia yeni çipini tanıttı");
    expect(s[1]).toBe("Ne oldu? Nvidia yeni çipini duyurdu. Fiyatı açıklanmadı.");
    expect(s[2]).toBe("Neden önemli? Rekabet artıyor.");
    expect(s[3]).toContain("Yapay zekâ görüşü.");
    expect(s[3]).toContain("Yapay zekâ ile kısaca: Kısaca yeni çip.");
    expect(s[3]).toContain("Yapay zekâ yorumu: Talep güçlü görünüyor.");
  });

  it("yapay zekâ görüşü yoksa o bölüm atlanır", () => {
    expect(speechSections({ ...summary, aiBrief: null, aiOpinion: null })).toHaveLength(3);
  });

  it("uzun metni kısa parçalara böler, kelime kaybetmez", () => {
    const long = Array.from({ length: 30 }, (_, i) => `Cümle numarası ${i} burada bitiyor.`).join(
      " ",
    );
    const noStop = "kelime ".repeat(100).trim();
    const chunks = speechChunks([long, noStop], 120);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(120);
    expect(chunks.join(" ").split(/\s+/)).toEqual(`${long} ${noStop}`.split(/\s+/));
  });
});
