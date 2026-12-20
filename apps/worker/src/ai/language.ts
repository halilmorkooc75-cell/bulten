/**
 * Asya kaynaklarının bir kısmı (ör. BusinessKorea) zaman zaman Çince, Korece
 * ya da Japonca metin yayınlar ve model bunları bazen çevirmeden döndürür.
 * Bu karakterler bir Türkçe kartta yer almamalı.
 */
const CJK_RANGES = "\u3040-\u30ff\u3130-\u318f\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af\uf900-\ufaff";

/** Postgres düzenli ifadesi (`~`) olarak da kullanılabilen karakter sınıfı. */
export const FOREIGN_SCRIPT_PATTERN = `[${CJK_RANGES}]`;

const FOREIGN_SCRIPT_RE = new RegExp(FOREIGN_SCRIPT_PATTERN, "g");

/**
 * Metin Çince/Japonca/Korece karakterlerle yazılmışsa true döner. Bir şirket
 * adının özgün yazımı gibi tek tük karakterlere izin verilir.
 */
export function hasForeignScript(text: string | null | undefined, maxAllowed = 3): boolean {
  if (!text) return false;
  return (text.match(FOREIGN_SCRIPT_RE)?.length ?? 0) > maxAllowed;
}

/** Kartın başlık ya da gövdesinde çevrilmemiş Asya dili metni var mı? */
export function cardHasForeignScript(card: {
  title: string;
  whatHappened: string;
  whyItMatters: string;
  aiBrief?: string | null;
  aiOpinion?: string | null;
}): boolean {
  return (
    hasForeignScript(card.title, 0) ||
    [card.whatHappened, card.whyItMatters, card.aiBrief, card.aiOpinion].some((t) =>
      hasForeignScript(t),
    )
  );
}
