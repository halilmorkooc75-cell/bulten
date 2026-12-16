import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDatabase, type DatabaseConnection } from "../src/client";
import { runMigrations } from "../src/migrate-lib";
import { schema } from "../src/index";
import { CATEGORY_SEED, SOURCE_SEED, seedDatabase } from "../src/seed-data";

const url = process.env.DATABASE_URL;

// Bu testler gerçek bir Postgres ister (yerelde docker compose, CI'da servis konteyneri).
describe.skipIf(!url)("database", () => {
  let conn: DatabaseConnection;

  beforeAll(async () => {
    conn = createDatabase(url!, { max: 1 });
    await runMigrations(conn.db);
  });

  afterAll(async () => {
    await conn?.close();
  });

  it("enables the pgvector and pg_trgm extensions", async () => {
    const rows = await conn.db.execute<{ extname: string }>(
      sql`select extname from pg_extension where extname in ('vector', 'pg_trgm') order by extname`,
    );
    expect(rows.map((r) => r.extname)).toEqual(["pg_trgm", "vector"]);
  });

  it("seeds sources and categories, and a second run changes nothing", async () => {
    const first = await seedDatabase(conn.db);
    const second = await seedDatabase(conn.db);
    expect(first.sources).toBeGreaterThanOrEqual(SOURCE_SEED.length);
    expect(first.tags).toBeGreaterThanOrEqual(CATEGORY_SEED.length);
    expect(second).toEqual(first);
  });

  it("finds a Turkish summary through the generated search vector", async () => {
    await conn.db
      .transaction(async (tx) => {
        const [story] = await tx
          .insert(schema.stories)
          .values({ slug: "test-arama", primaryUrl: "https://example.com/test-arama" })
          .returning();
        await tx.insert(schema.storySummaries).values({
          storyId: story!.id,
          title: "Yeni açık kaynak dil modeli yayınlandı",
          whatHappened: "Bir laboratuvar modellerini açık lisansla paylaştı.",
          whyItMatters: "Geliştiriciler modeli kendi sunucularında çalıştırabilir.",
        });
        const hits = await tx.execute<{ title: string }>(
          sql`select title from story_summaries where search_vector @@ plainto_tsquery('turkish', 'modeller')`,
        );
        expect(hits.map((h) => h.title)).toContain("Yeni açık kaynak dil modeli yayınlandı");
        tx.rollback();
      })
      .catch((error: unknown) => {
        // tx.rollback() testi temiz bırakmak için bilerek hata fırlatır.
        if (!(error instanceof Error && error.message === "Rollback")) throw error;
      });
  });

  it("rejects an upper-case subscriber email", async () => {
    await expect(
      conn.db.insert(schema.subscribers).values({
        email: "Biri@Example.com",
        unsubscribeToken: "test-token-uppercase",
      }),
    ).rejects.toThrow();
  });
});
