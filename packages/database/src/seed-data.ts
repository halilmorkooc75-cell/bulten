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
 * Genel teknoloji/haber beslemelerinde yalnızca başlığında bunlardan biri geçen
 * haberler alınır (tam kelime, büyük/küçük harf fark etmez). Yapay zekâ dışı
 * haberler özetlenip ücretsiz Gemini kotasını harcamasın diye.
 */
export const AI_TITLE_KEYWORDS = [
  "AI",
  "A.I.",
  "AGI",
  "artificial intelligence",
  "generative",
  "LLM",
  "LLMs",
  "large language model",
  "language model",
  "chatbot",
  "chatbots",
  "GPT",
  "ChatGPT",
  "machine learning",
  "deep learning",
  "neural",
  "OpenAI",
  "Anthropic",
  "Claude",
  "Gemini",
  "DeepSeek",
  "Qwen",
  "Kimi",
  "Ernie",
  "Doubao",
  "Hunyuan",
  "Zhipu",
  "MiniMax",
  "HyperCLOVA",
  "Exaone",
  "Sarvam",
  "Sakana",
  "Nvidia",
  "GPU",
  "GPUs",
  "HBM",
  "humanoid",
  "robotics",
];

/** Asya kaynakları: yalnızca son 36 saatin yapay zekâ başlıklı haberleri. */
const ASIA_FILTER = { keywords: AI_TITLE_KEYWORDS, maxAgeHours: 36 };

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
  // Asya: Türkiye sabahı ve hafta sonu akış boş kalmasın diye (Çin, Japonya,
  // Kore, Tayvan, Hindistan, Güneydoğu Asya). Hepsi İngilizce; Aralık 2026'da
  // gerçek isteklerle denendi. Nikkei Asia (tarihsiz, genel haber), Yonhap ve
  // KrASIA (404), CGTN (403) eklenmedi.
  {
    slug: "qwen-blog",
    name: "Qwen Blog (Alibaba)",
    type: "rss",
    url: "https://qwenlm.github.io/blog/index.xml",
    trustScore: 85,
    config: { maxAgeHours: 36 },
  },
  {
    slug: "scmp-tech",
    name: "South China Morning Post: Tech",
    type: "rss",
    url: "https://www.scmp.com/rss/36/feed",
    trustScore: 75,
    config: ASIA_FILTER,
  },
  {
    slug: "technode",
    name: "TechNode",
    type: "rss",
    url: "https://technode.com/feed/",
    trustScore: 65,
    config: ASIA_FILTER,
  },
  {
    slug: "pandaily",
    name: "Pandaily",
    type: "rss",
    url: "https://pandaily.com/feed/",
    trustScore: 60,
    config: ASIA_FILTER,
  },
  {
    slug: "digitimes-asia",
    name: "DIGITIMES Asia",
    type: "rss",
    url: "https://www.digitimes.com/rss/daily.xml",
    trustScore: 70,
    config: ASIA_FILTER,
  },
  {
    slug: "japan-times",
    name: "The Japan Times",
    type: "rss",
    url: "https://www.japantimes.co.jp/feed/",
    trustScore: 70,
    config: ASIA_FILTER,
  },
  {
    slug: "korea-herald-business",
    name: "The Korea Herald: Business",
    type: "rss",
    url: "https://www.koreaherald.com/rss/kh_Business",
    trustScore: 70,
    config: ASIA_FILTER,
  },
  {
    slug: "the-elec",
    name: "The Elec (Kore)",
    type: "rss",
    url: "https://www.thelec.net/rss/allArticle.xml",
    trustScore: 60,
    config: ASIA_FILTER,
  },
  {
    slug: "businesskorea",
    name: "BusinessKorea",
    type: "rss",
    url: "https://www.businesskorea.co.kr/rss/allArticle.xml",
    trustScore: 60,
    config: ASIA_FILTER,
  },
  {
    slug: "tech-in-asia",
    name: "Tech in Asia",
    type: "rss",
    url: "https://www.techinasia.com/feed",
    trustScore: 65,
    config: ASIA_FILTER,
    // Tarayıcıya açık ama worker isteğine 403 veriyor (Aralık 2026); panelden açılabilir.
    isActive: false,
  },
  {
    slug: "e27",
    name: "e27 (Güneydoğu Asya)",
    type: "rss",
    url: "https://e27.co/index_wp.php/feed/",
    trustScore: 55,
    config: ASIA_FILTER,
  },
  {
    slug: "analytics-india-magazine",
    name: "Analytics India Magazine",
    type: "rss",
    url: "https://analyticsindiamag.com/feed/",
    trustScore: 65,
    config: ASIA_FILTER,
  },
  {
    slug: "inc42",
    name: "Inc42 (Hindistan)",
    type: "rss",
    url: "https://inc42.com/feed/",
    trustScore: 60,
    config: ASIA_FILTER,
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
