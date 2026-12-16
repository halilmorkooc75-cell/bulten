import { and, eq, sql } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";

const { subscribers } = schema;

export async function countActiveSubscribers(db: Database): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(subscribers)
    .where(and(eq(subscribers.status, "active"), eq(subscribers.frequency, "weekly")));
  return row?.count ?? 0;
}
