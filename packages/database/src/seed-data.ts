import type { Database } from "./client";
import { sources, tags } from "./schema";

type NewSource = typeof sources.$inferInsert;
type NewTag = typeof tags.$inferInsert;

/** Sitedeki filtre çubuğunda görünen ana kategoriler. */
export const CATEGORY_SEED: NewTag[] = [
  { slug: "llm", name: "LLM", isCategory: true, sortOrder: 1 },
  { slug: "gorsel-video-ai", name: "Görsel/Video AI", isCategory: true, sortOrder: 2 },
  { slug: "acik-kaynak", name: "Açık Kaynak", isCategory: true, sortOrder: 3 },
  { slug: "arastirma", name: "Araştırma", isCategory: true, sortOrder: 4 },
  { slug: "araclar", name: "Araçlar", isCategory: true, sortOrder: 5 },
  { slug: "diger", name: "Diğer", isCategory: true, sortOrder: 99 },
];

/**
 * Başlangıç kaynak listesi. Adresler Aralık 2026'da gerçek isteklerle denendi;
 * çalışmayanlar `isActive: false` ile kapalı başlar.
 */
export const SOURCE_SEED: NewSource[] = [
  // Editörün admin panelinden elle eklediği haberler bu kaynağa bağlanır.
  {
    slug: "editor",
    name: "Editör",
    type: "manual",
    url: "manual://editor",
    trustScore: 80,
  },
  // Resmi duyurular ve araştırma laboratuvarları
  {
    slug: "openai-news",
    name: "OpenAI News",
    type: "rss",
    url: "https://openai.com/news/rss.xml",
    trustScore: 90,
  },
  {
    slug: "google-deepmind",
    name: "Google DeepMind Blog",
    type: "rss",
    url: "https://deepmind.google/blog/rss.xml",
    trustScore: 90,
  },
  {
    slug: "google-research",
    name: "Google Research Blog",
    type: "rss",
    url: "https://research.google/blog/rss/",
    trustScore: 85,
  },
  {
    slug: "microsoft-research",
    name: "Microsoft Research Blog",
    type: "rss",
    url: "https://www.microsoft.com/en-us/research/feed/",
    trustScore: 80,
  },
  {
    slug: "huggingface-blog",
    name: "Hugging Face Blog",
    type: "rss",
    url: "https://huggingface.co/blog/feed.xml",
    trustScore: 85,
  },
  {
    slug: "nvidia-developer",
    name: "NVIDIA Developer Blog",
    type: "rss",
    url: "https://developer.nvidia.com/blog/feed",
    trustScore: 75,
  },
  {
    slug: "aws-ml-blog",
    name: "AWS Machine Learning Blog",
    type: "rss",
    url: "https://aws.amazon.com/blogs/machine-learning/feed/",
    trustScore: 70,
  },
  // Teknoloji basını
  {
    slug: "mit-tech-review-ai",
    name: "MIT Technology Review: AI",
    type: "rss",
    url: "https://www.technologyreview.com/topic/artificial-intelligence/feed",
    trustScore: 80,
  },
  {
    slug: "techcrunch-ai",
    name: "TechCrunch AI",
    type: "rss",
    url: "https://techcrunch.com/category/artificial-intelligence/feed/",
    trustScore: 70,
  },
  {
    // The Verge ve VentureBeat otomatik istekleri engelliyor (Aralık 2026'da 403 ve 429).
    // Panelden açılabilir; gerekirse ileride farklı bir yöntemle eklenecek.
    slug: "the-verge-ai",
    name: "The Verge AI",
    type: "rss",
    url: "https://www.theverge.com/rss/ai-artificial-intelligence/index.xml",
    trustScore: 70,
    isActive: false,
  },
  {
    slug: "venturebeat-ai",
    name: "VentureBeat AI",
    type: "rss",
    url: "https://venturebeat.com/category/ai/feed/",
    trustScore: 65,
    isActive: false,
  },
  {
    slug: "simon-willison",
    name: "Simon Willison's Weblog",
    type: "rss",
    url: "https://simonwillison.net/atom/everything/",
    trustScore: 75,
  },
  // Topluluk ve araştırma akışları
  {
    slug: "arxiv-ai",
    name: "arXiv (cs.AI, cs.CL, cs.CV, cs.LG)",
    type: "arxiv",
    url: "https://export.arxiv.org/api/query",
    trustScore: 70,
    config: { categories: ["cs.AI", "cs.CL", "cs.CV", "cs.LG"], maxResultsPerRun: 100 },
  },
  {
    slug: "hacker-news-ai",
    name: "Hacker News (AI)",
    type: "hackernews",
    url: "https://hn.algolia.com/api/v1/search_by_date",
    trustScore: 60,
    config: {
      keywords: ["AI", "LLM", "GPT", "Claude", "Gemini", "Llama", "diffusion", "machine learning"],
      minPoints: 50,
    },
  },
  {
    slug: "github-trending",
    name: "GitHub Trending",
    type: "github_trending",
    url: "https://github.com/trending",
    trustScore: 55,
    config: { since: "daily", languages: ["python", "typescript", "jupyter-notebook"] },
  },
];

/**
 * Seed'i tekrar çalıştırmak güvenlidir: var olan kayıtlara dokunulmaz, böylece
 * editörün paneldeki değişiklikleri (ör. bir kaynağı kapatmak) korunur.
 */
export async function seedDatabase(db: Database): Promise<{ sources: number; tags: number }> {
  await db.insert(tags).values(CATEGORY_SEED).onConflictDoNothing({ target: tags.slug });
  await db.insert(sources).values(SOURCE_SEED).onConflictDoNothing({ target: sources.slug });
  const [sourceCount, tagCount] = await Promise.all([db.$count(sources), db.$count(tags)]);
  return { sources: sourceCount, tags: tagCount };
}
