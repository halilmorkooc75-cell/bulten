/**
 * Sesli okuma için metin hazırlığı. Tarayıcının ücretsiz konuşma sentezi
 * (Web Speech API) kullanılır; burada yalnız okunacak parçalar üretilir.
 */

export type SpeakableSummary = {
  title: string;
  whatHappened: string;
  whyItMatters: string;
  aiBrief: string | null;
  aiOpinion: string | null;
};

/** "Yapay zekâ görüşü" bölümünün okunacak metni (kısa uyarıyla); yoksa null. */
export function aiSpeech(summary: Pick<SpeakableSummary, "aiBrief" | "aiOpinion">): string | null {
  const ai: string[] = [];
  if (summary.aiBrief) ai.push(`Yapay zekâ ile kısaca: ${summary.aiBrief}`);
  if (summary.aiOpinion) ai.push(`Yapay zekâ yorumu: ${summary.aiOpinion}`);
  if (ai.length === 0) return null;
  return clean(
    `Yapay zekâ görüşü. Bu bölüm yapay zekâ tarafından yazılmıştır ve yatırım tavsiyesi değildir. ${ai.join(" ")}`,
  );
}

/** Tek tek okunabilen bölümler (her birinin yanında küçük 🔊 var). */
export function speechParts(summary: SpeakableSummary) {
  return {
    title: clean(summary.title),
    whatHappened: clean(`Ne oldu? ${summary.whatHappened}`),
    whyItMatters: clean(`Neden önemli? ${summary.whyItMatters}`),
    ai: aiSpeech(summary),
  };
}

/** "Tümünü dinle" okuma sırası: başlık, Ne oldu?, Neden önemli?, Yapay zekâ görüşü. */
export function speechSections(summary: SpeakableSummary): string[] {
  const p = speechParts(summary);
  return [p.title, p.whatHappened, p.whyItMatters, p.ai ?? ""].filter((s) => s.length > 0);
}

const MAX_CHUNK = 220;

/**
 * Bazı tarayıcılar (özellikle Chrome) uzun cümleleri ~15 sn sonra kesiyor;
 * metin cümle cümle, gerekirse virgülden bölünerek kısa parçalara ayrılır.
 */
export function speechChunks(sections: string[], max = MAX_CHUNK): string[] {
  const chunks: string[] = [];
  for (const section of sections) {
    const sentences = section.split(/(?<=[.!?…])\s+(?![a-zçğıöşü])/u);
    let current = "";
    for (const raw of sentences) {
      for (const piece of splitLong(raw.trim(), max)) {
        if (!piece) continue;
        if (current && current.length + piece.length + 1 > max) {
          chunks.push(current);
          current = piece;
        } else {
          current = current ? `${current} ${piece}` : piece;
        }
      }
    }
    if (current) chunks.push(current);
  }
  return chunks;
}

function splitLong(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  const out: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/)) {
    if (current && current.length + word.length + 1 > max) {
      out.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) out.push(current);
  return out;
}

