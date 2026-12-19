import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./columns";
import { stories } from "./stories";

/**
 * "Çok önemli" haber bildirimine izin veren tarayıcılar (Web Push). Bir kayıt,
 * tarayıcının push servisinin verdiği adres (endpoint) ve şifreleme
 * anahtarlarıdır; ad, e-posta veya IP saklanmaz. Push servisi adresi geçersiz
 * sayınca (410/404) kayıt silinir.
 */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    /** Üst üste başarısız gönderim sayısı; sınırı aşan kayıt silinir. */
    failures: integer("failures").notNull().default(0),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("push_subscriptions_created_idx").on(t.createdAt)],
);

/** Bildirimi gönderilmiş haberler: her haber en çok bir kez bildirilir. */
export const pushSentStories = pgTable("push_sent_stories", {
  storyId: uuid("story_id")
    .primaryKey()
    .references(() => stories.id, { onDelete: "cascade" }),
  recipients: integer("recipients").notNull().default(0),
  sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Uygulama genelindeki küçük ayarlar. Web Push için VAPID anahtar çifti burada
 * durur: ilk ihtiyaç duyulduğunda üretilir, böylece elle anahtar girmek gerekmez.
 */
export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  createdAt: createdAt(),
});
