import { describe, expect, it } from "vitest";
import {
  buildComparePrompt,
  excerpt,
  findSameEvent,
  firstReporterId,
  parseComparison,
  tokenize,
  type Coverage,
  type CoverageDoc,
} from "@/lib/site/source-compare-core";

const doc = (id: string, ...texts: string[]): CoverageDoc => ({ id, texts });

// Aynı günlerin ilgisiz haberleri: IDF'nin anlamlı olması için arka plan.
const background: CoverageDoc[] = [
  doc(
    "b1",
    "OpenAI'dan ChatGPT'ye canlı görüntülü sohbet",
    "OpenAI adds live video chat to ChatGPT",
  ),
  doc("b2", "DeepSeek'ten dağıtık dosya sistemi", "3FS high performance distributed filesystem"),
  doc("b3", "Mistral'den yeni kodlama ajanı", "Mistral launches Vibe coding agent CLI"),
  doc("b4", "Nvidia yeni çip mimarisini tanıttı", "Nvidia unveils new Rubin chip architecture"),
  doc("b5", "Google Gemini 3 güncellemesi", "Google rolls out Gemini 3 update"),
  doc("b6", "Muse Glimmer 30B duyuruldu", "Muse announces Glimmer 30B"),
  doc("b7", "Anthropic Claude için yeni beceriler", "Anthropic adds skills to Claude"),
  doc("b8", "Meta açık kaynak görüntü modeli", "Meta releases open source vision model DINOv3"),
  doc("b9", "Samsung yapay zekâ telefonu", "Samsung smartphone gets on-device AI"),
  doc("b10", "Apple Siri yenileniyor", "Apple plans Siri overhaul with Gemini"),
];

describe("tokenize", () => {
  it("Türkçe ekleri ve harfleri sadeleştirir, sık kelimeleri atar", () => {
    expect(tokenize("ABD Senatosu çip ihracat kontrollerini onayladı")).toEqual([
      "abd",
      "senat",
      "cip",
      "ihrac",
      "kontr",
      "onayl",
    ]);
    expect(tokenize("OpenAI'ın yeni yapay zekâ modeli")).toEqual(["opena"]);
    expect(tokenize("The new AI model launches")).toEqual([]);
  });
});

describe("findSameEvent", () => {
  it("farklı yazılmış başlıklarla aynı olayı bulur", () => {
    const target = doc(
      "senate-1",
      "ABD Senatosu Yeni Çip İhracat Kontrollerini Kabul Etti",
      "US Senate passes new chip export controls",
    );
    const other = doc(
      "senate-2",
      "ABD Senatosu Nvidia skandalının ardından çip ihracat kısıtlamalarını onayladı",
      "US Senate passes chip export restrictions in wake of Nvidia",
    );
    const matches = findSameEvent(target, [...background, other]);
    expect(matches.map((m) => m.id)).toEqual(["senate-2"]);
  });

  it("yalnız konu benzerliğini (aynı olay değil) eşleştirmez", () => {
    const target = doc("muse-2", "Muse Video 2 duyuruldu", "Muse announces Video 2 model");
    expect(findSameEvent(target, background)).toEqual([]);
    const live = doc(
      "moss",
      "MOSS-Live tam çift yönlü sesli model",
      "MOSI releases MOSS-Live full-duplex AI with always-on streaming",
    );
    expect(findSameEvent(live, background)).toEqual([]);
  });
});

describe("excerpt", () => {
  it("cümle sınırında keser", () => {
    const text = `${"A".repeat(150)}. ${"B".repeat(200)}`;
    expect(excerpt(text, 240)).toBe(`${"A".repeat(150)}.`);
    expect(excerpt("  kısa   metin ")).toBe("kısa metin");
    expect(excerpt(null)).toBeNull();
    expect(excerpt("kelime ".repeat(60), 40)?.endsWith("…")).toBe(true);
  });
});

const columns: Coverage[] = [
  {
    id: "i1",
    storyId: "s1",
    storySlug: null,
    storyTitle: null,
    sourceName: "TechCrunch",
    url: "https://techcrunch.com/a",
    title: "US Senate passes chip export controls",
    excerpt: "The Senate voted…",
    publishedAt: new Date("2026-12-20T10:00:00Z"),
  },
  {
    id: "i2",
    storyId: "s2",
    storySlug: "abd-senatosu",
    storyTitle: "ABD Senatosu çip kısıtlamalarını onayladı",
    sourceName: "The Register",
    url: "https://theregister.com/b",
    title: "Senate passes chip export restrictions in wake of Nvidia",
    excerpt: null,
    publishedAt: new Date("2026-12-20T08:00:00Z"),
  },
];

describe("firstReporterId", () => {
  it("en erken yayımlayanı seçer", () => {
    expect(firstReporterId(columns)).toBe("i2");
    expect(firstReporterId(columns.map((c) => ({ ...c, publishedAt: null })))).toBeNull();
  });
});

describe("karşılaştırma istemi ve yanıtı", () => {
  it("kaynakları numaralı verir", () => {
    const prompt = buildComparePrompt(columns);
    expect(prompt.input).toContain('<kaynak no="1" ad="TechCrunch"');
    expect(prompt.input).toContain("Başlık: Senate passes chip export restrictions");
    expect(prompt.system_instruction).toContain("Türkçe");
  });

  it("geçerli yanıtı ayrıştırır, uydurma kaynak adını atar", () => {
    const parsed = parseComparison(
      JSON.stringify({
        common: "Senato yeni çip ihracat kurallarını onayladı.",
        angles: [
          { source: "TechCrunch", angle: "Sektöre etkisine odaklanıyor." },
          { source: "Uydurma Haber", angle: "Bu gösterilmemeli." },
        ],
        differences: "",
      }),
      columns,
    );
    expect(parsed).toEqual({
      common: "Senato yeni çip ihracat kurallarını onayladı.",
      angles: [{ source: "TechCrunch", angle: "Sektöre etkisine odaklanıyor." }],
      differences: "",
    });
    expect(parseComparison('```json\n{"common":"x","angles":[]}\n```', columns)?.common).toBe("x");
    expect(parseComparison("bozuk", columns)).toBeNull();
    expect(parseComparison('{"common":""}', columns)).toBeNull();
  });
});
