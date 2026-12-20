import { describe, expect, it } from "vitest";
import { buildSimplifyPrompt, cleanSimpleText } from "@/lib/site/simplify-core";

describe("kolay dil düğmesi", () => {
  it("istem haberin başlığını ve iki bölümünü içerir", () => {
    const prompt = buildSimplifyPrompt({
      title: "Yeni model çıktı",
      whatHappened: "Bir şirket yeni bir LLM duyurdu.",
      whyItMatters: "Rekabet artıyor.",
    });
    expect(prompt.input).toBe(
      "Başlık: Yeni model çıktı\nNe oldu: Bir şirket yeni bir LLM duyurdu.\nNeden önemli: Rekabet artıyor.",
    );
    expect(prompt.system_instruction).toContain("sade bir Türkçe");
    expect(prompt.system_instruction).toContain("yeni bilgi");
  });

  it("başlık işaretlerini ve kalın yazıyı temizler, fazla boş satırı daraltır", () => {
    expect(
      cleanSimpleText("## Kısaca\n\n\n\n**Şirket** yeni bir program yaptı.\r\n\nBu önemli.  "),
    ).toBe("Kısaca\n\nŞirket yeni bir program yaptı.\n\nBu önemli.");
  });
});
