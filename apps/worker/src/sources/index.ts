import { arxivAdapter } from "./arxiv";
import { githubTrendingAdapter } from "./github-trending";
import { hackerNewsAdapter } from "./hackernews";
import { rssAdapter } from "./rss";
import type { Source, SourceAdapter } from "./types";

const adapters: Partial<Record<Source["type"], SourceAdapter>> = {
  rss: rssAdapter,
  arxiv: arxivAdapter,
  hackernews: hackerNewsAdapter,
  github_trending: githubTrendingAdapter,
};

export function adapterFor(type: Source["type"]): SourceAdapter | undefined {
  return adapters[type];
}

export type { AdapterContext, FetchedItem, FetchLike, Source, SourceAdapter } from "./types";
