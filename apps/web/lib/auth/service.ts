import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";

const { adminLoginTokens, adminSessions, adminUsers } = schema;

export const LOGIN_TOKEN_TTL_MS = 15 * 60 * 1000;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type AdminUser = typeof adminUsers.$inferSelect;

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Kayıtlı bir editör için tek kullanımlık giriş token'ı üretir. Adres kayıtlı
 * değilse null döner; çağıran taraf iki durumda da aynı mesajı göstermeli ki
 * hangi adreslerin kayıtlı olduğu dışarıdan anlaşılmasın.
 */
export async function createLoginToken(
  db: Database,
  email: string,
  now = new Date(),
): Promise<string | null> {
  const admin = await db.query.adminUsers.findFirst({
    where: eq(adminUsers.email, email.trim().toLowerCase()),
  });
  if (!admin) return null;

  const token = generateToken();
  await db.insert(adminLoginTokens).values({
    adminUserId: admin.id,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + LOGIN_TOKEN_TTL_MS),
  });
  return token;
}

/** Giriş token'ını bir kez kullanılmış sayar ve yeni bir oturum açar. */
export async function exchangeLoginToken(
  db: Database,
  token: string,
  now = new Date(),
): Promise<{ sessionToken: string; expiresAt: Date } | null> {
  const [used] = await db
    .update(adminLoginTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(adminLoginTokens.tokenHash, hashToken(token)),
        isNull(adminLoginTokens.usedAt),
        gt(adminLoginTokens.expiresAt, now),
      ),
    )
    .returning({ adminUserId: adminLoginTokens.adminUserId });
  if (!used) return null;

  const sessionToken = generateToken();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await db.insert(adminSessions).values({
    adminUserId: used.adminUserId,
    tokenHash: hashToken(sessionToken),
    expiresAt,
  });
  // Süresi dolmuş oturumları fırsat bulmuşken temizle.
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, now));
  return { sessionToken, expiresAt };
}

export async function findSessionAdmin(
  db: Database,
  sessionToken: string,
  now = new Date(),
): Promise<AdminUser | null> {
  const session = await db.query.adminSessions.findFirst({
    where: and(
      eq(adminSessions.tokenHash, hashToken(sessionToken)),
      gt(adminSessions.expiresAt, now),
    ),
    with: { adminUser: true },
  });
  return session?.adminUser ?? null;
}

export async function deleteSession(db: Database, sessionToken: string): Promise<void> {
  await db.delete(adminSessions).where(eq(adminSessions.tokenHash, hashToken(sessionToken)));
}
