/**
 * Modelin verdiği şirket duygu puanlarını temizler: adı boş olanları atar,
 * puanı -2 … +2 aralığına yuvarlar, aynı şirketi bir kez tutar, en çok 4 şirket.
 */
export function cleanSentiments(
  raw: ({ name: string; score: number } | null)[] | null | undefined,
): { name: string; score: number }[] {
  const seen = new Set<string>();
  const out: { name: string; score: number }[] = [];
  for (const item of raw ?? []) {
    if (!item) continue;
    const name = item.name.trim().slice(0, 60);
    const key = name.toLowerCase();
    if (!name || !Number.isFinite(item.score) || seen.has(key)) continue;
    seen.add(key);
    out.push({ name, score: Math.min(Math.max(Math.round(item.score), -2), 2) });
    if (out.length === 4) break;
  }
  return out;
}
