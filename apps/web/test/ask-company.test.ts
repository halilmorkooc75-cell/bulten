import { describe, expect, it } from "vitest";
import { getCompany } from "@bulten/config/companies";
import {
  buildAskPrompt,
  buildNewsQuery,
  extractText,
  normalizeQuestion,
  parseNewsResults,
  parseWikipediaResults,
} from "@/lib/site/ask-company-core";

const nvidia = getCompany("nvidia")!;

describe("şirket sayfası: yapay zekâya sor", () => {
  it("soruyu temizler, çok kısa ya da uzun soruyu reddeder", () => {
    expect(normalizeQuestion("  NVIDIA \n davası  ")).toBe("NVIDIA davası");
    expect(normalizeQuestion("ab")).toBeNull();
    expect(normalizeQuestion("dava")).toBe("dava");
    expect(normalizeQuestion("x".repeat(301))).toBeNull();
    expect(normalizeQuestion(42)).toBeNull();
  });

  it("haber sorgusu şirket adını tırnakla ekler, kısa ve tekrar eden kelimeleri atar", () => {
    expect(buildNewsQuery(nvidia, '{"keywords": "lawsuit NVIDIA antitrust ai"}')).toBe(
      '"NVIDIA" lawsuit antitrust',
    );
    expect(buildNewsQuery(nvidia, "bozuk")).toBe('"NVIDIA"');
  });

  it("GDELT sonuçlarını ayrıştırır, tekrarları ve bozuk bağlantıları atar", () => {
    const news = parseNewsResults({
      articles: [
        {
          url: "http://a.example/1",
          title: "Nvidia  sued",
          domain: "a.example",
          seendate: "20261216T211500Z",
        },
        { url: "https://b.example/2", title: "nvidia sued", domain: "b.example" },
        { url: "javascript:alert(1)", title: "kötü" },
        { url: "https://c.example/3", title: "Probe opened", domain: "c.example" },
      ],
    });
    expect(news).toEqual([
      { title: "Nvidia sued", url: "https://a.example/1", domain: "a.example", date: "2026-12-16" },
      { title: "Probe opened", url: "https://c.example/3", domain: "c.example", date: undefined },
    ]);
    expect(parseNewsResults("hata metni")).toEqual([]);
  });

  it("Vikipedi sonuçlarını bağlantı ve temiz alıntıyla verir", () => {
    expect(
      parseWikipediaResults({
        query: {
          search: [
            {
              title: "Nvidia v. Smith",
              snippet: 'A <span class="x">lawsuit</span> &quot;case&quot;',
            },
          ],
        },
      }),
    ).toEqual([
      {
        title: "Nvidia v. Smith (Wikipedia)",
        url: "https://en.wikipedia.org/wiki/Nvidia_v._Smith",
        domain: "en.wikipedia.org",
        snippet: 'A lawsuit "case"',
      },
    ]);
    expect(parseWikipediaResults({})).toEqual([]);
  });

  it("istemde haberler numaralı verilir, haber yoksa uyarı talimatı", () => {
    const withNews = buildAskPrompt(nvidia, "dava ne oldu?", [
      { title: "Nvidia sued", url: "https://a.example/1", domain: "a.example", date: "2026-12-16" },
    ]);
    expect(withNews.input).toContain("[1] Nvidia sued (a.example, 2026-12-16)");
    expect(withNews.input).toContain("Soru: dava ne oldu?");
    const without = buildAskPrompt(nvidia, "dava ne oldu?", []);
    expect(without.input).toBe("dava ne oldu?");
    expect(without.system_instruction).toContain("haber bulunamadı");
  });

  it("model yanıtından metni çıkarır, boş/tamamlanmamışı reddeder", () => {
    expect(
      extractText({
        status: "completed",
        model: "gemini-3.5-flash-lite",
        steps: [{ type: "model_output", content: [{ type: "text", text: " Yanıt [1]. " }] }],
      }),
    ).toEqual({ text: "Yanıt [1].", model: "gemini-3.5-flash-lite" });
    expect(extractText({ status: "incomplete", steps: [] })).toBeNull();
    expect(extractText({ steps: [{ type: "model_output", content: [] }] })).toBeNull();
  });
});
