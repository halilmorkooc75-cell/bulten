import { findCompaniesInText } from "@bulten/config/companies";
import { foldText } from "@bulten/config/topics";
import type { Interests } from "./interests";

/**
 * "Senin için" kişisel haber sırası.
 *
 * Sinyaller (az veriyle):
 * - Takip edilen şirketler ve abonelikte seçilen konular / anahtar kelimeler
 *   (zaten hesapta duruyor, yeni veri yok).
 * - Okunan konular: üyenin açtığı haberlerin KATEGORİLERİ, yalnız kendi
 *   tarayıcısındaki `bulten_ilgi` çerezinde sayılır. Hangi haberin okunduğu
 *   tutulmaz; sunucu çerezi yalnız sırayı hesaplarken okur, kaydetmez.
 */

export interface Profile {
  /** Takip edilen şirket slug'ları. */
  companies: string[];
  /** Abonelikte seçilen konu slug'ları. */
  categories: string[];
  keywords: string[];
  interests: Interests;
}

export interface RankableStory {
  title: string;
  body: string;
  categories: { slug: string; name: string }[];
  importanceScore: number;
  publishedAt: Date;
}

export interface Ranked<T> {
  story: T;
  score: number;
  /** Kartın üstünde "Neden?" diye gösterilen kısa gerekçeler. */
  reasons: string[];
}

export function hasSignals(profile: Profile): boolean {
  return (
    profile.companies.length > 0 ||
    profile.categories.length > 0 ||
    profile.keywords.length > 0 ||
    Object.keys(profile.interests).length > 0
  );
}

/** Haberin bu üyeye ne kadar uyduğu (0 = hiç) ve neden. Tazelik ve önem burada yok. */
export function relevance(
  story: Pick<RankableStory, "title" | "body" | "categories">,
  profile: Profile,
): { score: number; reasons: string[] } {
  let score = 0;
  const reasons: string[] = [];

  if (profile.companies.length > 0) {
    const followed = findCompaniesInText({ title: story.title, body: story.body }, 50).filter(
      (company) => profile.companies.includes(company.slug),
    );
    score += Math.min(followed.length, 2) * 3;
    for (const company of followed.slice(0, 2)) reasons.push(`${company.name} takipte`);
  }

  const picked = story.categories.find((c) => profile.categories.includes(c.slug));
  if (picked) {
    score += 2;
    reasons.push(`Konunuz: ${picked.name}`);
  }

  if (profile.keywords.length > 0) {
    const haystack = ` ${foldText(`${story.title} ${story.body}`)}`;
    const keyword = profile.keywords.find((k) => {
      const needle = foldText(k);
      return needle.length > 0 && haystack.includes(` ${needle}`);
    });
    if (keyword) {
      score += 2;
      reasons.push(`“${keyword}” geçiyor`);
    }
  }

  const total = Object.values(profile.interests).reduce((a, b) => a + b, 0);
  if (total > 0) {
    let best: { name: string; share: number } | undefined;
    for (const category of story.categories) {
      const share = (profile.interests[category.slug] ?? 0) / total;
      if (share > 0 && (!best || share > best.share)) best = { name: category.name, share };
    }
    // Okuma sayısı azken tek bir haber sırayı altüst etmesin.
    if (best && total >= 3) {
      score += Math.min(2, best.share * 4);
      if (best.share >= 0.15) reasons.push(`Sık okuduğunuz: ${best.name}`);
    }
  }

  return { score, reasons: [...new Set(reasons)] };
}

/**
 * Kişisel sıra: uyum puanı + haberin önemi, tazeliğe göre azalır (bir günlük
 * haber yarı ağırlıkta). Uyumu olmayan haberler `others`'a, önem sırasıyla düşer.
 */
export function rankForYou<T extends RankableStory>(
  stories: T[],
  profile: Profile,
  now = new Date(),
): { picks: Ranked<T>[]; others: T[] } {
  // Önem puanının ölçeği değişebilir; adaylar içindeki sırası 0–1 arasına çevrilir.
  const byImportance = [...stories].sort((a, b) => a.importanceScore - b.importanceScore);
  const importanceRank = new Map<T, number>();
  byImportance.forEach((story, i) =>
    importanceRank.set(story, stories.length > 1 ? i / (stories.length - 1) : 1),
  );

  const picks: Ranked<T>[] = [];
  const others: T[] = [];
  for (const story of stories) {
    const { score, reasons } = relevance(story, profile);
    if (score <= 0) {
      others.push(story);
      continue;
    }
    const ageHours = Math.max(0, (now.getTime() - story.publishedAt.getTime()) / 3_600_000);
    const freshness = 1 / (1 + ageHours / 24);
    picks.push({ story, reasons, score: (score + importanceRank.get(story)!) * freshness });
  }
  picks.sort((a, b) => b.score - a.score);
  others.sort(
    (a, b) =>
      importanceRank.get(b)! - importanceRank.get(a)! ||
      b.publishedAt.getTime() - a.publishedAt.getTime(),
  );
  return { picks, others };
}
