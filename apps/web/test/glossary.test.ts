import { describe, expect, it } from "vitest";
import { GLOSSARY, splitGlossary } from "@/lib/site/glossary";

const marked = (text: string, lang: "tr" | "en" = "tr") =>
  splitGlossary(text, lang)
    .filter((p) => typeof p !== "string")
    .map((p) => (typeof p === "string" ? p : `${p.entry.slug}:${p.text}`));

describe("splitGlossary", () => {
  it("Türkçe eklerle terimleri bulur, metni bozmaz", () => {
    const text = "Yeni LLM'ler GPU'larda çalışıyor ve halüsinasyonları azaltıyor.";
    expect(marked(text)).toEqual(["llm:LLM", "gpu:GPU", "halusinasyon:halüsinasyonları"]);
    expect(
      splitGlossary(text, "tr")
        .map((p) => (typeof p === "string" ? p : p.text))
        .join(""),
    ).toBe(text);
  });

  it("her terimi yalnız ilk geçtiği yerde işaretler", () => {
    expect(marked("GPU fiyatı arttı, GPU talebi sürüyor.")).toEqual(["gpu:GPU"]);
  });

  it("kısaltmaları büyük harfe duyarlı, kelime sınırıyla arar", () => {
    expect(marked("Moe ve gpu ile GPUS, LLMX")).toEqual([]);
    expect(marked("Ragnar ajans kurdu")).toEqual([]);
  });

  it("cümle başındaki Türkçe büyük İ harfini tanır", () => {
    expect(marked("İnce ayar yapılan model Büyük Dil Modeli sayılır.")).toEqual([
      "ince-ayar:İnce ayar",
      "llm:Büyük Dil Modeli",
    ]);
  });

  it("İngilizce metinde İngilizce biçimleri arar", () => {
    expect(marked("Nvidia GPUs power large language models and AI agents.", "en")).toEqual([
      "gpu:GPUs",
      "llm:large language models",
      "ajan:AI agents",
    ]);
  });

  it("her terimin iki dilde içeriği ve benzersiz adresi var", () => {
    const slugs = new Set(GLOSSARY.map((e) => e.slug));
    expect(slugs.size).toBe(GLOSSARY.length);
    for (const e of GLOSSARY) {
      for (const lang of ["tr", "en"] as const) {
        expect(e.term[lang] && e.short[lang] && e.long[lang]).toBeTruthy();
        expect(e.match[lang].length).toBeGreaterThan(0);
      }
    }
  });
});
