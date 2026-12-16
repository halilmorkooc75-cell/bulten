import { sql } from "drizzle-orm";
import { createDatabase } from "@bulten/database";
import { env } from "./env";
import { startSystemJobs } from "./jobs/system";

const { db, close: closeDb } = createDatabase(env.DATABASE_URL);

// Açılışta veritabanına ulaşılamıyorsa hemen ve anlaşılır biçimde dur.
await db.execute(sql`select 1`);

const connection = { url: env.REDIS_URL, maxRetriesPerRequest: null };
const systemJobs = await startSystemJobs(db, connection);

console.log("[worker] çalışıyor: veritabanı ve Redis bağlantıları hazır.");

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[worker] ${signal} alındı, kapanıyor...`);
  await systemJobs.close();
  await closeDb();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
