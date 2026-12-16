import type { schema } from "@bulten/database";

export type Source = typeof schema.sources.$inferSelect;

/** Her bağdaştırıcının döndürdüğü ortak "ham haber" biçimi. */
export interface FetchedItem {
  /** Kaynağın kendi kimliği (HN id, arXiv id, repo adı); yoksa URL kullanılır. */
  externalId?: string;
  url: string;
  title: string;
  content?: string;
  author?: string;
  publishedAt?: Date;
  /** Önem puanına giren sinyaller: hnPoints, hnComments, githubStarsToday... */
  metrics?: Record<string, number>;
  raw?: unknown;
}

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface AdapterContext {
  fetch: FetchLike;
  now: Date;
}

export type SourceAdapter = (source: Source, ctx: AdapterContext) => Promise<FetchedItem[]>;
