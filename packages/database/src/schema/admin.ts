import { pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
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
