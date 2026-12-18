import { describe, expect, it } from "vitest";
import { COMPANIES, findCompaniesInText, getCompany, tradingViewSymbol } from "./companies";

describe("şirket profilleri", () => {
  it("slug'lar eşsiz, halka açık şirketlerin SEC numarası var", () => {
    const slugs = COMPANIES.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const company of COMPANIES) {
      expect(company.slug).toMatch(/^[a-z0-9-]+$/);
      expect(company.aliases.length).toBeGreaterThan(0);
      expect(company.leadership.length).toBeGreaterThan(0);
      if (company.status === "public") expect(company.secCik).toBeTypeOf("number");
    }
    expect(getCompany("nvidia")?.ceo).toBe("Jensen Huang");
    expect(getCompany("yok")).toBeUndefined();
  });

  it("haberdeki şirketleri bulur; başlıktaki anma öne geçer", () => {
    const found = findCompaniesInText({
      title: "OpenAI'ın yeni modeli tanıtıldı",
      body: "Model Nvidia çipleriyle eğitildi. ChatGPT kullanıcıları hemen deneyebilecek.",
    });
    expect(found.map((c) => c.slug)).toEqual(["openai", "nvidia"]);
  });

  it("tam kelime arar ve büyük/küçük harfe duyarlıdır", () => {
    expect(findCompaniesInText({ title: "Artificial Intelligence haftası" })).toEqual([]);
    expect(findCompaniesInText({ title: "Bu bir meta analiz çalışması" })).toEqual([]);
    expect(findCompaniesInText({ title: "Intel'in yeni çipi" }).map((c) => c.slug)).toEqual([
      "intel",
    ]);
  });

  it("sınır kadar şirket döner", () => {
    const found = findCompaniesInText({ title: "Google, Microsoft, Meta ve Amazon yarışıyor" }, 2);
    expect(found).toHaveLength(2);
  });
});

describe("TradingView sembolü", () => {
  it("borsa ve koddan sembol üretir", () => {
    expect(tradingViewSymbol(getCompany("nvidia")!)).toBe("NASDAQ:NVDA");
    expect(tradingViewSymbol(getCompany("tsmc")!)).toBe("NYSE:TSM");
    expect(tradingViewSymbol(getCompany("ibm")!)).toBe("NYSE:IBM");
    expect(tradingViewSymbol(getCompany("openai")!)).toBeNull();
    for (const company of COMPANIES.filter((c) => c.status === "public")) {
      expect(tradingViewSymbol(company)).toMatch(/^(NASDAQ|NYSE):[A-Z]+$/);
    }
  });
});
