import { describe, expect, it } from "vitest";
import {
  narration,
  pickEnglishVoice,
  cleanSelection,
  pickTurkishVoice,
  remainingChunks,
  speechChunks,
  speechSections,
} from "@/lib/site/speech";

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

describe("hız değişince kaldığı yerden sürme", () => {
  const chunks = ["Başlık", "Bir. İki cümle burada. Üç.", "Dört."];

  it("okunan cümlenin başından devam eder, öncekileri atlar", () => {
    // "İki cümle burada." içinde bir kelimedeyken
    const char = chunks[1]!.indexOf("burada");
    expect(remainingChunks(chunks, { chunk: 1, char })).toEqual(["İki cümle burada. Üç.", "Dört."]);
  });

  it("kelime bilgisi yoksa parçanın başından sürer", () => {
    expect(remainingChunks(chunks, { chunk: 2, char: 0 })).toEqual(["Dört."]);
  });

  it("okuma bitmişse boş döner", () => {
    expect(remainingChunks(chunks, { chunk: 3, char: 0 })).toEqual([]);
  });
});

describe("ses seçimi", () => {
  const v = (name: string, lang = "tr-TR") => ({ name, lang });

  it("Türkçe kadın sesini erkek sesine tercih eder", () => {
    const voices = [
      v("Microsoft Tolga - Turkish (Turkey)"),
      v("Google US English", "en-US"),
      v("Microsoft Emel Online (Natural) - Turkish (Turkey)"),
    ];
    expect(pickTurkishVoice(voices)?.name).toContain("Emel");
    expect(pickTurkishVoice([v("Cem"), v("Yelda")])?.name).toBe("Yelda");
    expect(pickTurkishVoice([v("Tolga"), v("Google Türkçe")])?.name).toBe("Google Türkçe");
  });

  it("kadın sesi yoksa bilinmeyen Türkçe sesi, o da yoksa erkek sesi seçer", () => {
    expect(pickTurkishVoice([v("Tolga"), v("tr-tr-x-abc-local", "tr_TR")])?.name).toBe(
      "tr-tr-x-abc-local",
    );
    expect(pickTurkishVoice([v("Tolga")])?.name).toBe("Tolga");
    expect(pickTurkishVoice([v("Samantha", "en-US")])).toBeUndefined();
  });
});

it("İngilizce kadın sesi varsa onu seçer", () => {
  expect(
    pickEnglishVoice([
      { name: "Emel", lang: "tr-TR" },
      { name: "David", lang: "en-US" },
      { name: "Zira", lang: "en-US" },
    ])?.name,
  ).toBe("Zira");
  expect(pickEnglishVoice([{ name: "Emel", lang: "tr-TR" }])).toBeUndefined();
});
it("seçilen bölümde simgeleri okumaz", () => {
  expect(cleanSelection("🔊  Model takvimi")).toBe("Model takvimi");
});

it("model sürümlerini bölmeden okur", () => {
  expect(speechChunks(["GPT-5.5 çıktı."])).toEqual(["GPT-5.5 çıktı."]);
  expect(narration("GPT-5.5 %30", false)).toBe("Ci Pi Ti 5 nokta 5 yüzde 30");
});
it("doğal kadın sesine öncelik verir", () => {
  expect(
    pickTurkishVoice([
      { name: "Yelda", lang: "tr-TR" },
      { name: "Emel Natural", lang: "tr-TR" },
    ])?.name,
  ).toBe("Emel Natural");
  expect(
    pickEnglishVoice([
      { name: "Zira", lang: "en-US" },
      { name: "Jenny Neural", lang: "en-US" },
    ])?.name,
  ).toBe("Jenny Neural");
});

it("haberlerde teknolojik adları ve kısaltmaları seslendirir", () => {
  expect(narration("GitHub ve AWS", false)).toBe("Git Hab ve Ey Dabılyu Es");
  expect(narration("ChatGPT-5.5 by OpenAI", true)).toBe("Chat G P T 5.5 by Open A I");
  expect(narration("Bilgi işlem", false)).toBe("Bilgi işlem");
});
