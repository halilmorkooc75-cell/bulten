import { createHash, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";
import { normalizeEmail, normalizePreferences, type Preferences } from "./subscribers";

const { memberLoginTokens, memberSessions, subscribers } = schema;

export const MEMBER_LOGIN_TOKEN_TTL_MS = 30 * 60 * 1000;
export const MEMBER_SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;
/** Aynı adrese bu süre içinde ikinci giriş e-postası gönderilmez (Gmail kotası korunsun). */
export const MEMBER_LOGIN_COOLDOWN_MS = 60 * 1000;

export type Member = typeof subscribers.$inferSelect;

function token(): string {
  return randomBytes(32).toString("base64url");
}

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/**
 * Ziyaretçi için tek kullanımlık giriş bağlantısı token'ı üretir. Az önce
 * gönderilmişse null döner (e-posta gönderilmez).
 */
export async function createMemberLoginToken(
  db: Database,
  rawEmail: string,
  now = new Date(),
): Promise<string | null> {
  const email = normalizeEmail(rawEmail);
  const recent = await db.query.memberLoginTokens.findFirst({
    where: and(
      eq(memberLoginTokens.email, email),
      isNull(memberLoginTokens.usedAt),
      gt(memberLoginTokens.createdAt, new Date(now.getTime() - MEMBER_LOGIN_COOLDOWN_MS)),
    ),
  });
  if (recent) return null;

  const value = token();
  await db.insert(memberLoginTokens).values({
    email,
    tokenHash: hash(value),
    expiresAt: new Date(now.getTime() + MEMBER_LOGIN_TOKEN_TTL_MS),
    createdAt: now,
  });
  // Eski, süresi dolmuş bağlantıları fırsat bulmuşken temizle.
  await db.delete(memberLoginTokens).where(lt(memberLoginTokens.expiresAt, now));
  return value;
}

/**
 * Giriş bağlantısındaki token'ı bir kez kullanır. Adres için abone kaydı yoksa
 * açılır (henüz abone değil: "pending"), sonra yeni bir oturum başlar.
 */
export async function exchangeMemberLoginToken(
  db: Database,
  value: string,
  now = new Date(),
): Promise<{ sessionToken: string; expiresAt: Date } | null> {
  const [used] = await db
    .update(memberLoginTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(memberLoginTokens.tokenHash, hash(value)),
        isNull(memberLoginTokens.usedAt),
        gt(memberLoginTokens.expiresAt, now),
      ),
    )
    .returning({ email: memberLoginTokens.email });
  if (!used) return null;

  await db
    .insert(subscribers)
    .values({ email: used.email, unsubscribeToken: token(), signupSource: "giris" })
    .onConflictDoNothing({ target: subscribers.email });
  const subscriber = await db.query.subscribers.findFirst({
    where: eq(subscribers.email, used.email),
    columns: { id: true },
  });
  if (!subscriber) return null;

  const sessionToken = token();
  const expiresAt = new Date(now.getTime() + MEMBER_SESSION_TTL_MS);
  await db.insert(memberSessions).values({
    subscriberId: subscriber.id,
    tokenHash: hash(sessionToken),
    expiresAt,
  });
  await db.delete(memberSessions).where(lt(memberSessions.expiresAt, now));
  return { sessionToken, expiresAt };
}

export async function findSessionMember(
  db: Database,
  sessionToken: string,
  now = new Date(),
): Promise<Member | null> {
  const session = await db.query.memberSessions.findFirst({
    where: and(eq(memberSessions.tokenHash, hash(sessionToken)), gt(memberSessions.expiresAt, now)),
    with: { subscriber: true },
  });
  return session?.subscriber ?? null;
}

export async function deleteMemberSession(db: Database, sessionToken: string): Promise<void> {
  await db.delete(memberSessions).where(eq(memberSessions.tokenHash, hash(sessionToken)));
}

/**
 * Giriş yapmış kişi aboneliği başlatır ya da tercihlerini değiştirir. Adresin
 * sahibi girişte kanıtlandığı için ayrıca onay e-postası gerekmez.
 */
export async function activateMembership(
  db: Database,
  subscriberId: string,
  preferences: Preferences,
  ip: string | null,
  now = new Date(),
): Promise<void> {
  const current = await db.query.subscribers.findFirst({
    where: eq(subscribers.id, subscriberId),
    columns: { status: true },
  });
  if (!current) return;
  if (current.status === "active") {
    await db
      .update(subscribers)
      .set(normalizePreferences(preferences))
      .where(eq(subscribers.id, subscriberId));
    return;
  }
  await db
    .update(subscribers)
    .set({
      ...normalizePreferences(preferences),
      status: "active",
      confirmedAt: now,
      confirmToken: null,
      confirmTokenExpiresAt: null,
      unsubscribedAt: null,
      consentAt: now,
      consentIp: ip && isIP(ip) ? ip : null,
    })
    .where(eq(subscribers.id, subscriberId));
}

export async function cancelMembership(
  db: Database,
  subscriberId: string,
  now = new Date(),
): Promise<void> {
  await db
    .update(subscribers)
    .set({ status: "unsubscribed", unsubscribedAt: now, confirmToken: null })
    .where(and(eq(subscribers.id, subscriberId), eq(subscribers.status, "active")));
}
