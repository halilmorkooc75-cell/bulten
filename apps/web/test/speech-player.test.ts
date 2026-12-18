import { afterEach, expect, it, vi } from "vitest";
import { speakSections, stopSpeech, toggleSpeech } from "@/lib/site/speech-player";
import { speechParts } from "@/lib/site/speech";
afterEach(() => {
  stopSpeech();
  vi.unstubAllGlobals();
});
function setup(lang: string) {
  const synth = {
    cancel: vi.fn(),
    speak: vi.fn(),
    getVoices: () => [
      { name: "Emel", lang: "tr-TR" },
      { name: "Zira", lang: "en-US" },
    ],
  };
  vi.stubGlobal("window", { speechSynthesis: synth });
  vi.stubGlobal("document", { documentElement: { lang } });
  vi.stubGlobal(
    "SpeechSynthesisUtterance",
    class {
      constructor(public text: string) {}
    },
  );
  return synth;
}
it("yalnızca istenen haber bölümünü okur", () => {
  const synth = setup("tr");
  const parts = speechParts({
    title: "Başlık",
    whatHappened: "Yeni duyuru.",
    whyItMatters: "Maliyet düştü.",
    aiBrief: null,
    aiOpinion: null,
  });
  toggleSpeech("why", [parts.whyItMatters]);
  expect(synth.speak.mock.calls.map(([u]) => u.text).join(" ")).toBe(
    "Neden önemli? Maliyet düştü.",
  );
});
it("İngilizce seçimde ek metin veya ikinci çeviri olmadan kadın sesini kullanır", () => {
  const synth = setup("en");
  speakSections("secim", ["Only this sentence."], true);
  expect(synth.speak).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      text: "Only this sentence.",
      lang: "en-US",
      voice: expect.objectContaining({ name: "Zira" }),
    }),
  );
});

it("İngilizce bölüm komutu çevrilmiş metni İngilizce okur", async () => {
  const synth = setup("en");
  toggleSpeech("section", ["Ne oldu? Haberler"]);
  await vi.waitFor(() =>
    expect(synth.speak).toHaveBeenCalledWith(
      expect.objectContaining({ lang: "en-US", text: "News" }),
    ),
  );
});
