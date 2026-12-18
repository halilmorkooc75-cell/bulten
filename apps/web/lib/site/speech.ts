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

/** Okuma sırası: başlık, Ne oldu?, Neden önemli?, Yapay zekâ görüşü. */
export function speechSections(summary: SpeakableSummary): string[] {
  const sections = [
    summary.title,
    `Ne oldu? ${summary.whatHappened}`,
    `Neden önemli? ${summary.whyItMatters}`,
  ];
  const ai: string[] = [];
  if (summary.aiBrief) ai.push(`Yapay zekâ ile kısaca: ${summary.aiBrief}`);
  if (summary.aiOpinion) ai.push(`Yapay zekâ yorumu: ${summary.aiOpinion}`);
  if (ai.length > 0) {
    sections.push(
      `Yapay zekâ görüşü. Bu bölüm yapay zekâ tarafından yazılmıştır ve yatırım tavsiyesi değildir. ${ai.join(" ")}`,
    );
  }
  return sections.map(clean).filter((s) => s.length > 0);
}

const MAX_CHUNK = 220;

/**
 * Bazı tarayıcılar (özellikle Chrome) uzun cümleleri ~15 sn sonra kesiyor;
 * metin cümle cümle, gerekirse virgülden bölünerek kısa parçalara ayrılır.
 */
export function speechChunks(sections: string[], max = MAX_CHUNK): string[] {
  const chunks: string[] = [];
  for (const section of sections) {
    const sentences = section.match(/[^.!?…]+[.!?…]*["'”’)]*\s*/g) ?? [section];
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
