import { index, integer, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./columns";

/**
 * "Hikâye": aynı olayın zaman içindeki gelişmelerini anlatan haberlerin grubu
 * (ör. bir yasanın Senato'dan geçmesi, ardından imzalanması). Worker, başlık
 * benzerliğine bakarak haberleri hikâyelere bağlar; sitede zaman çizelgesi olarak
 * gösterilir. Tek haberlik hikâye açılmaz.
 */
export const storyThreads = pgTable(
  "story_threads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull(),
    /** Hikâyenin en önemli haberinin Türkçe başlığı; yeni gelişmelerle güncellenir. */
    title: text("title").notNull(),
    storyCount: integer("story_count").notNull().default(0),
    /** İlk ve son gelişmenin yayın zamanı. */
    firstAt: timestamp("first_at", { withTimezone: true }).notNull(),
    lastAt: timestamp("last_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("story_threads_slug_key").on(t.slug),
    index("story_threads_last_at_idx").on(t.lastAt),
  ],
);
