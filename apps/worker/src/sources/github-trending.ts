import * as cheerio from "cheerio";
import { z } from "zod";
import { fetchText } from "./http";
import type { FetchedItem, SourceAdapter } from "./types";

const configSchema = z.object({
  since: z.enum(["daily", "weekly", "monthly"]).default("daily"),
  /** Boş liste = tüm diller. */
  languages: z.array(z.string()).default([]),
});

const number = (raw: string | undefined) => Number((raw ?? "0").replace(/[^\d]/g, "")) || 0;

/**
 * GitHub Trending'in resmi API'si yok; sayfa HTML'i ayrıştırılır. Sayfa yapısı
 * değişirse 0 sonuç döner ve kaynak sağlık kontrolü bunu yakalar.
 */
export function parseTrending(html: string): FetchedItem[] {
  const $ = cheerio.load(html);
  const items: FetchedItem[] = [];

  $("article.Box-row").each((_, element) => {
    const row = $(element);
    const href = row.find("h2 a").first().attr("href")?.trim();
    if (!href) return;
    const fullName = href.replace(/^\//, "").replace(/\s+/g, "");
    const rowText = row.text().replace(/\s+/g, " ");
    const starsInPeriod = rowText.match(/([\d,]+) stars? (today|this week|this month)/)?.[1];

    items.push({
      externalId: fullName,
      url: `https://github.com/${fullName}`,
      title: fullName,
      content: row.find("p").first().text().trim() || undefined,
      metrics: {
        githubStars: number(row.find('a[href$="/stargazers"]').first().text()),
        githubStarsInPeriod: number(starsInPeriod),
      },
      raw: { language: row.find('[itemprop="programmingLanguage"]').first().text().trim() || null },
    });
  });

  return items;
}

export const githubTrendingAdapter: SourceAdapter = async (source, ctx) => {
  const config = configSchema.parse(source.config);
  const paths = config.languages.length ? config.languages : [""];
  const byRepo = new Map<string, FetchedItem>();

  for (const language of paths) {
    const url = new URL(language ? `${source.url}/${language}` : source.url);
    url.searchParams.set("since", config.since);
    const html = await fetchText(ctx.fetch, url.toString(), "text/html");
    for (const item of parseTrending(html)) {
      if (!byRepo.has(item.externalId!)) byRepo.set(item.externalId!, item);
    }
  }

  return [...byRepo.values()];
};
