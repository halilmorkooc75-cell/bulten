import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./columns";
import { sourceType } from "./enums";
import { stories } from "./stories";

/** Takip edilen veri kaynakları: RSS beslemeleri, GitHub Trending, Hacker News, arXiv. */
export const sources = pgTable(
  "sources",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    type: sourceType("type").notNull(),
    url: text("url").notNull(),
    /** 0-100 arası güven puanı; önem puanının bir girdisi. */
    trustScore: integer("trust_score").notNull().default(50),
    isActive: boolean("is_active").notNull().default(true),
    /** Kaynağa özel ayarlar (ör. arXiv kategorileri, HN anahtar kelimeleri). */
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    lastFetchedAt: timestamp("last_fetched_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("sources_slug_key").on(t.slug),
    check("sources_trust_score_range", sql`${t.trustScore} between 0 and 100`),
  ],
);

/** Kaynaktan gelen, henüz işlenmemiş kayıt. Özet yeniden üretilse bile ham veri korunur. */
export const rawItems = pgTable(
  "raw_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sourceId: uuid("source_id")
      .notNull()
      .references(() => sources.id, { onDelete: "cascade" }),
    externalId: text("external_id"),
    url: text("url").notNull(),
    /**
     * Takip parametreleri temizlenmiş URL; tekilleştirmenin ilk adımı. Aynı URL
     * farklı kaynaklardan gelebilir (ör. bir blog yazısı ve onun HN gönderisi);
     * bunlar ayrı kayıt olarak aynı hikâyeye bağlanır.
     */
    canonicalUrl: text("canonical_url").notNull(),
    title: text("title").notNull(),
    content: text("content"),
    author: text("author"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
    /** Kaynağa özgü sinyaller: HN puanı, GitHub yıldız artışı vb. */
    metrics: jsonb("metrics").$type<Record<string, number>>().notNull().default({}),
    raw: jsonb("raw"),
    storyId: uuid("story_id").references(() => stories.id, { onDelete: "set null" }),
  },
  (t) => [
    uniqueIndex("raw_items_source_canonical_url_key").on(t.sourceId, t.canonicalUrl),
    index("raw_items_canonical_url_idx").on(t.canonicalUrl),
    index("raw_items_story_id_idx").on(t.storyId),
    index("raw_items_source_fetched_idx").on(t.sourceId, t.fetchedAt),
    index("raw_items_title_trgm_idx").using("gin", t.title.op("gin_trgm_ops")),
  ],
);
