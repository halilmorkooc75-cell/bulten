import { customType, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./columns";

/** Ham ikili veri (ses dosyası). */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return "bytea";
  },
});

/**
 * Günlük sesli bülten: her sabah günün öne çıkan haberleri Türkçe kadın sesiyle
 * MP3'e dönüştürülür. Ses dosyası veritabanında durur (ayrı bir dosya servisi
 * gerekmez); eski bölümler belirli bir süre sonra silinir.
 */
export const podcastEpisodes = pgTable("podcast_episodes", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Türkiye saatine göre gün (YYYY-MM-DD); her gün bir bölüm. */
  episodeDate: text("episode_date").notNull().unique(),
  title: text("title").notNull(),
  /** Bölümde okunan haberlerin başlıkları (sitede ve podcast açıklamasında). */
  description: text("description").notNull(),
  /** Seslendirilen metnin tamamı (erişilebilirlik için sitede gösterilir). */
  script: text("script").notNull(),
  storyIds: uuid("story_ids").array().notNull().default([]),
  voice: text("voice").notNull(),
  mimeType: text("mime_type").notNull().default("audio/mpeg"),
  audio: bytea("audio").notNull(),
  bytes: integer("bytes").notNull(),
  durationSeconds: integer("duration_seconds").notNull(),
  publishedAt: timestamp("published_at", { withTimezone: true }).notNull().defaultNow(),
  createdAt: createdAt(),
});
