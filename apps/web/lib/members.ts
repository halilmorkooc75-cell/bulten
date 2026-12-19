import { createHash, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";
import { hashPassword, verifyPassword } from "./password";
import { normalizeEmail, normalizePreferences, type Preferences } from "./subscribers";

const { emailEvents, memberLoginTokens, memberPasswords, memberSessions, subscribers } = schema;

export const MEMBER_TOKEN_TTL_MS = 60 * 60 * 1000;
export const MEMBER_SESSION_TTL_MS = 90 * 24 * 60 * 60 * 1000;
/** Aynı adrese bu süre içinde aynı türden ikinci e-posta gönderilmez (Gmail kotası korunsun). */
export const MEMBER_EMAIL_COOLDOWN_MS = 60 * 1000;
export const MAX_FAILED_LOGINS = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;

export type Member = typeof subscribers.$inferSelect;
type Purpose = "verify" | "reset";
export interface NewSession {
  sessionToken: string;
  expiresAt: Date;
}

function token(): string {
  return randomBytes(32).toString("base64url");
}

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

async function findAccount(db: Database, email: string) {
  const [row] = await db
    .select({ subscriberId: subscribers.id, password: memberPasswords })
    .from(subscribers)
    .leftJoin(memberPasswords, eq(memberPasswords.subscriberId, subscribers.id))
    .where(eq(subscribers.email, email))
    .limit(1);
  return row ?? null;
}

/** Tek kullanımlık e-posta bağlantısı üretir; az önce gönderildiyse null döner. */
async function issueToken(
  db: Database,
  email: string,
  purpose: Purpose,
  now: Date,
  passwordHash: string | null = null,
): Promise<string | null> {
  const recent = await db.query.memberLoginTokens.findFirst({
    where: and(
      eq(memberLoginTokens.email, email),
      eq(memberLoginTokens.purpose, purpose),
      isNull(memberLoginTokens.usedAt),
      gt(memberLoginTokens.createdAt, new Date(now.getTime() - MEMBER_EMAIL_COOLDOWN_MS)),
    ),
  });
  if (recent) return null;

  const value = token();
  await db.insert(memberLoginTokens).values({
    email,
    purpose,
    passwordHash,
    tokenHash: hash(value),
    expiresAt: new Date(now.getTime() + MEMBER_TOKEN_TTL_MS),
    createdAt: now,
  });
  await db.delete(memberLoginTokens).where(lt(memberLoginTokens.expiresAt, now));
  return value;
}

/** Bağlantıdaki token'ı bir kez kullanır. */
async function consumeToken(db: Database, value: string, purpose: Purpose, now: Date) {
  const [row] = await db
    .update(memberLoginTokens)
    .set({ usedAt: now })
    .where(
      and(
        eq(memberLoginTokens.tokenHash, hash(value)),
        eq(memberLoginTokens.purpose, purpose),
        isNull(memberLoginTokens.usedAt),
        gt(memberLoginTokens.expiresAt, now),
      ),
    )
    .returning({
      id: memberLoginTokens.id,
      email: memberLoginTokens.email,
      passwordHash: memberLoginTokens.passwordHash,
    });
  if (row?.passwordHash) {
    // Şifre özeti hesaba geçti; bekleme kaydında kopyası kalmasın.
    await db
      .update(memberLoginTokens)
      .set({ passwordHash: null })
      .where(eq(memberLoginTokens.id, row.id));
  }
  return row ?? null;
}

async function startSession(db: Database, subscriberId: string, now: Date): Promise<NewSession> {
  const sessionToken = token();
  const expiresAt = new Date(now.getTime() + MEMBER_SESSION_TTL_MS);
  await db.insert(memberSessions).values({
    subscriberId,
    tokenHash: hash(sessionToken),
    expiresAt,
  });
  await db.delete(memberSessions).where(lt(memberSessions.expiresAt, now));
  return { sessionToken, expiresAt };
}

async function setPassword(db: Database, subscriberId: string, passwordHash: string) {
  await db
    .insert(memberPasswords)
    .values({ subscriberId, passwordHash })
    .onConflictDoUpdate({
      target: memberPasswords.subscriberId,
      set: { passwordHash, failedAttempts: 0, lockedUntil: null, updatedAt: new Date() },
    });
}

/** Adres için abone kaydını bulur; yoksa (henüz abone olmadan) açar. */
async function ensureSubscriber(db: Database, email: string, source: string) {
  await db
    .insert(subscribers)
    .values({ email, unsubscribeToken: token(), signupSource: source })
    .onConflictDoNothing({ target: subscribers.email });
  return db.query.subscribers.findFirst({
    where: eq(subscribers.email, email),
    columns: { id: true },
  });
}

export type SignupResult =
  /** Doğrulama e-postası gönderilmeli. */
  | { action: "send_verification"; token: string }
  /** Bu adresle zaten şifreli hesap var. */
  | { action: "exists" }
  /** Az önce doğrulama e-postası gönderildi. */
  | { action: "none" };

/**
 * Kayıt: şifrenin özeti doğrulama bağlantısıyla birlikte bekler. Adresin
 * sahibi bağlantıya tıklamadan hesap açılmaz, şifre geçerli olmaz.
 */
export async function requestSignup(
  db: Database,
  rawEmail: string,
  password: string,
  now = new Date(),
): Promise<SignupResult> {
  const email = normalizeEmail(rawEmail);
  const account = await findAccount(db, email);
  if (account?.password) return { action: "exists" };
  const value = await issueToken(db, email, "verify", now, await hashPassword(password));
  return value ? { action: "send_verification", token: value } : { action: "none" };
}

/** Doğrulama bağlantısı: hesabı açar (gerekirse abone kaydını da), şifreyi yazar, oturum başlatır. */
export async function completeSignup(
  db: Database,
  value: string,
  now = new Date(),
): Promise<NewSession | null> {
  const used = await consumeToken(db, value, "verify", now);
  if (!used?.passwordHash) return null;

  const subscriber = await ensureSubscriber(db, used.email, "kayit");
  if (!subscriber) return null;
  await setPassword(db, subscriber.id, used.passwordHash);
  // Aynı adres için kullanılmamış diğer kayıt bağlantıları (ve içlerindeki şifre özetleri) silinsin.
  await db
    .delete(memberLoginTokens)
    .where(
      and(
        eq(memberLoginTokens.email, used.email),
        eq(memberLoginTokens.purpose, "verify"),
        isNull(memberLoginTokens.usedAt),
      ),
    );
  return startSession(db, subscriber.id, now);
}

export type LoginResult =
  { ok: true; session: NewSession } | { ok: false; reason: "invalid" | "locked" };

/** E-posta ve şifreyle giriş. Üst üste hatalı denemede hesap bir süre kilitlenir. */
export async function loginWithPassword(
  db: Database,
  rawEmail: string,
  password: string,
  now = new Date(),
): Promise<LoginResult> {
  const account = await findAccount(db, normalizeEmail(rawEmail));
  const stored = account?.password;
  if (!account || !stored) {
    // Kayıtlı olmayan adreste de aynı süre harcansın: hangi adreslerin kayıtlı olduğu sızmasın.
    await hashPassword(password);
    return { ok: false, reason: "invalid" };
  }
  if (stored.lockedUntil && stored.lockedUntil > now) return { ok: false, reason: "locked" };

  if (!(await verifyPassword(password, stored.passwordHash))) {
    const failures = stored.failedAttempts + 1;
    const locked = failures >= MAX_FAILED_LOGINS;
    await db
      .update(memberPasswords)
      .set({
        failedAttempts: locked ? 0 : failures,
        lockedUntil: locked ? new Date(now.getTime() + LOGIN_LOCK_MS) : stored.lockedUntil,
      })
      .where(eq(memberPasswords.subscriberId, account.subscriberId));
    return { ok: false, reason: locked ? "locked" : "invalid" };
  }

  if (stored.failedAttempts > 0 || stored.lockedUntil) {
    await db
      .update(memberPasswords)
      .set({ failedAttempts: 0, lockedUntil: null })
      .where(eq(memberPasswords.subscriberId, account.subscriberId));
  }
  return { ok: true, session: await startSession(db, account.subscriberId, now) };
}

/**
 * "Şifremi unuttum": adrese şifre belirleme bağlantısı üretir. Henüz şifresi
 * olmayan adres (ör. eski abone) de bu yolla şifre koyabilir; adresin sahibi
 * olduğu bağlantıya tıklayınca kanıtlanır.
 */
export async function requestPasswordReset(
  db: Database,
  rawEmail: string,
  now = new Date(),
): Promise<string | null> {
  return issueToken(db, normalizeEmail(rawEmail), "reset", now);
}

/** Yenileme bağlantısı: yeni şifreyi yazar, kilidi kaldırır, oturum başlatır. */
export async function resetPassword(
  db: Database,
  value: string,
  newPassword: string,
  now = new Date(),
): Promise<NewSession | null> {
  const used = await consumeToken(db, value, "reset", now);
  if (!used) return null;
  const subscriber = await ensureSubscriber(db, used.email, "sifre");
  if (!subscriber) return null;
  await setPassword(db, subscriber.id, await hashPassword(newPassword));
  // Şifre değişince diğer cihazlardaki oturumlar kapansın.
  await db.delete(memberSessions).where(eq(memberSessions.subscriberId, subscriber.id));
  return startSession(db, subscriber.id, now);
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
 * sahibi kayıtta kanıtlandığı için ayrıca onay e-postası gerekmez.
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

export type DeleteAccountResult = { ok: true } | { ok: false; reason: "invalid" | "locked" };

/**
 * "Hesabımı sil": şifre doğruysa kişinin tüm kişisel verisi kalıcı olarak
 * silinir. Abone kaydı silinince oturumlar, şifre ve gönderim kayıtları da
 * (cascade) gider; e-posta olayları ve bekleyen bağlantılar ayrıca silinir.
 * Yaptığı şikayetler haber denetimi için kalır ama kişiyle bağı kopar (set null).
 * Hatalı şifre girişteki gibi kilit sayacına eklenir.
 */
export async function deleteAccount(
  db: Database,
  subscriberId: string,
  password: string,
  now = new Date(),
): Promise<DeleteAccountResult> {
  const [account] = await db
    .select({ id: subscribers.id, email: subscribers.email, password: memberPasswords })
    .from(subscribers)
    .leftJoin(memberPasswords, eq(memberPasswords.subscriberId, subscribers.id))
    .where(eq(subscribers.id, subscriberId))
    .limit(1);
  const stored = account?.password;
  if (!account || !stored) return { ok: false, reason: "invalid" };
  if (stored.lockedUntil && stored.lockedUntil > now) return { ok: false, reason: "locked" };

  if (!(await verifyPassword(password, stored.passwordHash))) {
    const failures = stored.failedAttempts + 1;
    const locked = failures >= MAX_FAILED_LOGINS;
    await db
      .update(memberPasswords)
      .set({
        failedAttempts: locked ? 0 : failures,
        lockedUntil: locked ? new Date(now.getTime() + LOGIN_LOCK_MS) : stored.lockedUntil,
      })
      .where(eq(memberPasswords.subscriberId, account.id));
    return { ok: false, reason: locked ? "locked" : "invalid" };
  }

  await db.transaction(async (tx) => {
    await tx.delete(emailEvents).where(eq(emailEvents.subscriberId, account.id));
    await tx.delete(memberLoginTokens).where(eq(memberLoginTokens.email, account.email));
    await tx.delete(subscribers).where(eq(subscribers.id, account.id));
  });
  return { ok: true };
}

/** Bir kişinin takip edebileceği en çok şirket sayısı. */
export const MAX_FOLLOWED_COMPANIES = 30;

/**
 * Şirketi takibe alır ya da bırakır. Abonelik aktif değilse (ilk takip),
 * `activate` ile açık rıza kaydedilerek anlık abonelik konu seçmeden başlar:
 * böylece yalnız takip edilen şirketlerin haberleri gelir.
 */
export async function setCompanyFollow(
  db: Database,
  subscriberId: string,
  slug: string,
  follow: boolean,
  options: { activate?: { ip: string | null }; now?: Date } = {},
): Promise<void> {
  const current = await db.query.subscribers.findFirst({
    where: eq(subscribers.id, subscriberId),
    columns: { companies: true, status: true },
  });
  if (!current) return;
  const companies = follow
    ? [...new Set([...current.companies, slug])].slice(0, MAX_FOLLOWED_COMPANIES)
    : current.companies.filter((s) => s !== slug);
  if (follow && current.status !== "active" && options.activate) {
    const now = options.now ?? new Date();
    const ip = options.activate.ip;
    await db
      .update(subscribers)
      .set({
        companies,
        frequency: "instant",
        keywords: [],
        categories: [],
        status: "active",
        confirmedAt: now,
        confirmToken: null,
        confirmTokenExpiresAt: null,
        unsubscribedAt: null,
        consentAt: now,
        consentIp: ip && isIP(ip) ? ip : null,
      })
      .where(eq(subscribers.id, subscriberId));
    return;
  }
  await db.update(subscribers).set({ companies }).where(eq(subscribers.id, subscriberId));
}
