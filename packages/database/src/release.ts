import { parseEnv } from "@bulten/config/env";
import { createDatabase } from "./client";
import { runMigrations } from "./migrate-lib";
import { adminUsers } from "./schema";
import { seedDatabase } from "./seed-data";

/**
 * Canlıya her dağıtımda, yeni sürüm açılmadan önce bir kez çalışır:
 * migration'ları uygular, kaynak/kategori listesini tamamlar ve
 * ADMIN_EMAIL tanımlıysa o adresi editör olarak ekler. Hepsi tekrar
 * çalıştırılmaya dayanıklıdır; mevcut veriye dokunmaz.
 */
const { DATABASE_URL } = parseEnv(["DATABASE_URL"]);
const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() || undefined;
if (adminEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
  throw new Error(`ADMIN_EMAIL geçerli bir e-posta adresi değil: ${adminEmail}`);
}

const { db, close } = createDatabase(DATABASE_URL, { max: 1 });

try {
  await runMigrations(db);
  console.log("[release] migration'lar uygulandı.");

  const seeded = await seedDatabase(db);
  console.log(`[release] seed tamam: ${seeded.sources} kaynak, ${seeded.tags} kategori.`);

  if (adminEmail) {
    const [row] = await db
      .insert(adminUsers)
      .values({ email: adminEmail })
      .onConflictDoNothing({ target: adminUsers.email })
      .returning({ id: adminUsers.id });
    console.log(
      row ? `[release] editör eklendi: ${adminEmail}` : "[release] editör zaten kayıtlı.",
    );
  }
} finally {
  await close();
}
