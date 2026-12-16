import { z } from "zod";
import { fetchText } from "./http";
import { parseFeed } from "./rss";
import type { SourceAdapter } from "./types";

const configSchema = z.object({
  categories: z.array(z.string()).min(1),
  maxResultsPerRun: z.number().int().positive().max(500).default(100),
});

/** arXiv API'si Atom döndürür; en yeni gönderimleri kategori filtresiyle çeker. */
export function buildArxivUrl(baseUrl: string, config: z.infer<typeof configSchema>): string {
  const url = new URL(baseUrl);
  url.searchParams.set("search_query", config.categories.map((c) => `cat:${c}`).join(" OR "));
  url.searchParams.set("sortBy", "submittedDate");
  url.searchParams.set("sortOrder", "descending");
  url.searchParams.set("max_results", String(config.maxResultsPerRun));
  return url.toString();
}

export const arxivAdapter: SourceAdapter = async (source, ctx) => {
  const config = configSchema.parse(source.config);
  const xml = await fetchText(ctx.fetch, buildArxivUrl(source.url, config), "application/atom+xml");
  return parseFeed(xml).map((item) => ({
    ...item,
    // Atom id'si "http://arxiv.org/abs/2412.01234v1" biçiminde; sürümsüz kimliği sakla.
    externalId: item.externalId?.replace(/^.*\/abs\//, "").replace(/v\d+$/, ""),
    title: item.title.replace(/\s+/g, " "),
  }));
};
