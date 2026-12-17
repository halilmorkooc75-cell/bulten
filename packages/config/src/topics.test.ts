import { describe, expect, it } from "vitest";
import { foldText, matchesFilter, parseKeywords } from "./topics";

const story = (text: string, categories: string[] = []) => ({ text, categories });

describe("konu filtresi", () => {
  it("Türkçe harfleri ve aksanları sadeleştirir", () => {
    expect(foldText("Yapay Zekâ İLE ışık, ŞİMDİ!")).toBe("yapay zeka ile isik simdi");
  });

  it("anahtar kelimeleri ayırır, temizler ve tekrarları atar", () => {
    expect(parseKeywords(" ChatGPT, claude ;Claude\n yapay   zekâ, a, ")).toEqual([
      "chatgpt",
      "claude",
      "yapay zekâ",
    ]);
  });

  it("filtre yoksa her haber uyar", () => {
    expect(matchesFilter(story("Herhangi bir haber"), { keywords: [], categories: [] })).toBe(true);
  });

  it("anahtar kelimeyi büyük/küçük harf ve ek fark etmeden bulur", () => {
    const filter = { keywords: ["chatgpt", "claude"], categories: [] };
    expect(matchesFilter(story("OpenAI, ChatGPT'ye yeni özellik ekledi"), filter)).toBe(true);
    expect(matchesFilter(story("Anthropic, Claude'un yeni sürümünü duyurdu"), filter)).toBe(true);
    expect(matchesFilter(story("Google Gemini güncellendi"), filter)).toBe(false);
  });

  it("kelimenin ortasında eşleşmez", () => {
    expect(matchesFilter(story("He said it was fine"), { keywords: ["ai"], categories: [] })).toBe(
      false,
    );
    expect(matchesFilter(story("Yeni AI çipi"), { keywords: ["ai"], categories: [] })).toBe(true);
  });

  it("çok kelimeli ve Türkçe karakterli anahtar kelime", () => {
    const filter = { keywords: ["yapay zeka"], categories: [] };
    expect(matchesFilter(story("Yapay zekâ yasası Meclis'te"), filter)).toBe(true);
  });

  it("kategori seçiliyse o kategorideki haber uyar", () => {
    const filter = { keywords: ["claude"], categories: ["acik-kaynak"] };
    expect(matchesFilter(story("Yeni bir model", ["acik-kaynak"]), filter)).toBe(true);
    expect(matchesFilter(story("Yeni bir model", ["llm"]), filter)).toBe(false);
  });
});
