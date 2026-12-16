import { parseEnv } from "@bulten/config/env";
import { createDatabase } from "./client";
import { adminUsers } from "./schema";

/** Kullanım: pnpm admin:add editor@ornek.com "Ad Soyad" */
const [emailArg, name] = process.argv.slice(2);
const email = emailArg?.trim().toLowerCase();
if (!email || !email.includes("@")) {
  console.error('Kullanım: pnpm admin:add <e-posta> ["Ad Soyad"]');
  process.exit(1);
}

const { DATABASE_URL } = parseEnv(["DATABASE_URL"]);
const { db, close } = createDatabase(DATABASE_URL, { max: 1 });

try {
  const [row] = await db
    .insert(adminUsers)
    .values({ email, name })
    .onConflictDoNothing({ target: adminUsers.email })
    .returning({ id: adminUsers.id });
  console.log(row ? `Editör eklendi: ${email}` : `Bu adres zaten kayıtlı: ${email}`);
} finally {
  await close();
}
