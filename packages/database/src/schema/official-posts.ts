import { date, index, pgTable, text, varchar } from "drizzle-orm/pg-core";
import { createdAt } from "./columns";

/**
 * Şirketlerin resmî duyuru sayfalarında görülen yazılar. Worker her yeni yazıya
 * bir kez "yeni model çıkışı mı?" diye bakar; çıkışsa /takvim'de görünür.
 */
export const officialPosts = pgTable(
  "official_posts",
  {
    url: text("url").primaryKey(),
    /** Yazının görüldüğü duyuru listesi (worker'daki OFFICIAL_LISTINGS anahtarı). */
    listing: varchar("listing", { length: 40 }).notNull(),
    /** companies.ts slug'ı. */
    companySlug: varchar("company_slug", { length: 40 }).notNull(),
    title: text("title").notNull(),
    summary: text("summary"),
    publishedOn: date("published_on").notNull(),
    /** null: henüz bakılmadı; boş: model çıkışı değil; dolu: çıkan modellerin adları. */
    models: text("models").array(),
    createdAt: createdAt(),
  },
  (t) => [index("official_posts_listing_idx").on(t.listing)],
);
