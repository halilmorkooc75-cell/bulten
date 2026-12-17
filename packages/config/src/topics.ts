/**
 * Anlık haber aboneliğinin konu filtresi. Abone "chatgpt, claude" gibi
 * anahtar kelimeler ve/veya site kategorileri seçer; yeni yayınlanan bir
 * haber bunlardan en az birine uyarsa e-postayla gönderilir. Hiç filtre
 * seçilmemişse bütün haberler gider.
 */

export const MAX_KEYWORDS = 20;
export const MIN_KEYWORD_LENGTH = 2;
export const MAX_KEYWORD_LENGTH = 40;

/**
 * Karşılaştırma için metni sadeleştirir: küçük harf (Türkçe kurallarıyla),
 * aksan ve Türkçe harfler düz harfe ("zekâ" → "zeka", "ı/İ" → "i", "ş" → "s"),
 * harf ve rakam dışındaki her şey boşluk.
 */
export function foldText(text: string): string {
  return text
    .toLocaleLowerCase("tr")
    .replaceAll("ı", "i")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * Formdan gelen "chatgpt, Claude; yapay zekâ" gibi metni anahtar kelime
 * listesine çevirir. Virgül, noktalı virgül ve satır sonu ayırıcıdır.
 */
export function parseKeywords(input: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of input.split(/[,;\n]+/)) {
    const keyword = part.trim().replace(/\s+/g, " ").toLocaleLowerCase("tr");
    const folded = foldText(keyword);
    if (folded.length < MIN_KEYWORD_LENGTH || keyword.length > MAX_KEYWORD_LENGTH) continue;
    if (seen.has(folded)) continue;
    seen.add(folded);
    result.push(keyword);
    if (result.length >= MAX_KEYWORDS) break;
  }
  return result;
}

export interface TopicFilter {
  keywords: string[];
  /** Kategori (etiket) slug'ları. */
  categories: string[];
}

export interface FilterableStory {
  /** Başlık ve özet metinleri. */
  text: string;
  /** Haberin kategori slug'ları. */
  categories: string[];
}

export function hasFilter(filter: TopicFilter): boolean {
  return filter.keywords.length > 0 || filter.categories.length > 0;
}

/**
 * Haber filtreye uyuyor mu. Anahtar kelime bir kelimenin başında aranır:
 * "claude" kelimesi "Claude'un" ile eşleşir ama "ai" kelimesi "said" ile
 * eşleşmez.
 */
export function matchesFilter(story: FilterableStory, filter: TopicFilter): boolean {
  if (!hasFilter(filter)) return true;
  if (filter.categories.some((slug) => story.categories.includes(slug))) return true;
  const haystack = ` ${foldText(story.text)}`;
  return filter.keywords.some((keyword) => {
    const needle = foldText(keyword);
    return needle.length > 0 && haystack.includes(` ${needle}`);
  });
}
