import { index, pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./columns";
import { stories } from "./stories";
import { subscribers } from "./subscribers";

/**
 * Üyelerin "Kaydet" ile sonra okumak için ayırdığı haberler. Hesap silinince
 * (abone satırı) ya da haber kaldırılınca kayıtlar da kendiliğinden silinir.
 */
export const savedStories = pgTable(
  "saved_stories",
  {
    subscriberId: uuid("subscriber_id")
      .notNull()
      .references(() => subscribers.id, { onDelete: "cascade" }),
    storyId: uuid("story_id")
      .notNull()
      .references(() => stories.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [
    primaryKey({ columns: [t.subscriberId, t.storyId] }),
    index("saved_stories_subscriber_idx").on(t.subscriberId, t.createdAt),
  ],
);
