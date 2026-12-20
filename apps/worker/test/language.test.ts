import { describe, expect, it } from "vitest";
import { cardHasForeignScript, hasForeignScript } from "../src/ai/language";

describe("hasForeignScript", () => {
  it("detects Korean, Chinese and Japanese text", () => {
    expect(hasForeignScript("부산시, 공무원 개발 AI 서비스로 행정 혁신 추진")).toBe(true);
    expect(hasForeignScript("百度发布新模型")).toBe(true);
    expect(hasForeignScript("ソフトバンクが新しいAIを発表")).toBe(true);
  });

  it("accepts Turkish text and a few original-script characters", () => {
    expect(hasForeignScript("Çin'de yapay zekâ çipi ihracatı İstanbul'u şaşırttı")).toBe(false);
    expect(hasForeignScript("Alibaba (阿里) yeni modelini duyurdu")).toBe(false);
    expect(hasForeignScript(null)).toBe(false);
  });
});

describe("cardHasForeignScript", () => {
  const card = { title: "Başlık", whatHappened: "Ne oldu.", whyItMatters: "Neden önemli." };

  it("allows no foreign characters in the title", () => {
    expect(cardHasForeignScript(card)).toBe(false);
    expect(cardHasForeignScript({ ...card, title: "Amkor Korea 송도 tesisi" })).toBe(true);
  });

  it("flags a body left in the source language", () => {
    expect(
      cardHasForeignScript({
        ...card,
        whatHappened: "Amkor'un 송도공장 테스트동 준공식이 개최되었습니다.",
      }),
    ).toBe(true);
  });
});
