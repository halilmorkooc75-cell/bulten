import { createHash, randomBytes } from "node:crypto";
import { isIP } from "node:net";
import { and, eq, gt, inArray } from "drizzle-orm";
import { schema, type Database } from "@bulten/database";

const { subscribers } = schema;

export const CONFIRM_TOKEN_TTL_MS = 48 * 60 * 60 * 1000;
/** Aynı adrese bu süre içinde ikinci onay e-postası gönderilmez. */
export const CONFIRM_RESEND_COOLDOWN_MS = 5 * 60 * 1000;

function token(): string {
  return randomBytes(32).toString("base64url");
}

function hash(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Abonenin ne alacağı: filtreli anlık haberler ("instant"; "weekly" = anlık
 * kapalı), günlük özet ve haftalık AI raporu. Birden çoğu birlikte seçilebilir.
 */
export interface Preferences {
  frequency: "weekly" | "instant";
  /** Yalnız anlık abonelikte: "chatgpt", "claude" gibi anahtar kelimeler. */
  keywords: string[];
  /** Yalnız anlık abonelikte: kategori slug'ları. */
  categories: string[];
  /** Her sabah 08:00 günlük özet. */
  dailyDigest: boolean;
  /** Pazartesi sabahı haftalık AI raporu. */
  weeklyReport: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  frequency: "weekly",
  keywords: [],
  categories: [],
  dailyDigest: false,
  weeklyReport: true,
};

/** Anlık kapalıyken konu filtresi kullanılmaz; kaydı temiz tutmak için boşaltılır. */
export function normalizePreferences(preferences: Preferences): Preferences {
  const digests = {
    dailyDigest: Boolean(preferences.dailyDigest),
    weeklyReport: Boolean(preferences.weeklyReport),
  };
  if (preferences.frequency !== "instant") {
    return { frequency: "weekly", keywords: [], categories: [], ...digests };
  }
  return {
    frequency: "instant",
    keywords: [...new Set(preferences.keywords)],
    categories: [...new Set(preferences.categories)],
    ...digests,
  };
}

export interface SubscribeInput {
  email: string;
  ip?: string | null;
  source?: string;
  preferences?: Preferences;
}

export type SubscribeResult =
  /** Onay e-postası gönderilmeli. */
  | { action: "send_confirmation"; confirmToken: string }
  /** Zaten aktif abone ya da az önce onay e-postası gönderildi: yeni e-posta yok. */
  | { action: "none" };

/**
 * Çift onaylı abonelik (KVKK açık rıza + İYS uyumu için): kayıt "pending"
 * başlar, e-postadaki onay bağlantısına tıklanınca "active" olur. Onay
 * token'ının yalnızca özeti saklanır.
 */
export async function subscribe(
  db: Database,
  input: SubscribeInput,
  now = new Date(),
): Promise<SubscribeResult> {
  const email = normalizeEmail(input.email);
  const existing = await db.query.subscribers.findFirst({ where: eq(subscribers.email, email) });
  if (existing?.status === "active") return { action: "none" };
  // Hatalı adres ya da spam şikâyeti olan adrese tekrar yazma; çift onay kötüye kullanılmasın.
  if (existing?.status === "bounced" || existing?.status === "complained") {
    return { action: "none" };
  }
  if (existing?.status === "pending" && input.preferences) {
    // Onay beklerken formu yeniden dolduran kişinin son seçimi geçerli olsun.
    await db
      .update(subscribers)
      .set(normalizePreferences(input.preferences))
      .where(eq(subscribers.id, existing.id));
  }
  if (
    existing?.status === "pending" &&
    existing.confirmTokenExpiresAt &&
    existing.confirmTokenExpiresAt.getTime() - CONFIRM_TOKEN_TTL_MS + CONFIRM_RESEND_COOLDOWN_MS >
      now.getTime()
  ) {
    return { action: "none" };
  }

  const confirmToken = token();
  const values = {
    ...normalizePreferences(input.preferences ?? DEFAULT_PREFERENCES),
    status: "pending" as const,
    confirmToken: hash(confirmToken),
    confirmTokenExpiresAt: new Date(now.getTime() + CONFIRM_TOKEN_TTL_MS),
    consentAt: now,
    consentIp: input.ip && isIP(input.ip) ? input.ip : null,
    signupSource: input.source ?? "web",
  };

  if (existing) {
    await db.update(subscribers).set(values).where(eq(subscribers.id, existing.id));
  } else {
    await db
      .insert(subscribers)
      .values({ email, unsubscribeToken: token(), ...values })
      // Aynı anda iki istek gelirse ikincisi sessizce geçer.
      .onConflictDoNothing({ target: subscribers.email });
  }
  return { action: "send_confirmation", confirmToken };
}

/** Onay bağlantısındaki token'ı kullanır; geçerliyse abonelik aktifleşir. */
export async function confirmSubscription(db: Database, confirmToken: string, now = new Date()) {
  const [row] = await db
    .update(subscribers)
    .set({ status: "active", confirmedAt: now, confirmToken: null, confirmTokenExpiresAt: null })
    .where(
      and(
        eq(subscribers.confirmToken, hash(confirmToken)),
        eq(subscribers.status, "pending"),
        gt(subscribers.confirmTokenExpiresAt, now),
      ),
    )
    .returning({ email: subscribers.email, unsubscribeToken: subscribers.unsubscribeToken });
  return row ?? null;
}

/** Her e-postadaki çıkış bağlantısı. Aynı token'la tekrar çağrılması zararsızdır. */
export async function unsubscribe(db: Database, unsubscribeToken: string, now = new Date()) {
  const subscriber = await db.query.subscribers.findFirst({
    where: eq(subscribers.unsubscribeToken, unsubscribeToken),
  });
  if (!subscriber) return null;
  if (subscriber.status !== "unsubscribed") {
    await db
      .update(subscribers)
      .set({ status: "unsubscribed", unsubscribedAt: now, confirmToken: null })
      .where(eq(subscribers.id, subscriber.id));
  }
  return { email: subscriber.email };
}

export async function findByUnsubscribeToken(db: Database, unsubscribeToken: string) {
  return db.query.subscribers.findFirst({
    where: eq(subscribers.unsubscribeToken, unsubscribeToken),
    columns: {
      email: true,
      status: true,
      frequency: true,
      keywords: true,
      categories: true,
      dailyDigest: true,
      weeklyReport: true,
    },
  });
}

/**
 * E-postadaki "Konuları değiştir" bağlantısı: abone kişisel bağlantısıyla
 * haftalık/anlık seçimini ve konu filtresini değiştirir. Yalnız aktif ya da
 * onay bekleyen abonelikte çalışır.
 */
export async function updatePreferences(
  db: Database,
  unsubscribeToken: string,
  preferences: Preferences,
) {
  const [row] = await db
    .update(subscribers)
    .set(normalizePreferences(preferences))
    .where(
      and(
        eq(subscribers.unsubscribeToken, unsubscribeToken),
        inArray(subscribers.status, ["active", "pending"]),
      ),
    )
    .returning({ id: subscribers.id });
  return Boolean(row);
}
