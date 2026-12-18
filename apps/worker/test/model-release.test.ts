import { describe, expect, it } from "vitest";
import { cleanModelRelease } from "../src/ai/model-release";

describe("haberden model çıkışı", () => {
  it("bilinmeyen şirketi ve boş adı atar", () => {
    expect(cleanModelRelease(null)).toBeNull();
    expect(cleanModelRelease({ company: "bilinmeyen", model: "X", status: "released" })).toBeNull();
    expect(cleanModelRelease({ company: "openai", model: "  ", status: "released" })).toBeNull();
  });

  it("geçersiz günü boşaltır, zaman ifadesini korur", () => {
    expect(
      cleanModelRelease({
        company: "nvidia",
        model: " Nemotron 5 ",
        status: "announced",
        date: "2027 başı",
        expected: "2027 başı",
      }),
    ).toEqual({
      company: "nvidia",
      model: "Nemotron 5",
      status: "announced",
      date: null,
      expected: "2027 başı",
    });
    expect(
      cleanModelRelease({
        company: "openai",
        model: "GPT-7",
        status: "released",
        date: "2027-01-10",
      })?.date,
    ).toBe("2027-01-10");
  });
});
