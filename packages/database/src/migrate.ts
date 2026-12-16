import { parseEnv } from "@bulten/config/env";
import { createDatabase } from "./client";
import { runMigrations } from "./migrate-lib";

const { DATABASE_URL } = parseEnv(["DATABASE_URL"]);
const { db, close } = createDatabase(DATABASE_URL, { max: 1 });

try {
  await runMigrations(db);
  console.log("Migration'lar uygulandı.");
} finally {
  await close();
}
