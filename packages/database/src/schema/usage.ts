import { index, integer, numeric, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./columns";
import { stories } from "./stories";

/** Her LLM çağrısının token ve maliyet kaydı; günlük bütçe tavanı buradan hesaplanır. */
export const llmUsage = pgTable(
  "llm_usage",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    storyId: uuid("story_id").references(() => stories.id, { onDelete: "set null" }),
    /** Çağrının amacı: "summarize", ileride "issue_intro" vb. */
    purpose: text("purpose").notNull(),
    model: text("model").notNull(),
    inputTokens: integer("input_tokens").notNull(),
    outputTokens: integer("output_tokens").notNull(),
    costUsd: numeric("cost_usd", { precision: 12, scale: 6, mode: "number" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("llm_usage_created_at_idx").on(t.createdAt)],
);
