import { index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./columns";
import { adminRole } from "./enums";

/** Admin paneline giriş yapabilen kişiler. MVP'de tek rol: editör. */
export const adminUsers = pgTable(
  "admin_users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    name: text("name"),
    role: adminRole("role").notNull().default("editor"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("admin_users_email_key").on(t.email)],
);

/**
 * E-postayla gönderilen tek kullanımlık giriş bağlantıları. Token'ın kendisi
 * saklanmaz, yalnızca SHA-256 özeti tutulur.
 */
export const adminLoginTokens = pgTable(
  "admin_login_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminUserId: uuid("admin_user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("admin_login_tokens_hash_key").on(t.tokenHash)],
);

/** Panel oturumları. Çerezde rastgele token, burada yalnızca özeti durur. */
export const adminSessions = pgTable(
  "admin_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    adminUserId: uuid("admin_user_id")
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("admin_sessions_hash_key").on(t.tokenHash),
    index("admin_sessions_admin_user_idx").on(t.adminUserId),
  ],
);
