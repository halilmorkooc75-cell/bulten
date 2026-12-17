import { index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./columns";
import { subscribers } from "./subscribers";

/**
 * Ziyaretçilerin e-postayla girişi için tek kullanımlık bağlantılar. Kişi henüz
 * abone olmayabilir; bu yüzden adres burada tutulur. Token'ın yalnızca özeti saklanır.
 */
export const memberLoginTokens = pgTable(
  "member_login_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("member_login_tokens_hash_key").on(t.tokenHash),
    index("member_login_tokens_email_idx").on(t.email, t.createdAt),
  ],
);

/** Giriş yapmış ziyaretçilerin oturumları. Çerezde rastgele token, burada özeti durur. */
export const memberSessions = pgTable(
  "member_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subscriberId: uuid("subscriber_id")
      .notNull()
      .references(() => subscribers.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("member_sessions_hash_key").on(t.tokenHash),
    index("member_sessions_subscriber_idx").on(t.subscriberId),
  ],
);
