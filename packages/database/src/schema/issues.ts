import {
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { createdAt, updatedAt } from "./columns";
import { issueStatus } from "./enums";
import { stories } from "./stories";

/** Bülten sayıları; gönderildikten sonra web arşivinde kalıcı sayfası olur. */
export const issues = pgTable(
  "issues",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    number: integer("number").notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    intro: text("intro"),
    status: issueStatus("status").notNull().default("draft"),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("issues_number_key").on(t.number),
    uniqueIndex("issues_slug_key").on(t.slug),
    index("issues_status_scheduled_idx").on(t.status, t.scheduledFor),
  ],
);

/** Bir bültendeki hikâyeler ve sıraları. */
export const issueItems = pgTable(
  "issue_items",
  {
    issueId: uuid("issue_id")
      .notNull()
      .references(() => issues.id, { onDelete: "cascade" }),
    storyId: uuid("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.issueId, t.storyId] }),
    uniqueIndex("issue_items_issue_position_key").on(t.issueId, t.position),
  ],
);
