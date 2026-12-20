/**
 * "Kolay dille anlat" düğmesi: haberin özetini yapay zekâ (Gemini ücretsiz
 * katman) teknik bilgisi olmayan biri için sade bir Türkçeyle yeniden yazar.
 * Sonuç herkes için aynıdır; haber başına bir kez üretilip önbellekte paylaşılır.
 */

/** Önbellekte bulunmayan bir haber için bir ziyaretçinin saatte / günde en çok tetikleyebileceği üretim. */
export const SIMPLIFY_PER_HOUR = 20;
export const SIMPLIFY_PER_DAY = 60;
/** Site genelinde günlük yeni üretim tavanı; Gemini ücretsiz kotası özet üretimine de lazım. */
export const SIMPLIFY_DAILY_TOTAL = 200;

export interface SimplifyInput {
  title: string;
  whatHappened: string;
  whyItMatters: string;
}

export interface SimpleSummary {
  text: string;
  model: string;
  createdAt: string;
}

export function buildSimplifyPrompt(story: SimplifyInput) {
  const system = [
    "Sen Türkçe yayın yapan bir yapay zekâ haber sitesinin editörüsün. Görevin, sana verilen haber özetini teknoloji ya da ekonomi bilgisi olmayan bir okur için çok sade bir Türkçeyle yeniden yazmak.",
    "Kısa cümleler ve günlük kelimeler kullan; 12 yaşındaki birinin anlayacağı gibi anlat.",
    "Teknik terim, kısaltma ya da İngilizce kelime kullanman gerekirse hemen yanında parantez içinde ne demek olduğunu bir iki kelimeyle açıkla.",
    "Gerekirse gündelik hayattan kısa bir benzetme yap.",
    "Yalnız sana verilen bilgiyi kullan; habere yeni bilgi, rakam ya da tahmin ekleme.",
    "Yatırım tavsiyesi verme.",
    "Biçim: önce olanı anlatan 2-4 cümlelik bir paragraf, sonra boş bir satır ve 'Neden önemli?' sorusunu yanıtlayan 1-3 cümlelik ikinci paragraf. Başlık, madde işareti, bağlantı ya da kaynak listesi yazma. Toplam en çok 120 kelime.",
  ].join("\n");
  return {
    system_instruction: system,
    input: [
      `Başlık: ${story.title}`,
      `Ne oldu: ${story.whatHappened}`,
      `Neden önemli: ${story.whyItMatters}`,
    ].join("\n"),
  };
}

/** Model bazen başlık ya da kalın yazı ekler; düz paragraflara indirir. */
export function cleanSimpleText(raw: string): string {
  return raw
    .replace(/\r/g, "")
    .split("\n")
    .map((line) =>
      line
        .trim()
        .replace(/^#+\s*/, "")
        .replace(/\*\*(.+?)\*\*/g, "$1"),
    )
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
