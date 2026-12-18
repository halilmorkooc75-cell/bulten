import { index, pgTable, text, timestamp, uuid, varchar } from "drizzle-orm/pg-core";
import { createdAt } from "./columns";
import { stories } from "./stories";
import { subscribers } from "./subscribers";

/**
 * Ziyaretçilerin "Bu haberi şikayet et" bildirimleri. Editör admin panelindeki
 * Şikayetler sayfasında görür; haberi yayından kaldırır ya da şikayeti kapatır.
 * Kimin şikayet ettiği yalnız giriş yapmış üyelerde tutulur; tekrar ve seri
 * şikayeti önlemek için ziyaretçi IP'sinin yalnızca özeti saklanır.
 */
export const storyReports = pgTable(
  "story_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storyId: uuid("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    /** wrong | misleading | offensive | copyright | spam | other */
    reason: varchar("reason", { length: 20 }).notNull(),
    note: text("note"),
    subscriberId: uuid("subscriber_id").references(() => subscribers.id, {
      onDelete: "set null",
    }),
    ipHash: text("ip_hash"),
    /** open: bekliyor; removed: haber kaldırıldı; dismissed: yersiz bulundu. */
    status: varchar("status", { length: 10 }).notNull().default("open"),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("story_reports_status_idx").on(t.status, t.createdAt),
    index("story_reports_story_idx").on(t.storyId),
    index("story_reports_ip_idx").on(t.ipHash, t.createdAt),
  ],
);
