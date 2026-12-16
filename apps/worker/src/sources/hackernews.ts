import { z } from "zod";
import { fetchJson } from "./http";
import type { FetchedItem, SourceAdapter } from "./types";

const configSchema = z.object({
  keywords: z.array(z.string()).min(1),
  minPoints: z.number().int().nonnegative().default(50),
  lookbackHours: z.number().int().positive().default(48),
});

interface AlgoliaHit {
  objectID: string;
  title: string | null;
  url: string | null;
  author: string;
  points: number | null;
  num_comments: number | null;
  created_at_i: number;
  story_text?: string | null;
}

/** Hacker News'te anahtar kelimelere uyan ve belli bir puanı geçen hikâyeler (Algolia API). */
export const hackerNewsAdapter: SourceAdapter = async (source, ctx) => {
  const config = configSchema.parse(source.config);
  const since = Math.floor(ctx.now.getTime() / 1000) - config.lookbackHours * 3600;
  const byId = new Map<string, FetchedItem>();

  for (const keyword of config.keywords) {
    const url = new URL(source.url);
    url.searchParams.set("query", keyword);
    url.searchParams.set("tags", "story");
    url.searchParams.set("numericFilters", `points>=${config.minPoints},created_at_i>=${since}`);
    url.searchParams.set("hitsPerPage", "50");
    const { hits } = await fetchJson<{ hits: AlgoliaHit[] }>(ctx.fetch, url.toString());

    for (const hit of hits) {
      if (!hit.title || byId.has(hit.objectID)) continue;
      const discussionUrl = `https://news.ycombinator.com/item?id=${hit.objectID}`;
      byId.set(hit.objectID, {
        externalId: hit.objectID,
        // Asıl makale linki; "Ask HN" gibi linksiz gönderilerde tartışma sayfası.
        url: hit.url ?? discussionUrl,
        title: hit.title,
        content: hit.story_text ?? undefined,
        author: hit.author,
        publishedAt: new Date(hit.created_at_i * 1000),
        metrics: { hnPoints: hit.points ?? 0, hnComments: hit.num_comments ?? 0 },
        raw: { discussionUrl },
      });
    }
  }

  return [...byId.values()];
};
