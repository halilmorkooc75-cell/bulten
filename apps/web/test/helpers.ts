import { createDatabase, type DatabaseConnection } from "@bulten/database";
import { runMigrations } from "@bulten/database/migrate";
import { seedDatabase } from "@bulten/database/seed";

export const databaseUrl = process.env.DATABASE_URL;

export async function connectTestDatabase(): Promise<DatabaseConnection> {
  const conn = createDatabase(databaseUrl!, { max: 2 });
  await runMigrations(conn.db);
  await seedDatabase(conn.db);
  return conn;
}
