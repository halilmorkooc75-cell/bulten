/**
 * Model çıkış takvimi (/takvim) için izlenen resmî duyuru listeleri. Bunlar
 * haber kaynağı değildir: ana sayfaya haber eklemez, yalnızca "yeni model çıktı
 * mı?" sorusu için okunur.
 *
 * - rss: yazının başlığı, özeti ve günü beslemeden gelir.
 * - links: beslemesi olmayan sayfa ya da site haritası; `path` desenine uyan ve
 *   daha önce görülmemiş her bağlantı yeni yazı sayılır.
 */
export type OfficialListing = {
  key: string;
  /** companies.ts slug'ı. */
  company: string;
  url: string;
} & ({ kind: "rss" } | { kind: "links"; path: RegExp });

export const OFFICIAL_LISTINGS: OfficialListing[] = [
  {
    key: "anthropic",
    company: "anthropic",
    kind: "links",
    url: "https://www.anthropic.com/sitemap.xml",
    // Yeni model sayfaları /news altında değil, kökte de açılıyor (/claude-opus-5-6-and-sonnet-5-6).
    path: /^\/(news\/|claude-)[a-z0-9-]+$/,
  },
  { key: "openai", company: "openai", kind: "rss", url: "https://openai.com/news/rss.xml" },
  {
    key: "google-gemini",
    company: "alphabet",
    kind: "rss",
    url: "https://blog.google/products/gemini/rss/",
  },
  {
    key: "google-ai",
    company: "alphabet",
    kind: "rss",
    url: "https://blog.google/technology/ai/rss/",
  },
  { key: "meta-news", company: "meta", kind: "rss", url: "https://about.fb.com/news/feed/" },
  {
    key: "meta-research",
    company: "meta",
    kind: "links",
    url: "https://research.meta.ai/blog",
    path: /^\/blog\/[a-z0-9-]+$/,
  },
  {
    key: "xai",
    company: "xai",
    kind: "links",
    url: "https://spacexsi.com/news",
    path: /^\/news\/[a-z0-9-]+$/,
  },
  { key: "mistral", company: "mistral-ai", kind: "rss", url: "https://mistral.ai/news/rss" },
  {
    key: "deepseek",
    company: "deepseek",
    kind: "links",
    url: "https://api-docs.deepseek.com/updates",
    path: /^\/news\/news\d+$/,
  },
  {
    key: "microsoft-ai",
    company: "microsoft",
    kind: "links",
    url: "https://microsoft.ai/new-sitemap.xml",
    path: /^\/news\/[a-z0-9-]+$/,
  },
  {
    key: "cohere",
    company: "cohere",
    kind: "links",
    url: "https://cohere.com/blog",
    path: /^\/blog\/[a-z0-9-]+$/,
  },
  {
    key: "nvidia",
    company: "nvidia",
    kind: "rss",
    url: "https://developer.nvidia.com/blog/feed",
  },
  {
    key: "apple",
    company: "apple",
    kind: "rss",
    url: "https://machinelearning.apple.com/rss.xml",
  },
];

/** Sayfadaki ya da site haritasındaki, desene uyan bağlantılar (tekrarsız, mutlak adres). */
export function extractLinks(body: string, baseUrl: string, path: RegExp): string[] {
  const out = new Set<string>();
  for (const match of body.matchAll(/(?:href="|<loc>)\s*([^"<\s]+)/g)) {
    const url = URL.canParse(match[1]!, baseUrl) ? new URL(match[1]!, baseUrl) : null;
    if (!url || url.host !== new URL(baseUrl).host) continue;
    const pathname = url.pathname.replace(/\/$/, "");
    if (path.test(pathname)) out.add(url.origin + pathname);
  }
  return [...out];
}

/** "/claude-opus-5-6-and-sonnet-5-6" → "claude opus 5 6 and sonnet 5 6" */
export function titleFromUrl(url: string): string {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1)!.replaceAll("-", " ");
}

const decode = (text: string) =>
  text
    .replace(/&#x27;|&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

/** Yazı sayfasının başlığı, açıklaması ve (varsa) yayın günü. */
export function readPostPage(html: string): {
  title: string | null;
  summary: string | null;
  publishedOn: string | null;
} {
  const title = html.match(/<title[^>]*>([^<]+)/i)?.[1];
  const summary = html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i)?.[1];
  const day = html.match(
    /(?:published_time|datePublished|publishedOn)\\?"?\s*(?:content=|:)\s*\\?"(\d{4}-\d{2}-\d{2})/,
  )?.[1];
  return {
    title: title ? decode(title) : null,
    summary: summary ? decode(summary).slice(0, 500) : null,
    publishedOn: day ?? null,
  };
}
