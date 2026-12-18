import { describe, expect, it } from "vitest";
import { getCompany } from "@bulten/config/companies";
import {
  buildAskPrompt,
  normalizeQuestion,
  parseGroundedAnswer,
} from "@/lib/site/ask-company-core";

describe("şirket sayfası: yapay zekâya sor", () => {
  it("soruyu temizler, çok kısa ya da uzun soruyu reddeder", () => {
    expect(normalizeQuestion("  NVIDIA \n davası  ")).toBe("NVIDIA davası");
    expect(normalizeQuestion("ab")).toBeNull();
    expect(normalizeQuestion("dava")).toBe("dava");
    expect(normalizeQuestion("x".repeat(301))).toBeNull();
    expect(normalizeQuestion(42)).toBeNull();
  });

  it("istemde şirket adı geçer, soru ayrı girdi olarak gider", () => {
    const prompt = buildAskPrompt(getCompany("nvidia")!, "dava ne oldu?");
    expect(prompt.system_instruction).toContain("NVIDIA");
    expect(prompt.input).toBe("dava ne oldu?");
  });

  it("Google Arama destekli yanıttan metni, kaynakları ve önerileri çıkarır", () => {
    const answer = parseGroundedAnswer(
      {
        status: "completed",
        model: "gemini-2.5-flash",
        steps: [
          { type: "google_search_call", arguments: { queries: ["nvidia dava"] } },
          {
            type: "google_search_result",
            result: [{ search_suggestions: "<div>öneri</div>" }],
          },
          {
            type: "model_output",
            content: [
              {
                type: "text",
                text: "NVIDIA'ya açılan dava sürüyor.",
                annotations: [
                  { type: "url_citation", url: "https://a.example/1", title: "reuters.com" },
                  { type: "url_citation", url: "https://a.example/2", title: "reuters.com" },
                  { type: "url_citation", url: "javascript:alert(1)", title: "kötü" },
                  { type: "url_citation", url: "https://b.example/x", title: "" },
                ],
              },
            ],
          },
        ],
      },
      new Date("2026-12-18T12:00:00Z"),
    );
    expect(answer).toEqual({
      text: "NVIDIA'ya açılan dava sürüyor.",
      sources: [
        { title: "reuters.com", url: "https://a.example/1" },
        { title: "b.example", url: "https://b.example/x" },
      ],
      searchSuggestions: "<div>öneri</div>",
      model: "gemini-2.5-flash",
      answeredAt: "2026-12-18T12:00:00.000Z",
      grounded: true,
    });
  });

  it("boş ya da tamamlanmamış yanıtı kabul etmez", () => {
    expect(parseGroundedAnswer({ status: "incomplete", steps: [] })).toBeNull();
    expect(parseGroundedAnswer({ steps: [{ type: "model_output", content: [] }] })).toBeNull();
  });
});
