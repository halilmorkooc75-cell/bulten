import { date, integer, pgTable, primaryKey, text } from "drizzle-orm/pg-core";

/**
 * Site görüntülenme sayaçları: her gün (Türkiye saatiyle) ve her sayfa yolu için
 * yalnızca toplam sayı tutulur. Ziyaretçiye ait IP, çerez veya tarayıcı bilgisi
 * saklanmaz; bu yüzden kayıtlar kişisel veri değildir.
 */
export const pageViews = pgTable(
  "page_views",
  {
    day: date("day").notNull(),
    /** Sorgu dizesi olmadan sayfa yolu, ör. "/haber/openai-yeni-model". */
    path: text("path").notNull(),
    views: integer("views").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.path] })],
);
