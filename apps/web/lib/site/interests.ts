/**
 * Okunan konuların sayacı: `bulten_ilgi` çerezi, yalnız üyenin kendi
 * tarayıcısında durur. Yalnız kategori adları ve kaçar kez okunduğu tutulur;
 * hangi haberin okunduğu tutulmaz. Hem tarayıcıda hem sunucuda kullanılır,
 * bu yüzden başka modül içe aktarmaz.
 */

export const INTEREST_COOKIE = "bulten_ilgi";
/** Çerez bu değerdeyse okuma geçmişi hiç tutulmaz ve kullanılmaz. */
export const INTEREST_OFF = "kapali";
export const INTEREST_MAX_AGE = 60 * 60 * 24 * 180;
const MAX_CATEGORIES = 12;
/** Toplam bu sayıyı geçince sayılar yarıya iner: eski okumalar zamanla etkisini kaybeder. */
const DECAY_TOTAL = 60;

export type Interests = Record<string, number>;

const SLUG = /^[a-z0-9-]{1,40}$/;

/** "llm:5,donanim:2" → { llm: 5, donanim: 2 }. Bozuk parçalar atlanır. */
export function parseInterests(raw: string | undefined | null): Interests {
  const result: Interests = {};
  if (!raw || raw === INTEREST_OFF) return result;
  for (const part of raw.split(",").slice(0, MAX_CATEGORIES)) {
    const [slug, count] = part.split(":");
    const n = Number(count);
    if (slug && SLUG.test(slug) && Number.isInteger(n) && n > 0) result[slug] = Math.min(n, 999);
  }
  return result;
}

export function serializeInterests(interests: Interests): string {
  return Object.entries(interests)
    .filter(([slug, n]) => SLUG.test(slug) && n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, MAX_CATEGORIES)
    .map(([slug, n]) => `${slug}:${n}`)
    .join(",");
}

/** Okunan haberin kategorilerini sayar; toplam büyüyünce eski okumaları yarıya indirir. */
export function addReading(interests: Interests, categories: string[]): Interests {
  const next: Interests = { ...interests };
  for (const slug of new Set(categories)) {
    if (SLUG.test(slug)) next[slug] = (next[slug] ?? 0) + 1;
  }
  const total = Object.values(next).reduce((a, b) => a + b, 0);
  if (total > DECAY_TOTAL) {
    for (const slug of Object.keys(next)) {
      const halved = Math.floor(next[slug]! / 2);
      if (halved > 0) next[slug] = halved;
      else delete next[slug];
    }
  }
  return parseInterests(serializeInterests(next));
}
