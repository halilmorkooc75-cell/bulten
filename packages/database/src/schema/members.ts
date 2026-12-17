import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./columns";
import { subscribers } from "./subscribers";

/**
 * Ziyaretçi hesapları için e-postayla gönderilen tek kullanımlık bağlantılar:
 * kayıtta e-posta doğrulama ("verify") ve şifre yenileme ("reset"). Kayıtta
 * seçilen şifrenin özeti burada bekler; adresin sahibi bağlantıya tıklayınca
 * hesaba geçer. Böylece kimse başkasının adresine şifre koyamaz.
 * Token'ın yalnızca özeti saklanır.
 */
export const memberLoginTokens = pgTable(
  "member_login_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    purpose: varchar("purpose", { length: 10 }).notNull().default("verify"),
    passwordHash: text("password_hash"),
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

/**
 * Ziyaretçinin giriş şifresi (scrypt özeti). Abone tablosundan ayrı durur ki
 * şema güncellemesi gelmeden yayınlanan sürüm abone sorgularını bozmasın.
 * Şifre yalnızca e-posta adresi doğrulanınca yazılır.
 */
export const memberPasswords = pgTable("member_passwords", {
  subscriberId: uuid("subscriber_id")
    .primaryKey()
    .references(() => subscribers.id, { onDelete: "cascade" }),
  passwordHash: text("password_hash").notNull(),
  /** Üst üste hatalı şifre denemeleri; sınıra ulaşınca giriş bir süre kilitlenir. */
  failedAttempts: integer("failed_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});
