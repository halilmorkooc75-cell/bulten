import "server-only";
import { parseEnv } from "@bulten/config/env";
import { createDatabase, type Database } from "@bulten/database";

// Geliştirme modunda hot reload her seferinde yeni bağlantı havuzu açmasın.
const globalForDb = globalThis as unknown as { bultenDb?: Database };

/** Veritabanı bağlantısı ilk istekte kurulur; build sırasında veritabanı gerekmez. */
export function getDb(): Database {
  if (!globalForDb.bultenDb) {
    const { DATABASE_URL } = parseEnv(["DATABASE_URL"]);
    globalForDb.bultenDb = createDatabase(DATABASE_URL).db;
  }
  return globalForDb.bultenDb;
}
