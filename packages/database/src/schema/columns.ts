import { customType, timestamp } from "drizzle-orm/pg-core";

export const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

/** Postgres tam metin arama vektörü; yalnızca üretilmiş (generated) sütunlar için kullanılır. */
export const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});