function clean(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** Okumanın vardığı yer: kaçıncı parça ve o parçada kaçıncı karakter. */
export type SpeechPosition = { chunk: number; char: number };

/**
 * Hız değişince okuma baştan değil, o an okunan cümlenin başından sürsün:
 * kalan parçaları döndürür, ilk parça içinde bulunulan cümleden başlar.
 */
export function remainingChunks(chunks: string[], pos: SpeechPosition): string[] {
  const index = Math.min(Math.max(pos.chunk, 0), chunks.length);
  const current = chunks[index];
  if (current === undefined) return [];
  const rest = chunks.slice(index + 1);
  const start = sentenceStart(current, pos.char);
  const head = current.slice(start).trim();
  return head ? [head, ...rest] : rest;
}

/** `char` konumunu içeren cümlenin başlangıcı (yoksa 0). */
function sentenceStart(text: string, char: number): number {
  const limit = Math.min(Math.max(char, 0), text.length);
  let start = 0;
  const re = /[.!?…]+["'”’)]*\s+/g;
  for (let m = re.exec(text); m && m.index + m[0].length <= limit; m = re.exec(text)) {
    start = m.index + m[0].length;
  }
  return start;
}

/** Bilinen Türkçe kadın sesleri (Windows/Edge, Chrome, Apple). */
const FEMALE_VOICES = [
  "emel",
  "yelda",
  "google türkçe",
  "filiz",
  "seda",
  "zeynep",
  "female",
  "kadın",
];
/** Bilinen Türkçe erkek sesleri; kadın sesi yoksa da en sona kalırlar. */
const MALE_VOICES = ["tolga", "ahmet", "cem", "male", "erkek"];

type VoiceLike = { name: string; lang: string; localService?: boolean };

/**
 * Kullanıcı tercihi: kadın sesi. Önce bilinen Türkçe kadın sesi, yoksa erkek
 * olduğu bilinmeyen herhangi bir Türkçe ses, en son erkek ses seçilir.
 */
export function pickTurkishVoice<V extends VoiceLike>(voices: readonly V[]): V | undefined {
  const turkish = voices.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith("tr"));
  const name = (v: V) => v.name.toLocaleLowerCase("tr");
  const has = (v: V, list: string[]) =>
    list.some((n) => name(v).includes(n) && !(n === "male" && name(v).includes("female")));
  const score = (v: V) =>
    (has(v, FEMALE_VOICES) ? 0 : has(v, MALE_VOICES) ? 10 : 4) - quality(v.name);
  return [...turkish].sort((a, b) => score(a) - score(b))[0];
}

/** Seçilen metinden düğme simgelerini ve fazla boşlukları ayıklar. */
export function cleanSelection(text: string): string {
  return clean(text.replace(/[🔊🤖▶■❚↗●]/gu, " "));
}

export function pickEnglishVoice<V extends VoiceLike>(voices: readonly V[]) {
  const list = voices
    .filter((v) => /^en([-_]|$)/i.test(v.lang))
    .sort((a, b) => quality(b.name) - quality(a.name));
  return (
    list.find((v) =>
      /female|sonia|libby|michelle|emma|samantha|zira|aria|jenny|susan|hazel|victoria|karen|serena|ava|google us english/i.test(
        v.name,
      ),
    ) ?? list[0]
  );
}

function quality(name: string) {
  if (/natural|neural|premium/i.test(name)) return 3;
  if (/enhanced|geliştirilmiş|yüksek kaliteli/i.test(name)) return 2;
  return 0;
}

const terms: Record<string, string> = {
  OpenAI: "Opın Ey Ay",
  ChatGPT: "Çet Ci Pi Ti",
  GPT: "Ci Pi Ti",
  Gemini: "Ceminay",
  Claude: "Klod",
  NVIDIA: "Envidya",
  Google: "Gugıl",
  Microsoft: "Maykrosoft",
  AI: "Ey Ay",
  GPU: "Ci Pi Yu",
  API: "Ey Pi Ay",
  LLM: "El El Em",
  AWS: "Ey Dabılyu Es",
  GitHub: "Git Hab",
  Apple: "Epıl",
  iPhone: "Ayfon",
  YouTube: "Yutub",
  Anthropic: "Entropik",
  CPU: "Si Pi Yu",
  USB: "Yu Es Bi",
  CEO: "Si İ O",
  SaaS: "Sas",
  Chatbot: "Çetbot",
  LinkedIn: "Linkt İn",
  JSON: "Ceyson",
  Python: "Payton",
  Android: "Android",
  Windows: "Vindovs",
  Chrome: "Krom",
  TensorFlow: "Tensır Flov",
  Machine: "Mişın",
  Learning: "Lörning",
};
export function narration(text: string, en: boolean) {
  const cleanText = text
    .replace(/https?:\/\/([^/\s]+)[^\s]*/gi, (_, host: string) => host.replace(/^www\./, ""))
    .replace(/\s+[—–]\s+/g, ", ");
  if (en)
    return cleanText
      .replace(/ChatGPT/g, "Chat G P T")
      .replace(/OpenAI/g, "Open A I")
      .replace(/\b(GPT|LLM|GPU|API|AI|CPU|AWS)\b/g, (w) => w.split("").join(" "))
      .replace(/T-(?=\d)/g, "T ");
  return cleanText
    .replace(
      /\b(ChatGPT|GPT)[- ](\d+)(?:\.(\d+))?/g,
      (_, name: string, major: string, minor?: string) =>
        terms[name] + " " + major + (minor ? " nokta " + minor : ""),
    )
    .replace(/(?<![\p{L}\d])[A-Za-z]+(?![\p{L}\d])/gu, (word) =>
      Object.hasOwn(terms, word) ? terms[word]! : word,
    )
    .replace(/%(\d+(?:[,.]\d+)?)/g, "yüzde $1");
}
