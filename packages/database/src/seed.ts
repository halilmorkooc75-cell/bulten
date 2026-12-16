import { parseEnv } from "@bulten/config/env";
import { createDatabase } from "./client";
import { seedDatabase } from "./seed-data";

const { DATABASE_URL } = parseEnv(["DATABASE_URL"]);
const { db, close } = createDatabase(DATABASE_URL, { max: 1 });

try {
  const result = await seedDatabase(db);
  console.log(`Seed tamam: ${result.sources} kaynak, ${result.tags} kategori.`);
} finally {
  await close();
}
