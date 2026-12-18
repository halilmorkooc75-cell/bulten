import { date, index, pgTable, text, uniqueIndex, uuid, varchar } from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./columns";
import { stories } from "./stories";

/**
 * Worker'ın haber özetlerinden yakaladığı yapay zekâ model çıkışları (/takvim).
 * Editörün derlediği liste kodda durur (@bulten/config/model-releases); bu
 * tablo yalnızca yeni haberlerden otomatik eklenenleri tutar.
 */
export const modelReleases = pgTable(
  "model_releases",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** companies.ts slug'ı. */
    companySlug: varchar("company_slug", { length: 40 }).notNull(),
    model: text("model").notNull(),
    /** Eşleştirme anahtarı (modelKey): küçük harf, yalnız harf ve rakam. */
    modelKey: varchar("model_key", { length: 80 }).notNull(),
    /** released: çıktı; announced: duyuruldu, kesin günü olmayabilir. */
    status: varchar("status", { length: 10 }).notNull(),
    releaseDate: date("release_date"),
    /** Kesin gün yoksa haberde geçen zaman ifadesi, ör. "2027 başı". */
    expected: text("expected"),
    sourceUrl: text("source_url").notNull(),
    storyId: uuid("story_id").references(() => stories.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("model_releases_company_model_idx").on(t.companySlug, t.modelKey),
    index("model_releases_date_idx").on(t.releaseDate),
  ],
);
