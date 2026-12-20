import { sql, type SQL } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  vector,
} from "drizzle-orm/pg-core";
import { createdAt, tsvector, updatedAt } from "./columns";
import { storyStatus } from "./enums";
import { storyThreads } from "./threads";

export const EMBEDDING_DIMENSIONS = 1024;

/** Aynı gelişmeyi anlatan ham kayıtların grubu; bültende tek kart olarak görünür. */
export const stories = pgTable(
  "stories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    /** Kartın ana kaynak linki. */
    primaryUrl: text("primary_url").notNull(),
    status: storyStatus("status").notNull().default("new"),
    importanceScore: real("importance_score").notNull().default(0),
    /** Hikâyeyi anlatan farklı kaynak sayısı. */
    sourceCount: integer("source_count").notNull().default(1),
    /** LLM'in özetlerken verdiği 1-5 arası önem notu; önem puanının bir girdisi. */
    llmImportance: smallint("llm_importance"),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true }).notNull().defaultNow(),
    /** Web sitesinde yayınlandığı an (editör onayından sonra). */
    publishedAt: timestamp("published_at", { withTimezone: true }),
    /** Haberin ait olduğu hikâye (zaman çizelgesi); tek başına bir haberse null. */
    threadId: uuid("thread_id").references(() => storyThreads.id, { onDelete: "set null" }),
    /** Worker bu haberi hikâyelere bağlamayı denediği an; yeniden denenmez. */
    threadCheckedAt: timestamp("thread_checked_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("stories_slug_key").on(t.slug),
    index("stories_status_score_idx").on(t.status, t.importanceScore),
    index("stories_published_at_idx").on(t.publishedAt),
    index("stories_thread_id_idx").on(t.threadId),
  ],
);

/** Bir şirketin bir haberdeki havası: -2 çok olumsuz, 0 nötr, +2 çok olumlu. */
export type CompanySentiment = { name: string; score: number };

/** Bir hikâyenin bülten kartı: "Ne oldu?" ve "Neden önemli?". Dil başına bir kayıt. */
export const storySummaries = pgTable(
  "story_summaries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storyId: uuid("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    lang: varchar("lang", { length: 5 }).notNull().default("tr"),
    title: text("title").notNull(),
    whatHappened: text("what_happened").notNull(),
    whyItMatters: text("why_it_matters").notNull(),
    /** "Yapay zekâ görüşü": haberin yapay zekâ ile yazılmış kısa, sade anlatımı. Üretilemezse null. */
    aiBrief: text("ai_brief"),
    /** "Yapay zekâ görüşü": modelin habere dair yorumu. Görüştür, haber değildir. Üretilemezse null. */
    aiOpinion: text("ai_opinion"),
    /**
     * Model piyasaları çok etkileyebilecek, çok önemli bir haber dediyse true;
     * sitede başlık kırmızı gösterilir. Bilinmiyorsa false (normal başlık).
     */
    marketMoving: boolean("market_moving").notNull().default(false),
    /**
     * Haberde adı geçen şirketler için haberin havası (-2 çok olumsuz … +2 çok
     * olumlu); şirket sayfasındaki günlük duygu göstergesini besler. Model
     * üretemediyse ya da eski bir özetse null.
     */
    companySentiments: jsonb("company_sentiments").$type<CompanySentiment[]>(),
    /** Özeti üreten model; editör elle yazdıysa null. */
    model: text("model"),
    editedByEditor: boolean("edited_by_editor").notNull().default(false),
    searchVector: tsvector("search_vector").generatedAlwaysAs(
      (): SQL =>
        sql`to_tsvector('turkish', coalesce(${storySummaries.title}, '') || ' ' || coalesce(${storySummaries.whatHappened}, '') || ' ' || coalesce(${storySummaries.whyItMatters}, ''))`,
    ),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("story_summaries_story_lang_key").on(t.storyId, t.lang),
    index("story_summaries_search_idx").using("gin", t.searchVector),
  ],
);

/** Kategori ve etiketler: LLM, Görsel/Video AI, Açık Kaynak, Araştırma, Araçlar... */
export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    /** Ana kategoriler sitedeki filtre çubuğunda görünür. */
    isCategory: boolean("is_category").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (t) => [uniqueIndex("tags_slug_key").on(t.slug)],
);

export const storyTags = pgTable(
  "story_tags",
  {
    storyId: uuid("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.storyId, t.tagId] }),
    index("story_tags_tag_id_idx").on(t.tagId),
  ],
);
